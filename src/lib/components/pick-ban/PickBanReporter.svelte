<script lang="ts">
	import { PickBanContext } from '#lib/state/pick-ban.svelte.ts';
	import type { ClassValue } from 'svelte/elements';
	import Subheading from '../ui/Subheading.svelte';
	import { matchRoster, matchSlots } from '#lib/match.ts';
	import RosterLogo from '../ui/RosterLogo.svelte';
	import Button from '../ui/Button.svelte';
	import {
		DecisionPoint,
		MapOutcome,
		RoomMapReportState,
		type HeroCatalogEntry
	} from '#lib/pick-ban/index.ts';
	import { bannedHeroId, decisionAt, slotToOutcome } from '#lib/pick-ban/util.ts';
	import Waiting from './Waiting.svelte';
	import { page } from '$app/state';
	import { isAdmin } from '#lib/auth-role.ts';
	import MapImage from '../ui/MapImage.svelte';
	import GamemodeBadge from '../ui/GamemodeBadge.svelte';
	import BannedHero from './BannedHero.svelte';

	type Props = {
		class?: ClassValue;
	};

	let { class: classProp }: Props = $props();

	let overriddenMapLength = $state(false);

	const context = PickBanContext.get();

	const MAP_LENGTH_THRESHOLD = 1000 * 60 * 3; // 3 minutes

	const decisionsCompletedAt = $derived(context.currentMap?.decisionsCompletedAt);
	const timeSinceMapStart = $derived(
		context.now.getTime() - (decisionsCompletedAt?.getTime() ?? 0)
	);

	const reportState = $derived(context.currentMap?.reportState);
	const teamHasSubmitted = $derived(
		context.currentMap?.reports.some((report) => report.slot === context.userSlot)
	);

	const userIsAdmin = $derived(isAdmin(page.data.user?.role));

	const pickedMap = $derived.by(() => {
		const mapId = context.currentMap?.mapId;
		if (!mapId) return null;
		return context.catalog.maps.find((map) => map.id === mapId) ?? null;
	});

	const pickedMapGamemode = $derived.by(() => {
		if (!pickedMap) return null;
		return context.gamemodes.find((gamemode) => gamemode.id === pickedMap.gamemodeId) ?? null;
	});

	const bannedHeroes = $derived.by(() => {
		const map = context.currentMap;
		if (!map) return [];

		return [DecisionPoint.FIRST_BAN, DecisionPoint.SECOND_BAN]
			.map((point) => bannedHeroId(decisionAt(map, point)))
			.map((heroId) => (heroId ? context.catalog.heroes.find((hero) => hero.id === heroId) : null))
			.filter((hero): hero is HeroCatalogEntry => hero !== null && hero !== undefined);
	});
</script>

{#snippet description(text: string)}
	<p class="mt-2 text-lg font-medium">
		{text}
	</p>
{/snippet}

<div class={[classProp, 'w-full max-w-md']}>
	{#if reportState === RoomMapReportState.PENDING}
		{#if !overriddenMapLength && timeSinceMapStart < MAP_LENGTH_THRESHOLD}
			<Subheading>Dags att spela!</Subheading>

			{#if context.userIsCaptain}
				{@render description('Kom tillbaka hit efter kartan för att rapportera resultatet.')}
			{/if}

			{@render mapSummary()}

			{#if userIsAdmin || context.userIsCaptain}
				<Button
					class="mt-8"
					kind="secondary"
					icon="ph:check-square-offset"
					label="Redan klara?"
					onclick={() => (overriddenMapLength = true)}
				/>
			{/if}
		{:else if context.userIsParticipant && teamHasSubmitted}
			<Waiting text="Väntar på att motståndarlaget ska rapportera sitt resultat..." />
		{:else if userIsAdmin}
			<Subheading>Fastställ resultat</Subheading>

			{@render resultsPicker((outcome: MapOutcome) => context.resolveResult(outcome))}

			<p class="mt-4 text-sm font-medium">
				Som en administratör kan du fastställa resultatet direkt.
			</p>
		{:else if context.userIsCaptain}
			<Subheading>Rapportera resultat</Subheading>

			{@render resultsPicker((outcome: MapOutcome) => context.submitReport(outcome))}
		{:else}
			<Waiting text="Väntar på att lagen ska rapportera resultat..." />
		{/if}
	{:else if reportState === RoomMapReportState.AGREED}
		<Subheading>Resultat rapporterat</Subheading>

		{@render description('Resultatet har rapporterats och godkänts av båda lagen.')}
	{:else if reportState === RoomMapReportState.DISPUTED}
		{#if userIsAdmin}
			<Subheading>Resultatet har rapporterats annorlunda</Subheading>

			<p class="mt-2 text-lg font-medium">
				De två lagen har rapporterat olika resultat.
				<br />
				Som en administratör kan du fastställa resultatet nedan.
			</p>

			{@render resultsPicker((outcome: MapOutcome) => context.resolveResult(outcome))}
		{:else}
			<Waiting
				text="Lagen har rapporterat olika resultat. En administratör krävs för att fastställa resultatet."
			/>
		{/if}
	{:else if reportState === RoomMapReportState.RESOLVED}
		<Subheading>Resultatet har fastställts</Subheading>

		{@render description('Resultatet har fastställts av en administratör.')}
	{/if}
</div>

{#snippet resultsPicker(onSubmit: (outcome: MapOutcome) => void)}
	<div class={[classProp, 'mt-4 flex w-full max-w-md flex-col gap-1 overflow-hidden']}>
		{#each matchSlots() as slot (slot)}
			{@const roster = matchRoster(context.match, slot)}

			{#if roster}
				<Button
					class="justify-start text-lg"
					kind="secondary"
					onclick={() => onSubmit(slotToOutcome(slot))}
				>
					<RosterLogo id={roster.id} size="md" />
					<span class="font-semibold">
						Vinst till {roster.name}
					</span>
				</Button>
			{/if}
		{/each}

		<Button
			kind="tertiary"
			icon="ph:handshake"
			label="Oavgjort"
			onclick={() => onSubmit(MapOutcome.DRAW)}
		/>
	</div>
{/snippet}

{#snippet mapSummary()}
	<div class="mt-3 flex flex-wrap items-center justify-center gap-4">
		{#if pickedMap}
			<div>
				<span class="mb-1">Karta</span>

				<div class="relative">
					<MapImage map={pickedMap} class="h-20 rounded-md object-cover" />

					{#if pickedMapGamemode}
						<GamemodeBadge gamemode={pickedMapGamemode} class="absolute -right-1 -bottom-1" />
					{/if}
				</div>
			</div>
		{/if}

		<div>
			<span class="mb-1">Bans</span>

			<div class="flex flex-wrap gap-2">
				{#each bannedHeroes as hero (hero.id)}
					<BannedHero {hero} />
				{/each}
			</div>
		</div>
	</div>
{/snippet}
