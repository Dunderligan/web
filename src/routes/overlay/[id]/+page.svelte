<script lang="ts">
	import RosterLineups from '#lib/components/overlay/RosterLineups.svelte';
	import Standings from '#lib/components/overlay/Standings.svelte';

	let { data } = $props();

	let innerWidth: number | null = $state(null);
	let innerHeight: number | null = $state(null);

	const NUMBER_OF_SCREENS = 5;
	const SCREEN_WIDTH = 1920;
	const SCREEN_HEIGHT = 1080;

	const TOTAL_HEIGHT = SCREEN_HEIGHT * NUMBER_OF_SCREENS;
</script>

<svelte:window bind:innerWidth bind:innerHeight />

{#if innerWidth !== null && innerHeight !== null}
	<div
		class="flex h-screen w-full flex-col items-stretch *:outline-2 *:-outline-offset-2 *:outline-red-500"
	>
		{#if innerWidth !== SCREEN_WIDTH || innerHeight !== TOTAL_HEIGHT}
			<div
				class="m-2 flex grow flex-col items-center justify-center gap-2 rounded-xl bg-red-500 p-4 text-center font-display text-white"
			>
				<span class="text-5xl font-bold">Fel upplösning!</span>
				<span class="text-3xl font-semibold"
					>Sätt upplösningen i Browser-källan till {SCREEN_WIDTH}x{TOTAL_HEIGHT}<br />Nuvarande
					upplösning: {innerWidth}x{innerHeight}</span
				>
			</div>
		{:else}
			<RosterLineups rosterA={data.rosterA} rosterB={data.rosterB} />
			<Standings
				division={data.division}
				rosterA={data.rosterA}
				rosterB={data.rosterB}
				table={data.standings[0]}
			/>
		{/if}
	</div>
{/if}
