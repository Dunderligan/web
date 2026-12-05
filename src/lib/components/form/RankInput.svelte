<script lang="ts">
	import { isLegacyRank } from '#lib/rank.ts';
	import type { AnyRank } from '#lib/types.ts';
	import Button from '../ui/Button.svelte';
	import InputField from './InputField.svelte';
	import Rank from '../ui/Rank.svelte';
	import Select from './Select.svelte';
	import { Rank as RankEnum } from '#lib/types.ts';
	import { capitalize } from '#lib/util.ts';

	type Props = {
		rank: AnyRank;
		disabled?: boolean;
		onValueChange?: (rank: AnyRank) => void;
		onClear?: () => void;
		canClear?: boolean;
	};

	let { rank = $bindable(), disabled, onValueChange, onClear, canClear }: Props = $props();
</script>

<div class="flex grow items-center gap-1">
	{#if isLegacyRank(rank)}
		<Rank {rank} hideLabel />

		<InputField
			type="number"
			placeholder="SR"
			bind:value={
				() => rank.sr.toString(),
				(str) => {
					rank.sr = parseInt(str);
					onValueChange?.(rank);
				}
			}
			{disabled}
		/>

		{#if canClear}
			<Button kind="tertiary" icon="ph:x-circle" title="Rensa rank" onclick={onClear} />
		{/if}
	{:else}
		<Select
			type="single"
			class="grow"
			{canClear}
			bind:value={
				() => rank.rank as string,
				(newValue) => {
					if (newValue) {
						rank.rank = newValue as RankEnum;
						onValueChange?.(rank);
					} else if (canClear) {
						onClear?.();
					}
				}
			}
			items={Object.values(RankEnum).map((rank) => ({
				label: capitalize(rank),
				value: rank
			}))}
			{disabled}
		>
			{#snippet itemSnippet({ value })}
				<Rank rank={{ rank: value as RankEnum, tier: 1 }} hideLabel />
			{/snippet}
		</Select>

		<Select
			type="single"
			class="w-1/3"
			bind:value={
				() => rank.tier.toString(),
				(str) => {
					rank.tier = parseInt(str);
					onValueChange?.(rank);
				}
			}
			items={[1, 2, 3, 4, 5].map((tier) => ({
				label: tier.toString(),
				value: tier.toString()
			}))}
			{disabled}
		/>
	{/if}
</div>
