"use client";

import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Trash2 } from "lucide-react";
import { ModalDialog } from "@/components/shared/modal-dialog";
import { Button } from "@/components/ui/button";
import { useAcademicTerminology } from "@/features/academic/terminology";
import { api } from "@/lib/api";
import type { ClassPeriod } from "../types";

export function ClassDeleteDialog({
	period,
	onClose,
}: {
	period: ClassPeriod;
	onClose: () => void;
}) {
	const { term } = useAcademicTerminology();
	const queryClient = useQueryClient();
	const [pending, setPending] = useState(false);
	const [error, setError] = useState("");
	async function remove() {
		if (pending) return;
		setPending(true);
		setError("");
		try {
			await api(`/academic/class-groups/${period.class_group_id}`, { method: "DELETE" });
			await Promise.all([
				queryClient.invalidateQueries({ queryKey: ["academic", "class-periods"] }),
				queryClient.invalidateQueries({ queryKey: ["academic", "class-groups"] }),
			]);
			onClose();
		} catch (reason) {
			setError(reason instanceof Error ? reason.message : term("Kelas tidak dapat dihapus."));
		} finally {
			setPending(false);
		}
	}
	return (
		<ModalDialog
			title="Tindakan berisiko"
			description={`${term("Hapus kelas hanya jika kelas ini tidak lagi diperlukan.")} ${term("Kelas yang sudah memiliki penempatan murid atau riwayat akademik tidak dapat dihapus.")}`}
			onClose={() => {
				if (!pending) onClose();
			}}
			labelledBy="class-delete-title"
			contentClassName="mx-auto my-8 w-full max-w-md rounded-2xl bg-white p-5 shadow-2xl"
			bodyClassName="mt-5"
			closeOnEscape={!pending}
			closeOnBackdrop={!pending}
		>
			<p className="text-sm text-slate-700">
				{term("Kelas yang akan dihapus")}: <strong>{period.name}</strong>
			</p>
			{error ? (
				<p role="alert" className="mt-3 text-sm text-red-700">
					{error}
				</p>
			) : null}
			<div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
				<Button type="button" variant="secondary" disabled={pending} onClick={onClose} autoFocus>
					Batal
				</Button>
				<Button type="button" variant="danger" disabled={pending} onClick={() => void remove()}>
					<Trash2 size={16} /> {pending ? "Menghapus..." : term("Hapus kelas")}
				</Button>
			</div>
		</ModalDialog>
	);
}
