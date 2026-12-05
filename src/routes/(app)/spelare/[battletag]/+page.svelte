<script lang="ts">
	import { goto } from '$app/navigation';
	import { page } from '$app/state';
	import { canEditUserPage } from '#lib/auth-role.js';
	import AwardCard from '#lib/components/ui/AwardCard.svelte';
	import Match from '#lib/components/match/Match.svelte';
	import Field from '#lib/components/structure/Field.svelte';
	import Meta from '#lib/components/structure/Meta.svelte';
	import PageHeader from '#lib/components/structure/PageHeader.svelte';
	import PageSection from '#lib/components/structure/PageSection.svelte';
	import Table from '#lib/components/table/Table.svelte';
	import Button from '#lib/components/ui/Button.svelte';
	import ChipToggle from '#lib/components/form/ChipToggle.svelte';
	import HeroPortrait from '#lib/components/ui/HeroPortrait.svelte';
	import Icon from '#lib/components/ui/Icon.svelte';
	import Notice from '#lib/components/ui/Notice.svelte';
	import OverwatchProfile from '#lib/components/ui/OverwatchProfile.svelte';
	import Placement from '#lib/components/ui/Placement.svelte';
	import Rank from '#lib/components/ui/Rank.svelte';
	import RoleIcon from '#lib/components/ui/RoleIcon.svelte';
	import RosterLogo from '#lib/components/ui/RosterLogo.svelte';
	import Subheading from '#lib/components/ui/Subheading.svelte';
	import TeamSocial from '#lib/components/ui/TeamSocial.svelte';
	import { claimPlayer } from '#lib/remote/player.remote.js';
	import {
		type Member,
		type Placement as PlacementType,
		type ResolvedMatchWithContextSummary,
		type RosterWithGroupSummary
	} from '#lib/types.js';
	import { compareNullable, flattenGroup, formatDateTime, isOrganizationRole } from '#lib/util.ts';
	import Link from '#lib/components/ui/Link.svelte';
	import { resolve } from '$app/paths';

	type MembershipRow = Pick<Member, 'role' | 'rank' | 'tier' | 'sr'> & {
		roster: RosterWithGroupSummary;
	};

	type AchievementRow = {
		roster: RosterWithGroupSummary;
		placement: PlacementType | null;
		finalMatch: ResolvedMatchWithContextSummary | null;
	};

	let { data } = $props();

	let claimLoading = $state(false);

	let showOrganisationRoles = $derived(page.url.searchParams.get('coachroller') === 'true');
	let showSpinoffSeasons = $derived(page.url.searchParams.get('spinoff') === 'true');

	const memberships = $derived(data.player.memberships);

	const hasOrganizationRoles = $derived(memberships.some((m) => isOrganizationRole(m.role)));
	const hasSpinoffSeasons = $derived(
		memberships.some((m) => flattenGroup(m.roster.group).season.spinoff)
	);

	const sortedAwards = $derived(
		data.player.awards.toSorted((a, b) => {
			const aSeason = a.division?.season ?? null;
			const bSeason = b.division?.season ?? null;

			// show awards without a season first, then sort by season start date
			return compareNullable(
				aSeason,
				bSeason,
				(a, b) => a.startedAt.getTime() - b.startedAt.getTime()
			);
		})
	);

	const sortedMemberships = $derived(
		memberships.toSorted((a, b) => {
			const aSeason = flattenGroup(a.roster.group).season;
			const bSeason = flattenGroup(b.roster.group).season;

			return bSeason.startedAt.getTime() - aSeason.startedAt.getTime();
		})
	);

	const filteredMemberships = $derived(
		sortedMemberships.filter(
			(m) =>
				(showOrganisationRoles || !isOrganizationRole(m.role)) &&
				(showSpinoffSeasons || !flattenGroup(m.roster.group).season.spinoff)
		)
	);

	const lastMembership = $derived(sortedMemberships.at(0));

	const name = $derived(data.player.battletag.split('#')[0]);
	const hasFullTag = $derived(data.player.battletag.includes('#'));

	const profile = $derived(data.profile.status === 'found' ? data.profile.profile : null);

	const canClaim = $derived(data.user?.battletag.split('#')[0].toLowerCase() == name.toLowerCase());

	const achievements = $derived(
		filteredMemberships
			.filter((membership) => membership.placement !== null)
			.sort((a, b) => a.placement!.best - b.placement!.best)
	);

	async function onClaimClicked() {
		claimLoading = true;

		try {
			const { id } = await claimPlayer({
				battletag: data.player.battletag
			});

			await goto(resolve(`admin/spelare/${id}`));
		} finally {
			claimLoading = false;
		}
	}
</script>

<Meta
	title={name}
	description={data.player.description ?? `Se information om spelaren ${name} i Dunderligan.`}
	ogImage={profile?.avatarUrl}
/>

<PageHeader>
	<OverwatchProfile {name} {profile} large hideLink />
</PageHeader>

<PageSection class="flex flex-col-reverse gap-10 md:flex-row">
	<section class="shrink grow">
		{#if !hasFullTag && canClaim}
			<Notice
				kind="info"
				class="mb-6"
				button={{
					label: 'Redigera',
					icon: 'ph:pencil-simple',
					kind: 'transparent',
					onclick: onClaimClicked,
					loading: claimLoading
				}}
			>
				Är detta din profil?
			</Notice>
		{/if}

		{#if data.player.description}
			<p class="mb-2 text-lg font-medium text-gray-600 dark:text-gray-400">
				{data.player.description}
			</p>
		{/if}

		{#if lastMembership}
			{@const roster = lastMembership.roster}
			{@const { season } = flattenGroup(roster.group)}

			<p class="mb-8 text-lg font-semibold">
				Spelade senast i
				<Link href="/lag/{roster.slug}/{season.slug}" colored>
					{roster.name}, {season.name}
				</Link>
			</p>
		{/if}

		{#if data.player.memberships.length === 0}
			<Notice kind="info">Inga rosters hittades för denna spelare.</Notice>
		{:else}
			<Subheading>Rosters</Subheading>

			<div class="mt-2 flex items-center gap-1">
				{#if hasSpinoffSeasons}
					<ChipToggle
						icon="ph:star"
						label="Andra turneringar"
						checked={showSpinoffSeasons}
						href="?spinoff={!showSpinoffSeasons}&coachroller={showOrganisationRoles}"
					/>
				{/if}
				{#if hasOrganizationRoles}
					<ChipToggle
						icon="ph:clipboard"
						label="Coachroller"
						checked={showOrganisationRoles}
						href="?spinoff={showSpinoffSeasons}&coachroller={!showOrganisationRoles}"
					/>
				{/if}
			</div>

			<Table
				class="mt-2"
				rows={filteredMemberships}
				key={(value) => value.roster.id}
				columns={[
					{ label: 'Lag', snippet: teamCell, class: 'gap-2 text-lg font-semibold' },
					{ label: 'Säsong', snippet: seasonCell },
					{ label: 'Roll', snippet: roleCell, center: true, class: 'gap-2 text-xl' },
					{ label: 'Rank', snippet: rankCell }
				]}
			/>

			{#snippet teamCell(membership: MembershipRow)}
				{@const { roster } = membership}
				{@const { season } = flattenGroup(roster.group)}
				{@const href = resolve(`lag/${roster.slug}/${season.slug}`)}
				<RosterLogo id={roster.id} size="md" {href} />
				<Link {href} class="hidden truncate sm:inline">{roster.name}</Link>
			{/snippet}

			{#snippet seasonCell(membership: MembershipRow)}
				{@const { roster } = membership}
				{@const { division, season } = flattenGroup(roster.group)}

				<Link href="/stallningar/{season.slug}?div={division.slug}">
					{division.name},<wbr />
					{season.name}
				</Link>
			{/snippet}

			{#snippet roleCell(membership: MembershipRow)}
				<RoleIcon role={membership.role} title={membership.role} />
			{/snippet}

			{#snippet rankCell(membership: MembershipRow)}
				{@const { rank, tier, sr } = membership}

				{#if rank && tier}
					<Rank rank={{ rank, tier }} collapse />
				{:else if sr}
					<Rank rank={{ sr }} collapse />
				{/if}
			{/snippet}
		{/if}

		{#if achievements.length > 0}
			<Subheading class="mt-10">Bedrifter</Subheading>

			<Table
				class="mt-4"
				rows={achievements}
				key={(value) => value.roster.id}
				columns={[
					{ label: 'Placering', snippet: placementCell },
					{ label: 'Säsong', snippet: achievementSeasonCell, class: 'text-base' },
					{ label: 'Resultat', snippet: resultCell, center: true }
				]}
			/>

			{#snippet placementCell(achievement: AchievementRow)}
				{#if achievement.placement}
					<Placement {...achievement.placement} />
				{/if}
			{/snippet}

			{#snippet achievementSeasonCell(achievement: AchievementRow)}
				{@const { roster, finalMatch } = achievement}
				{@const { season, division } = flattenGroup(roster.group)}
				{@const bracket = finalMatch?.bracket}

				<Link href="/stallningar/{season.slug}?div={division.slug}&visa=slutspel">
					{bracket?.name},<wbr />
					{season.name}
				</Link>
			{/snippet}

			{#snippet resultCell(achievement: AchievementRow)}
				{@const { roster, finalMatch } = achievement}
				{@const { season } = flattenGroup(roster.group)}

				{#if finalMatch}
					<Match match={finalMatch} seasonSlug={season.slug} mainRosterId={roster.id} size="xs" />
				{/if}
			{/snippet}
		{/if}

		{#if data.player.awards.length > 0}
			<Subheading class="mt-10">Utmärkelser</Subheading>

			<div class="mt-2 grid grid-cols-[repeat(auto-fill,minmax(4.5rem,1fr))] gap-2">
				{#each sortedAwards as { awardType, ...award } (award.id)}
					<AwardCard type={awardType} {award} />
				{/each}
			</div>
		{/if}

		<p class="mt-6 text-sm font-medium text-gray-500 dark:text-gray-400">
			{#if data.profile.status === 'found'}
				Overwatchprofil hämtades automatiskt från Battle.net.
			{:else if data.profile.status === 'error'}
				Kunde inte hämta Overwatchprofil: {data.profile.error}.
			{:else if data.profile.status === 'missing'}
				Ingen offentlig Overwatchprofil hittades för denna battletag.
			{:else if data.profile.status === 'ambiguous'}
				Flera Overwatchprofiler matchade denna battletag.
			{/if}
			Senast hämtad {formatDateTime(new Date(data.profile.date))}.
		</p>
	</section>

	<section class="shrink-0 space-y-6 md:w-44">
		<div class="space-y-2">
			{#if canEditUserPage(data.user, data.player.battletag)}
				<Button
					href="/admin/spelare/{data.player.id}"
					label="Redigera"
					icon="ph:pencil-simple"
					kind="secondary"
				/>
			{/if}

			{#if data.profile.status === 'found'}
				<Button
					href="https://overwatch.blizzard.com/en-us/career/{data.profile.profile.slug}"
					target="_blank"
					rel="noopener noreferrer"
					label="Blizzard.com"
					icon="ph:arrow-square-out"
					kind="secondary"
				/>
			{/if}
		</div>

		{#if data.player.pronouns}
			<Field title="Pronomen">
				{data.player.pronouns}
			</Field>
		{/if}

		{#if data.player.signatureHeroes.length > 0}
			<Field title="Signaturhjältar">
				<div class="mt-1 flex flex-wrap gap-1">
					{#each data.player.signatureHeroes as { hero } (hero.id)}
						<HeroPortrait {hero} size="sm" />
					{/each}
				</div>
			</Field>
		{/if}

		{#if data.player.aliases}
			<Field title="Känd som">
				<div class="flex items-center gap-2">
					<Icon icon="ph:star" />
					{data.player.battletag}
				</div>

				{#each data.player.aliases as alias (alias.id)}
					<div>
						{alias.name}
					</div>
				{/each}
			</Field>
		{/if}

		{#if data.player.socials.length > 0}
			<Field title="Länkar">
				<div class="mt-1 flex items-center gap-3">
					{#each data.player.socials as { platform, url } (platform)}
						<TeamSocial class="text-3xl" {platform} href={url} />
					{/each}
				</div>
			</Field>
		{/if}
	</section>
</PageSection>
