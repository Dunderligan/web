<script lang="ts">
	import type { ResolvedMatchWithContextSummary } from '#lib/types.ts';
	import MatchSkeleton from './MatchSkeleton.svelte';
	import MatchList from './MatchList.svelte';
	import type { ComponentProps } from 'svelte';

	type Props = Omit<ComponentProps<typeof MatchList>, 'matches' | 'title'> & {
		skeletonCount?: number;
		matches: Promise<ResolvedMatchWithContextSummary[]>;
	};

	let {
		skeletonCount = 3,
		class: classProp,
		matches: matchPromise,
		...matchListProps
	}: Props = $props();
</script>

{#await matchPromise}
	<div class={[classProp, 'max-w-2xl space-y-2']}>
		{#each Array.from({ length: skeletonCount })}
			<MatchSkeleton />
		{/each}
	</div>
{:then matches}
	<MatchList {...matchListProps} {matches} class={classProp} />
{/await}
