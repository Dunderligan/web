<script lang="ts">
	import { MatchState, MatchSlot, type MatchWithSeeds } from '#lib/types.ts';
	import RosterLogo from '../ui/RosterLogo.svelte';
	import {
		matchRoster,
		isWinner,
		matchScore,
		matchNote,
		hasMatchScore,
		matchToLogical
	} from '#lib/match.ts';
	import MatchInfoRow from './MatchInfoRow.svelte';
	import MatchActions from './MatchActions.svelte';
	import Note from '../ui/Note.svelte';
	import { resolve } from '$app/paths';
	import type { BracketStyle } from './Bracket.svelte';

	type Props = {
		match: MatchWithSeeds;
		seasonSlug: string;
		hoveredRosterId?: string | null;
		style?: BracketStyle;
	};

	let { match, seasonSlug, hoveredRosterId = $bindable(null), style = 'neutral' }: Props = $props();

	const logicalMatch = $derived(matchToLogical(match));
	const showScore = $derived(hasMatchScore(logicalMatch));

	const colorClasses = $derived(
		{
			neutral: {
				default: 'bg-gray-100 dark:bg-gray-900/80',
				winner: 'bg-gray-200/80 dark:bg-gray-900'
			},
			overlay: {
				default: 'bg-overlay-fg/70',
				winner: 'bg-overlay-fg'
			}
		}[style]
	);
</script>

<div class="match relative h-(--match-height) w-(--match-width) rounded-lg">
	<MatchInfoRow
		class={[colorClasses.default, 'h-(--info-row-height) rounded-t-lg pr-6 pl-2']}
		{match}
	/>

	{#if style !== 'overlay'}
		<MatchActions {match} class="absolute top-0 right-0.5" kind="tiny" />
	{/if}

	{@render teamSlot(MatchSlot.A)}

	<div class="h-(--line-width) w-full bg-gray-200 dark:bg-gray-800"></div>

	{@render teamSlot(MatchSlot.B, 'rounded-b-lg')}
</div>

{#snippet teamSlot(slot: MatchSlot, classProp?: string)}
	{@const roster = matchRoster(match, slot)}
	{@const winner = isWinner(logicalMatch, slot)}
	{@const score = matchScore(logicalMatch, slot)}
	{@const note = matchNote(match, slot)}

	<div
		role="button"
		tabindex={0}
		onfocus={() => (hoveredRosterId = roster?.id ?? null)}
		onblur={() => (hoveredRosterId = null)}
		onmouseenter={() => (hoveredRosterId = roster?.id ?? null)}
		onmouseleave={() => (hoveredRosterId = null)}
		class={[
			classProp,
			winner ? colorClasses.winner : colorClasses.default,
			hoveredRosterId === roster?.id && 'bg-gray-300! dark:bg-gray-800!',
			'relative flex h-(--slot-height) cursor-default items-center pr-4 text-base font-medium text-gray-600 dark:text-gray-400'
		]}
	>
		{#if roster}
			{@const href = resolve(`lag/${roster.slug}/${seasonSlug}`)}

			<div
				class={[
					'border-gray-300/20 dark:border-gray-700/20',
					'absolute right-0 bottom-0 border-t-28 border-r-28 border-t-transparent!'
				]}
			></div>

			<div class="absolute right-1 bottom-1 z-10 text-xs leading-none font-semibold">
				{roster.seed}
			</div>

			<div
				class={[
					showScore ? 'text-2xl font-extrabold' : 'text-lg',
					winner ? 'text-accent-600 dark:text-accent-500' : 'text-gray-500 dark:text-gray-400',
					'flex h-full w-8 shrink-0 items-center justify-center text-center'
				]}
			>
				{showScore ? score.toString() : '-'}
			</div>

			<RosterLogo id={roster.id} {href} size="sm" class="mr-1" />
			<a
				{href}
				class={[
					winner
						? 'font-semibold text-gray-800 dark:text-gray-200'
						: 'font-medium text-gray-700 dark:text-gray-300',
					'mr-auto truncate hover:underline'
				]}
			>
				{roster.name}
			</a>

			{#if note}
				<Note content={note} class="ml-auto" />
			{/if}
		{:else}
			<div class="grow text-center font-medium">
				{match.state === MatchState.PLAYED ? '---' : 'TBD'}
			</div>
		{/if}
	</div>
{/snippet}
