<script lang="ts">
	import { page } from '$app/state';
	import AdminCard from '#lib/components/admin/AdminCard.svelte';
	import SaveToast from '#lib/components/admin/SaveToast.svelte';
	import Rulebook from '#lib/components/form/Rulebook.svelte';
	import Meta from '#lib/components/structure/Meta.svelte';
	import PageHeader from '#lib/components/structure/PageHeader.svelte';
	import PageSection from '#lib/components/structure/PageSection.svelte';
	import EditableMembersTable from '#lib/components/table/EditableMembersTable.svelte';
	import Button from '#lib/components/ui/Button.svelte';
	import Checkbox from '#lib/components/form/Checkbox.svelte';
	import Dialog from '#lib/components/ui/Dialog.svelte';
	import DiscordLink from '#lib/components/ui/DiscordLink.svelte';
	import ImageUpload from '#lib/components/form/ImageUpload.svelte';
	import InputField from '#lib/components/form/InputField.svelte';
	import Label from '#lib/components/form/Label.svelte';
	import Notice from '#lib/components/ui/Notice.svelte';
	import { submitTeam } from '#lib/remote/registration.remote.js';
	import { SaveContext } from '#lib/state/save.svelte.js';
	import { Role, type TeamSubmissionData } from '#lib/types.js';
	import { formatDate } from '#lib/util.ts';
	import { onMount } from 'svelte';
	import { get, set } from 'idb-keyval';
	import Link from '#lib/components/ui/Link.svelte';

	let { data } = $props();

	SaveContext.set(new SaveContext({ save, discard: load, autoSave: true }));

	const saveCtx = SaveContext.get();

	const season = $derived(data.registration.season);
	const closed = $derived(Date.now() >= data.registration.closeDate.getTime());

	const loggedIn = $derived(page.data.user !== null);

	let invalidMembers = $state(false);
	let acceptedRules = $state(false);

	let logoTipsOpen = $state(false);

	let submitting = $state(false);
	let createdDialogOpen = $state(false);
	let createdId: string | null = $state(null);

	let logo: File | undefined = $state();
	let submission: TeamSubmissionData | 'loading' = $state('loading');

	onMount(load);

	const storageKey = $derived(`teamSubmission_${season.slug}`);
	const logoStorageKey = $derived(`${storageKey}_logo`);

	const isValid = $derived.by(
		() =>
			acceptedRules &&
			!invalidMembers &&
			submission !== 'loading' &&
			submission.name.trim() &&
			submission.captainDiscordUsername.trim()
	);

	async function load() {
		submission = await get<TeamSubmissionData>(storageKey).then(
			(data) => data ?? { name: '', members: [], captainDiscordUsername: '' }
		);
		logo = await get(logoStorageKey);
	}

	async function save() {
		if (submission === 'loading') return;
		await set(storageKey, $state.snapshot(submission));
		await set(logoStorageKey, logo);
	}

	async function clear() {
		await set(storageKey, null);
		await set(logoStorageKey, null);
		submission = {
			name: '',
			captainDiscordUsername: '',
			members: []
		};
	}

	async function submit() {
		if (submission === 'loading') return;

		try {
			submitting = true;

			const logoBuffer = logo ? await logo.arrayBuffer() : null;

			submission.name = submission.name.trim();

			const { submission: created } = await submitTeam({
				registrationId: data.registration.id,
				data: submission,
				logo: logoBuffer
			});

			createdId = created.id;
			createdDialogOpen = true;
		} finally {
			submitting = false;
		}

		await clear();
	}
</script>

<Meta title="Anmälan" description="Anmäl ditt lag till {season.name} av Dunderligan" />

<PageHeader title="Anmälan" subtitle={season.name} />

<PageSection class="space-y-8">
	{#if closed}
		<Notice kind="error">Anmälan för denna säsong är stängd.</Notice>
	{:else}
		{#if data.userSubmissions.length > 0}
			<Notice kind="warn">
				Det ser ut som att du redan har skickat in en anmälan för denna säsong. För att redigera din
				anmälan, gå till <Link class="font-semibold" href="/jag/installningar"
					>Kontoinställningar</Link
				>, eller fortsätt här för att anmäla ett nytt lag.
			</Notice>
		{/if}

		<AdminCard>
			<div class="space-y-4 text-lg font-medium">
				<p>
					Välkommen till anmälningsformuläret till Sveriges största återkommande Overwatchliga -
					<b>Dunderligan!</b>
				</p>

				<p>
					<b>Anmälningsperioden</b> för {season.name} är {formatDate(data.registration.openDate)} till
					{formatDate(data.registration.closeDate)}.
				</p>

				<Notice kind="discord">
					Mer information hittar du i Dunderligans <DiscordLink>Discordserver</DiscordLink>, som
					dessutom är obligatorisk att gå med i för alla ligans deltagare.
				</Notice>
			</div>
		</AdminCard>

		<AdminCard title="Laginformation">
			{#if submission !== 'loading'}
				<Label label="Lagnamn" column description="Max 50 tecken." required>
					<InputField
						type="text"
						placeholder="Ett fräsigt lagnamn..."
						bind:value={submission.name}
						onchange={saveCtx.setDirty}
						maxlength={50}
					/>
				</Label>

				<Label
					label="Kaptenens Discord-användarnamn"
					description="En lagkaptens användarnamn på Discord, som kommer att användas för kommunikation. OBS: Inte visningsnamet!"
					column
					required
				>
					<InputField
						type="text"
						placeholder="Användarnamn..."
						bind:value={submission.captainDiscordUsername}
						onchange={saveCtx.setDirty}
						maxlength={32}
					/>
				</Label>

				<Label label="Logotyp" column>
					{#snippet description()}
						Valfritt vid första anmälan, men måste finnas innan säsongen drar igång. <button
							onclick={() => (logoTipsOpen = true)}
							class="text-accent-600 dark:text-accent-400"
						>
							Fler tips för lagloggor</button
						>.
					{/snippet}

					<ImageUpload
						alt="Laglogotyp"
						bind:file={logo}
						onFileChanged={saveCtx.setDirty}
						hideOpenButton
					/>
				</Label>
			{/if}
		</AdminCard>

		<AdminCard title="Spelartrupp">
			<div class="mb-6 space-y-4 text-lg font-medium">
				<p>
					Du anmäler inte ditt lag till en specifik division, alla kan spela med alla och lagen
					kommer delas in i divisioner efter anmälan baserat på de fem högst rankade spelarna.
				</p>

				<p>
					Ett lag i Dunderligan måste bestå av <b>åtminstone sex spelare och som mest nio</b>.
					Samtliga spelare måste vara från Sverige (undantag Åland).
					<br />
					Ditt lag måste ha <b>minst en lagkapten</b>. Lagkaptener är era främsta kontaktpersoner
					och ansvarar för att boka era matcher.
					<br />
					Laget kan även ha upp till 2 coaches och 1 manager.
				</p>

				<p>
					Den SR som anmäls ska vara din <b
						>högsta peaknotering oavsett roll och konto i dina tre senaste placerade säsonger i
						competitive role queue</b
					>. Säsong 20, 19 och 18 gäller primärt. Om du inte fått en rank på någon roll under någon
					av dessa säsonger så tittar vi på de tre senaste säsongerna du hade en rank i.
				</p>

				<div>
					<b>Exempelvis:</b>

					<ul class="list-inside list-disc">
						<li>
							En spelare var peak rankad Master 1 på DPS säsong 20 och peak rankad Grandmaster 4 på
							Tank säsong 19. Den SR som ska anmälas är Grandmaster 4.
						</li>
						<li>
							En spelare hade ingen rank på någon roll säsong 20, 19 eller 18. Spelarens senaste
							peak rank var Diamond 2 på DPS säsong 17, före dess hade spelaren senast en rank
							säsongerna 10 och 11 då denne peakade rank Grandmaster 1 på alla roller. Den SR som
							ska anmälas är Grandmaster 1.
						</li>
					</ul>
				</div>

				<ul class="list-inside list-disc italic">
					<li>
						Battletagen du anmäler förväntas vara det konto spelaren använder på genom hela
						turneringen. Ligaledningen förbehåller sig rätten att stänga av spelare som misstänks
						vara oärliga med sin SR genom att anmäla ett lägre rankat konto.
					</li>

					<li>
						Notera att rollen som anmäls endast är kosmetisk. Alla anmälda får spela alla roller.
						Det finns alltså ingen fördel i att välja Flex istället för Tank, DPS eller Support.
					</li>
				</ul>
			</div>

			{#if submission !== 'loading'}
				<EditableMembersTable
					bind:members={submission.members}
					bind:invalid={invalidMembers}
					legacyRanks={season.legacyRanks}
					forceFullBattletag
					forceRanks
					minPlayers={data.registration.minPlayers}
					maxPlayers={data.registration.maxPlayers}
					minTeamCaptains={1}
					maxPlayersByRole={{ [Role.MANAGER]: 1, [Role.COACH]: 2 }}
				/>
			{/if}
		</AdminCard>

		<AdminCard title="Regelboken">
			<div class="mb-6 space-y-4 text-lg font-medium">
				<p>
					Det sista du behöver göra är att, å ditt lags vägnar, acceptera reglerna.<br />
					Arrangörerna av Dunderligan reserverar sig för eventuella regeländringar.<br />
					Reglerna finns även i Dunderligans discordserver i kanalen #regelboken och kortfattat i kanalen
					#regler.
				</p>
			</div>

			<Rulebook />

			<Label
				class="mt-6"
				label="Jag godkänner reglerna och accepterar villkoren för mitt lags deltagande i Dunderligan."
				fullWidth
				flipped
			>
				<Checkbox bind:checked={acceptedRules} />
			</Label>
		</AdminCard>

		<AdminCard title="Slutför">
			{#if page.data.user}
				<Notice kind="info">
					Du kommer att kunna redigera din anmälan fram tills den stänger {formatDate(
						data.registration.closeDate
					)}. Detta gör du genom att klicka på ditt användarnamn uppe i högra hörnet och sedan på
					"Inställningar".
				</Notice>
			{:else}
				<Notice
					kind="warn"
					button={{
						label: 'Logga in',
						href: `/api/login/battlenet?next=${page.url.pathname}`,
						kind: 'transparent',
						icon: 'ph:sign-in'
					}}
				>
					Du är inte inloggad och kommer därför inte kunna redigera din anmälan senare.<br />Vi
					rekommenderar att du loggar in med ditt Battle.net-konto innan du skickar in din anmälan.
				</Notice>
			{/if}

			{#if !acceptedRules}
				<Notice kind="error">Du måste godkänna reglerna innan du kan skicka in din anmälan.</Notice>
			{/if}

			{#if submission !== 'loading'}
				<Button
					label="Skicka in anmälan"
					kind="primary"
					icon="ph:paper-plane-tilt"
					disabled={!isValid}
					loading={submitting}
					onclick={submit}
				/>
			{/if}
		</AdminCard>
	{/if}
</PageSection>

<Dialog
	title="Laganmälan skickad!"
	bind:open={createdDialogOpen}
	buttons={[
		{
			label: 'Till startsidan',
			href: '/',
			kind: 'secondary',
			icon: 'ph:arrow-left'
		},
		...(loggedIn
			? [
					{
						label: 'Till anmälan',
						href: `/admin/laganmalan/${createdId}`,
						kind: 'primary' as const,
						icon: 'ph:arrow-right'
					}
				]
			: [])
	]}
>
	{#snippet description()}
		<p>Din anmälan har skickats in och väntar nu på att bli godkänd av ligaledningen.</p>

		{#if loggedIn}
			<p>
				Du hittar din anmälan under "Inställningar", vilket du når genom att klicka på ditt
				användarnamn uppe i högra hörnet.
			</p>
		{/if}

		<p>
			Tänk på att samtliga medlemmar måste vara anslutna i <br />
			<DiscordLink>Discordservern</DiscordLink> innan säsongen drar igång. Därför är det nu ett bra tillfälle
			att gå med själv, samt sprida ordet till dina lagkamrater.
		</p>
	{/snippet}
</Dialog>

<Dialog bind:open={logoTipsOpen} title="Tips för lagloggor" wide>
	{#snippet description()}
		Här är några bonustips för lagloggor som kan vara bra att ha i åtanke:
	{/snippet}

	<ul class="list-inside list-disc font-medium">
		<li>Loggan bör vara i 1:1-förhållande, d.v.s. fyrkantig.</li>
		<li>En simpel logga med klara färger funkar bättre, särskilt när den är liten.</li>
		<li>
			Ha ingen bakgrund som tar upp hela bilden, håll den isåfall till cirkel eller annan form.
		</li>
		<li>
			En "dålig" handritad målning är oftast mer charmig och lekfull än t.ex. en AI-genererad.
		</li>
		<li>
			Loggan ska fungera på både ljus och mörk bakgrund, så undvik en helt vit eller svart design.
			Tips är att lägga på en kontrasterande bakgrund eller ramlinje.
		</li>
		<li>
			Det är valfritt, men ofta kan du skippa att ha lagnamn i loggan. Lagnamnet kommer ändå nästan
			alltid stå på sidan om loggan!
		</li>
	</ul>
</Dialog>

<SaveToast />
