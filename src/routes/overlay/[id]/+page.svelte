<script lang="ts">
	import BracketScreen from '#lib/components/overlay/BracketScreen.svelte';
	import LineupsScreen from '#lib/components/overlay/LineupsScreen.svelte';
	import MatchRecordScreen from '#lib/components/overlay/MatchRecordScreen.svelte';
	import MiscSection from '#lib/components/overlay/MiscSection.svelte';
	import PickBanScreen from '#lib/components/overlay/PickBanScreen.svelte';
	import ScreenWrapper from '#lib/components/overlay/ScreenWrapper.svelte';
	import StatsScreen from '#lib/components/overlay/StatsScreen.svelte';
	import { RoomStatus } from '#lib/pick-ban/types.js';
	import { PickBanContext } from '#lib/state/pick-ban.svelte.js';
	import type {
		Match,
		MatchRoster,
		MatchRosterWithSeed,
		MatchWithSeedsAndContextSummary
	} from '#lib/types.js';
	import { page } from '$app/state';
	import { onMount } from 'svelte';

	let { data } = $props();

	// svelte-ignore state_referenced_locally
	const pickBanContext = data.pickBan
		? new PickBanContext({
				...data.pickBan,
				user: data.user
			})
		: null;

	if (pickBanContext) {
		PickBanContext.set(pickBanContext);
	}

	onMount(() => {
		if (!pickBanContext) return;
		return pickBanContext.startClient();
	});

	let innerWidth: number | null = $state(null);
	let innerHeight: number | null = $state(null);

	const NUMBER_OF_SCREENS = 6;
	const SCREEN_WIDTH = 1920;
	const SCREEN_HEIGHT = 1080;

	const TOTAL_HEIGHT = SCREEN_HEIGHT * NUMBER_OF_SCREENS;

	const correctSize = $derived(innerWidth === SCREEN_WIDTH && innerHeight === TOTAL_HEIGHT);
	const showGuide = $derived(correctSize && page.url.searchParams.get('guide') !== null);

	function findRosterSeed(rosterId: string): number | null {
		for (const table of data.standings) {
			for (let i = 0; i < table.standings.length; i++) {
				if (table.standings[i].rosterId === rosterId) {
					return i + 1;
				}
			}
		}

		return null;
	}

	function populateRosterWithSeed(roster: MatchRoster | null): MatchRosterWithSeed | null {
		if (!roster) return null;
		const seed = findRosterSeed(roster.id);
		if (seed === null) return null;
		return {
			...roster,
			seed
		};
	}

	function populateMatchWithSeeds(match: Match): MatchWithSeedsAndContextSummary {
		return {
			...match,
			rosterA: populateRosterWithSeed(match.rosterA),
			rosterB: populateRosterWithSeed(match.rosterB),
			bracket: null,
			group: null
		};
	}
</script>

<svelte:window bind:innerWidth bind:innerHeight />

{#if innerWidth !== null && innerHeight !== null}
	<div class="flex h-screen w-full flex-col items-stretch">
		{#if correctSize}
			<ScreenWrapper label="Lineups" {showGuide}>
				<LineupsScreen rosterA={data.rosterA} rosterB={data.rosterB} />
			</ScreenWrapper>

			<ScreenWrapper label="Tabell + tidigare matcher" {showGuide}>
				<MatchRecordScreen
					division={data.division}
					rosterA={data.rosterA}
					rosterB={data.rosterB}
					table={data.standings[0]}
				/>
			</ScreenWrapper>

			<ScreenWrapper label="Tabell + lagstatistik" {showGuide}>
				<StatsScreen
					division={data.division}
					rosterA={data.rosterA}
					rosterB={data.rosterB}
					table={data.standings[0]}
				/>
			</ScreenWrapper>

			<ScreenWrapper label="Slutspel" {showGuide}>
				{#if data.bracket}
					<BracketScreen
						division={data.division}
						format={data.bracket.format}
						matches={data.bracket.matches.map(populateMatchWithSeeds)}
					/>
				{:else}
					{@render placeholder('Gruppspelsmatch: inget slutspel att visa')}
				{/if}
			</ScreenWrapper>

			<ScreenWrapper label="Pick-ban" {showGuide}>
				{#if !pickBanContext}
					{@render placeholder('Inget pick-ban rum finns')}
				{:else if pickBanContext.status === RoomStatus.OPEN}
					{@render placeholder('Väntar på att lagkaptener ska starta pick-ban')}
				{:else}
					<PickBanScreen rosterA={data.rosterA} rosterB={data.rosterB} />
				{/if}
			</ScreenWrapper>

			<ScreenWrapper label="Extra" {showGuide}>
				<MiscSection rosterA={data.rosterA} rosterB={data.rosterB} />
			</ScreenWrapper>
		{:else}
			<div
				class="m-2 flex grow flex-col items-center justify-center gap-2 rounded-xl bg-red-500 p-4 text-center font-display text-white"
			>
				<span class="text-5xl font-bold">Fel upplösning!</span>
				<span class="text-3xl font-semibold"
					>Sätt upplösningen i Browser-källan till {SCREEN_WIDTH}x{TOTAL_HEIGHT}<br />Nuvarande
					upplösning: {innerWidth}x{innerHeight}</span
				>
			</div>
		{/if}
	</div>
{/if}

{#snippet placeholder(text: string)}
	<div class="flex h-full items-center justify-center text-center text-4xl font-bold">
		{text}
	</div>
{/snippet}
