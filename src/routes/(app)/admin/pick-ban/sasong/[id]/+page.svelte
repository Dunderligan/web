<script lang="ts">
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import AdminCard from '#lib/components/admin/AdminCard.svelte';
	import AdminLinkList from '#lib/components/admin/AdminLinkList.svelte';
	import Breadcrumbs from '#lib/components/admin/Breadcrumbs.svelte';
	import CreateDialog from '#lib/components/admin/CreateDialog.svelte';
	import Checkbox from '#lib/components/form/Checkbox.svelte';
	import InputField from '#lib/components/form/InputField.svelte';
	import Label from '#lib/components/form/Label.svelte';
	import Note from '#lib/components/ui/Note.svelte';
	import { createPickBanConfig } from '#lib/remote/pick-ban-admin.remote.ts';
	import { SaveContext } from '#lib/state/save.svelte.ts';
	import Icon from '#lib/components/ui/Icon.svelte';

	let { data } = $props();

	SaveContext.set(new SaveContext());

	const season = $derived(data.season);
	const configs = $derived(season.pickBanConfigs);
	const hasGlobalConfig = $derived(configs.some((config) => config.isGlobal));

	let createOpen = $state(false);
	let newName = $state('');
	let newIsGlobal = $state(false);

	function openCreate() {
		newName = '';
		// The first configuration is global by default; a season can only have one.
		newIsGlobal = !hasGlobalConfig;
		createOpen = true;
	}

	async function submitNewConfig() {
		const { config } = await createPickBanConfig({
			seasonId: season.id,
			name: newName.trim(),
			isGlobal: newIsGlobal && !hasGlobalConfig
		});

		await goto(resolve(`admin/pick-ban/${config.id}`));
	}
</script>

<Breadcrumbs
	crumbs={[
		{ label: season.name, href: `/admin/sasong/${season.id}` },
		{ label: 'Pick-ban', href: `/admin/pick-ban/sasong/${season.id}` }
	]}
/>

<AdminCard title="Konfigurationer">
	<AdminLinkList
		items={configs}
		itemKey={(config) => config.id}
		linkHref={(config) => `/admin/pick-ban/${config.id}`}
		emptyText="Denna säsong har inga pick-ban-konfigurationer."
		oncreateclick={openCreate}
	>
		{#snippet linkContent({ item: config })}
			<span>{config.name}</span>

			{#if config.isGlobal}
				<Icon icon="ph:globe" class="ml-2 text-lg text-gray-500" title="Global konfiguration" />
			{/if}
		{/snippet}
	</AdminLinkList>
</AdminCard>

<CreateDialog
	title="Skapa pick-ban-konfiguration"
	bind:open={createOpen}
	oncreate={submitNewConfig}
	onclose={() => {
		newName = '';
		newIsGlobal = false;
	}}
	disabled={!newName.trim()}
>
	<Label label="Namn">
		<InputField bind:value={newName} placeholder="T.ex. Map Pool A..." />
	</Label>

	<Label label="Global">
		<Note
			content={hasGlobalConfig
				? 'Säsongen har redan en global konfiguration. Den används som bas för hela säsongen.'
				: 'Den globala konfigurationen används som bas för hela säsongen och ärvs av alla matcher.'}
		/>
		<Checkbox bind:checked={newIsGlobal} disabled={hasGlobalConfig} />
	</Label>
</CreateDialog>
