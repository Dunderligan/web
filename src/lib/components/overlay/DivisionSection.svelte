<script lang="ts">
	import type { OverlayDivision } from '#lib/overlay/types.ts';
	import { MatchState } from '#lib/types.ts';
	import Icon from '../ui/Icon.svelte';

	type Props = {
		division: OverlayDivision;
	};

	let { division }: Props = $props();

	const allMatches = $derived(
		division.matches.filter((match) => match.state !== MatchState.CANCELLED)
	);
	const playedMatches = $derived(
		allMatches.filter((match) => match.state !== MatchState.SCHEDULED)
	);
</script>

<section class="absolute top-[212px] left-[1015px] w-[845px] font-bold">
	<h1 class="text-7xl uppercase">{division.name}</h1>

	<div class="mt-1 flex items-center gap-1 text-3xl text-overlay-accent">
		{@render stat('ph:user', `${division.totalPlayers} spelare`)}
		{@render stat(
			'ph:sword',
			`${playedMatches.length}/${allMatches.length} matcher spelade i grundserien`
		)}

		{#snippet stat(icon: string, text: string)}
			<Icon {icon} />
			<span class="mr-5 uppercase">{text}</span>
		{/snippet}
	</div>
</section>
