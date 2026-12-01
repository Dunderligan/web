<script lang="ts">
	import damage from '#lib/assets/icons/roles/damage.svg?raw';
	import support from '#lib/assets/icons/roles/support.svg?raw';
	import tank from '#lib/assets/icons/roles/tank.svg?raw';
	import { Role } from '#lib/types.ts';
	import type { ClassValue } from 'svelte/elements';
	import Icon from './Icon.svelte';

	type Props = {
		role: Role;
		class?: ClassValue;
		title?: string;
	};

	let { role, class: classProp, title }: Props = $props();

	/** Official Overwatch role icons, used for the three in-game roles. */
	const icons: Partial<Record<Role, string>> = {
		[Role.TANK]: tank,
		[Role.DAMAGE]: damage,
		[Role.SUPPORT]: support
	};

	/** Roles without an official icon fall back to Phosphor. */
	const fallbackIcons: Record<Role, string> = {
		[Role.TANK]: 'ph:shield',
		[Role.DAMAGE]: 'ph:sword',
		[Role.SUPPORT]: 'ph:bandaids',
		[Role.FLEX]: 'ph:star',
		[Role.COACH]: 'ph:clipboard',
		[Role.MANAGER]: 'ph:suitcase'
	};

	const icon = $derived(icons[role]);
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
	<Icon icon={fallbackIcons[role]} class={classProp} {title} />
{/if}
