<script lang="ts">
	import RoomCard from '#lib/components/pick-ban/RoomCard.svelte';
	import Meta from '#lib/components/structure/Meta.svelte';
	import PageHeader from '#lib/components/structure/PageHeader.svelte';
	import PageSection from '#lib/components/structure/PageSection.svelte';
	import Button from '#lib/components/ui/Button.svelte';
	import Placeholder from '#lib/components/ui/Placeholder.svelte';
	import { goto } from '$app/navigation';
	import { page } from '$app/state';

	let { data } = $props();

	let loadingItems = $state(false);

	const prev = $derived(page.url.searchParams.get('prev'));

	async function setParam(name: string, value: string | null) {
		const url = new URL(window.location.href);
		url.searchParams.set(name, value ?? '');
		if (name !== 'page' && name !== 'pageSize') {
			url.searchParams.delete('page');
			url.searchParams.delete('pageSize');
		}

		await goto(url.href, { reset: false, replaceState: true });
	}

	async function onLoadClicked() {
		if (loadingItems) return;
		loadingItems = true;

		try {
			await setParam('pageSize', String((data.params.pageSize ?? 0) + 10));
		} finally {
			loadingItems = false;
		}
	}
</script>

<Meta title="Pick-ban arkiv" />

<PageHeader title="Pick-ban arkiv" />

<PageSection>
	{#if prev}
		<Button kind="secondary" href={prev} icon="ph:arrow-left" label="Tillbaka" />
	{/if}

	<div class="mt-4 space-y-1">
		{#each data.rooms as room (room.id)}
			<RoomCard {room} />
		{:else}
			<Placeholder icon="ph:magnifying-glass" text="Inga arkiverade rum hittades" />
		{/each}

		{#if data.hasNextPage}
			<div class="flex justify-center">
				<Button
					class="mt-2"
					kind="secondary"
					icon="ph:arrow-down"
					label="Ladda fler"
					data-sveltekit-reset="false"
					onclick={onLoadClicked}
					loading={loadingItems}
				/>
			</div>
		{/if}
	</div>
</PageSection>
