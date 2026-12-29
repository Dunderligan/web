<script lang="ts">
	import type { Placement } from '#lib/types.ts';
	import type { ClassValue } from 'svelte/elements';
	import Icon from './Icon.svelte';

	type Props = Placement & {
		transparent?: boolean;
		class?: ClassValue;
	};

	let { best, worst, transparent, class: classProp }: Props = $props();

	const icon = $derived(
		{
			1: 'ph:trophy',
			2: 'ph:medal',
			3: 'ph:medal'
		}[worst]
	);

	const label = $derived(best === worst ? `${best}:a` : `Top ${worst}`);
</script>

<div
	class={[
		classProp,
		worst === 1 ? 'text-yellow-800 dark:text-yellow-200' : 'text-gray-700 dark:text-gray-300',
		!transparent &&
			(worst === 1 ? 'bg-yellow-100  dark:bg-yellow-950/70' : 'bg-gray-100  dark:bg-gray-900'),
		'relative flex max-w-max items-center justify-center gap-2 overflow-hidden rounded-lg px-4 py-1 text-lg font-semibold whitespace-nowrap'
	]}
>
	{#if icon}
		<Icon {icon} />
	{/if}

	{label}
</div>
