<script lang="ts">
	import { page } from '$app/state';
	import Button from '#lib/components/ui/Button.svelte';
	import PageHeader from '#lib/components/structure/PageHeader.svelte';
	import PageSection from '#lib/components/structure/PageSection.svelte';
	import StandingsTable from '#lib/components/table/StandingsTable.svelte';
	import Tabs from '#lib/components/ui/Tabs.svelte';
	import { getSeasonState, formatDate } from '#lib/util.ts';
	import Bracket from '#lib/components/match/Bracket.svelte';
	import Subheading from '#lib/components/ui/Subheading.svelte';
	import type {
		Match,
		TabItem,
		MatchWithSeedsAndContextSummary,
		MatchRosterWithSeed,
		MatchRoster,
		Roster,
		UnresolvedMatch,
		MatchWithContextSummary
	} from '#lib/types.ts';
	import SeasonStateChip from '#lib/components/ui/SeasonStateChip.svelte';
	import MatchList from '#lib/components/match/MatchList.svelte';
	import { goto } from '$app/navigation';
	import Meta from '#lib/components/structure/Meta.svelte';
	import { isModerator } from '#lib/auth-role.js';
	import Chip from '#lib/components/ui/Chip.svelte';
	import { resolve } from '$app/paths';
	import Checkbox from '#lib/components/form/Checkbox.svelte';
	import BracketContainer from '#lib/components/match/BracketContainer.svelte';
	import Label from '#lib/components/form/Label.svelte';
	import TiebreakerDialog from '#lib/components/ui/TiebreakerDialog.svelte';

	let { data } = $props();

	let { season, divisions } = $derived(data);

	let showInitialSeeds = $state(false);
	let tiebreakerDialogOpen = $state(false);

	const seasonState = $derived(getSeasonState(season));

	let division = $derived.by(() => {
		const param = page.url.searchParams.get('div');

		return param ? (divisions.find((div) => div.slug === param) ?? divisions[0]) : divisions[0];
	});

	const hasGroupStage = $derived(division.rosters.length > 0);
	const hasPlayoffs = $derived(division.brackets.length > 0);

	const anyInitialSeeds = $derived(division.rosters.some((roster) => roster.initialSeed !== null));

	const tabItems: TabItem<string>[] = $derived([
		{
			icon: 'ph:table',
			label: 'Gruppspel',
			value: 'group',
			href: `/stallningar/${season.slug}?div=${division.slug}&visa=gruppspel`,
			disabled: !hasGroupStage,
			title: !hasGroupStage ? 'Denna division har inget gruppspel' : undefined
		},
		{
			icon: 'ph:trophy',
			label: 'Slutspel',
			value: 'bracket',
			href: `/stallningar/${season.slug}?div=${division.slug}&visa=slutspel`,
			disabled: !hasPlayoffs,
			title: !hasPlayoffs ? 'Denna division har inget slutspel' : undefined
		}
	]);

	$effect(() => {
		// prevent invalid modes
		if (!hasGroupStage && !hasPlayoffs) {
			return;
		}

		if (mode === 'group' && !hasGroupStage) {
			goto(resolve(`stallningar/${season.slug}?div=${division.slug}&visa=slutspel`), {
				replace: true
			});
		} else if (mode === 'bracket' && !hasPlayoffs) {
			goto(resolve(`stallningar/${season.slug}?div=${division.slug}&visa=gruppspel`), {
				replace: true
			});
		}
	});

	type Mode = 'group' | 'bracket';

	let mode: Mode = $derived.by(() => {
		const param = page.url.searchParams.get('visa');

		switch (param) {
			case 'gruppspel':
				return 'group';
			case 'slutspel':
				return 'bracket';
			default:
				return 'group';
		}
	});

	const displayMode = $derived.by(() => {
		switch (mode) {
			case 'group':
				return 'Gruppspel';
			case 'bracket':
				return 'Slutspel';
		}
	});

	function formatDateWithoutYear(date: Date) {
		return date.toLocaleDateString('sv-SE', {
			month: 'long',
			day: 'numeric'
		});
	}

	function resolveRoster(rosterId: string | null): Roster | null {
		if (!rosterId) return null;
		return division.rosters.find((roster) => roster.id === rosterId) ?? null;
	}

	function resolveMatch(match: UnresolvedMatch): MatchWithContextSummary {
		const rosterA = resolveRoster(match.rosterAId);
		const rosterB = resolveRoster(match.rosterBId);

		return {
			...match,
			rosterA,
			rosterB,
			bracket: null,
			group: null
		};
	}

	function findRosterSeed(rosterId: string): number | null {
		for (const division of divisions) {
			for (const table of division.tables) {
				for (let i = 0; i < table.standings.length; i++) {
					if (table.standings[i].rosterId === rosterId) {
						return i + 1;
					}
				}
			}
		}

		return null;
	}

	function populateRosterWithSeed(roster: MatchRoster | null): MatchRosterWithSeed | null {
		if (!roster) return null;
		const seed = findRosterSeed(roster.id);
		if (seed === null) return null;
		return {
			...roster,
			seed
		};
	}

	function populateMatchWithSeeds(match: Match): MatchWithSeedsAndContextSummary {
		return {
			...match,
			rosterA: populateRosterWithSeed(match.rosterA),
			rosterB: populateRosterWithSeed(match.rosterB),
			bracket: null,
			group: null
		};
	}
</script>

<Meta
	title="{displayMode} - {division.name} - {season.name}"
	description="Se tabellen och resultaten för {division.name} i {season.name} av Dunderligan."
/>

<PageHeader>
	<h1 class="mb-3 text-center text-6xl font-extrabold sm:text-left sm:text-7xl">
		{season.name}
	</h1>

	<div
		class="flex flex-row flex-wrap items-center justify-center gap-2 text-center sm:flex-row sm:items-center sm:justify-start"
	>
		{#if season.spinoff}
			<Chip color="accent" icon="ph:star" label="Spinoff" />
		{/if}

		<SeasonStateChip state={seasonState} />

		<div class="font-medium text-gray-600 dark:text-gray-400">
			{#if seasonState === 'upcoming'}
				Startar {formatDateWithoutYear(season.startedAt)}
				{season.startedAt.getFullYear()}
			{:else if seasonState === 'ongoing'}
				<span>Inleddes {formatDateWithoutYear(season.startedAt)}</span>
				{#if season.endedAt}
					<span>och avslutas {formatDateWithoutYear(season.endedAt)}</span>
				{/if}
			{:else if season.startedAt.getDate() === season.endedAt!.getDate()}
				Pågick under {formatDate(season.startedAt)}
			{:else}
				Pågick mellan {formatDateWithoutYear(season.startedAt)}
				{#if season.endedAt!.getFullYear() !== season.startedAt!.getFullYear()}
					{season.startedAt.getFullYear()}
				{/if}
				och {formatDateWithoutYear(season.endedAt!)}
				{season.endedAt!.getFullYear()}
			{/if}
		</div>
	</div>
</PageHeader>

<PageSection>
	<div class="mb-4 max-w-2xl space-y-1">
		{#if divisions.length > 1}
			<Tabs
				selected={division.id}
				items={divisions.map((division) => ({
					label: division.name,
					value: division.id,
					href: `/stallningar/${season.slug}?div=${division.slug}&visa=${mode === 'group' ? 'gruppspel' : 'slutspel'}`
				}))}
			/>
		{/if}

		<Tabs fillIcons selected={mode} items={tabItems} />
	</div>

	{#if mode === 'group'}
		<div class="grid grid-cols-1 gap-4 md:grid-cols-[auto_1fr]">
			<section>
				{#each division.tables as table (table.id)}
					{@const resolvedStandings = table.standings.map(({ rosterId, score }) => ({
						roster: division.rosters.find((roster) => roster.id === rosterId)!,
						score
					}))}

					{#if table.title}
						<Subheading class="mt-6 mb-4 flex justify-between">
							{table.title}
						</Subheading>
					{/if}

					<StandingsTable
						standings={resolvedStandings}
						playoffLine={division.playoffLine}
						seasonSlug={season.slug}
						{showInitialSeeds}
					/>

					{#if isModerator(data.user?.role)}
						<Button
							label="Redigera"
							icon="ph:pencil-simple"
							kind="secondary"
							class="mt-4 max-w-max"
							href={table.adminUrl}
						/>
					{/if}
				{/each}
			</section>

			<section class="space-y-2 md:pt-10">
				<Button
					icon="ph:info"
					label="Tiebreakers"
					kind="secondary"
					onclick={() => (tiebreakerDialogOpen = true)}
				/>

				{#if anyInitialSeeds}
					<Label label="Visa startseeds" flipped>
						<Checkbox bind:checked={showInitialSeeds} />
					</Label>
				{/if}
			</section>
		</div>

		<MatchList
			title="Kommande matcher"
			seasonSlug={season.slug}
			class="mt-12"
			hideIfEmpty
			matches={division.upcomingMatches.map(resolveMatch)}
			matchArchiveParams="divisionId={division.id}&state=scheduled&isBracket=false"
		/>

		{#if division.latestMatches.length > 0}
			<MatchList
				title="Senaste matcherna"
				seasonSlug={season.slug}
				class="mt-8"
				matches={division.latestMatches.map(resolveMatch)}
				matchArchiveParams="divisionId={division.id}&state=played&state=walkover&isBracket=false"
			/>
		{/if}
	{:else}
		{#each division.brackets as bracket (bracket.id)}
			<BracketContainer class="mx-4 mt-4">
				{#if division.brackets.length > 1 || bracket.name !== division.name}
					<Subheading class="mb-4">{bracket.name}</Subheading>
				{/if}

				<Bracket
					seasonSlug={season.slug}
					matches={bracket.matches.map(populateMatchWithSeeds)}
					format={bracket.format}
				/>

				{#if isModerator(data.user?.role)}
					<Button
						label="Redigera"
						icon="ph:pencil-simple"
						kind="secondary"
						class="mt-4 max-w-max"
						href="/admin/bracket/{bracket.id}"
					/>
				{/if}
			</BracketContainer>
		{/each}
	{/if}
</PageSection>

<TiebreakerDialog bind:open={tiebreakerDialogOpen} legacy={season.legacySeeding} />
