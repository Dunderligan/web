<script lang="ts">
	import type { Snippet } from 'svelte';
	import type { ClassValue } from 'svelte/elements';

	type Props = {
		label: string | Snippet;
		column?: boolean;
		fullWidth?: boolean;
		flipped?: boolean;
		class?: ClassValue;
		children?: Snippet;
		description?: string | Snippet;
		required?: boolean;
	};

	let {
		label,
		column,
		fullWidth,
		flipped,
		class: classProp,
		children,
		description,
		required
	}: Props = $props();
</script>

<label
	class={[
		classProp,
		fullWidth ? 'w-full' : 'max-w-xl',
		column ? 'items-stretch gap-1' : 'items-center gap-2',
		flipped && 'justify-end',
		column
			? flipped
				? 'flex-col-reverse'
				: 'flex-col'
			: flipped
				? 'flex-row-reverse'
				: 'flex-row',
		'flex'
	]}
>
	<div
		class={[
			!fullWidth && !column && 'w-1/3 min-w-40',
			description
				? 'text-lg font-semibold text-gray-900 dark:text-gray-100'
				: 'font-medium text-gray-700 dark:text-gray-300',
			'flex shrink grow-0 items-center gap-2'
		]}
	>
		{#if typeof label === 'string'}
			{label}
		{:else}
			{@render label()}
		{/if}

		{#if required}
			<span class="text-red-500">*</span>
		{/if}
	</div>

	{#if description}
		<div class="-mt-2 font-medium text-gray-600 dark:text-gray-300">
			{#if typeof description === 'string'}
				{description}
			{:else}
				{@render description()}
			{/if}
		</div>
	{/if}

	{@render children?.()}
</label>
