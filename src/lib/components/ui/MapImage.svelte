<script lang="ts">
	import type { ClassValue } from 'svelte/elements';

	type MapImageSource = {
		slug: string;
		name: string;
	};

	type Props = {
		map: MapImageSource;
		class?: ClassValue;
		alt?: string;
	};

	let { map, class: classProp, alt }: Props = $props();
</script>

<img src="/maps/{map.slug}.webp" alt={alt ?? map.name} class={classProp} />
