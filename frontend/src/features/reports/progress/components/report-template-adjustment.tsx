import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { ConfirmationDialog } from "@/components/shared/confirmation-dialog";
import { ModalDialog } from "@/components/shared/modal-dialog";
import { Button } from "@/components/ui/button";
import { notifyActionSuccess } from "@/lib/action-notifications";
import { api } from "@/lib/api";
import type { ProgressItem } from "../types";

export function ReportTemplateAdjustment({ item }: { item: ProgressItem }) {
	const [open, setOpen] = useState(false);
	const client = useQueryClient();
	const oldAge = item.template_age_min;
	const newAge = item.current_age_min;
	const canReset =
		oldAge != null &&
		newAge != null &&
		[3, 4, 5].includes(newAge) &&
		item.current_age_max === newAge + 1 &&
		oldAge !== newAge;
	const reset = useMutation({
		mutationFn: () =>
			api(`/reports/${item.report_id}/workspace/reset-template`, {
				method: "POST",
				body: JSON.stringify({
					confirmed: true,
					expectedCurrentAge: newAge,
					expectedTemplateAge: oldAge,
				}),
			}),
		onSuccess: async () => {
			setOpen(false);
			await Promise.all([
				client.invalidateQueries({ queryKey: ["reports"] }),
				client.invalidateQueries({ queryKey: ["report-workspace", item.report_id] }),
				client.invalidateQueries({ queryKey: ["report-completeness", item.report_id] }),
			]);
			notifyActionSuccess("Draf dimulai ulang dengan template kelompok saat ini.");
		},
		onError: () => setOpen(false),
	});
	return (
		<div>
			<Button
				type="button"
				variant="secondary"
				className="min-h-9 px-2 text-xs"
				disabled={reset.isPending}
				onClick={() => {
					reset.reset();
					setOpen(true);
				}}
			>
				Penyesuaian raport
			</Button>
			{reset.error ? (
				<p role="alert" className="mt-1 max-w-48 text-xs text-red-700">
					{reset.error instanceof Error ? reset.error.message : "Draf belum dapat disesuaikan."}
				</p>
			) : null}
			{canReset ? (
				<ConfirmationDialog
					open={open}
					title="Sesuaikan template raport?"
					description={`Raport ${item.name} dibuat saat menggunakan template usia ${oldAge}–${oldAge + 1} tahun, sedangkan kelompok saat ini menggunakan usia ${newAge}–${newAge + 1} tahun. Jika dilanjutkan, draf dimulai ulang menggunakan template kelompok saat ini. Nilai indikator dan narasi draf akan dihapus dan harus diisi kembali. Data akhir semester tetap tersimpan.`}
					confirmLabel="Mulai ulang draf"
					confirmVariant="danger"
					pending={reset.isPending}
					onCancel={() => setOpen(false)}
					onConfirm={() => reset.mutate()}
				/>
			) : open ? (
				<ModalDialog
					title="Penyesuaian raport"
					labelledBy="report-template-adjustment-title"
					contentClassName="mx-auto my-8 w-full max-w-md rounded-2xl bg-white p-5 shadow-2xl"
					closeOnEscape
					closeOnBackdrop
					onClose={() => setOpen(false)}
					description={
						oldAge == null ||
						newAge == null ||
						![3, 4, 5].includes(newAge) ||
						item.current_age_max !== newAge + 1
							? "Kategori usia kelompok belum tersedia. Pastikan murid sudah ditempatkan pada kelompok dengan kategori usia yang sesuai."
							: `Template raport dan kelompok saat ini sama-sama menggunakan usia ${oldAge}–${oldAge + 1} tahun. Jika kelompoknya belum tepat, pindahkan murid ke kelompok yang sesuai terlebih dahulu.`
					}
				>
					<div className="mt-5 flex justify-end">
						<Button type="button" variant="secondary" onClick={() => setOpen(false)}>
							Tutup
						</Button>
					</div>
				</ModalDialog>
			) : null}
		</div>
	);
}
