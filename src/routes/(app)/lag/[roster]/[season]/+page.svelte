<script lang="ts">
	import Button from '#lib/components/ui/Button.svelte';
	import MembersTable from '#lib/components/table/MembersTable.svelte';
	import PageHeader from '#lib/components/structure/PageHeader.svelte';
	import PageSection from '#lib/components/structure/PageSection.svelte';
	import Rank from '#lib/components/ui/Rank.svelte';
	import RosterLogo from '#lib/components/ui/RosterLogo.svelte';
	import Tabs from '#lib/components/ui/Tabs.svelte';
	import TeamSocial from '#lib/components/ui/TeamSocial.svelte';
	import { flattenGroup } from '#lib/util.ts';
	import MatchList from '#lib/components/match/MatchList.svelte';
	import Meta from '#lib/components/structure/Meta.svelte';
	import { MatchState, type TabItem } from '#lib/types.ts';
	import { averageLegacyRank, averageRank } from '#lib/rank.ts';
	import { isModerator } from '#lib/auth-role.js';
	import Field from '#lib/components/structure/Field.svelte';
	import Placement from '#lib/components/ui/Placement.svelte';
	import cdn from '#lib/cdn.js';

	let { data } = $props();

	const { roster, matches } = $derived(data);
	const { division, season } = $derived(flattenGroup(roster.group));
	const team = $derived(roster.team);

	let average = $derived(
		season.legacyRanks ? averageLegacyRank(roster.members) : averageRank(roster.members)
	);

	const playedMatches = $derived(
		matches.filter(
			(match) =>
				match.state === MatchState.PLAYED ||
				// don't show walkovers where one team is missing (byes)
				(match.state === MatchState.WALKOVER && match.rosterA && match.rosterB)
		)
	);
	const upcomingMatches = $derived(matches.filter((match) => match.state === MatchState.SCHEDULED));

	const rosterTabItems: TabItem<string>[] = $derived(
		team.rosters
			.toSorted((a, b) => {
				const seasonA = flattenGroup(a.group).season;
				const seasonB = flattenGroup(b.group).season;

				return seasonA.name.localeCompare(seasonB.name);
			})
			.map((roster) => {
				const { season } = flattenGroup(roster.group);

				return {
					label: season.name,
					value: roster.id,
					href: `/lag/${roster.slug}/${season.slug}`
				};
			})
	);

	const showPlacement = $derived(
		data.placement.worst === data.placement.best || (season.endedAt && season.endedAt < new Date())
	);
</script>

<Meta
	title={roster.name}
	description="Se medlemmar och senaste matcher för {roster.name}, {division.name} i {season.name}."
	ogImage={cdn.rosterLogoUrl(roster.id, { width: 630, height: 630 })}
	ogImageAlt="Logotyp för {roster.name}"
	ogImageWidth={630}
	ogImageHeight={630}
/>

<PageHeader class="flex flex-col items-center gap-6 sm:flex-row">
	<RosterLogo id={roster.id} size="2xl" />

	<div>
		<h1 class="font-display text-5xl font-extrabold sm:text-left sm:text-6xl">
			{roster.name}
		</h1>
		<div
			class="mt-1 text-center text-lg font-semibold text-gray-600 sm:text-left dark:text-gray-400"
		>
			{division.name}, {season.name}
		</div>
	</div>
</PageHeader>

<PageSection class="flex flex-col-reverse gap-10 sm:flex-row">
	<section class="shrink grow text-gray-700 dark:text-gray-300">
		{#if rosterTabItems.length > 1}
			<Tabs class="mb-6 grow" items={rosterTabItems} selected={roster.id} />
		{/if}

		<MembersTable members={roster.members} class="mb-12" />

		<MatchList
			title="Kommande matcher"
			matches={upcomingMatches}
			seasonSlug={season.slug}
			mainRosterId={roster.id}
			hideIfEmpty
			hideDivision
		/>

		<MatchList
			title="Spelade matcher"
			matches={playedMatches}
			seasonSlug={season.slug}
			mainRosterId={roster.id}
			hideIfEmpty
			hideDivision
			class="mt-6"
		/>
	</section>

	<section class="shrink-0 space-y-6 sm:w-56">
		<div class="flex flex-col items-start gap-2">
			<Button
				href="/stallningar/{season.slug}?div={division.slug}#{roster.slug}"
				label="Se ställningar"
				icon="ph:table"
				kind="secondary"
			/>

			{#if isModerator(data.user?.role)}
				<Button
					href="/admin/roster/{roster.id}"
					kind="secondary"
					label="Redigera lag"
					icon="ph:pencil-simple"
				/>
			{/if}
		</div>

		{#if showPlacement}
			<Field title="Placering">
				<Placement {...data.placement} />
			</Field>
		{/if}

		{#if average}
			<Field title="Genomsnittlig rank">
				<Rank rank={average} />
			</Field>
		{/if}

		{#if team.socials.length > 0}
			<Field title="Länkar">
				<div class="mt-1 flex items-center gap-3">
					{#each team.socials as { platform, url } (platform)}
						<TeamSocial class="text-3xl" {platform} href={url} />
					{/each}
				</div>
			</Field>
		{/if}
	</section>
</PageSection>
