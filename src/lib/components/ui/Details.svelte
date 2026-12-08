<script lang="ts">
	import { Accordion } from 'bits-ui';
	import type { Snippet } from 'svelte';
	import type { ClassValue } from 'svelte/elements';
	import Icon from './Icon.svelte';

	type Props = {
		icon?: string;
		label: string;
		trigger?: Snippet;
		children?: Snippet;
		class?: ClassValue;
	};

	let { icon, label, trigger, children, class: classProp }: Props = $props();

	let value: string | undefined = $state();

	const open = $derived(value === 'item');
</script>

<Accordion.Root type="single" bind:value>
	<Accordion.Item class={[classProp, 'w-full']} value="item">
		<Accordion.Trigger
			class="flex w-full items-center gap-2 rounded-md bg-gray-100 px-4 py-2 text-left font-medium text-gray-800 hover:bg-gray-200 data-[state=open]:rounded-b-none dark:bg-gray-900 dark:text-gray-300 dark:hover:bg-gray-800"
		>
			{#if icon}
				<Icon {icon} class="inline-block" />
			{/if}

			<span>
				{label}
			</span>

			<Icon
				icon="ph:caret-down"
				class={[open && 'rotate-180', 'ml-auto transform text-gray-600 dark:text-gray-400']}
			/>

			{#if trigger}
				{@render trigger()}
			{/if}
		</Accordion.Trigger>
		<Accordion.Content
			class="space-y-2 rounded-b-md border-x-2 border-b-2 border-gray-100 px-6 py-4 dark:border-gray-800"
		>
			{@render children?.()}
		</Accordion.Content>
	</Accordion.Item>
</Accordion.Root>
