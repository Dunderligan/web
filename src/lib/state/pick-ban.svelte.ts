import {
	MapOutcome,
	matchProgress,
	nextDecisionPoint,
	type DecisionInput,
	type GamemodeCatalogEntry,
	type ResolvedPickBanConfig,
	type RoomPresenceMember,
	type RoomSnapshot,
	type RuleCatalog
} from '#lib/pick-ban/index.ts';
import type { User } from '#lib/server/db/schema/auth.ts';
import { MatchSlot, type MemberWithProfile, type MatchWithContextSummary } from '#lib/types.ts';
import { SvelteDate } from 'svelte/reactivity';
import { defineContext } from './util';
import {
	heartbeatRoom,
	leaveRoom,
	makeDecision,
	setRoomReady,
	submitReport,
	subscribeToRoom
} from '#lib/remote/pick-ban.remote.ts';
import { isClosed } from '#lib/pick-ban/util.ts';
import { flattenGroup, isPlayerRole } from '#lib/util.ts';
import { resolveResult } from '#lib/remote/pick-ban-admin.remote.ts';

const { get, set } = defineContext<PickBanContext>('$_pick_ban_state');

/** Presence is refreshed well within the 45 second server-side TTL. */
const PRESENCE_HEARTBEAT_INTERVAL_MS = 15 * 1000;

export type ConnectionState = 'connected' | 'loading' | 'disconnected';

export type PickBanContextInit = {
	roomId: string;
	catalog: RuleCatalog;
	gamemodes: GamemodeCatalogEntry[];
	config: ResolvedPickBanConfig;
	match: MatchWithContextSummary;
	teamAMembers: MemberWithProfile[];
	teamBMembers: MemberWithProfile[];
	initialState: RoomSnapshot;
};

/**
 * Client-side reactive state for a pick-ban room.
 *
 * This is set once in the root pick-ban component to avoid prop-drilling.
 * Instead, it's accessed by every child component via `PickBanContext.get()`.
 */
export class PickBanContext {
	static get = get;
	static set = set;

	roomId: string;
	catalog: RuleCatalog;
	gamemodes: GamemodeCatalogEntry[];
	config: ResolvedPickBanConfig;
	match: MatchWithContextSummary;
	teamAMembers: MemberWithProfile[];
	teamBMembers: MemberWithProfile[];
	/**
	 * A reactive snapshot of the current room state.
	 * This is hydrated once on page load, then updated from the live query subscription.
	 */
	state: RoomSnapshot;
	user: User | null;
	onActionError?: (error: unknown) => void;

	/**
	 * A reactive clock that ticks forward every second, used to display client-side countdowns and deadlines.
	 * This is not authoritative and may drift from the server time, but is sufficient for UI purposes.
	 */
	now: SvelteDate;
	actionPending = $state(false);

	#nowInterval: NodeJS.Timeout | null = null;
	#heartbeatInterval: NodeJS.Timeout | null = null;
	#liveQuery: ReturnType<typeof subscribeToRoom> | null = null;
	#destroyed = false;

	connectionState: ConnectionState = $derived.by(() => {
		if (this.#destroyed || this.#liveQuery === null) return 'disconnected';
		if (this.#liveQuery.connected) return 'connected';
		if (this.#liveQuery.loading) return 'loading';
		return 'disconnected';
	});

	status = $derived.by(() => this.state.status);
	#roomIsClosed = $derived.by(() => isClosed(this.state.status));

	currentMap = $derived.by(() => this.state.maps.at(-1) ?? null);
	matchProgress = $derived.by(() => matchProgress(this.config, this.state.maps));
	nextDecision = $derived.by(() => nextDecisionPoint(this.config, this.state.maps, this.status));

	deadlineInMillis = $derived.by(() => {
		const decisionDeadline = this.state.nextDeadlineAt;
		if (!decisionDeadline) return null;

		const diff = decisionDeadline.getTime() - this.now.getTime();
		return Math.max(diff, 0);
	});

	/** The current user's member object, if they are a participant in the match. */
	userMember = $derived.by(() => {
		if (!this.user) return null;
		return this.findMemberByBattletag(this.user.battletag);
	});
	userSlot = $derived.by(() => this.userMember?.slot ?? null);
	userIsCaptain = $derived.by(() => this.userMember?.isCaptain ?? false);
	userIsParticipant = $derived.by(() => this.userMember !== null);

	userTeamReady = $derived.by(() => {
		const slot = this.userSlot;
		return slot === null ? false : this.isTeamReady(slot);
	});

	group = $derived.by(() => this.match.group ?? null);
	bracket = $derived.by(() => this.match.bracket ?? null);
	seasonSlug = $derived.by(() => (this.group ? flattenGroup(this.group).season.slug : null));

	constructor({
		roomId,
		catalog,
		gamemodes,
		config,
		match,
		teamAMembers,
		teamBMembers,
		initialState,
		user,
		onActionError
	}: PickBanContextInit & {
		user: User | null;
		onActionError?: (error: unknown) => void;
	}) {
		this.roomId = roomId;
		this.catalog = catalog;
		this.gamemodes = gamemodes;
		this.config = config;
		this.match = match;
		this.teamAMembers = teamAMembers;
		this.teamBMembers = teamBMembers;
		this.state = $state(initialState);
		this.user = user;
		this.onActionError = onActionError;

		this.now = $state(new SvelteDate());

		if (!this.#roomIsClosed) {
			// only open or in-progress rooms have a live query subscription;
			// closed rooms are static and only render from the initial state
			this.#liveQuery = subscribeToRoom({ roomId: this.roomId });
		}
	}

	/**
	 * Starts the client-only timers: the countdown clock, presence heartbeat and live query listener.
	 * Returns a cleanup function that must be called when the component is destroyed.
	 * Must only be called on the client.
	 */
	startClient() {
		if (this.#destroyed || this.#nowInterval) return () => this.destroy();

		console.log('Starting PickBanContext for room', this.roomId);

		this.#listenToLiveQuery();

		this.now = new SvelteDate();
		this.#nowInterval = setInterval(() => {
			this.now = new SvelteDate();
		}, 1000);

		// presence is only tracked for participants and rooms in an active state
		if (this.userIsParticipant && !this.#roomIsClosed) {
			void this.#sendHeartbeat();

			this.#heartbeatInterval = setInterval(() => {
				void this.#sendHeartbeat();
			}, PRESENCE_HEARTBEAT_INTERVAL_MS);
		}

		return () => this.destroy();
	}

	/**
	 * Stops the timers and unsubscribes from the live query.
	 * After this is called, the context is no longer functional.
	 */
	destroy() {
		if (this.#destroyed) return;
		this.#destroyed = true;

		console.log('Destroying PickBanContext for room', this.roomId);

		if (this.#nowInterval) clearInterval(this.#nowInterval);
		if (this.#heartbeatInterval) clearInterval(this.#heartbeatInterval);
		this.#nowInterval = null;
		this.#heartbeatInterval = null;

		if (this.userIsParticipant) {
			void leaveRoom({ roomId: this.roomId }).catch(() => {});
		}
	}

	async makeDecision(input: DecisionInput) {
		await this.#action(async () => await makeDecision({ roomId: this.roomId, decision: input }));
	}

	async submitReport(outcome: MapOutcome) {
		await this.#action(
			async () =>
				await submitReport({
					roomId: this.roomId,
					outcome
				})
		);
	}

	async resolveResult(outcome: MapOutcome) {
		await this.#action(
			async () =>
				await resolveResult({
					outcome,
					roomId: this.roomId
				})
		);
	}

	async #sendHeartbeat() {
		try {
			await heartbeatRoom({ roomId: this.roomId });
		} catch {
			// The room may have closed between heartbeats; the live query will show the new status.
		}
	}

	async setReady(ready: boolean) {
		await this.#action(async () => await setRoomReady({ roomId: this.roomId, ready }));
	}

	async #action(action: () => Promise<void>): Promise<boolean> {
		if (this.actionPending) return false;
		this.actionPending = true;

		try {
			await action();
			return true;
		} catch (error) {
			console.error('Error in PickBanContext action:', error);
			this.onActionError?.(error);
			return false;
		} finally {
			this.actionPending = false;
		}
	}

	presenceFor(battletag: string): RoomPresenceMember | null {
		const key = battletag.toLowerCase();
		return (
			this.state.presence?.members.find((member) => member.battletag.toLowerCase() === key) ?? null
		);
	}

	isMemberConnected(battletag: string): boolean {
		return this.presenceFor(battletag) !== null;
	}

	isMemberReady(battletag: string): boolean {
		return this.presenceFor(battletag)?.ready ?? false;
	}

	isTeamConnected(slot: MatchSlot): boolean {
		return (this.state.presence?.members ?? []).some((member) => member.slot === slot);
	}

	/** A team is ready while at least one of its connected captains has confirmed readiness. */
	isTeamReady(slot: MatchSlot): boolean {
		return (this.state.presence?.members ?? []).some(
			(member) => member.slot === slot && member.isCaptain && member.ready
		);
	}

	async #listenToLiveQuery() {
		if (!this.#liveQuery) return;

		for await (const state of this.#liveQuery) {
			if (this.#destroyed) break;

			this.state = state;
		}
	}

	/**
	 * Finds a participating team member by their battletag, if they are on either team.
	 */
	findMemberByBattletag(battletag: string): (MemberWithProfile & { slot: MatchSlot }) | null {
		const key = battletag.toLowerCase();

		const a: MemberWithProfile | null =
			this.teamAMembers.find((member) => member.player.battletag.toLowerCase() === key) ?? null;
		const b: MemberWithProfile | null =
			this.teamBMembers.find((member) => member.player.battletag.toLowerCase() === key) ?? null;

		if (a && b) {
			// a user may be a player on one team and a manager/coach on the other
			// prefer player roles over organization roles
			const aIsPlayer = isPlayerRole(a.role);
			const bIsPlayer = isPlayerRole(b.role);

			if (aIsPlayer && !bIsPlayer) {
				return { slot: MatchSlot.A, ...a };
			} else if (!aIsPlayer && bIsPlayer) {
				return { slot: MatchSlot.B, ...b };
			}

			console.warn('User is a player on both teams!');
		} else if (a) {
			return { slot: MatchSlot.A, ...a };
		} else if (b) {
			return { slot: MatchSlot.B, ...b };
		}

		return null;
	}
}
