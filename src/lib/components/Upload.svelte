<script lang="ts">
	interface Props {
		onUpload: (file: File) => void;
	}

	let { onUpload }: Props = $props();

	function handleFileChange(event: Event) {
		const target = event.target as HTMLInputElement;
		if (target.files && target.files.length > 0) {
			onUpload(target.files[0]);
		}
	}
</script>

<div class="absolute top-4 left-4 z-10 rounded-lg bg-white p-4 shadow-xl">
	<label class="mb-2 block text-sm font-medium text-gray-900" for="file_input">Upload file</label>
	<input
		class="block w-full cursor-pointer rounded-lg border border-gray-300 bg-gray-50 text-sm text-gray-900 focus:outline-none"
		id="file_input"
		type="file"
		accept="image/*,.svg"
		onchange={handleFileChange}
	/>
</div>
