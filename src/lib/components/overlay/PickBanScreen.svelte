<script lang="ts">
	import { type HeroCatalogEntry } from '#lib/pick-ban/types.ts';
	import { PickBanContext } from '#lib/state/pick-ban.svelte.ts';
	import { MatchSlot, Role } from '#lib/types.ts';
	import { SvelteMap } from 'svelte/reactivity';
	import HeroPortrait from '../ui/HeroPortrait.svelte';
	import { bannedHeroes } from '#lib/pick-ban/util.ts';
	import Icon from '../ui/Icon.svelte';
	import RosterLogo from '../ui/RosterLogo.svelte';
	import type { OverlayRoster } from '#lib/overlay/types.ts';

	type Props = {
		rosterA: OverlayRoster;
		rosterB: OverlayRoster;
	};

	let { rosterA, rosterB }: Props = $props();

	const context = PickBanContext.get();

	const heroesByRole = $derived.by(() => {
		const heroes = new SvelteMap<Role, HeroCatalogEntry[]>();

		for (const hero of context.catalog.heroes) {
			if (!heroes.has(hero.role)) {
				heroes.set(hero.role, []);
			}

			heroes.get(hero.role)?.push(hero);
		}

		return heroes;
	});

	const firstMapFirstBanSlot = $derived(context.state.maps.at(0)?.firstBanSlot);

	const allBans = $derived(
		context.state.maps.flatMap((map) => bannedHeroes(map, context.catalog.heroes))
	);

	const currentBans = $derived(
		context.currentMap ? bannedHeroes(context.currentMap, context.catalog.heroes) : []
	);

	const roleColumns: Partial<Record<Role, number>> = {
		[Role.TANK]: 4,
		[Role.DAMAGE]: 6,
		[Role.SUPPORT]: 4
	};

	function rosterBySlot(slot: MatchSlot) {
		return slot === MatchSlot.A ? rosterA : rosterB;
	}
</script>

<div class="absolute top-[200px] left-[75px] flex w-[1775px] gap-[20px]">
	{#each heroesByRole.entries() as [role, heroes] (role)}
		{@const sortedHeroes = heroes.toSorted((a, b) => a.name.localeCompare(b.name))}

		<div
			class="grid gap-[5px]"
			style="grid-template-columns: repeat({roleColumns[role] ?? 1}, 1fr);"
		>
			{#each sortedHeroes as hero (hero.id)}
				{@const bannedBy = allBans.find((banned) => banned.hero.id === hero.id)?.slot}
				{@const currentlyBanned = currentBans.some((banned) => banned.hero.id === hero.id)}

				<div
					class={[
						currentlyBanned ? 'bg-overlay-accent' : 'bg-overlay-fg',
						'flex h-[115px] w-[120px] flex-col'
					]}
				>
					<div class="relative flex grow justify-center overflow-hidden">
						<HeroPortrait {hero} size="full" class={[currentlyBanned && 'opacity-50', 'w-full']} />

						{#if currentlyBanned}
							<Icon icon="ph:prohibit" class="absolute top-0.5 right-0.5 text-4xl" />
						{/if}

						{#if bannedBy && rosterBySlot(bannedBy)}
							{@const roster = rosterBySlot(bannedBy)}

							{#if roster}
								<div class="absolute bottom-0 left-0" style:background-color={roster.color}>
									<RosterLogo id={roster.id} size="md" />
								</div>
							{/if}
						{/if}
					</div>
					<div class="bg-overlay-accent py-1 text-center font-bold uppercase">
						{hero.name}
					</div>
				</div>
			{/each}
		</div>
	{/each}
</div>

{#if firstMapFirstBanSlot}
	<div class="absolute top-[865px] left-[60px] text-2xl font-bold text-overlay-accent uppercase">
		{rosterBySlot(firstMapFirstBanSlot).name} fick första ban map 1
	</div>
{/if}

<div class="absolute top-[903px] left-[1090px] grid grid-flow-col grid-rows-2 gap-y-[5px]">
	{#each allBans as { hero, slot } (hero.id + slot)}
		{@const roster = rosterBySlot(slot)}

		{#if roster}
			<div class="flex h-[60px] w-[90px] items-center gap-2 overflow-hidden bg-overlay-accent">
				<HeroPortrait {hero} size="full" />
			</div>
		{/if}
	{/each}
</div>
