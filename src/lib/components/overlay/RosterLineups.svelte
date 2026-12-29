<script lang="ts">
	import type { OverlayRoster } from '#lib/overlay/types.ts';
	import type { ClassValue } from 'svelte/elements';
	import HeroPortrait from '../ui/HeroPortrait.svelte';
	import RoleIcon from '../ui/RoleIcon.svelte';
	import Rank from '../ui/Rank.svelte';
	import Icon from '../ui/Icon.svelte';

	type Props = {
		class?: ClassValue;
		rosterA: OverlayRoster;
		rosterB: OverlayRoster;
	};

	let { class: classProp, rosterA, rosterB }: Props = $props();
</script>

<div class={[classProp, 'relative h-270 text-white']}>
	{@render side(rosterA, 70, 380)}
	{@render side(rosterB, 1005, 380, true)}
</div>

{#snippet side(roster: OverlayRoster, x: number, y: number, reverse: boolean = false)}
	<section
		style:left="{x}px"
		style:top="{y}px"
		style:direction={reverse ? 'rtl' : 'ltr'}
		class={[
			classProp,
			'absolute grid auto-rows-[58px] grid-cols-[174px_58px_480px_115px] gap-1.25 text-4xl font-bold *:flex *:items-center'
		]}
	>
		{#each roster.members as member (member.player.id)}
			<div class="flex items-center bg-overlay-fg">
				{#each member.player.signatureHeroes as { hero } (hero.slug)}
					<HeroPortrait {hero} size="full" />
				{/each}
			</div>

			<div class="justify-center bg-overlay-accent">
				<RoleIcon role={member.role} />
			</div>

			<div class="gap-4 bg-overlay-fg px-4">
				{member.player.battletag.split('#')[0]}

				{#if member.isCaptain}
					<Icon icon="ph:crown-simple" />
				{/if}
			</div>

			<div class="justify-center bg-overlay-fg text-3xl" style:direction="ltr">
				{#if member.rank && member.tier}
					<Rank rank={{ rank: member.rank, tier: member.tier }} mode="compact" class="w-12!" />
				{:else if member.sr}
					<Rank rank={{ sr: member.sr }} mode="compact" class="w-12!" />
				{/if}
			</div>
		{/each}
	</section>
{/snippet}
