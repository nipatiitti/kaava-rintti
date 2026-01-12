<script lang="ts">
	import Upload from '$lib/components/Upload.svelte';
	import { CanvasManager } from '$lib/features/canvas/index.svelte';
	import { PrintManager } from '$lib/features/print/index.svelte';
	import { type Action } from 'svelte/action';

	let canvasMgr = new CanvasManager();
	let printMgr = new PrintManager();

	let calibrationLength = $state(100); // mm
	let isCalibratingLength = $state(false);
	let showCalibrationDialog = $derived(isCalibratingLength);

	let printCheckLengthCm = $state(5); // cm

	const setupCanvas: Action<HTMLCanvasElement> = (node) => {
		canvasMgr.mount(node);

		const resize = () => canvasMgr.resize();
		window.addEventListener('resize', resize);
		return {
			destroy() {
				window.removeEventListener('resize', resize);
			}
		};
	};

	function handleUpload(file: File) {
		canvasMgr.loadImage(file);
	}

	function startCalibration() {
		canvasMgr.resetCalibration();
		isCalibratingLength = false;
	}

	function confirmCalibration() {
		canvasMgr.finalizeCalibration(calibrationLength);
		isCalibratingLength = false;
	}

	function cancelCalibration() {
		canvasMgr.calibrationMode = false;
		canvasMgr.calibrationPoints = [];
		canvasMgr.draw();
		isCalibratingLength = false;
	}

	function openCalibrationDialog() {
		isCalibratingLength = true;
	}

	async function startPrint() {
		if (canvasMgr.image) {
			await printMgr.generatePages(canvasMgr.image, canvasMgr.imagePixelsPerMm);
		}
	}

	async function printTestPage() {
		await printMgr.generateTestPage();
	}

	function closePrint() {
		printMgr.pages = [];
	}

	function recalculateScale() {
		const measuredMm = printCheckLengthCm * 10;
		if (measuredMm <= 0) return;

		// If measured is 4.8cm (48mm) instead of 50mm.
		// Factor = 48/50 = 0.96.
		// We want to scale UP the design to compensate.
		// size_mm = pixels / pixelsPerMm.
		// We want size_mm to be larger. So pixelsPerMm must be smaller.
		// newPixelsPerMm = oldPixelsPerMm * (measuredMm / 50).

		const correction = measuredMm / 50;
		canvasMgr.imagePixelsPerMm = canvasMgr.imagePixelsPerMm * correction;

		// Regenerate
		printMgr.generatePages(canvasMgr.image!, canvasMgr.imagePixelsPerMm);

		alert(
			`Scale updated! New Ratio: ${canvasMgr.imagePixelsPerMm.toFixed(4)} px/mm. Please print again.`
		);
	}
</script>

{#if printMgr.pages.length === 0 && !printMgr.isGenerating}
	<div class="fixed inset-0 h-full w-full overflow-hidden bg-gray-100 font-sans">
		<!-- Toolbar -->
		<div class="absolute top-4 right-4 z-20 flex flex-col gap-2">
			<div class="flex flex-col gap-2 rounded bg-white p-2 shadow-md">
				{#if !canvasMgr.calibrationMode}
					<button
						class="rounded bg-blue-600 px-4 py-2 font-medium text-white hover:bg-blue-700 disabled:opacity-50"
						onclick={() => startCalibration()}
						disabled={!canvasMgr.image}
					>
						Set Scale (Line)
					</button>

					<button
						class="rounded bg-green-600 px-4 py-2 font-medium text-white hover:bg-green-700 disabled:opacity-50"
						onclick={() => startPrint()}
						disabled={!canvasMgr.image}
					>
						Print Pattern
					</button>

					<button
						class="rounded bg-indigo-600 px-4 py-2 font-medium text-white hover:bg-indigo-700 disabled:opacity-50"
						onclick={() => printTestPage()}
					>
						Print Test Square
					</button>
				{:else}
					<button
						class="rounded bg-gray-600 px-4 py-2 font-medium text-white hover:bg-gray-700"
						onclick={() => startCalibration()}
					>
						Restart Line
					</button>

					<button
						class="rounded bg-blue-600 px-4 py-2 font-medium text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
						onclick={() => openCalibrationDialog()}
						disabled={canvasMgr.calibrationPoints.length !== 2}
					>
						Measure Length
					</button>
				{/if}
			</div>

			{#if canvasMgr.calibrationMode}
				<div class="max-w-xs rounded border border-yellow-200 bg-yellow-50 p-3 text-sm shadow">
					<p class="font-bold text-yellow-800">Calibration Mode</p>
					<p class="mb-1 text-yellow-700">1. Click two points on the image.</p>
					<p class="mb-1 text-yellow-700">2. You can drag points to adjust.</p>
					<p class="text-yellow-700">3. Click 'Measure Length'.</p>
					<button class="mt-2 text-xs text-yellow-600 underline" onclick={cancelCalibration}
						>Cancel Scaling</button
					>
				</div>
			{/if}
		</div>

		<!-- Dialogs -->
		{#if showCalibrationDialog}
			<div class="absolute inset-0 z-30 flex items-center justify-center bg-black/50">
				<div class="w-full max-w-sm rounded-lg bg-white p-6 shadow-xl">
					<h3 class="mb-4 text-lg font-bold">Set Real Distance</h3>
					<p class="mb-4 text-gray-600">
						Enter the real-world length of the line you drew in millimeters.
					</p>

					<div class="mb-4">
						<label class="mb-1 block text-sm font-medium text-gray-700" for="calibrationLength"
							>Length (mm)</label
						>
						<input
							type="number"
							bind:value={calibrationLength}
							class="w-full rounded border px-3 py-2 text-gray-900"
							min="1"
							name="calibrationLength"
						/>
					</div>

					<div class="flex justify-end gap-2">
						<button
							class="rounded px-4 py-2 text-gray-600 hover:bg-gray-100"
							onclick={cancelCalibration}>Cancel</button
						>
						<button
							class="rounded bg-blue-600 px-4 py-2 text-white hover:bg-blue-700"
							onclick={confirmCalibration}>Apply Scale</button
						>
					</div>
				</div>
			</div>
		{/if}

		<Upload onUpload={handleUpload} />

		<canvas
			class="block cursor-crosshair touch-none"
			bind:this={canvasMgr.canvas}
			use:setupCanvas
			onmousedown={(e) => canvasMgr.handleMouseDown(e)}
			onmousemove={(e) => canvasMgr.handleMouseMove(e)}
			onmouseup={(e) => canvasMgr.handleMouseUp(e)}
			onwheel={(e) => canvasMgr.handleWheel(e)}
		></canvas>
	</div>
{:else}
	<!-- Print Preview View -->
	<div class="min-h-screen bg-gray-100 p-8 pb-32 print:bg-white print:p-0">
		<!-- Print UI Header (Hidden when printing) -->
		<div
			class="mb-8 flex flex-col items-start justify-between gap-4 rounded bg-white p-4 shadow md:flex-row md:items-center print:hidden"
		>
			<div class="flex flex-col gap-2">
				<div>
					<h2 class="text-xl font-bold">Print Preview</h2>
					<p class="text-sm text-gray-500">
						Paper:
						<select
							bind:value={printMgr.pageSize}
							onchange={() => startPrint()}
							class="rounded border px-1"
						>
							<option value="A4">A4</option>
							<option value="A3">A3</option>
						</select>
						| Margins:
						<select
							bind:value={printMgr.marginMm}
							onchange={() => startPrint()}
							class="rounded border px-1"
						>
							<option value={5}>5mm</option>
							<option value={10}>10mm</option>
							<option value={15}>15mm</option>
							<option value={20}>20mm</option>
						</select>
					</p>
				</div>
				<p class="text-sm font-medium text-blue-800">
					Total: {printMgr.pages.length} pages ({printMgr.rows} x {printMgr.cols} grid)
				</p>
			</div>

			<div class="flex gap-2">
				<button class="rounded bg-gray-200 px-4 py-2 hover:bg-gray-300" onclick={closePrint}
					>Back to Edit</button
				>
				<button
					class="rounded bg-blue-600 px-4 py-2 font-bold text-white shadow hover:bg-blue-700"
					onclick={() => window.print()}>Print Now</button
				>
			</div>
		</div>

		<!-- Feedback Loop (Hidden when printing) -->
		<div class="mx-auto mb-8 max-w-2xl rounded border border-blue-200 bg-blue-50 p-4 print:hidden">
			<h3 class="font-bold text-blue-800">Check Scale After Printing</h3>
			<p class="mb-2 text-sm text-blue-700">
				Measure the "5cm x 5cm" square on the first page. If it's not EXACTLY 5cm, enter what you
				measured below to correct the next print.
			</p>
			<div class="flex items-center gap-2">
				<label class="text-sm font-medium" for="printCheckLengthCm">Measured Side (cm):</label>
				<input
					type="number"
					step="0.1"
					bind:value={printCheckLengthCm}
					class="w-24 rounded border px-2 py-1"
					name="printCheckLengthCm"
				/>
				<button
					class="rounded bg-blue-600 px-3 py-1 text-sm text-white hover:bg-blue-700"
					onclick={recalculateScale}>Recalibrate & Regenerate</button
				>
			</div>
		</div>

		<!-- Full Image Map / Print Plan -->
		{#if !printMgr.isGenerating && printMgr.image}
			<div class="mx-auto mb-12 max-w-4xl print:hidden">
				<h3 class="mb-2 text-lg font-bold">Split Plan</h3>
				<div class="flex justify-center overflow-auto rounded border bg-white p-4 shadow">
					<!-- We render the image with a CSS Grid overlay -->
					<div class="relative inline-block border border-gray-300">
						<img src={printMgr.image.src} alt="Full Plan" class="block max-h-[60vh]" />
						<!-- Grid Overlay -->
						<div
							class="absolute inset-0 grid"
							style="
							grid-template-columns: repeat({printMgr.cols}, 1fr);
							grid-template-rows: repeat({printMgr.rows}, 1fr);
						"
						>
							{#each { length: printMgr.rows * printMgr.cols } as _, i}
								<div
									class="flex items-center justify-center bg-transparent text-[8px] font-bold text-red-600/20"
								>
									{i + 1}
								</div>
							{/each}
						</div>
					</div>
				</div>
				<p class="mt-2 text-center text-xs text-gray-500">
					This shows how your image is split across {printMgr.cols} columns and {printMgr.rows} rows.
				</p>
			</div>
		{/if}

		<!-- Pages Grid -->
		<div class="flex flex-col items-center gap-8 print:block print:gap-0">
			{#if printMgr.isGenerating}
				<div class="flex flex-col items-center justify-center px-4 py-20">
					<div class="mb-4 h-12 w-12 animate-spin rounded-full border-b-2 border-blue-600"></div>
					<p class="text-lg font-medium text-gray-600">Generating Pages...</p>
				</div>
			{:else}
				{#each printMgr.pages as page}
					<div
						class="relative mb-8 bg-white shadow-lg print:mb-0 print:break-after-page print:shadow-none"
						style="width: {printMgr.pageSize === 'A4'
							? '210mm'
							: '297mm'}; height: {printMgr.pageSize === 'A4'
							? '297mm'
							: '420mm'}; overflow: hidden;"
					>
						<!-- We use styles to force the image to be the correct physical size -->
						<img src={page.url} alt="Pattern Page" class="h-full w-full object-contain" />
					</div>
				{/each}
			{/if}
		</div>
	</div>
{/if}
