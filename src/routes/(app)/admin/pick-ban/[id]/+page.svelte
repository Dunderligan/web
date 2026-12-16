<script lang="ts">
	import { goto, invalidate } from '$app/navigation';
	import { resolve } from '$app/paths';
	import AdminCard from '#lib/components/admin/AdminCard.svelte';
	import Breadcrumbs from '#lib/components/admin/Breadcrumbs.svelte';
	import SaveToast from '#lib/components/admin/SaveToast.svelte';
	import Checkbox from '#lib/components/form/Checkbox.svelte';
	import IntegerInput from '#lib/components/form/IntegerInput.svelte';
	import Select from '#lib/components/form/Select.svelte';
	import PickBanConfigField from '#lib/components/pick-ban/PickBanConfigField.svelte';
	import PickBanMapsConfig from '#lib/components/pick-ban/PickBanMapsConfig.svelte';
	import Button from '#lib/components/ui/Button.svelte';
	import Notice from '#lib/components/ui/Notice.svelte';
	import { PickBanConfigError, resolveConfig, validateConfig } from '#lib/pick-ban/config.js';
	import { WinCondition } from '#lib/pick-ban/types.js';
	import {
		applyPickBanConfig,
		deletePickBanConfig,
		removeAppliedPickBanConfig,
		updatePickBanConfig
	} from '#lib/remote/pick-ban-admin.remote.js';
	import { ConfirmContext } from '#lib/state/confirm.svelte.js';
	import { SaveContext } from '#lib/state/save.svelte.js';
	import InputField from '#lib/components/form/InputField.svelte';
	import Label from '#lib/components/form/Label.svelte';
	import CreateDialog from '#lib/components/admin/CreateDialog.svelte';
	import GroupSelect from '#lib/components/form/GroupSelect.svelte';
	import PickBanApplicationsTable from '#lib/components/pick-ban/PickBanApplicationsTable.svelte';
	import { formatRound } from '#lib/match.js';

	const { data } = $props();

	SaveContext.set(new SaveContext({ save }));

	const saveCtx = SaveContext.get();
	const confirmCtx = ConfirmContext.get();

	// svelte-ignore state_referenced_locally
	let config = $state(data.config);

	$effect(() => {
		config = data.config;
	});

	let applyDialogOpen = $state(false);
	let applyTo: 'group' | 'bracket' = $state('group');
	let applyToId = $state<string | undefined>();
	let applyToRound = $state<number | undefined>();

	const parentConfig = $derived(data.parentConfig);

	const resolvedConfig = $derived(
		resolveConfig([...(parentConfig ? [parentConfig] : []), config], false)
	);

	const configErrorMessages: Record<PickBanConfigError, string> = {
		[PickBanConfigError.INVALID_MAP_COUNT]: 'Antalet maps måste vara ett positivt heltal.',
		[PickBanConfigError.INVALID_DECISION_TIMEOUT]: 'Beslutstiden måste vara ett positivt heltal.',
		[PickBanConfigError.EMPTY_ALLOWED_MAPS]: 'Det måste finnas minst en tillåten karta..',
		[PickBanConfigError.DUPLICATE_ALLOWED_MAPS]: 'Tillåtna kartor innehåller dubbletter.',
		[PickBanConfigError.EMPTY_ALLOWED_GAMEMODES]: 'Det måste finnas minst ett tillåtet spelläge.',
		[PickBanConfigError.DUPLICATE_ALLOWED_GAMEMODES]: 'Tillåtna spellägen innehåller dubbletter.',
		[PickBanConfigError.MISSING_FIXED_MAPS]: 'Kartpoolen måste innehålla minst en karta.',
		[PickBanConfigError.DUPLICATE_FIXED_MAPS]: 'Den fasta kartpoolen innehåller dubbletter.'
	};

	const validateError = $derived(validateConfig(resolvedConfig));

	async function save() {
		const { name, ...values } = config;

		await updatePickBanConfig({
			id: config.id,
			name,
			values
		});
	}

	function onDeleteClick() {
		confirmCtx.confirm({
			title: 'Radera pick-ban-konfiguration',
			description:
				'Är du säker på att du vill radera denna pick-ban-konfiguration? Denna åtgärd kan inte ångras.',
			destructive: true,
			action: async () => {
				await deletePickBanConfig({ id: config.id });

				await goto(resolve(`admin/pick-ban/sasong/${data.season.id}`));
			}
		});
	}

	async function onApplyConfig() {
		await applyPickBanConfig({
			pickBanConfigId: config.id,
			bracketId: (applyTo === 'bracket' && applyToId) || null,
			groupId: (applyTo === 'group' && applyToId) || null,
			round: applyToRound ?? null
		});

		applyDialogOpen = false;

		await invalidate('admin:pick-ban');
	}

	function formatWinCondition(condition: WinCondition) {
		switch (condition) {
			case WinCondition.FIXED_MAPS:
				return `Bäst av`;
			case WinCondition.FIRST_TO:
				return `Först till`;
		}
	}

	function onDeleteApplicationClick(applicationId: string) {
		confirmCtx.confirm({
			title: 'Ta bort tillämpning',
			description:
				'Är du säker på att du vill ta bort denna tillämpning? Pick-ban-konfigurationen kommer inte längre att användas för gruppen eller slutspelet.',
			destructive: true,
			action: async () => {
				await removeAppliedPickBanConfig({ id: applicationId });

				await invalidate('admin:pick-ban');
			}
		});
	}
</script>

<Breadcrumbs
	crumbs={[
		{ label: data.season.name, href: `/admin/sasong/${data.season.id}` },
		{ label: 'Pick-ban', href: `/admin/pick-ban/sasong/${data.season.id}` },
		{ label: config.name, href: `/admin/pick-ban/${config.id}` }
	]}
/>

{#if config.isGlobal}
	<Notice kind="info" class="mb-4">
		Detta är en global konfiguration som tillämpas på samtliga matcher i säsongen.
	</Notice>
{/if}

{#if validateError}
	<Notice kind="error" class="mb-4">
		<p class="font-semibold">Konfigurationen är ogiltig:</p>
		<p>{configErrorMessages[validateError]}</p>
	</Notice>
{/if}

<AdminCard title="Kartor">
	<PickBanMapsConfig bind:config {resolvedConfig} maps={data.maps} gamemodes={data.gamemodes} />
</AdminCard>

<AdminCard title="Inställningar">
	<PickBanConfigField
		label="Pick-ban aktiverat"
		bind:config
		{resolvedConfig}
		overrideKey="enabled"
		valueKey="enabled"
	>
		{#snippet children({ disabled, value })}
			<Checkbox
				bind:checked={() => value, (v) => (config.enabled = v)}
				{disabled}
				onCheckedChange={saveCtx.setDirty}
			/>
		{/snippet}
	</PickBanConfigField>

	<PickBanConfigField
		label="Tillåt att överlåta första ban"
		bind:config
		{resolvedConfig}
		overrideKey="allowConcedeFirstBan"
		valueKey="allowConcedeFirstBan"
	>
		{#snippet children({ disabled, value })}
			<Checkbox
				bind:checked={() => value, (v) => (config.allowConcedeFirstBan = v)}
				{disabled}
				onCheckedChange={saveCtx.setDirty}
			/>
		{/snippet}
	</PickBanConfigField>

	<PickBanConfigField
		label="Beslutstid"
		bind:config
		{resolvedConfig}
		overrideKey="decisionTimeoutSeconds"
		valueKey="decisionTimeoutSeconds"
	>
		{#snippet children({ disabled, value })}
			<IntegerInput
				bind:value={() => value, (v) => (config.decisionTimeoutSeconds = v)}
				placeholder="Antal sekunder"
				{disabled}
				onValueChange={saveCtx.setDirty}
			/>
		{/snippet}
	</PickBanConfigField>

	<PickBanConfigField
		label="Vinstvillkor"
		bind:config
		{resolvedConfig}
		overrideKey="winCondition"
		valueKey="winCondition"
	>
		{#snippet children({ disabled, value })}
			<Select
				class="grow"
				type="single"
				bind:value={() => value, (v) => (config.winCondition = v)}
				items={Object.values(WinCondition).map((condition) => ({
					label: formatWinCondition(condition),
					value: condition
				}))}
				{disabled}
				onValueChange={saveCtx.setDirty}
			/>
		{/snippet}
	</PickBanConfigField>

	<PickBanConfigField
		label={resolvedConfig.winCondition === WinCondition.FIXED_MAPS ? 'Antal kartor' : 'Poänggräns'}
		bind:config
		{resolvedConfig}
		overrideKey="mapCount"
		valueKey="mapCount"
	>
		{#snippet children({ disabled, value })}
			<IntegerInput
				bind:value={() => value, (v) => (config.mapCount = v)}
				placeholder="Antal kartor"
				{disabled}
				onValueChange={saveCtx.setDirty}
			/>
		{/snippet}
	</PickBanConfigField>

	<Label label="Namn">
		<InputField
			bind:value={config.name}
			placeholder="T.ex. Map Pool A..."
			oninput={saveCtx.setDirty}
		/>
	</Label>

	<Button kind="destructive" label="Radera konfiguration" icon="ph:trash" onclick={onDeleteClick} />
</AdminCard>

{#if !config.isGlobal}
	<AdminCard title="Tillämpningar">
		<PickBanApplicationsTable
			applications={data.applications}
			ondelete={onDeleteApplicationClick}
		/>

		<Button icon="ph:plus" label="Lägg till" onclick={() => (applyDialogOpen = true)} />
	</AdminCard>
{/if}

<CreateDialog
	title="Tillämpa konfiguration"
	bind:open={applyDialogOpen}
	oncreate={onApplyConfig}
	onclose={() => {
		applyToId = undefined;
		applyToRound = 0;
	}}
	disabled={!applyToId}
>
	<Label label="Tillämpa på">
		<GroupSelect
			mode="any"
			seasonId={data.season.id}
			bind:selectedId={applyToId}
			bind:selectedMode={applyTo}
		/>
	</Label>

	{#if applyTo === 'bracket'}
		<Label label="Runda">
			<Select
				type="single"
				class="grow"
				bind:value={
					() => applyToRound?.toString(), (v) => (applyToRound = v ? parseInt(v) : undefined)
				}
				items={Array.from({ length: 5 }, (_, i) => ({
					label: formatRound(i),
					value: i.toString()
				}))}
				canClear
				placeholder="Tillämpas på alla rundor"
			/>
		</Label>
	{/if}
</CreateDialog>

<SaveToast />
