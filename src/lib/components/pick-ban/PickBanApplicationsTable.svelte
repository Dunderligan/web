<script lang="ts">
	import { formatRound } from '#lib/match.ts';
	import Button from '../ui/Button.svelte';
	import Link from '../ui/Link.svelte';
	import Table from '../table/Table.svelte';

	type Application = {
		id: string;
		round: number | null;
		group: {
			id: string;
			name: string;
			division: { name: string };
		} | null;
		bracket: {
			id: string;
			name: string;
			division: { name: string };
		} | null;
	};

	type Props = {
		applications: Application[];
		ondelete: (applicationId: string) => void;
	};

	let { applications, ondelete }: Props = $props();

	function applicationName(application: Application) {
		if (application.group) {
			return application.group.name;
		}

		if (application.bracket) {
			return application.bracket.name === applicationDivision(application)
				? 'Slutspel'
				: application.bracket.name;
		}

		return 'Okänd';
	}

	function applicationDivision(application: Application) {
		return application.group?.division.name ?? application.bracket?.division.name ?? 'Okänd';
	}

	function applicationRound(application: Application) {
		if (!application.bracket) {
			return '-';
		}

		return application.round === null ? 'Alla rundor' : formatRound(application.round);
	}
</script>

<Table
	kind="transparent"
	rows={applications}
	key={(application) => application.id}
	columns={[
		{ label: 'Namn', snippet: nameCell, class: 'text-lg font-semibold' },
		{ label: 'Division', content: (application) => applicationDivision(application) },
		{ label: 'Runda', content: (application) => applicationRound(application) },
		{ label: '', snippet: actionsCell, center: true, width: '8rem' }
	]}
	placeholder={{
		icon: 'ph:magnifying-glass',
		text: 'Denna pick-ban-konfiguration är inte tillämpad på någon grupp eller bracket.'
	}}
/>

{#snippet nameCell(application: Application)}
	{#if application.group}
		<Link href="/admin/grupp/{application.group.id}">{applicationName(application)}</Link>
	{:else if application.bracket}
		<Link href="/admin/bracket/{application.bracket.id}">{applicationName(application)}</Link>
	{:else}
		{applicationName(application)}
	{/if}
{/snippet}

{#snippet actionsCell(application: Application)}
	<Button
		icon="ph:trash"
		kind="tertiary"
		title="Ta bort tillämpning"
		onclick={() => ondelete(application.id)}
	/>
{/snippet}
