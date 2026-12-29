<script lang="ts">
	import Footer from '#lib/components/structure/Footer.svelte';
	import Navbar from '#lib/components/structure/Navbar.svelte';

	let { children } = $props();
</script>

<Navbar />

<div id="background" class="fixed top-0 min-h-140 w-full min-w-lg"></div>

<div class="relative flex min-h-screen flex-col overflow-hidden">
	<div
		class="pointer-events-none fixed top-50 -left-80 size-300 rounded-full bg-accent-400/20 dark:mix-blend-hard-light"
		id="splotch"
	></div>

	<div class="mb-12 h-18"></div>

	{@render children?.()}
</div>

<Footer />

<style>
	#background {
		background-size: cover;
		aspect-ratio: 16 / 9;
		background-image:
			linear-gradient(to bottom, transparent, var(--color-gray-100) 100%),
			url('../../lib/assets/images/striped-bg.avif');
	}

	:global(.dark) #background {
		background-blend-mode: multiply, overlay, normal;
		background-image:
			linear-gradient(to bottom, rgba(0, 0, 0, 0.5), rgba(0, 0, 0, 0.7)),
			url('../../lib/assets/images/striped-bg.avif'), linear-gradient(var(--color-gray-900));
	}

	#splotch {
		filter: blur(50px);
	}
</style>
