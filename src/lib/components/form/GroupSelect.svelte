<script lang="ts">
	import { getDivisionsBySeason } from '#lib/remote/season.remote.ts';
	import type { SelectItem } from '#lib/types.ts';
	import Select from '../form/Select.svelte';

	type Props = {
		seasonId: string;
		selectedId?: string;
		selectedMode?: 'group' | 'bracket';
		mode: 'group' | 'bracket' | 'any';
	};

	let { seasonId, selectedId = $bindable(), selectedMode = $bindable(), mode }: Props = $props();

	const shownMode = $derived(selectedMode ?? mode);
</script>

<div class="grow gap-1 space-y-1">
	{#await getDivisionsBySeason({ seasonId }) then { divisions }}
		{@const options = divisions.flatMap((division) => {
			const includeGroups = mode === 'group' || (mode === 'any' && selectedMode === 'group');
			const includeBrackets = mode === 'bracket' || (mode === 'any' && selectedMode === 'bracket');

			const options: SelectItem[] = [];

			if (includeGroups) {
				options.push(
					...division.groups.map((group) => ({
						label: `${division.name}, ${group.name}`,
						value: group.id
					}))
				);
			}

			if (includeBrackets) {
				options.push(
					...division.brackets.map((bracket) => ({
						label: `${division.name}, ${bracket.name}`,
						value: bracket.id
					}))
				);
			}

			return options;
		})}

		{#if mode === 'any'}
			<Select
				type="single"
				class="w-full"
				items={[
					{
						label: 'Grupp',
						value: 'group'
					},
					{
						label: 'Bracket',
						value: 'bracket'
					}
				]}
				bind:value={selectedMode}
			/>
		{/if}

		<Select
			type="single"
			class="w-full"
			items={options}
			bind:value={selectedId}
			placeholder="Välj {shownMode === 'group' ? 'grupp' : 'bracket'}..."
		/>
	{/await}
</div>
