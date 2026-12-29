import { db } from '#lib/server/db.ts';
import {
	matchWithContextSummaryQuery,
	memberQuery,
	matchRosterQuery,
	roomStateQuery
} from '#lib/server/db/helpers.js';
import { hiddenMatchFilter } from '#lib/server/db/hidden.js';
import type { User } from '#lib/server/db/schema/auth.js';
import overwatch from '#lib/server/overwatch.js';
import presenceStore from '#lib/server/pick-ban/presence.js';
import type { PickBanContextInit } from '#lib/state/pick-ban.svelte.js';
import type { Member, MemberWithProfile } from '#lib/types.js';
import { error } from '@sveltejs/kit';

const roomRosterQuery = {
	...matchRosterQuery,
	with: {
		members: {
			...memberQuery,
			with: {
				player: {
					columns: {
						id: true,
						battletag: true,
						overwatchProfileSlug: true
					}
				}
			}
		}
	}
} as const;

export async function loadPickBanRoom(
	roomId: string,
	user: User | null
): Promise<PickBanContextInit> {
	const roomData = await db.query.room.findFirst({
		...roomStateQuery,
		columns: {
			...roomStateQuery.columns,
			configSnapshot: true
		},
		where: {
			id: roomId,
			match: hiddenMatchFilter(user)
		},
		with: {
			...roomStateQuery.with,
			match: {
				...matchWithContextSummaryQuery,
				with: {
					...matchWithContextSummaryQuery.with,
					rosterA: roomRosterQuery,
					rosterB: roomRosterQuery
				}
			}
		}
	});

	if (!roomData) {
		throw error(404, 'Room not found');
	}

	const { match, configSnapshot: config, ...roomState } = roomData;

	const [teamAMembers, teamBMembers, maps, heroes, gamemodes, presence] = await Promise.all([
		resolveMemberProfiles(match.rosterA?.members ?? []),
		resolveMemberProfiles(match.rosterB?.members ?? []),
		db.query.map.findMany(),
		db.query.hero.findMany(),
		db.query.gamemode.findMany(),
		presenceStore.list(roomId)
	]);

	return {
		catalog: { maps, heroes },
		gamemodes,
		config,
		match,
		teamAMembers,
		teamBMembers,
		initialState: { ...roomState, presence },
		roomId
	};
}

async function resolveMemberProfiles(
	members: (Member & { player: { overwatchProfileSlug: string | null } })[]
): Promise<MemberWithProfile[]> {
	const resolvedMembers = Promise.all(
		members.map(async (member) => {
			const profile = await overwatch.getProfile(
				member.player.battletag,
				member.player.overwatchProfileSlug
			);

			return { ...member, profile };
		})
	);

	return resolvedMembers;
}
