export const PHOTO_UPLOAD_LIMIT = 2 * 1024 * 1024;
export const PHOTO_SOURCE_LIMIT = 25 * 1024 * 1024;
export const CROP_WIDTH = 240;
export const CROP_HEIGHT = 320;

export type CropPosition = { x: number; y: number };

export function cropGeometry(width: number, height: number, zoom: number, position: CropPosition) {
	const scale = Math.max(CROP_WIDTH / width, CROP_HEIGHT / height) * zoom;
	const renderedWidth = width * scale;
	const renderedHeight = height * scale;
	const maxX = Math.max(0, (renderedWidth - CROP_WIDTH) / 2);
	const maxY = Math.max(0, (renderedHeight - CROP_HEIGHT) / 2);
	return {
		scale,
		renderedWidth,
		renderedHeight,
		maxX,
		maxY,
		left: (CROP_WIDTH - renderedWidth) / 2 + position.x * maxX,
		top: (CROP_HEIGHT - renderedHeight) / 2 + position.y * maxY,
	};
}

function toJpeg(canvas: HTMLCanvasElement, quality: number): Promise<Blob> {
	return new Promise((resolve, reject) =>
		canvas.toBlob(
			(blob) => (blob ? resolve(blob) : reject(new Error("Foto tidak dapat diproses."))),
			"image/jpeg",
			quality,
		),
	);
}

export async function createCroppedPhoto(
	image: HTMLImageElement,
	zoom: number,
	position: CropPosition,
): Promise<File> {
	const geometry = cropGeometry(image.naturalWidth, image.naturalHeight, zoom, position);
	const sourceWidth = CROP_WIDTH / geometry.scale;
	const sourceHeight = CROP_HEIGHT / geometry.scale;
	const canvas = document.createElement("canvas");
	canvas.width = Math.max(1, Math.min(900, Math.floor(sourceWidth)));
	canvas.height = Math.max(1, Math.round((canvas.width * CROP_HEIGHT) / CROP_WIDTH));
	const context = canvas.getContext("2d");
	if (!context) throw new Error("Foto tidak dapat diproses di perangkat ini.");
	context.fillStyle = "#fff";
	context.fillRect(0, 0, canvas.width, canvas.height);
	context.drawImage(
		image,
		-geometry.left / geometry.scale,
		-geometry.top / geometry.scale,
		sourceWidth,
		sourceHeight,
		0,
		0,
		canvas.width,
		canvas.height,
	);
	for (const quality of [0.9, 0.8, 0.7, 0.6, 0.5]) {
		const blob = await toJpeg(canvas, quality);
		if (blob.size <= PHOTO_UPLOAD_LIMIT)
			return new File([blob], "foto-murid.jpg", { type: "image/jpeg" });
	}
	throw new Error("Foto belum dapat dikecilkan hingga 2 MB. Coba pilih foto lain.");
}
