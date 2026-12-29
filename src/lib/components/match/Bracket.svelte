<script lang="ts" module>
	export type BracketStyle = 'neutral' | 'overlay';
</script>

<script lang="ts">
	import {
		buildBracketLayout,
		INFO_ROW_HEIGHT,
		LINE_WIDTH,
		MATCH_HEIGHT,
		MATCH_SLOT_HEIGHT,
		MATCH_WIDTH,
		orderEdgesForPainting
	} from '#lib/bracket/layout.ts';
	import type { BracketFormat, MatchWithSeeds } from '#lib/types.ts';
	import type { ClassValue } from 'svelte/elements';
	import BracketMatch from './BracketMatch.svelte';

	type Props = {
		class?: ClassValue;
		matches: MatchWithSeeds[];
		seasonSlug: string;
		format: BracketFormat;
		style?: BracketStyle;
	};

	let { class: classProp, matches, seasonSlug, format, style = 'neutral' }: Props = $props();

	let hoveredRosterId = $state<string | null>(null);

	const layout = $derived(buildBracketLayout(matches, format));
	const edges = $derived(orderEdgesForPainting(layout.edges, hoveredRosterId));

	const edgeClasses = $derived(
		{
			neutral: {
				default: 'stroke-gray-100 dark:stroke-gray-900',
				highlighted: 'stroke-gray-300 dark:stroke-gray-800'
			},
			overlay: {
				default: 'stroke-overlay-fg',
				highlighted: 'stroke-white'
			}
		}[style]
	);
</script>

<div
	class={[classProp, 'bracket relative']}
	style="width: {layout.width}px; height: {layout.height}px; --info-row-height: {INFO_ROW_HEIGHT}px; --line-width: {LINE_WIDTH}px; --slot-height: {MATCH_SLOT_HEIGHT}px; --match-width: {MATCH_WIDTH}px; --match-height: {MATCH_HEIGHT}px"
>
	<svg
		class="pointer-events-none absolute inset-0"
		width={layout.width}
		height={layout.height}
		aria-hidden="true"
	>
		{#each edges as { edge, highlighted } (edge.from.match.id + edge.to.match.id)}
			<path
				d={edge.path}
				class={[
					'fill-none stroke-[2px]',
					highlighted ? edgeClasses.highlighted : edgeClasses.default
				]}
			/>
		{/each}
	</svg>

	{#each layout.nodes as node (node.match.id)}
		{#if node.visible}
			<div class="absolute" style="left: {node.x}px; top: {node.y}px">
				<BracketMatch {seasonSlug} {style} match={node.match} bind:hoveredRosterId />
			</div>
		{/if}
	{/each}
</div>
