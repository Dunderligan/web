<script lang="ts">
	import '../app.css';
	import favicon from '#lib/assets/images/favicon.ico';
	import { ProgressBar } from '@prgm/sveltekit-progress-bar';
	import { PreferencesState } from '#lib/state/preferences.svelte.ts';
	import { Tooltip } from 'bits-ui';

	let { children, data } = $props();

	// svelte-ignore state_referenced_locally
	PreferencesState.set(new PreferencesState(data.preferences));

	const prefs = PreferencesState.get();
</script>

<svelte:head>
	<link rel="icon" href={favicon} />
</svelte:head>

<Tooltip.Provider delayDuration={300}>
	<div class={[prefs.theme === 'dark' && 'dark', 'contents']}>
		<ProgressBar class="text-accent-500" zIndex={100} />

		{@render children()}
	</div>
</Tooltip.Provider>
