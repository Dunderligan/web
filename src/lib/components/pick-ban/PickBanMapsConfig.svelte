<script lang="ts">
	import Checkbox from '#lib/components/form/Checkbox.svelte';
	import type {
		GamemodeCatalogEntry,
		MapCatalogEntry,
		PickBanConfigRow,
		ResolvedPickBanConfig
	} from '#lib/pick-ban/index.ts';
	import { PickBanMapType } from '#lib/pick-ban/types.ts';
	import { SaveContext } from '#lib/state/save.svelte.ts';
	import { capitalize } from '#lib/util.ts';
	import Select from '../form/Select.svelte';
	import Details from '../ui/Details.svelte';
	import AllowedMapsPicker from './AllowedMapsPicker.svelte';
	import FixedMapsEditor from './FixedMapsEditor.svelte';
	import PickBanConfigField from './PickBanConfigField.svelte';

	type Props = {
		config: PickBanConfigRow;
		resolvedConfig: ResolvedPickBanConfig;
		maps: MapCatalogEntry[];
		gamemodes: GamemodeCatalogEntry[];
	};

	let { config = $bindable(), resolvedConfig, maps, gamemodes }: Props = $props();

	const saveCtx = SaveContext.get();

	function formatMapType(type: PickBanMapType) {
		switch (type) {
			case PickBanMapType.FIXED:
				return 'Förutbestämd ordning';
			case PickBanMapType.POOL:
				return 'Väljs av lagen';
		}
	}
</script>

<PickBanConfigField
	label="Kartval"
	bind:config
	{resolvedConfig}
	overrideKey="mapType"
	valueKey="mapType"
>
	{#snippet children({ disabled, value })}
		<Select
			type="single"
			class="grow"
			bind:value={() => value, (v) => (config.mapType = v)}
			{disabled}
			items={Object.values(PickBanMapType).map((type) => ({
				label: formatMapType(type),
				value: type
			}))}
			onValueChange={saveCtx.setDirty}
		/>
	{/snippet}
</PickBanConfigField>

{#if resolvedConfig.mapType === PickBanMapType.FIXED}
	<PickBanConfigField
		label="Förutbestämd ordning"
		bind:config
		{resolvedConfig}
		overrideKey="fixedMapIds"
		valueKey="fixedMapIds"
		fallbackValue={[]}
	/>

	<FixedMapsEditor bind:config {resolvedConfig} {maps} {gamemodes} />
{:else}
	<PickBanConfigField
		label="Förbjud upprepade spellägen"
		bind:config
		{resolvedConfig}
		overrideKey="restrictUsedGamemodes"
		valueKey="restrictUsedGamemodes"
	>
		{#snippet children({ disabled, value })}
			<Checkbox
				bind:checked={() => value, (v) => (config.restrictUsedGamemodes = v)}
				{disabled}
				onCheckedChange={saveCtx.setDirty}
			/>
		{/snippet}
	</PickBanConfigField>

	<PickBanConfigField
		label="Första spelläget"
		bind:config
		{resolvedConfig}
		overrideKey="setFirstGamemodeId"
		valueKey="firstGamemodeId"
		boolOverride
	>
		{#snippet children({ disabled, value })}
			<Select
				type="single"
				class="grow"
				placeholder="Valfritt spelläge"
				canClear
				{disabled}
				bind:value={() => value ?? undefined, (v) => (config.firstGamemodeId = v ?? null)}
				items={gamemodes
					.filter((gm) => gm.active)
					.map((gm) => ({
						label: capitalize(gm.name),
						value: gm.id
					}))}
				onValueChange={saveCtx.setDirty}
			/>
		{/snippet}
	</PickBanConfigField>

	<PickBanConfigField
		label="Tillåtna spellägen"
		bind:config
		{resolvedConfig}
		overrideKey="setAllowedGamemodeIds"
		valueKey="allowedGamemodeIds"
		boolOverride
	>
		{#snippet children({ disabled, value })}
			<Select
				type="multiple"
				class="grow"
				placeholder="Välj spellägen..."
				{disabled}
				bind:value={
					() => value ?? gamemodes.filter((gm) => gm.active).map((gm) => gm.id),
					(v) => (config.allowedGamemodeIds = v ?? null)
				}
				items={gamemodes
					.filter((gm) => gm.active)
					.map((gm) => ({
						label: capitalize(gm.name),
						value: gm.id
					}))}
				onValueChange={saveCtx.setDirty}
			/>
		{/snippet}
	</PickBanConfigField>

	<PickBanConfigField
		label="Tillåtna kartor"
		bind:config
		{resolvedConfig}
		overrideKey="setAllowedMapIds"
		valueKey="allowedMapIds"
		boolOverride
	/>

	<Details icon="ph:map-trifold" label="Hantera tillåtna kartor">
		<AllowedMapsPicker bind:config {resolvedConfig} {gamemodes} {maps} />
	</Details>
{/if}
