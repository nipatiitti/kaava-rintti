export class PrintManager {
	image = $state<HTMLImageElement | null>(null);
	pixelsPerMm = $state(1); // From CanvasManager

	pageSize = $state('A4');
	marginMm = $state(10);
	orientation = $state('portrait');

	pages = $state<{ url: string; index: number }[]>([]);
	isGenerating = $state(false);

	// Preview info
	rows = $state(0);
	cols = $state(0);

	constructor() {}

	async generatePages(image: HTMLImageElement, pixelsPerMm: number) {
		this.image = image;
		this.pixelsPerMm = pixelsPerMm;
		this.isGenerating = true;

		// Yield to UI
		await new Promise((r) => setTimeout(r, 10));

		const sizes = {
			A4: { w: 210, h: 297 },
			A3: { w: 297, h: 420 }
		};
		// Handle orientation?
		// Usually patterns are printed portrait A4
		const baseSize = sizes[this.pageSize as 'A4' | 'A3'] || sizes.A4;
		// Simple swap for landscape if needed, but mostly standard A4

		const outputW = baseSize.w;
		const outputH = baseSize.h;

		// At 150 DPI quality for print generation (browser print handles 300+ usually, but 150 is decent for performance)
		// actually 96 DPI is screen, browser handles scaling.
		// Let's use 200 DPI for the generated canvas to ensuring sharp text/lines.
		const outputDPI = 200;
		const pxPerMmOutput = outputDPI / 25.4;

		// The content area in mm
		const contentW = outputW - this.marginMm * 2;
		const contentH = outputH - this.marginMm * 2;

		// How much SOURCE image covers this content area?
		const sourceW = contentW * this.pixelsPerMm;
		const sourceH = contentH * this.pixelsPerMm;

		this.cols = Math.ceil(this.image.width / sourceW);
		this.rows = Math.ceil(this.image.height / sourceH);

		const cols = this.cols;
		const rows = this.rows;

		const newPages = [];

		const canvas = document.createElement('canvas');
		canvas.width = outputW * pxPerMmOutput;
		canvas.height = outputH * pxPerMmOutput;
		const ctx = canvas.getContext('2d');
		if (!ctx) return;

		for (let r = 0; r < rows; r++) {
			for (let c = 0; c < cols; c++) {
				// Clear background
				ctx.fillStyle = 'white';
				ctx.fillRect(0, 0, canvas.width, canvas.height);

				// Draw Slice
				const sx = c * sourceW;
				const sy = r * sourceH;
				const sw = Math.min(sourceW, this.image.width - sx);
				const sh = Math.min(sourceH, this.image.height - sy);

				// Destination on canvas (inside margins)
				const dx = this.marginMm * pxPerMmOutput;
				const dy = this.marginMm * pxPerMmOutput;

				// Destination size
				const dw = (sw / this.pixelsPerMm) * pxPerMmOutput;
				const dh = (sh / this.pixelsPerMm) * pxPerMmOutput;

				ctx.drawImage(this.image, sx, sy, sw, sh, dx, dy, dw, dh);

				// Draw Cut Lines (Dashed Border around the content area)
				ctx.strokeStyle = '#999';
				ctx.lineWidth = 1 * (outputDPI / 96);
				ctx.setLineDash([15, 10]);
				ctx.strokeRect(dx, dy, dw, dh);
				ctx.setLineDash([]);

				// Markers
				// Vertices convention: (r, c)
				// TL: r, c
				// TR: r, c+1
				// BL: r+1, c
				// BR: r+1, c+1

				// We draw markers at the corners OF THE CONTENT RECT (dx, dy, dw, dh)
				// Markers should be OUTSIDE the content rect (in the margin)?
				// Or inside corners? "Corners would have 1". Usually printed IN the margin or just at the corner.
				// Let's draw a small circle with number at the corner.

				const fontSize = 14 * (outputDPI / 96); // Scale font
				ctx.font = `bold ${fontSize}px sans-serif`;
				ctx.textAlign = 'center';
				ctx.textBaseline = 'middle';
				ctx.fillStyle = 'black';

				const drawMarker = (row: number, col: number, cx: number, cy: number) => {
					const id = row * (cols + 1) + col + 1; // 1-based
					// Draw circle background
					ctx.beginPath();
					ctx.fillStyle = '#fff';
					ctx.arc(cx, cy, fontSize, 0, Math.PI * 2);
					ctx.fill();
					ctx.stroke(); // border

					ctx.fillStyle = '#000';
					ctx.fillText(`${id}`, cx, cy);
				};

				// TL
				drawMarker(r, c, dx, dy);
				// TR
				drawMarker(r, c + 1, dx + dw, dy);
				// BL
				drawMarker(r + 1, c, dx, dy + dh);
				// BR
				drawMarker(r + 1, c + 1, dx + dw, dy + dh);

				// Test Square on Page 1 (Top Left)
				if (r === 0 && c === 0) {
					const sqSize = 50 * pxPerMmOutput;
					const sqX = dx + 20 * pxPerMmOutput;
					const sqY = dy + 20 * pxPerMmOutput;

					ctx.strokeStyle = 'black';
					ctx.lineWidth = 2 * (outputDPI / 96);
					ctx.strokeRect(sqX, sqY, sqSize, sqSize);

					ctx.fillStyle = 'black';
					ctx.fillText('5cm x 5cm', sqX + sqSize / 2, sqY + sqSize / 2);
				}

				const dataUrl = canvas.toDataURL('image/jpeg', 0.9);
				newPages.push({ url: dataUrl, index: r * cols + c });
			}
		}

		this.pages = newPages;
		this.isGenerating = false;
	}

	async generateTestPage() {
		this.isGenerating = true;
		await new Promise((r) => setTimeout(r, 10));

		const sizes = {
			A4: { w: 210, h: 297 },
			A3: { w: 297, h: 420 }
		};
		const baseSize = sizes[this.pageSize as 'A4' | 'A3'] || sizes.A4;

		const outputW = baseSize.w;
		const outputH = baseSize.h;
		const outputDPI = 200;
		const pxPerMmOutput = outputDPI / 25.4;

		const canvas = document.createElement('canvas');
		canvas.width = outputW * pxPerMmOutput;
		canvas.height = outputH * pxPerMmOutput;
		const ctx = canvas.getContext('2d');
		if (!ctx) {
			this.isGenerating = false;
			return;
		}

		// Clear background
		ctx.fillStyle = 'white';
		ctx.fillRect(0, 0, canvas.width, canvas.height);

		// Draw Test Square in middle
		const sqSize = 50 * pxPerMmOutput;
		const sqX = (canvas.width - sqSize) / 2;
		const sqY = (canvas.height - sqSize) / 2;

		ctx.strokeStyle = 'black';
		ctx.lineWidth = 2 * (outputDPI / 96);
		ctx.strokeRect(sqX, sqY, sqSize, sqSize);

		// Font
		const fontSize = 14 * (outputDPI / 96);
		ctx.font = `bold ${fontSize}px sans-serif`;
		ctx.textAlign = 'center';
		ctx.textBaseline = 'middle';
		ctx.fillStyle = 'black';
		ctx.fillText('5cm x 5cm', sqX + sqSize / 2, sqY + sqSize / 2);
		ctx.fillText('Check Scale', sqX + sqSize / 2, sqY + sqSize / 2 + fontSize * 1.5);

		const dataUrl = canvas.toDataURL('image/jpeg', 0.9);
		this.pages = [{ url: dataUrl, index: 0 }];
		this.isGenerating = false;
	}
}
