<script lang="ts">
	import Button from '../ui/Button.svelte';
	import Toast from '../ui/Toast.svelte';
	import { SaveContext } from '#lib/state/save.svelte.ts';
	import { extractErrorMessage } from '#lib/util.ts';

	const context = SaveContext.get();

	type SaveState = 'default' | 'success' | 'error' | 'reset';

	let saveState = $state<SaveState>('default');
	let errorMessage: string | null = $state(null);

	const isShown = $derived(saveState !== 'default' || context.isDirty);
	const kind = $derived(saveState === 'reset' ? 'default' : saveState);

	const text = $derived.by(() => {
		switch (saveState) {
			case 'default':
				return 'Försiktigt! Du har osparade ändringar!';
			case 'success':
				return 'Sparat!';
			case 'error':
				return 'Kunde inte spara dina ändringar: ' + errorMessage;
			case 'reset':
				return 'Återställde dina ändringar.';
		}
	});

	async function onsaveclick() {
		try {
			const confirmed = await context.save();
			if (!confirmed) return;

			saveState = 'success';
			hideAfter(1000);
		} catch (e) {
			console.error('Error saving context:', e);

			errorMessage = extractErrorMessage(e);

			saveState = 'error';
			hideAfter(2000);
		}
	}

	async function ondiscardclick() {
		await context.discard();
		saveState = 'reset';
		hideAfter(750);
	}

	function hideAfter(millis: number) {
		setTimeout(() => (saveState = 'default'), millis);
	}

	function onkeydown(evt: KeyboardEvent) {
		if (evt.key === 's' && evt.ctrlKey && isShown) {
			onsaveclick();
			evt.preventDefault();
		}
	}
</script>

<svelte:window {onkeydown} />

<Toast open={isShown} {kind}>
	<span class="mr-auto"> {text} </span>

	{#if saveState === 'default'}
		<Button
			label="Återställ"
			kind="tertiary"
			onclick={ondiscardclick}
			loading={context.discarding}
			disabled={context.saving}
		/>

		<Button
			icon="ph:floppy-disk"
			label="Spara"
			kind="primary"
			onclick={onsaveclick}
			loading={context.saving}
			disabled={context.discarding}
		/>
	{/if}
</Toast>
