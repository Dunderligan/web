<script lang="ts">
	import SearchSelect from '../form/SearchSelect.svelte';
	import type { SelectItem } from '#lib/types.ts';
	import type { ComponentProps } from 'svelte';
	import { searchPlayers } from '#lib/remote/search.remote.ts';

	type Props = Omit<ComponentProps<typeof SearchSelect>, 'queryItems'>;

	let {
		value = $bindable(),
		searchInput = $bindable(''),
		placeholder = 'Sök efter spelare...',
		noResultsText = 'Inga spelare hittades',
		...props
	}: Props = $props();

	async function queryItems(query: string): Promise<SelectItem[]> {
		const { results } = await searchPlayers({ query });

		return results.map((player) => ({
			label: player.name,
			value: player.id
		}));
	}
</script>

<SearchSelect bind:value bind:searchInput {queryItems} {placeholder} {noResultsText} {...props} />
