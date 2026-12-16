<script lang="ts">
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { isAdmin } from '#lib/auth-role.js';
	import ConfirmDialog from '#lib/components/admin/ConfirmDialog.svelte';
	import PickBan from '#lib/components/pick-ban/PickBan.svelte';
	import PickBanInfoDialog from '#lib/components/pick-ban/PickBanInfoDialog.svelte';
	import Meta from '#lib/components/structure/Meta.svelte';
	import PageSection from '#lib/components/structure/PageSection.svelte';
	import Button from '#lib/components/ui/Button.svelte';
	import Chip from '#lib/components/ui/Chip.svelte';
	import Dropdown from '#lib/components/ui/Dropdown.svelte';
	import Toast from '#lib/components/ui/Toast.svelte';
	import { matchDivision } from '#lib/match.js';
	import { isClosed } from '#lib/pick-ban/util.js';
	import { cancelRoom, deleteRoom } from '#lib/remote/pick-ban-admin.remote.js';
	import { ConfirmContext } from '#lib/state/confirm.svelte.js';
	import { PickBanContext } from '#lib/state/pick-ban.svelte.js';
	import type { ChipColor, DropdownItem } from '#lib/types.js';
	import { extractErrorMessage } from '#lib/util.js';
	import { onMount } from 'svelte';

	let { data } = $props();

	ConfirmContext.set(new ConfirmContext());

	// svelte-ignore state_referenced_locally
	PickBanContext.set(
		new PickBanContext({
			catalog: { maps: data.maps, heroes: data.heroes },
			gamemodes: data.gamemodes,
			config: data.config,
			initialState: data.state,
			match: data.match,
			roomId: data.roomId,
			teamAMembers: data.teamAMembers,
			teamBMembers: data.teamBMembers,
			user: data.user,
			onActionError: onError
		})
	);

	const context = PickBanContext.get();
	const confirmCtx = ConfirmContext.get();

	let infoOpen = $state(false);
	let errorMessage = $state<string | null>(null);
	let errorTimeout: ReturnType<typeof setTimeout> | null = null;

	const rosterA = $derived(context.match.rosterA);
	const rosterB = $derived(context.match.rosterB);
	const division = $derived(matchDivision(context.match));
	const season = $derived(division?.season);

	const connectionChipProps = $derived(
		{
			connected: { color: 'green' as ChipColor, label: 'Ansluten', icon: 'ph:circle' },
			loading: { color: 'yellow' as ChipColor, label: 'Ansluter...', icon: 'ph:spinner' },
			disconnected: { color: 'red' as ChipColor, label: 'Inte ansluten', icon: 'ph:minus-circle' }
		}[context.connectionState]
	);

	onMount(() => {
		const destroy = context.startClient();
		return () => {
			destroy();
			if (errorTimeout) clearTimeout(errorTimeout);
		};
	});

	const adminDropdownItems = $derived.by(() => {
		const items: DropdownItem[] = [];

		if (!isClosed(context.status)) {
			items.push({
				type: 'button',
				label: 'Avbryt rum',
				icon: 'ph:x',
				onclick: onCancelClick
			});
		}

		items.push({
			type: 'button',
			label: 'Radera rum',
			icon: 'ph:trash',
			onclick: onDeleteClick
		});

		return items;
	});

	async function onCancelClick() {
		confirmCtx.confirm({
			title: 'Avbryt rum',
			description: 'Är du säker på att du vill avbryta rummet? Detta går inte att ångra.',
			destructive: true,
			action: async () => {
				await cancelRoom({ roomId: context.roomId });
			}
		});
	}

	async function onDeleteClick() {
		confirmCtx.confirm({
			title: 'Radera rum',
			description: 'Är du säker på att du vill radera rummet? Detta går inte att ångra.',
			destructive: true,
			action: async () => {
				await deleteRoom({ roomId: context.roomId });
				await goto(resolve('pick-ban'));
			}
		});
	}

	function onError(error: unknown) {
		errorMessage = extractErrorMessage(error);
		if (errorTimeout) clearTimeout(errorTimeout);
		errorTimeout = setTimeout(() => {
			errorMessage = null;
			errorTimeout = null;
		}, 4000);
	}
</script>

<Meta
	title="{rosterA?.name} vs {rosterB?.name}"
	description="Se kartval och hjältebans för {division?.name}, {season?.name}."
/>

<PageSection topMargin={false} wide>
	<div class="flex items-center gap-2">
		<Button kind="secondary" icon="ph:arrow-left" href="/pick-ban" label="Tillbaka" />
		<Button kind="secondary" icon="ph:info" label="Info" onclick={() => (infoOpen = true)} />
		{#if isAdmin(data.user?.role)}
			<Dropdown items={adminDropdownItems}>
				<Button kind="secondary" icon="ph:dots-three-vertical" renderAsDiv />
			</Dropdown>
		{/if}

		{#if !isClosed(context.status)}
			<Chip class="ml-auto" {...connectionChipProps} />
		{/if}
	</div>

	<PickBan class="mt-4" />
</PageSection>

<PickBanInfoDialog bind:open={infoOpen} />
<ConfirmDialog />

<Toast open={errorMessage !== null} kind="error">
	<span class="mr-auto">Ett fel uppstod: {errorMessage}</span>
</Toast>
