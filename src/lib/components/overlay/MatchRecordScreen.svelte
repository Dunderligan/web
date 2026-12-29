<script lang="ts">
	import type { OverlayDivision, OverlayRoster } from '#lib/overlay/types.ts';
	import type { Table } from '#lib/server/standings.ts';
	import Match from '../match/Match.svelte';
	import DivisionSection from './DivisionSection.svelte';
	import StandingsSection from './StandingsSection.svelte';

	type Props = {
		table: Table;
		rosterA: OverlayRoster;
		rosterB: OverlayRoster;
		division: OverlayDivision;
	};

	let { table, rosterA, rosterB, division }: Props = $props();

	const MAX_SHOWN_MATCHES = 4;
</script>

<StandingsSection {table} {rosterA} {rosterB} {division} />

<DivisionSection {division} />

<section class="absolute top-[550px] left-[1005px] flex w-[845px] gap-1.25">
	{@render side(rosterA)}
	{@render side(rosterB)}

	{#snippet side(roster: OverlayRoster)}
		<div class="w-full space-y-1.25">
			{#each roster.matches.slice(0, MAX_SHOWN_MATCHES) as match (match.id)}
				<div class="dark flex h-[110px] items-center justify-center bg-overlay-fg">
					<Match
						match={{ group: null, bracket: null, ...match }}
						mainRosterId={roster.id}
						transparent
						size="xs"
						class="scale-150"
					/>
				</div>
			{/each}
		</div>
	{/snippet}
</section>
