<script lang="ts">
	import type { Snippet } from 'svelte';

	type Props = {
		label: string;
		showGuide: boolean;
		children?: Snippet;
	};

	let { label, showGuide, children }: Props = $props();
</script>

<div
	class={[
		showGuide && 'outline-4 -outline-offset-2 outline-red-500 outline-dashed',
		'relative h-270 text-white'
	]}
>
	{#if showGuide}
		<p class="absolute top-8 left-8 font-display text-3xl font-medium text-red-500">
			{label}
		</p>
	{/if}

	{@render children?.()}
</div>
