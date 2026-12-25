<script lang="ts">
	import type { DropdownItem, MatchRoomSummary } from '#lib/types.ts';
	import type { ClassValue } from 'svelte/elements';
	import { resolve } from '$app/paths';
	import { onDestroy } from 'svelte';
	import Button from '../ui/Button.svelte';
	import Dropdown from '../ui/Dropdown.svelte';
	import Toast from '../ui/Toast.svelte';

	type Props = {
		match: { id: string; rooms?: MatchRoomSummary[] };
		class?: ClassValue;
		kind?: 'default' | 'tiny';
	};

	let { match, class: classProp, kind = 'default' }: Props = $props();

	const room = $derived(match.rooms?.[0] ?? null);

	let copyToastKind: 'success' | 'error' | null = $state(null);
	let copyToastMessage: string | null = $state(null);
	let copyToastTimeout: ReturnType<typeof setTimeout> | undefined;

	const dropdownItems = $derived.by(() => {
		const items: DropdownItem[] = [
			{
				type: 'button',
				label: 'Kopiera match-ID',
				icon: 'ph:copy',
				onclick: copyMatchId
			}
		];

		if (room) {
			items.push({
				type: 'button',
				label: 'Visa pick-ban',
				icon: 'ph:list-plus',
				href: resolve(`pick-ban/${room.id}`)
			});
		}

		return items;
	});

	async function copyMatchId() {
		try {
			await navigator.clipboard.writeText(match.id);
			showToast('success', 'Match-ID kopierat');
		} catch {
			showToast('error', 'Kunde inte kopiera match-ID');
		}
	}

	function showToast(kind: 'success' | 'error', message: string) {
		copyToastKind = kind;
		copyToastMessage = message;

		if (copyToastTimeout) clearTimeout(copyToastTimeout);
		copyToastTimeout = setTimeout(() => {
			copyToastKind = null;
			copyToastMessage = null;
			copyToastTimeout = undefined;
		}, 2000);
	}

	onDestroy(() => {
		if (copyToastTimeout) clearTimeout(copyToastTimeout);
	});
</script>

<Dropdown items={dropdownItems} ariaLabel="Fler åtgärder" class={classProp}>
	<Button
		kind={kind === 'tiny' ? 'tiny' : 'tertiary'}
		icon="ph:dots-three-vertical"
		renderAsDiv
		title="Fler åtgärder"
	/>
</Dropdown>

{#if copyToastKind && copyToastMessage}
	<Toast kind={copyToastKind}>{copyToastMessage}</Toast>
{/if}
