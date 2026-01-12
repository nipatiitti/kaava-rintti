export class CanvasManager {
	ctx = $state<CanvasRenderingContext2D | null>(null);
	canvas = $state<HTMLCanvasElement | null>(null);
	image = $state<HTMLImageElement | null>(null);

	scale = $state(1);
	offsetX = $state(0);
	offsetY = $state(0);

	isDragging = false;
	lastMouseX = 0;
	lastMouseY = 0;
	activePointIndex = -1;
	dragThreshold = 5;
	hasMoved = false;
	mouseDownX = 0;
	mouseDownY = 0;
	calibrationMode = $state(false);
	calibrationPoints = $state<{ x: number; y: number }[]>([]);
	// scale factor: image pixels per mm
	imagePixelsPerMm = $state(1);

	constructor() {}

	mount(canvas: HTMLCanvasElement) {
		this.canvas = canvas;
		this.ctx = canvas.getContext('2d');
		this.resize();
	}

	resize() {
		if (!this.canvas) return;
		this.canvas.width = window.innerWidth;
		this.canvas.height = window.innerHeight;
		this.draw();
	}

	loadImage(file: File) {
		const img = new Image();
		img.onload = () => {
			this.image = img;
			// Fit to screen
			if (this.canvas) {
				const scaleX = this.canvas.width / img.width;
				const scaleY = this.canvas.height / img.height;
				this.scale = Math.min(scaleX, scaleY) * 0.8;
				this.offsetX = (this.canvas.width - img.width * this.scale) / 2;
				this.offsetY = (this.canvas.height - img.height * this.scale) / 2;
			}
			this.draw();
		};
		img.src = URL.createObjectURL(file);
	}

	draw() {
		if (!this.ctx || !this.canvas) return;

		this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
		this.ctx.save();
		this.ctx.translate(this.offsetX, this.offsetY);
		this.ctx.scale(this.scale, this.scale);

		if (this.image) {
			this.ctx.drawImage(this.image, 0, 0);
		}

		if (this.calibrationPoints.length > 0) {
			this.ctx.strokeStyle = '#ef4444'; // red-500
			this.ctx.lineWidth = 2 / this.scale;
			this.ctx.fillStyle = '#ef4444';

			const p1 = this.calibrationPoints[0];
			this.ctx.beginPath();
			this.ctx.arc(p1.x, p1.y, 8 / this.scale, 0, Math.PI * 2);
			this.ctx.fill();

			if (this.calibrationPoints.length > 1) {
				const p2 = this.calibrationPoints[1];
				this.ctx.beginPath();
				this.ctx.moveTo(p1.x, p1.y);
				this.ctx.lineTo(p2.x, p2.y);
				this.ctx.stroke();

				this.ctx.beginPath();
				this.ctx.arc(p2.x, p2.y, 8 / this.scale, 0, Math.PI * 2);
				this.ctx.fill();
			}
		}

		this.ctx.restore();
	}

	getImageCoordinates(clientX: number, clientY: number) {
		if (!this.canvas) return { x: 0, y: 0 };
		const rect = this.canvas.getBoundingClientRect();
		return {
			x: (clientX - rect.left - this.offsetX) / this.scale,
			y: (clientY - rect.top - this.offsetY) / this.scale
		};
	}

	handleMouseDown(e: MouseEvent) {
		const coords = this.getImageCoordinates(e.clientX, e.clientY);
		this.mouseDownX = e.clientX;
		this.mouseDownY = e.clientY;
		this.hasMoved = false;
		this.isDragging = true;
		this.lastMouseX = e.clientX;
		this.lastMouseY = e.clientY;

		if (this.calibrationMode) {
			// Check if clicking near an existing point to drag it
			const hitThreshold = 20 / this.scale;
			const hitIndex = this.calibrationPoints.findIndex(
				(p) => Math.hypot(p.x - coords.x, p.y - coords.y) < hitThreshold
			);

			if (hitIndex !== -1) {
				this.activePointIndex = hitIndex;
			} else {
				this.activePointIndex = -1;
			}
		} else {
			this.activePointIndex = -1;
		}
	}

	handleMouseMove(e: MouseEvent) {
		if (!this.isDragging) return;

		const dist = Math.hypot(e.clientX - this.mouseDownX, e.clientY - this.mouseDownY);
		if (dist > this.dragThreshold) {
			this.hasMoved = true;
		}

		if (this.calibrationMode && this.activePointIndex !== -1) {
			const coords = this.getImageCoordinates(e.clientX, e.clientY);
			this.calibrationPoints[this.activePointIndex] = coords;
			this.draw();
		} else {
			// Pan if not dragging a point
			const dx = e.clientX - this.lastMouseX;
			const dy = e.clientY - this.lastMouseY;
			this.offsetX += dx;
			this.offsetY += dy;
			this.lastMouseX = e.clientX;
			this.lastMouseY = e.clientY;
			this.draw();
		}
	}

	handleMouseUp(e: MouseEvent) {
		if (this.calibrationMode && this.activePointIndex === -1 && !this.hasMoved) {
			const coords = this.getImageCoordinates(e.clientX, e.clientY);
			if (this.calibrationPoints.length < 2) {
				this.calibrationPoints.push(coords);
				this.draw();
			}
		}

		this.isDragging = false;
		this.activePointIndex = -1;
	}

	handleWheel(e: WheelEvent) {
		if (!this.image) return;
		e.preventDefault();
		const zoomIntensity = 0.1;
		const factor = e.deltaY > 0 ? 1 - zoomIntensity : 1 + zoomIntensity;

		// Zoom towards mouse
		const rect = this.canvas!.getBoundingClientRect();
		const mouseX = e.clientX - rect.left;
		const mouseY = e.clientY - rect.top;

		const worldX = (mouseX - this.offsetX) / this.scale;
		const worldY = (mouseY - this.offsetY) / this.scale;

		this.scale *= factor;
		this.offsetX = mouseX - worldX * this.scale;
		this.offsetY = mouseY - worldY * this.scale;

		this.draw();
	}

	resetCalibration() {
		this.calibrationPoints = [];
		this.calibrationMode = true;
		this.draw();
	}

	finalizeCalibration(realLengthMm: number) {
		if (this.calibrationPoints.length !== 2) return;
		const p1 = this.calibrationPoints[0];
		const p2 = this.calibrationPoints[1];
		const pixelDist = Math.hypot(p2.x - p1.x, p2.y - p1.y);
		this.imagePixelsPerMm = pixelDist / realLengthMm;
		this.calibrationMode = false;
		this.draw();
	}
}
