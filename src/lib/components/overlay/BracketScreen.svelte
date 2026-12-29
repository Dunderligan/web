<script lang="ts">
	import type { BracketFormat, MatchWithSeeds } from '#lib/types.ts';
	import Bracket from '../match/Bracket.svelte';
	import type { OverlayDivision } from '#lib/overlay/types.ts';

	type Props = {
		matches: MatchWithSeeds[];
		format: BracketFormat;
		division: OverlayDivision;
	};

	let { matches, format, division }: Props = $props();
</script>

<div class="absolute top-[200px] left-[100px]">
	<Bracket
		{matches}
		{format}
		seasonSlug={division.season.slug}
		class="dark origin-top-left scale-160"
		style="overlay"
	/>
</div>
