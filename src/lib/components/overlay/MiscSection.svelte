<script lang="ts">
	import type { OverlayRoster } from '#lib/overlay/types.ts';
	import type { ClassValue } from 'svelte/elements';
	import RosterLogo from '../ui/RosterLogo.svelte';
	import { matchRosterId, matchToLogical, matchWinner } from '#lib/match.ts';

	type Props = {
		rosterA: OverlayRoster;
		rosterB: OverlayRoster;
	};

	let { rosterA, rosterB }: Props = $props();

	function matchRecord(roster: OverlayRoster): string {
		let wins = 0;
		let losses = 0;

		for (const match of roster.matches) {
			const logical = matchToLogical(match);
			const winner = matchWinner(logical);
			if (winner === null) continue;

			if (matchRosterId(logical, winner) === roster.id) {
				wins++;
			} else {
				losses++;
			}
		}

		return `${wins}-${losses}`;
	}
</script>

<section class="absolute right-0 bottom-0 flex">
	{@render side(rosterA)}
	{@render side(rosterB, 'flex-row-reverse')}
</section>

{#snippet side(roster: OverlayRoster, classProp?: ClassValue)}
	<div class={[classProp, 'flex']}>
		<RosterLogo id={roster.id} size="2xl" class="row-span-2" />

		<div class="w-[300px]">
			<p class="h-1/2 text-3xl font-bold">
				{roster.name}
				<br />
				{matchRecord(roster)}
			</p>

			<div style:background-color={roster.color} class="h-1/2 bg-overlay-accent"></div>
		</div>
	</div>
{/snippet}
