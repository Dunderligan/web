<script lang="ts">
	import { page } from '$app/state';
	import Meta from '#lib/components/structure/Meta.svelte';
	import PageHeader from '#lib/components/structure/PageHeader.svelte';
	import PageSection from '#lib/components/structure/PageSection.svelte';
	import Button from '#lib/components/ui/Button.svelte';
	import { MatchState } from '#lib/types.js';
	import MatchList from '#lib/components/match/MatchList.svelte';
	import { goto } from '$app/navigation';
	import Label from '#lib/components/form/Label.svelte';
	import Checkbox from '#lib/components/form/Checkbox.svelte';

	let { data } = $props();

	const prev = $derived(page.url.searchParams.get('prev'));

	let loadingItems = $state(false);

	const subtitle = $derived.by(() => {
		let subtitle = 'Visar ';

		const showingAll = !data.roster && !data.division;
		if (showingAll) {
			subtitle += 'samtliga ';
		}

		const states = data.params.state;
		if (states?.includes(MatchState.PLAYED)) {
			subtitle += 'spelade ';
		} else if (states?.includes(MatchState.SCHEDULED)) {
			subtitle += 'planerade ';
		}

		if (data.roster) {
			subtitle += `matcher med ${data.roster.name}`;
		} else if (data.division) {
			subtitle += `matcher i ${data.division.name}, ${data.division.season.name}`;
		} else {
			subtitle += 'matcher';
		}

		if (data.params.hasDate) {
			subtitle += ' med datum';
		}

		subtitle += `.`;

		return subtitle;
	});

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

<Meta title="Matcharkiv" description="Bläddra genom Dunderligans matcharkiv." />

<PageHeader title="Matcharkiv" {subtitle} />

<PageSection>
	{#if prev}
		<Button kind="secondary" href={prev} icon="ph:arrow-left" label="Tillbaka" />
	{/if}

	<div class="mt-2 grid grid-cols-[42rem_1fr] gap-2">
		<MatchList matches={data.matches} mainRosterId={data.params.rosterId} />

		<div>
			<Label label="Visa matcher utan lag" flipped>
				<Checkbox
					checked={data.params.includeEmpty}
					onCheckedChange={(checked) => setParam('includeEmpty', String(checked))}
				/>
			</Label>
		</div>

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
