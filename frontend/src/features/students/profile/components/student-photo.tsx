"use client";

import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Camera } from "lucide-react";
import { Button } from "@/components/ui/button";
import { api, API_URL } from "@/lib/api";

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
	async function upload() {
		if (!file || pending) return;
		if (file.size > 5 * 1024 * 1024) {
			setMessage("Ukuran foto maksimal 5 MB.");
			return;
		}
		const body = new FormData();
		body.append("file", file);
		setPending(true);
		setMessage("");
		try {
			await api(`/students/${studentId}/photo`, { method: "POST", body });
			await queryClient.invalidateQueries({ queryKey: ["student", studentId] });
			setRevision((value) => value + 1);
			setFile(null);
			setMessage("Foto murid tersimpan.");
		} catch (error) {
			setMessage(error instanceof Error ? error.message : "Foto belum dapat diunggah.");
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
				Foto digunakan pada identitas raport. Pilih JPG, PNG, atau WebP maksimal 5 MB.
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
					<div className="space-y-3">
						<input
							key={revision}
							type="file"
							accept="image/jpeg,image/png,image/webp"
							onChange={(event) => setFile(event.target.files?.[0] ?? null)}
							aria-label="Pilih foto murid"
						/>
						<div>
							<Button type="button" disabled={!file || pending} onClick={() => void upload()}>
								{pending ? "Mengunggah..." : "Unggah foto"}
							</Button>
						</div>
					</div>
				) : null}
			</div>
			{message ? (
				<p role="status" className="mt-3 text-sm text-[#526156]">
					{message}
				</p>
			) : null}
		</section>
	);
}
