<script lang="ts">
	import { Rank, type AnyRank } from '#lib/types.ts';
	import { capitalize } from '#lib/util.ts';
	import { getRank, getTierLabel, isLegacyRank } from '#lib/rank.ts';
	import bronze from '#lib/assets/images/ranks/bronze.png';
	import silver from '#lib/assets/images/ranks/silver.png';
	import gold from '#lib/assets/images/ranks/gold.png';
	import platinum from '#lib/assets/images/ranks/platinum.png';
	import emerald from '#lib/assets/images/ranks/emerald.png';
	import diamond from '#lib/assets/images/ranks/diamond.png';
	import master from '#lib/assets/images/ranks/master.png';
	import grandmaster from '#lib/assets/images/ranks/grandmaster.png';
	import champion from '#lib/assets/images/ranks/champion.png';
	import type { ClassValue } from 'svelte/elements';

	type Props = {
		class?: ClassValue;
		/**
		 * The display mode of the rank.
		 * `full` always shows the rank icon, name, and tier.
		 * `responsive` shows the rank icon and name on larger screens, and only the icon on smaller screens.
		 * `compact` only shows the rank icon and tier.
		 */
		mode?: 'full' | 'responsive' | 'compact';
		rank: AnyRank;
		hideLabel?: boolean;
	};

	let { class: classProp, mode = 'full', rank: fullRank, hideLabel = false }: Props = $props();

	const rank = $derived(getRank(fullRank));

	const imgSrc = $derived(
		{
			[Rank.BRONZE]: bronze,
			[Rank.SILVER]: silver,
			[Rank.GOLD]: gold,
			[Rank.PLATINUM]: platinum,
			[Rank.EMERALD]: emerald,
			[Rank.DIAMOND]: diamond,
			[Rank.MASTER]: master,
			[Rank.GRANDMASTER]: grandmaster,
			[Rank.CHAMPION]: champion
		}[rank]
	);
</script>

<div class="inline-flex items-center gap-1.5">
	<img
		src={imgSrc}
		alt={rank}
		title={capitalize(rank)}
		class={[classProp, 'inline aspect-auto w-7 shrink-0']}
	/>

	{#if !hideLabel}
		<span>
			{#if !isLegacyRank(fullRank) && mode !== 'compact'}
				<span class={[mode === 'responsive' && 'hidden sm:inline']}>{capitalize(rank)}</span>
			{/if}
			<span>{getTierLabel(fullRank)}</span>
		</span>
	{/if}
</div>
