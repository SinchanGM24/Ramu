"use client";

import { FormEvent, useState } from "react";
import { ModalDialog } from "@/components/shared/modal-dialog";
import { Button } from "@/components/ui/button";
import type { ArchivedStudent } from "../types";

export function ReverseGraduationDialog({
	student,
	pending,
	error,
	onClose,
	onSubmit,
}: {
	student: ArchivedStudent;
	pending: boolean;
	error: string;
	onClose: () => void;
	onSubmit: (reason: string) => void;
}) {
	const [reason, setReason] = useState("");
	function submit(event: FormEvent<HTMLFormElement>) {
		event.preventDefault();
		if (reason.trim() && !pending) onSubmit(reason.trim());
	}
	return (
		<ModalDialog
			title="Batalkan kelulusan"
			description={`Kelulusan ${student.name} akan dibatalkan dan status murid kembali aktif. Riwayat tetap tersimpan.`}
			labelledBy="reverse-graduation-title"
			onClose={onClose}
			closeOnEscape={!pending}
			closeOnBackdrop={!pending}
			contentClassName="mx-auto my-8 w-full max-w-lg rounded-2xl border border-[#e3e6dc] bg-[#fffdf8] p-6 shadow-panel"
			bodyClassName="mt-5"
		>
			<form onSubmit={submit} className="space-y-4">
				<label className="block text-sm font-semibold">
					Alasan pembatalan
					<textarea
						autoFocus
						required
						value={reason}
						onChange={(event) => setReason(event.target.value)}
						maxLength={1000}
						className="mt-1 min-h-28 w-full rounded-xl border border-[#dfe3d9] bg-white p-3 font-normal"
					/>
				</label>
				{error ? (
					<p role="alert" className="text-sm text-red-700">
						{error}
					</p>
				) : null}
				<div className="flex justify-end gap-2">
					<Button type="button" variant="secondary" disabled={pending} onClick={onClose}>
						Tutup
					</Button>
					<Button type="submit" disabled={pending || !reason.trim()}>
						{pending ? "Memproses…" : "Batalkan kelulusan"}
					</Button>
				</div>
			</form>
		</ModalDialog>
	);
}
