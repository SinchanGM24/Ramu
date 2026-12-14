"use client";

import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Camera } from "lucide-react";
import { api, API_URL } from "@/lib/api";
import { PHOTO_SOURCE_LIMIT } from "../photo-crop";
import { StudentPhotoCropDialog } from "./student-photo-crop-dialog";

export function StudentPhoto({
	studentId,
	hasPhoto,
	canEdit,
}: {
	studentId: string;
	hasPhoto: boolean;
	canEdit: boolean;
}) {
	const queryClient = useQueryClient();
	const [file, setFile] = useState<File | null>(null);
	const [pending, setPending] = useState(false);
	const [message, setMessage] = useState("");
	const [revision, setRevision] = useState(0);
	async function upload(croppedPhoto: File) {
		if (pending) return;
		const body = new FormData();
		body.append("file", croppedPhoto);
		setPending(true);
		setMessage("");
		try {
			await api(`/students/${studentId}/photo`, { method: "POST", body });
			await queryClient.invalidateQueries({ queryKey: ["student", studentId] });
			setRevision((value) => value + 1);
			setFile(null);
			setMessage("Foto murid tersimpan.");
		} catch (error) {
			throw error instanceof Error ? error : new Error("Foto belum dapat diunggah.");
		} finally {
			setPending(false);
		}
	}
	return (
		<section className="mb-6 rounded-2xl border border-[#e5e7dc] bg-white p-5">
			<h2 className="flex items-center gap-2 font-bold text-brand-950">
				<Camera size={18} /> Foto murid
			</h2>
			<p className="mt-1 text-sm text-[#637065]">
				Foto digunakan pada identitas raport. Pilih JPG, PNG, atau WebP dengan ukuran awal maksimal
				25 MB; hasilnya akan disesuaikan hingga maksimal 2 MB.
			</p>
			<div className="mt-4 flex flex-wrap items-center gap-4">
				{hasPhoto ? (
					<img
						src={`${API_URL}/api/students/${studentId}/photo?v=${revision}`}
						alt="Foto murid"
						className="h-36 w-28 rounded-xl object-cover"
					/>
				) : (
					<div className="grid h-36 w-28 place-items-center rounded-xl bg-brand-50 text-sm text-brand-700">
						Belum ada foto
					</div>
				)}
				{canEdit ? (
					<div>
						<input
							type="file"
							accept="image/jpeg,image/png,image/webp"
							onChange={(event) => {
								const selected = event.target.files?.[0];
								event.target.value = "";
								if (!selected) return;
								if (!["image/jpeg", "image/png", "image/webp"].includes(selected.type)) {
									setMessage("Pilih foto JPG, PNG, atau WebP.");
									return;
								}
								if (selected.size > PHOTO_SOURCE_LIMIT) {
									setMessage("Ukuran foto awal maksimal 25 MB.");
									return;
								}
								setMessage("");
								setFile(selected);
							}}
							aria-label="Pilih foto murid"
						/>
					</div>
				) : null}
			</div>
			{message ? (
				<p role="status" className="mt-3 text-sm text-[#526156]">
					{message}
				</p>
			) : null}
			{file ? (
				<StudentPhotoCropDialog
					file={file}
					pending={pending}
					onClose={() => setFile(null)}
					onUpload={upload}
				/>
			) : null}
		</section>
	);
}
