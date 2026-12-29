<script lang="ts">
	import type { OverlayDivision, OverlayRoster } from '#lib/overlay/types.ts';
	import type { Table } from '#lib/server/standings.ts';
	import StandingsSection from './StandingsSection.svelte';
	import { averageLegacyRank, averageRank } from '#lib/rank.ts';
	import Rank from '../ui/Rank.svelte';
	import Placement from '../ui/Placement.svelte';
	import DivisionSection from './DivisionSection.svelte';

	type Props = {
		table: Table;
		rosterA: OverlayRoster;
		rosterB: OverlayRoster;
		division: OverlayDivision;
	};

	let { table, rosterA, rosterB, division }: Props = $props();
</script>

<StandingsSection {table} {rosterA} {rosterB} {division} />

<DivisionSection {division} />

<section
	class="absolute top-[635px] left-[1005px] grid w-[845px] grid-flow-col grid-cols-3 grid-rows-4 gap-1.25 text-4xl font-bold *:flex *:h-[90px] *:items-center *:justify-center *:bg-overlay-fg"
>
	{@render side(rosterA)}

	<div class="bg-overlay-accent! uppercase">Rank</div>
	<div class="bg-overlay-accent! uppercase">Placeringar</div>
	<div class="bg-overlay-accent! uppercase">Säsonger</div>
	<div class="bg-overlay-accent! uppercase">Seed</div>

	{@render side(rosterB)}

	{#snippet side(roster: OverlayRoster)}
		{@const average = division.season.legacyRanks
			? averageLegacyRank(roster.members)
			: averageRank(roster.members)}

		<div class="text-3xl">
			{#if average}
				<Rank rank={average} mode="full" class="w-14!" />
			{:else}
				—
			{/if}
		</div>

		<div class="dark gap-2">
			{#each roster.placements as placement, i (placement.finalMatch?.id ?? i)}
				<Placement {...placement} />
			{:else}
				—
			{/each}
		</div>

		<div>
			{roster.playedIn
				.map((season) => `S${season.name.split(' ').at(-1)}`)
				.sort((a, b) => a.localeCompare(b))
				.join(', ')}
		</div>

		<div>
			{#if roster.initialSeed}
				#{roster.initialSeed}
			{:else}
				—
			{/if}
		</div>
	{/snippet}
</section>
