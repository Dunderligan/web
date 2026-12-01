<script lang="ts">
	import clash from '#lib/assets/icons/gamemodes/clash.svg?raw';
	import control from '#lib/assets/icons/gamemodes/control.svg?raw';
	import escort from '#lib/assets/icons/gamemodes/escort.svg?raw';
	import flashpoint from '#lib/assets/icons/gamemodes/flashpoint.svg?raw';
	import hybrid from '#lib/assets/icons/gamemodes/hybrid.svg?raw';
	import push from '#lib/assets/icons/gamemodes/push.svg?raw';
	import type { ClassValue } from 'svelte/elements';
	import Icon from './Icon.svelte';

	type Props = {
		slug: string;
		class?: ClassValue;
		title?: string;
	};

	let { slug, class: classProp, title }: Props = $props();

	const icons: Record<string, string> = {
		clash,
		control,
		escort,
		flashpoint,
		hybrid,
		push
	};

	const icon = $derived(icons[slug]);
</script>

{#if icon}
	<span
		class={[
			'inline-flex size-[1em] shrink-0 items-center justify-center align-[-0.125em] [&>svg]:size-full',
			classProp
		]}
		role={title ? 'img' : undefined}
		{title}
		aria-label={title}
		aria-hidden={title ? undefined : 'true'}
	>
		<!-- eslint-disable-next-line svelte/no-at-html-tags -- the SVGs are bundled, trusted assets -->
		{@html icon}
	</span>
{:else}
	<Icon icon="ph:question" class={classProp} {title} />
{/if}
