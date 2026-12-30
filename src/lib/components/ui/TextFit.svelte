<script lang="ts">
	import type { Snippet } from 'svelte';
	import type { Attachment } from 'svelte/attachments';

	type Props = {
		children?: Snippet;
	};

	let { children }: Props = $props();

	const squish: Attachment<HTMLSpanElement> = (node) => {
		const parent = node.parentElement;
		if (!parent) return;

		const update = () => {
			if (!node.offsetWidth) return;
			const scale = Math.min(1, parent.clientWidth / node.offsetWidth);
			node.style.transform = `scaleX(${scale})`;
		};

		const ro = new ResizeObserver(update);
		ro.observe(node);
		ro.observe(parent);
		return () => ro.disconnect();
	};
</script>

<div class="min-w-0 shrink overflow-hidden">
	<span {@attach squish} class="inline-block origin-left whitespace-nowrap"
		>{@render children?.()}</span
	>
</div>
