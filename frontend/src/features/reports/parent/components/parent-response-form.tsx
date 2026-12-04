"use client";

import { useEffect, useState, type FormEvent } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { api } from "@/lib/api";

type Response = { content: string | null; updatedAt: string | null };

export function ParentResponseForm({ versionId }: { versionId: string }) {
	const [content, setContent] = useState("");
	const [notice, setNotice] = useState("");
	const path = `/parent/book/versions/${versionId}/response`;
	const response = useQuery({
		queryKey: ["parent-response", versionId],
		queryFn: () => api<Response>(path),
	});
	useEffect(() => {
		if (response.data) setContent(response.data.content ?? "");
	}, [response.data]);
	const save = useMutation({
		mutationFn: () => api<Response>(path, { method: "PUT", body: JSON.stringify({ content }) }),
		onSuccess: () => setNotice("Tanggapan berhasil dikirim."),
	});
	function submit(event: FormEvent) {
		event.preventDefault();
		setNotice("");
		if (!content.trim()) {
			setNotice("Tanggapan wajib diisi.");
			return;
		}
		save.mutate();
	}
	return (
		<section className="mx-auto max-w-5xl px-4 pb-8 print:hidden">
			<form onSubmit={submit} className="rounded-2xl border border-[#e5e7dc] bg-white p-5">
				<h2 className="text-lg font-bold">Tanggapan wali</h2>
				{response.isLoading ? (
					<p role="status" className="mt-3 text-sm">
						Memuat tanggapan…
					</p>
				) : response.isError ? (
					<p role="alert" className="mt-3 text-sm text-red-700">
						Tanggapan tidak dapat dimuat.{" "}
						<button type="button" className="underline" onClick={() => void response.refetch()}>
							Coba lagi
						</button>
					</p>
				) : (
					<>
						<label className="sr-only" htmlFor="guardian-response">
							Tanggapan wali
						</label>
						<textarea
							id="guardian-response"
							className="mt-3 min-h-32 w-full rounded-xl border border-slate-300 p-3 text-sm"
							placeholder="Tulis tanggapan atau pesan…"
							maxLength={5000}
							value={content}
							onChange={(event) => {
								setContent(event.target.value);
								setNotice("");
							}}
						/>
						{notice ? (
							<p role="status" className="mt-2 text-sm">
								{notice}
							</p>
						) : null}
						{save.isError ? (
							<p role="alert" className="mt-2 text-sm text-red-700">
								Tanggapan belum dapat dikirim. Periksa koneksi dan coba lagi.
							</p>
						) : null}
						<Button type="submit" className="mt-3" disabled={save.isPending}>
							{save.isPending ? "Mengirim…" : "Kirim tanggapan"}
						</Button>
					</>
				)}
			</form>
		</section>
	);
}
