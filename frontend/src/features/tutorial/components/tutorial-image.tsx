"use client";

import Image from "next/image";
import { Maximize2, X } from "lucide-react";
import { useEffect, useId, useRef, useState } from "react";
import { ModalDialog } from "@/components/shared/modal-dialog";
import type { TutorialStep } from "../types";

type TutorialImageProps = {
	src: string;
	mobileSrc?: string;
	alt: string;
	title: string;
	highlight?: TutorialStep["highlight"];
	mobileHighlight?: TutorialStep["mobileHighlight"];
};

function Screenshot({
	src,
	mobileSrc,
	alt,
	highlight,
	mobileHighlight,
	preview = false,
}: Omit<TutorialImageProps, "title"> & { preview?: boolean }) {
	return (
		<div className="relative overflow-hidden rounded-lg bg-white">
			<picture>
				{mobileSrc ? <source media="(max-width: 767px)" srcSet={mobileSrc} /> : null}
				<Image
					src={src}
					alt={alt}
					width={1440}
					height={900}
					unoptimized
					className={preview ? "h-40 w-full object-contain" : "h-auto w-full"}
				/>
			</picture>
			{highlight ? (
				<span
					aria-hidden="true"
					className={`pointer-events-none absolute rounded-lg border-[3px] border-amber-400 shadow-[0_0_0_3px_rgba(255,255,255,0.8)] ${mobileSrc ? "hidden md:block" : ""}`}
					style={highlight}
				/>
			) : null}
			{mobileSrc && mobileHighlight ? (
				<span
					aria-hidden="true"
					className="pointer-events-none absolute rounded-lg border-[3px] border-amber-400 shadow-[0_0_0_3px_rgba(255,255,255,0.8)] md:hidden"
					style={mobileHighlight}
				/>
			) : null}
		</div>
	);
}

export function TutorialImage({
	src,
	mobileSrc,
	alt,
	title,
	highlight,
	mobileHighlight,
}: TutorialImageProps) {
	const [open, setOpen] = useState(false);
	const triggerRef = useRef<HTMLButtonElement>(null);
	const closeRef = useRef<HTMLButtonElement>(null);
	const titleId = useId();

	useEffect(() => {
		if (!open) return;
		const trigger = triggerRef.current;
		const previousOverflow = document.body.style.overflow;
		document.body.style.overflow = "hidden";
		closeRef.current?.focus();
		const keepFocus = (event: KeyboardEvent) => {
			if (event.key !== "Tab") return;
			event.preventDefault();
			closeRef.current?.focus();
		};
		window.addEventListener("keydown", keepFocus);
		return () => {
			window.removeEventListener("keydown", keepFocus);
			document.body.style.overflow = previousOverflow;
			trigger?.focus();
		};
	}, [open]);

	function close() {
		setOpen(false);
	}

	return (
		<>
			<button
				ref={triggerRef}
				type="button"
				aria-label={`Perbesar gambar: ${title}`}
				onClick={() => setOpen(true)}
				className="group block w-full max-w-[260px] overflow-hidden rounded-xl border border-brand-100 bg-white text-left transition hover:border-brand-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-600 focus-visible:ring-offset-2"
			>
				<Screenshot
					src={src}
					mobileSrc={mobileSrc}
					alt=""
					highlight={highlight}
					mobileHighlight={mobileHighlight}
					preview
				/>
				<span className="flex items-center gap-2 px-3 py-2 text-xs font-semibold text-brand-800 group-hover:text-brand-950">
					<Maximize2 size={14} aria-hidden="true" />
					Perbesar gambar
				</span>
			</button>
			{open ? (
				<ModalDialog
					title={title}
					labelledBy={titleId}
					onClose={close}
					closeOnEscape
					closeOnBackdrop
					wrapperClassName="fixed inset-0 z-50 overflow-y-auto bg-slate-950/70 p-3 sm:p-5"
					contentClassName="mx-auto w-full max-w-7xl rounded-2xl bg-[#fffefa] p-4 shadow-2xl sm:p-5"
					bodyClassName="mt-4"
					closeButton={
						<button
							ref={closeRef}
							type="button"
							onClick={close}
							aria-label="Tutup gambar"
							className="rounded-lg p-2 text-slate-600 hover:bg-brand-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-600"
						>
							<X size={20} />
						</button>
					}
				>
					<div className="max-h-[calc(100dvh-7rem)] overflow-y-auto rounded-xl border border-brand-100 bg-[#f4f7f1]">
						<Screenshot
							src={src}
							mobileSrc={mobileSrc}
							alt={alt}
							highlight={highlight}
							mobileHighlight={mobileHighlight}
						/>
					</div>
				</ModalDialog>
			) : null}
		</>
	);
}
