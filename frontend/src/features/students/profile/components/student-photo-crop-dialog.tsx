"use client";

import { useEffect, useRef, useState } from "react";
import { Move, ZoomIn, ZoomOut } from "lucide-react";
import { ModalDialog } from "@/components/shared/modal-dialog";
import { Button } from "@/components/ui/button";
import {
	CROP_HEIGHT,
	CROP_WIDTH,
	createCroppedPhoto,
	cropGeometry,
	type CropPosition,
} from "../photo-crop";

const clamp = (value: number) => Math.max(-1, Math.min(1, value));

export function StudentPhotoCropDialog({
	file,
	pending,
	onClose,
	onUpload,
}: {
	file: File;
	pending: boolean;
	onClose: () => void;
	onUpload: (file: File) => Promise<void>;
}) {
	const [image, setImage] = useState<HTMLImageElement | null>(null);
	const [source, setSource] = useState("");
	const [zoom, setZoom] = useState(1);
	const [position, setPosition] = useState<CropPosition>({ x: 0, y: 0 });
	const [error, setError] = useState("");
	const [preparing, setPreparing] = useState(false);
	const drag = useRef<{ x: number; y: number; position: CropPosition } | null>(null);
	useEffect(() => {
		const url = URL.createObjectURL(file);
		const loaded = new Image();
		loaded.onload = () => {
			if (loaded.naturalWidth * loaded.naturalHeight > 40_000_000) {
				setError("Dimensi foto terlalu besar. Pilih foto dengan maksimal 40 juta piksel.");
				return;
			}
			setImage(loaded);
			setSource(url);
		};
		loaded.onerror = () => setError("Foto tidak dapat dibaca. Pilih file gambar yang valid.");
		loaded.src = url;
		return () => {
			loaded.onload = null;
			loaded.onerror = null;
			URL.revokeObjectURL(url);
		};
	}, [file]);
	const busy = preparing || pending;
	const geometry = image
		? cropGeometry(image.naturalWidth, image.naturalHeight, zoom, position)
		: null;
	async function submit() {
		if (!image || busy) return;
		setPreparing(true);
		setError("");
		try {
			await onUpload(await createCroppedPhoto(image, zoom, position));
		} catch (cause) {
			setError(cause instanceof Error ? cause.message : "Foto belum dapat disimpan.");
		} finally {
			setPreparing(false);
		}
	}
	return (
		<ModalDialog
			title="Sesuaikan foto murid"
			description="Geser foto dan atur zoom agar wajah terlihat jelas."
			onClose={() => {
				if (!busy) onClose();
			}}
			labelledBy="student-photo-crop-title"
			contentClassName="mx-auto my-5 w-full max-w-md rounded-2xl bg-white p-5 shadow-2xl"
			bodyClassName="mt-5"
			closeOnEscape={!busy}
			closeOnBackdrop={!busy}
		>
			<div className="flex flex-col items-center">
				<div
					className="relative overflow-hidden rounded-xl bg-slate-100 outline-none focus:ring-2 focus:ring-brand-500"
					style={{
						width: CROP_WIDTH,
						height: CROP_HEIGHT,
						touchAction: "none",
						cursor: image ? "grab" : "default",
					}}
					tabIndex={0}
					role="application"
					aria-label="Posisi foto. Geser dengan tetikus, sentuhan, atau tombol panah."
					onPointerDown={(event) => {
						if (!geometry || busy) return;
						event.currentTarget.setPointerCapture(event.pointerId);
						drag.current = { x: event.clientX, y: event.clientY, position };
					}}
					onPointerMove={(event) => {
						if (!drag.current || !geometry) return;
						setPosition({
							x: geometry.maxX
								? clamp(drag.current.position.x + (event.clientX - drag.current.x) / geometry.maxX)
								: 0,
							y: geometry.maxY
								? clamp(drag.current.position.y + (event.clientY - drag.current.y) / geometry.maxY)
								: 0,
						});
					}}
					onPointerUp={() => {
						drag.current = null;
					}}
					onPointerCancel={() => {
						drag.current = null;
					}}
					onKeyDown={(event) => {
						const shifts: Record<string, CropPosition> = {
							ArrowLeft: { x: -0.1, y: 0 },
							ArrowRight: { x: 0.1, y: 0 },
							ArrowUp: { x: 0, y: -0.1 },
							ArrowDown: { x: 0, y: 0.1 },
						};
						const shift = shifts[event.key];
						if (!shift || busy) return;
						event.preventDefault();
						setPosition((value) => ({ x: clamp(value.x + shift.x), y: clamp(value.y + shift.y) }));
					}}
				>
					{source && geometry ? (
						<img
							src={source}
							alt=""
							draggable={false}
							className="pointer-events-none absolute max-w-none select-none"
							style={{
								width: geometry.renderedWidth,
								height: geometry.renderedHeight,
								left: geometry.left,
								top: geometry.top,
							}}
						/>
					) : null}
				</div>
				<p className="mt-3 flex items-center gap-1.5 text-xs text-slate-500">
					<Move size={14} /> Geser foto untuk mengatur posisi
				</p>
			</div>
			<label
				className="mt-5 block text-sm font-semibold text-slate-700"
				htmlFor="student-photo-zoom"
			>
				Ukuran foto
			</label>
			<div className="mt-2 flex items-center gap-3 text-slate-500">
				<ZoomOut size={18} aria-hidden="true" />
				<input
					id="student-photo-zoom"
					className="w-full accent-brand-700"
					type="range"
					min="1"
					max="3"
					step="0.05"
					value={zoom}
					disabled={!image || busy}
					onChange={(event) => setZoom(Number(event.target.value))}
					aria-valuetext={`${Math.round(zoom * 100)} persen`}
				/>
				<ZoomIn size={18} aria-hidden="true" />
			</div>
			<p className="mt-3 text-xs leading-5 text-slate-500">
				Foto akan disesuaikan otomatis hingga maksimal 2 MB sebelum diunggah.
			</p>
			{error ? (
				<p role="alert" className="mt-3 text-sm text-red-700">
					{error}
				</p>
			) : null}
			<div className="mt-5 flex justify-end gap-2 border-t border-slate-100 pt-4">
				<Button type="button" variant="secondary" disabled={busy} onClick={onClose}>
					Batal
				</Button>
				<Button type="button" disabled={!image || busy} onClick={() => void submit()}>
					{busy ? "Menyimpan..." : "Simpan foto"}
				</Button>
			</div>
		</ModalDialog>
	);
}
