<script lang="ts">
	import type { GamemodeCatalogEntry } from '#lib/pick-ban/index.ts';
	import type { ClassValue } from 'svelte/elements';
	import GamemodeIcon from './GamemodeIcon.svelte';

	type Props = {
		gamemode: GamemodeCatalogEntry;
		class?: ClassValue;
	};

	let { gamemode, class: classProp }: Props = $props();
</script>

<span
	class={[
		classProp,
		'flex items-center justify-center rounded-full bg-white p-1 text-gray-700 shadow dark:bg-gray-800 dark:text-gray-300'
	]}
>
	<GamemodeIcon slug={gamemode.slug} class="text-lg" title={gamemode.name} />
</span>
