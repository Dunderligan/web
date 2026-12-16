<script lang="ts">
	import type { HeroCatalogEntry } from '#lib/pick-ban/index.ts';
	import HeroPortrait from '../ui/HeroPortrait.svelte';
	import Icon from '../ui/Icon.svelte';

	type Props = {
		hero: HeroCatalogEntry;
	};

	let { hero }: Props = $props();
</script>

<div class="relative">
	<HeroPortrait {hero} size="sm" />

	<span
		class="absolute -right-1 -bottom-1 flex size-5 items-center justify-center rounded-full bg-red-100 text-red-800 shadow-sm dark:bg-red-900/60 dark:text-red-100"
		aria-hidden="true"
	>
		<Icon icon="ph:prohibit" />
	</span>
</div>
