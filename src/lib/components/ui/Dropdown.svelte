<script lang="ts">
	import type { DropdownItem } from '#lib/types.ts';
	import { DropdownMenu } from 'bits-ui';
	import Icon from './Icon.svelte';
	import type { ClassValue } from 'svelte/elements';
	import type { Snippet } from 'svelte';

	type Props = {
		items: DropdownItem[];
		children?: Snippet;
		class?: ClassValue;
		ariaLabel?: string;
	};

	let { items, class: classProp, children, ariaLabel }: Props = $props();

	const itemClass = 'flex h-full w-full items-center gap-2';
</script>

<DropdownMenu.Root>
	<DropdownMenu.Trigger class={classProp} aria-label={ariaLabel}>
		{@render children?.()}
	</DropdownMenu.Trigger>
	<DropdownMenu.Portal>
		<DropdownMenu.Content class="floating">
			{#each items as item (item.label)}
				{#if !item.hidden}
					{#if item.type === 'button'}
						<DropdownMenu.Item class="floating-item">
							<svelte:element
								this={item.href ? 'a' : 'div'}
								role="menuitem"
								tabindex={-1}
								onclick={item.onclick}
								href={item.href}
								class={itemClass}
							>
								{#if item.icon}
									<Icon icon={item.icon} />
								{/if}

								{item.label}
							</svelte:element>
						</DropdownMenu.Item>
					{:else if item.type === 'checkbox'}
						<DropdownMenu.CheckboxItem
							class={['floating-item', itemClass]}
							checked={item.checked}
							onCheckedChange={item.onchange}
						>
							{#if item.icon}
								<Icon icon={item.icon} />
							{/if}

							{item.label}

							{#if item.checked}
								<Icon icon="ph:check" class="ml-auto" />
							{/if}
						</DropdownMenu.CheckboxItem>
					{/if}
				{/if}
			{/each}
		</DropdownMenu.Content>
	</DropdownMenu.Portal>
</DropdownMenu.Root>
