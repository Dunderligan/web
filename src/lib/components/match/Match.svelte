<script lang="ts">
	import {
		matchWinner,
		matchRoster,
		isWinner,
		flipSlot,
		matchScore,
		matchNote,
		matchToLogical
	} from '#lib/match.ts';
	import { MatchSlot, MatchState, type MatchWithContextSummary } from '#lib/types.ts';
	import Icon from '../ui/Icon.svelte';
	import RosterLogo from '../ui/RosterLogo.svelte';
	import MatchInfoRow from './MatchInfoRow.svelte';
	import MatchNote from '../ui/Note.svelte';
	import MatchActions from './MatchActions.svelte';
	import { shortenTeamName } from '#lib/util.ts';
	import { resolve } from '$app/paths';
	import Button from '../ui/Button.svelte';
	import { PreferencesState } from '#lib/state/preferences.svelte.ts';
	import type { ClassValue } from 'svelte/elements';

	type Props = {
		match: MatchWithContextSummary;
		seasonSlug?: string;
		mainRosterId?: string;
		hideDivision?: boolean;
		size?: 'md' | 'sm' | 'xs';
		transparent?: boolean;
		class?: ClassValue;
	};

	let {
		match,
		seasonSlug: seasonSlugProp,
		mainRosterId,
		hideDivision = false,
		size = 'md',
		transparent = false,
		class: classProp
	}: Props = $props();

	const prefs = PreferencesState.get();

	const logicalMatch = $derived(matchToLogical(match));
	const winner = $derived(matchWinner(logicalMatch));

	// always show main roster on the left
	const flipped = $derived(mainRosterId === match.rosterB?.id);
	const leftSlot = $derived(flipped ? MatchSlot.B : MatchSlot.A);
	const rightSlot = $derived(flipSlot(leftSlot));

	const division = $derived(match.group?.division ?? match.bracket?.division ?? null);
	const seasonSlug = $derived(seasonSlugProp ?? division?.season.slug);

	const SPOILER_MODE_DURATION = 1000 * 60 * 60 * 24 * 14; // 14 days

	let spoiler = $derived.by(() => {
		if (!prefs.spoilerMode) return false;
		if (!match.playedAt) return false;

		const timeSince = Date.now() - new Date(match.playedAt).getTime();
		return timeSince < SPOILER_MODE_DURATION;
	});

	const shownState = $derived.by(() => {
		if (match.state === MatchState.SCHEDULED) return 'scheduled';
		if (match.state === MatchState.CANCELLED) return 'cancelled';
		if (spoiler) return 'spoiler';
		return 'score';
	});
</script>

<div
	class={[
		classProp,
		size === 'xs' ? 'py-2.5 pr-10 pl-6' : 'px-6 py-3',
		!transparent && 'bg-gray-100 dark:bg-gray-900',
		'relative shrink-0 rounded-lg'
	]}
>
	{#if size !== 'xs'}
		<MatchActions {match} class="absolute top-1.5 right-1.5" />

		<MatchInfoRow
			{match}
			{hideDivision}
			group={match.group}
			bracket={match.bracket}
			class="pb-0"
			short={size === 'sm'}
			center
		/>
	{/if}

	<div class="flex flex-col gap-2 sm:grid sm:grid-cols-[1fr_auto_1fr] sm:items-stretch">
		{@render teamSlot({ slot: leftSlot, class: 'flex-row sm:flex-row-reverse', showSpoiler: true })}

		<div
			class={[
				size === 'md' && 'w-16 gap-2',
				size === 'sm' && 'w-10 gap-2',
				size === 'xs' && 'w-14 gap-1.5',
				'hidden items-center justify-center text-3xl text-gray-600 sm:flex dark:text-gray-400'
			]}
		>
			{#if shownState === 'scheduled'}
				<span class="text-3xl font-semibold">/</span>
			{:else if shownState === 'cancelled'}
				<span class="text-3xl font-semibold">x - x</span>
			{:else if shownState === 'spoiler'}
				{@render spoilerButton({ class: 'h-full' })}
			{:else}
				<span class={[winner === leftSlot && 'text-accent-600 dark:text-accent-500', 'font-bold']}
					>{matchScore(logicalMatch, leftSlot)}
				</span>

				<span class="font-bold">-</span>

				<span class={[winner === rightSlot && 'text-accent-600 dark:text-accent-500', 'font-bold']}
					>{matchScore(logicalMatch, rightSlot)}</span
				>
			{/if}
		</div>

		{@render teamSlot({ slot: rightSlot })}
	</div>
</div>

{#snippet teamSlot({
	slot,
	class: classProp,
	showSpoiler
}: {
	slot: MatchSlot;
	class?: ClassValue;
	showSpoiler?: boolean;
})}
	{@const roster = matchRoster(match, slot)}
	{@const won = roster && isWinner(logicalMatch, slot)}
	{@const note = matchNote(match, slot)}

	<div
		class={[classProp, 'flex items-center gap-2 overflow-hidden text-gray-700 dark:text-gray-300']}
	>
		{#if roster}
			{@const href = resolve(`lag/${roster.slug}/${seasonSlug}`)}

			<RosterLogo {href} id={roster.id} size={size === 'xs' ? 'sm' : 'md'} />

			<a
				{href}
				class={[size === 'sm' ? 'shrink-0' : 'truncate', 'text-lg font-semibold hover:underline']}
			>
				{size === 'md' ? roster.name : shortenTeamName(roster.name)}
			</a>
		{:else}
			<Icon icon="ph:minus-circle" class="shrink-0 text-3xl text-gray-600 dark:text-gray-400" />

			<div class="text-lg font-semibold text-gray-600 dark:text-gray-400">TBD</div>
		{/if}

		{#if note && size === 'md'}
			<MatchNote content={note} />
		{/if}

		{#if won && !spoiler && size === 'md'}
			<Icon icon="ph:crown-simple-fill" class="text-xl text-accent-600" title="Vinnare" />
		{/if}

		{#if shownState === 'spoiler' && showSpoiler}
			{@render spoilerButton({ class: 'ml-auto sm:hidden!' })}
		{:else if shownState === 'score'}
			<div
				class={[
					won ? 'text-accent-600' : 'text-gray-500',
					'ml-auto text-3xl font-extrabold sm:hidden'
				]}
			>
				{matchScore(logicalMatch, slot)}
			</div>
		{/if}
	</div>
{/snippet}

{#snippet spoilerButton({ class: classProp }: { class?: ClassValue } = {})}
	<Button
		icon="ph:eye-slash-fill"
		onclick={() => (spoiler = false)}
		class={[classProp, 'px-6 text-lg']}
		kind="secondary"
	/>
{/snippet}
