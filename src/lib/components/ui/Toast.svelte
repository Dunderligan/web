<script lang="ts">
	import { Portal } from 'bits-ui';
	import type { Snippet } from 'svelte';
	import type { ClassValue } from 'svelte/elements';
	import { quartOut } from 'svelte/easing';
	import { fly } from 'svelte/transition';

	type ToastKind = 'default' | 'success' | 'error';

	type Props = {
		open?: boolean;
		kind?: ToastKind;
		class?: ClassValue;
		children?: Snippet;
	};

	let { open = true, kind = 'default', class: classProp, children }: Props = $props();

	const kindClass = $derived(
		{
			default:
				'border-gray-100 bg-white text-gray-600 dark:border-gray-800 dark:bg-gray-900 dark:text-gray-300',
			success:
				'border-green-100 bg-green-50 text-green-700 dark:border-green-800 dark:bg-green-950 dark:text-green-300',
			error:
				'border-red-100 bg-red-50 text-red-700 dark:border-red-800 dark:bg-red-950 dark:text-red-200'
		}[kind]
	);
</script>

<Portal>
	{#if open}
		<div
			transition:fly={{ y: 10, duration: 150, easing: quartOut }}
			class={[
				kindClass,
				classProp,
				'fixed bottom-8 left-1/2 z-20 flex h-16 w-full max-w-3xl translate-x-[-50%] items-center gap-2 rounded-xl border pr-4 pl-8 text-lg font-semibold shadow-sm'
			]}
		>
			{@render children?.()}
		</div>
	{/if}
</Portal>
