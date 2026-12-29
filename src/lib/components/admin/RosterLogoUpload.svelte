<script lang="ts">
	import cdn from '#lib/cdn.ts';
	import { uploadRosterLogo } from '#lib/remote/roster.remote.ts';
	import ImageUpload from '../form/ImageUpload.svelte';

	type Props = {
		rosterName?: string;
		rosterId: string;
		onUpload?: (color: string) => void;
	};

	let { rosterName, rosterId, onUpload }: Props = $props();

	async function upload(file: File) {
		const buffer = await file.arrayBuffer();
		const { color } = await uploadRosterLogo({ rosterId, file: buffer });
		onUpload?.(color);
	}
</script>

<ImageUpload
	alt={rosterName ?? 'Roster logo'}
	{upload}
	src={cdn.srcUrl(cdn.rosterLogoKey(rosterId))}
/>
