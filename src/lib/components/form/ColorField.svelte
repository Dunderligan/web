<script lang="ts">
	import Button from '../ui/Button.svelte';

	type Props = {
		value?: string | null;
		onchange: (value: string | null) => void;
	};

	let { value, onchange }: Props = $props();

	let input: HTMLInputElement;

	// Native color inputs always need a value; this is only used to seed the picker.
	const pickerValue = $derived(value ?? '#ae548d');

	function openPicker() {
		input.click();
	}
</script>

<input
	bind:this={input}
	type="color"
	class="sr-only"
	tabindex="-1"
	aria-hidden="true"
	value={pickerValue}
	oninput={(event) => onchange(event.currentTarget.value)}
/>

{#if value}
	<div class="flex items-center gap-3">
		<button
			type="button"
			class="size-8 shrink-0 rounded-md border border-gray-300 dark:border-gray-700"
			style:background-color={value}
			aria-label="Ändra färg"
			onclick={openPicker}
		></button>

		<span class="font-mono font-medium text-gray-600 uppercase dark:text-gray-400">
			{value}
		</span>

		<Button
			kind="tertiary"
			icon="ph:backspace"
			label="Rensa"
			type="button"
			onclick={() => onchange(null)}
		/>
	</div>
{:else}
	<Button kind="secondary" icon="ph:palette" label="Välj färg" type="button" onclick={openPicker} />
{/if}
