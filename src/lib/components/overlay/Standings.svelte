<script lang="ts">
	import type { OverlayDivision, OverlayRoster } from '#lib/overlay/types.ts';
	import type { ClassValue } from 'svelte/elements';
	import type { Table } from '#lib/server/standings.ts';
	import RosterLogo from '../ui/RosterLogo.svelte';
	import Match from '../match/Match.svelte';

	type Props = {
		class?: ClassValue;
		table: Table;
		rosterA: OverlayRoster;
		rosterB: OverlayRoster;
		division: OverlayDivision;
	};

	let { class: classProp, table, rosterA, rosterB, division }: Props = $props();

	const rostersById = $derived(new Map(division.rosters.map((roster) => [roster.id, roster])));
</script>

<div class={[classProp, 'relative h-270 text-white']}>
	<section
		class="absolute top-[198px] left-[70px] grid w-[845px] auto-rows-[58px] grid-cols-[58px_1fr_110px_125px_135px] gap-y-1.25 text-4xl font-bold *:flex *:items-center *:justify-center *:bg-overlay-fg"
	>
		<div class="text-3xl">#</div>
		<div class="justify-start! pl-2 text-3xl">Lag</div>
		<div class="text-3xl">Poäng</div>
		<div class="text-3xl">W/L/D</div>
		<div class="text-3xl">Matcher</div>

		{#each table.standings as { rosterId, score }, i (rosterId)}
			{@const roster = rostersById.get(rosterId)!}

			<div
				class={[
					'mr-1.25',
					(roster.id === rosterA.id || roster.id === rosterB.id) && 'bg-overlay-accent!'
				]}
			>
				{i + 1}
			</div>

			<div class="justify-start! px-2">
				<RosterLogo class="mr-2" id={roster.id} size="md" />
				<span>{roster.name}</span>
			</div>
			<div>{score.mapWins}</div>
			<div>{score.mapWins}/{score.mapLosses}/{score.mapDraws}</div>
			<div>{score.matchesPlayed}</div>
		{/each}
	</section>

	<section class="absolute top-[552px] left-[1005px] flex w-[845px] gap-1.25">
		{@render side(rosterA)}
		{@render side(rosterB)}

		{#snippet side(roster: OverlayRoster)}
			<div class="w-full space-y-1.25">
				{#each roster.matches.slice(0, 4) as match (match.id)}
					<div class="dark flex h-[110px] items-center justify-center bg-overlay-fg">
						<Match
							match={{ group: null, bracket: null, ...match }}
							mainRosterId={roster.id}
							size="xs"
							transparent
						/>
					</div>
				{/each}
			</div>
		{/snippet}
	</section>
</div>
