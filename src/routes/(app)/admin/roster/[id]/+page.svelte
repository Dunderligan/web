<script lang="ts">
	import { goto, refreshAll } from '$app/navigation';
	import { resolve } from '$app/paths';
	import AdminCard from '#lib/components/admin/AdminCard.svelte';
	import AdminEmptyNotice from '#lib/components/admin/AdminEmptyNotice.svelte';
	import AdminLink from '#lib/components/admin/AdminLink.svelte';
	import Breadcrumbs from '#lib/components/admin/Breadcrumbs.svelte';
	import Button from '#lib/components/ui/Button.svelte';
	import InputField from '#lib/components/form/InputField.svelte';
	import ColorField from '#lib/components/form/ColorField.svelte';
	import Label from '#lib/components/form/Label.svelte';
	import RosterLogoUpload from '#lib/components/admin/RosterLogoUpload.svelte';
	import SaveToast from '#lib/components/admin/SaveToast.svelte';
	import { ConfirmContext } from '#lib/state/confirm.svelte.ts';
	import { SaveContext } from '#lib/state/save.svelte.ts';
	import { flattenGroup, formatDateTime } from '#lib/util.ts';
	import TeamSelect from '#lib/components/admin/TeamSelect.svelte';
	import { deleteRoster, editRoster, mergeTeams, moveRoster } from '#lib/remote/roster.remote.ts';
	import EditableMembersTable from '#lib/components/table/EditableMembersTable.svelte';
	import Notice from '#lib/components/ui/Notice.svelte';
	import Checkbox from '#lib/components/form/Checkbox.svelte';
	import { AuthRole, checkPermission } from '#lib/auth-role.js';
	import AdminSocials from '#lib/components/admin/AdminSocials.svelte';
	import CreateDialog from '#lib/components/admin/CreateDialog.svelte';
	import GroupSelect from '#lib/components/form/GroupSelect.svelte';
	import Table from '#lib/components/table/Table.svelte';
	import Icon from '#lib/components/ui/Icon.svelte';
	import { deleteCheckin } from '#lib/remote/checkin.remote.js';

	type CheckinMember = {
		player: { id: string; battletag: string };
	};

	let { data } = $props();

	// svelte-ignore state_referenced_locally
	let roster = $state(data.roster);
	// svelte-ignore state_referenced_locally
	let team = $state(data.team);

	$effect(() => {
		roster = data.roster;
		team = data.team;
	});

	let { group, division, season } = $derived(flattenGroup(roster.group));

	SaveContext.set(new SaveContext({ save, href: () => `/lag/${roster.slug}/${season.slug}` }));

	let confirm = ConfirmContext.get();
	let saveCtx = SaveContext.get();

	let linkTeamOpen = $state(false);
	let linkTeamId: string | undefined = $state();

	let changeGroupOpen = $state(false);
	let changeGroupTo = $derived(group.id);

	let uploadedLogo = $state(false);

	const isAdmin = $derived(checkPermission(data.user?.role, AuthRole.ADMIN));

	async function save() {
		await editRoster({
			id: roster.id,
			teamId: team.id,
			name: roster.name,
			resigned: roster.resigned,
			members: roster.members,
			socials: team.socials,
			initialSeed: roster.initialSeed,
			color: roster.color ?? null
		});
	}

	function onLogoUpload(color: string) {
		roster.color = color;
		uploadedLogo = true;
	}

	async function onDeleteClick() {
		await confirm.confirm({
			title: 'Radera roster',
			description: `Är du säker på att du vill radera ${roster.name} från ${season.name}? <b>Detta går inte att ångra!</b>`,
			destructive: true,
			action: async () => {
				await deleteRoster({ id: roster.id });
				await goto(resolve(`admin/grupp/${group.id}`));
			}
		});
	}

	async function linkTeam() {
		if (!linkTeamId) return;

		await mergeTeams({ teamAId: team.id, teamBId: linkTeamId });
		await refreshAll();

		linkTeamOpen = false;
	}

	async function changeGroup() {
		if (!changeGroupTo) return;

		await moveRoster({ rosterId: roster.id, groupId: changeGroupTo });
		await refreshAll();

		changeGroupOpen = false;
	}

	async function onCheckinRevokeClick(battletag: string, discordId: string) {
		await confirm.confirm({
			title: 'Ta bort incheckning',
			description: `Är du säker på att du vill ta bort incheckningen för <b>${battletag}</b>? Spelaren kommer behöva checka in igen.`,
			destructive: true,
			action: async () => {
				await deleteCheckin({ seasonId: season.id, discordId });
				await refreshAll();
			}
		});
	}
</script>

<Breadcrumbs
	crumbs={[
		{ label: season.name, href: `/admin/sasong/${season.id}` },
		{ label: division.name, href: `/admin/division/${division.id}` },
		{ label: group.name, href: `/admin/grupp/${group.id}` },
		{ label: roster.name, href: `/admin/roster/${roster.id}` }
	]}
/>

<AdminCard title="Spelartrupp">
	<EditableMembersTable
		bind:members={roster.members}
		legacyRanks={season.legacyRanks}
		disabled={!isAdmin}
		memberLinks
	/>
</AdminCard>

{#if isAdmin}
	{#if season.checkinOpen}
		<AdminCard title="Incheckning">
			<Table
				kind="transparent"
				rows={roster.members}
				key={(member) => member.player.battletag}
				columns={[
					{ label: 'Spelare', snippet: playerCell, class: 'text-lg font-semibold' },
					{ label: 'Incheckad', snippet: checkinCell, center: true, class: 'text-xl' },
					{ label: 'Åtgärder', snippet: actionsCell, center: true, class: 'gap-2' }
				]}
			/>
		</AdminCard>

		{#snippet playerCell(member: CheckinMember)}
			{member.player.battletag}
		{/snippet}

		{#snippet checkinCell(member: CheckinMember)}
			{@const checkin = data.checkins.get(member.player.id)}

			{#if checkin}
				<Icon icon="ph:check-circle-fill" class="text-green-600" />
			{:else}
				<Icon icon="ph:x-circle-fill" class="text-red-600" />
			{/if}
		{/snippet}

		{#snippet actionsCell(member: CheckinMember)}
			{@const checkin = data.checkins.get(member.player.id)}

			{#if checkin}
				<Button
					icon="ph:arrow-square-out"
					label="Visa på discord"
					kind="secondary"
					href="https://discord.com/users/{checkin.discordId}"
					openInNewTab
				/>

				<Button
					icon="ph:link-break"
					kind="secondary"
					onclick={() => onCheckinRevokeClick(member.player.battletag, checkin.discordId)}
				/>
			{/if}
		{/snippet}
	{/if}

	<AdminSocials emptyText="Detta lag har inga länkar." bind:socials={team.socials} />

	<AdminCard title="Inställningar">
		<Label label="Namn">
			<InputField bind:value={roster.name} oninput={saveCtx.setDirty} />
		</Label>

		<Label label="Resignerad">
			<Checkbox bind:checked={roster.resigned} onCheckedChange={saveCtx.setDirty} />
		</Label>

		<Label label="Startseed">
			<InputField
				type="number"
				bind:value={roster.initialSeed}
				oninput={saveCtx.setDirty}
				placeholder="Inget startseed"
				min={1}
			/>
		</Label>

		<Label label="Färg">
			<ColorField
				value={roster.color}
				onchange={(color) => {
					roster.color = color;
					saveCtx.setDirty();
				}}
			/>
		</Label>

		<Label label="Logotyp">
			<RosterLogoUpload rosterName={roster.name} rosterId={roster.id} onUpload={onLogoUpload} />
		</Label>

		{#if uploadedLogo}
			<Notice kind="info">
				Logotypen har laddats upp! Det kan dröja några minuter innan logotypen syns på hemsidan.
			</Notice>
		{/if}

		<div class="flex items-center gap-2">
			<Button
				icon="ph:swap"
				label="Flytta"
				kind="secondary"
				onclick={() => (changeGroupOpen = true)}
			/>

			<Button icon="ph:trash" label="Radera roster" kind="destructive" onclick={onDeleteClick} />
		</div>
	</AdminCard>

	{#if roster.submission}
		<AdminCard title="Anmälan">
			{#if roster.submission.reviewedAt}
				<Label label="Granskades senast">
					<span class="font-medium">{formatDateTime(roster.submission.reviewedAt)}</span>
				</Label>
			{/if}

			<div class="space-y-1 overflow-hidden rounded-lg">
				<AdminLink href="/admin/laganmalan/{roster.submission.id}">Redigera anmälan</AdminLink>
			</div></AdminCard
		>
	{/if}

	<AdminCard title="Länkade rosters">
		{#if team.rosters.length > 1}
			<div class="space-y-1 overflow-hidden rounded-lg">
				{#each team.rosters as otherRoster (otherRoster.id)}
					{@const { division, season } = flattenGroup(otherRoster.group)}

					{#if otherRoster.id != roster.id}
						<AdminLink href="/admin/roster/{otherRoster.id}">
							{season.name}, {division.name}
							{#if otherRoster.name != roster.name}
								({otherRoster.name})
							{/if}
						</AdminLink>
					{/if}
				{/each}

				<Button icon="ph:link" class="mt-2" onclick={() => (linkTeamOpen = true)} />
			</div>
		{:else}
			<AdminEmptyNotice
				createButtonLabel="Länka"
				createButtonIcon="ph:link"
				oncreateclick={() => (linkTeamOpen = true)}
			>
				{roster.name} är inte länkat till något annat roster.
			</AdminEmptyNotice>
		{/if}
	</AdminCard>
{/if}

<CreateDialog
	title="Länka roster"
	createLabel="Länka"
	oncreate={linkTeam}
	onclose={() => (linkTeamId = undefined)}
	bind:open={linkTeamOpen}
	disabled={!linkTeamId}
>
	{#snippet description()}
		Välj vilket lag du vill länka {roster.name} till. Det går inte att länka två rosters i samma säsong.
	{/snippet}

	<Label label="Lag">
		<TeamSelect excludeSeasonId={season.id} excludeTeamId={team.id} bind:value={linkTeamId} />
	</Label>
</CreateDialog>

<CreateDialog
	title="Flytta roster"
	createLabel="Flytta"
	oncreate={changeGroup}
	bind:open={changeGroupOpen}
	disabled={!changeGroupTo}
>
	<Label label="Grupp">
		<GroupSelect seasonId={season.id} bind:selectedId={changeGroupTo} mode="any" />
	</Label>
</CreateDialog>

<SaveToast />
