<script lang="ts">
	import { RosterContext } from '#lib/state/rosters.svelte.ts';
	import { SaveContext } from '#lib/state/save.svelte.ts';
	import Dialog from '../ui/Dialog.svelte';
	import InputField from '../form/InputField.svelte';
	import Label from '../form/Label.svelte';
	import RosterSelect from '../admin/RosterSelect.svelte';
	import DateInput from '../ui/DateInput.svelte';
	import Icon from '../ui/Icon.svelte';
	import { MatchState } from '#lib/types.ts';
	import Select from '../form/Select.svelte';
	import Details from '../ui/Details.svelte';
	import Button from '../ui/Button.svelte';
	import { createRoom } from '#lib/remote/pick-ban-admin.remote.ts';
	import { goto } from '$app/navigation';
	import IntegerInput from '../form/IntegerInput.svelte';

	const rosterCtx = RosterContext.get();
	const saveCtx = SaveContext.get();

	let creatingRoom = $state(false);

	const match = $derived(rosterCtx.editingMatch);

	let open = $derived(match !== null);

	const specialState = $derived(
		match?.state === MatchState.WALKOVER || match?.state === MatchState.CANCELLED
			? match.state
			: null
	);

	const hasAdvancedSetting = $derived(
		match && (match.teamANote || match.teamBNote || match.draws > 0 || match.vodUrl || specialState)
	);

	const canEditScores = $derived(match?.state !== MatchState.CANCELLED);

	const { canCreateRoom, createRoomDisableReason } = $derived.by(() => {
		if (match?.state !== MatchState.SCHEDULED) {
			return { canCreateRoom: false, createRoomDisableReason: 'Matchen är inte planerad' };
		}
		if (!match?.rosterAId || !match?.rosterBId) {
			return { canCreateRoom: false, createRoomDisableReason: 'Båda lagen måste vara satta' };
		}
		return { canCreateRoom: true, createRoomDisableReason: null };
	});

	function getDefaultState() {
		if (!match) return MatchState.SCHEDULED;

		const played = match.teamAScore > 0 || match.teamBScore > 0 || match.draws > 0;
		return played ? MatchState.PLAYED : MatchState.SCHEDULED;
	}

	function onScoreChange() {
		if (!match) return;

		saveCtx.setDirty();

		const defaultState = getDefaultState();
		if (match.state !== defaultState) {
			match.state = defaultState;

			if (!match.playedAt) {
				match.playedAt = match.scheduledAt;
			}
		}
	}

	async function onCreatePickBanRoom() {
		if (!match) return;

		creatingRoom = true;

		try {
			const { roomId } = await createRoom({ matchId: match.id });

			await goto(`/pick-ban/${roomId}`);
		} finally {
			creatingRoom = false;
		}
	}
</script>

<Dialog
	{open}
	wide
	title="Redigera match"
	buttons={[
		{
			label: 'Klar',
			icon: 'ph:check-circle',
			onclick: () => rosterCtx.stopMatchEdit()
		}
	]}
	onOpenChange={(newOpen) => {
		if (!newOpen) {
			rosterCtx.stopMatchEdit();
			if (match) {
				match.teamAScore = match.teamAScore ?? 0;
				match.teamBScore = match.teamBScore ?? 0;
			}
		}
	}}
>
	{#if match}
		<div class="flex gap-2">
			<RosterSelect
				class="w-full"
				bind:selectedId={match.rosterAId}
				disabled={!rosterCtx.canEditRosters}
				onValueChange={saveCtx.setDirty}
				canClear
			/>
			<IntegerInput
				class="w-1/3 min-w-0"
				bind:value={match.teamAScore}
				placeholder="Poäng"
				disabled={!canEditScores}
				onValueChange={onScoreChange}
			/>
		</div>

		<div class="flex gap-2">
			<RosterSelect
				class="w-full"
				bind:selectedId={match.rosterBId}
				disabled={!rosterCtx.canEditRosters}
				onValueChange={saveCtx.setDirty}
				canClear
			/>
			<IntegerInput
				class="w-1/3 min-w-0"
				bind:value={match.teamBScore}
				placeholder="Poäng"
				disabled={!canEditScores}
				onValueChange={onScoreChange}
			/>
		</div>

		<Label label="Planerad">
			<DateInput
				bind:value={match.scheduledAt}
				oninput={saveCtx.setDirty}
				disabled={match.state !== MatchState.SCHEDULED}
			/>
		</Label>
		<Label label="Spelad">
			<DateInput
				bind:value={match.playedAt}
				oninput={saveCtx.setDirty}
				disabled={match.state !== MatchState.PLAYED}
			/>
		</Label>

		<Details label="Fler inställningar" icon="ph:gear-six">
			{#snippet trigger()}
				{#if hasAdvancedSetting}
					<Icon icon="ph:circle-fill" class="text-accent-600" />
				{/if}
			{/snippet}

			<Label label="Status">
				<Select
					type="single"
					class="grow"
					items={[
						{ label: 'Walkover', value: MatchState.WALKOVER },
						{ label: 'Inställd', value: MatchState.CANCELLED }
					]}
					placeholder="Ingen"
					bind:value={
						() => specialState?.toString(),
						(v) => (match.state = (v as MatchState) ?? getDefaultState())
					}
					onValueChange={saveCtx.setDirty}
					canClear
				/>
			</Label>

			<Label label="Draws">
				<InputField
					bind:value={match.draws}
					onchange={saveCtx.setDirty}
					type="number"
					placeholder="Antal draws"
					class="w-1/3"
				/>
			</Label>

			<Label label="VOD">
				<InputField
					bind:value={match.vodUrl}
					onchange={saveCtx.setDirty}
					placeholder="https://youtube.com/..."
				/>
			</Label>

			<Label label="Anteckning lag A">
				<InputField
					bind:value={match.teamANote}
					onchange={saveCtx.setDirty}
					placeholder="..."
					class="mt-2"
				/>
			</Label>

			<Label label="Anteckning lag B">
				<InputField bind:value={match.teamBNote} onchange={saveCtx.setDirty} placeholder="..." />
			</Label>

			<Button
				kind="secondary"
				class="mt-2"
				icon="ph:plus"
				label="Skapa pick-ban rum"
				loading={creatingRoom}
				onclick={onCreatePickBanRoom}
				title={createRoomDisableReason}
				disabled={!canCreateRoom}
			/>
		</Details>
	{/if}
</Dialog>
