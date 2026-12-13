"use client";
import { useAcademicTerminology } from "@/features/academic/terminology";

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { api } from "@/lib/api";
import { localDate } from "@/lib/local-date";
import { useSchoolTimeZone } from "@/features/settings/school-time-zone";
import { LifecycleActionPanel } from "./lifecycle-action-panel";
import { TransferStudentList } from "./transfer-student-list";
import type { LifecycleClassGroup, LifecycleProposal, LifecycleStudent } from "../types";

export function TransferDialog({
	students,
	onClose,
	onSuccess,
	onError,
	isTeacher,
	initialProposal,
}: {
	students: LifecycleStudent[];
	onClose: () => void;
	onSuccess: (message: string) => Promise<void>;
	onError: (message: string) => void;
	isTeacher: boolean;
	initialProposal?: LifecycleProposal | null;
}) {
	const { term } = useAcademicTerminology();
	const previousItems = initialProposal?.payload.items ?? [];
	const previousTargets = new Set(previousItems.map((item) => item.targetClassGroupId));
	const [target, setTarget] = useState(
		previousTargets.size === 1 ? (previousItems[0]?.targetClassGroupId ?? "") : "",
	);
	const timeZone = useSchoolTimeZone();
	const [effectiveOn, setEffectiveOn] = useState(
		previousItems[0]?.effectiveOn ?? localDate(new Date(), timeZone),
	);
	const [reason, setReason] = useState(initialProposal?.reason ?? "");
	const [saving, setSaving] = useState(false);
	const classGroups = useQuery({
		queryKey: ["academic", "class-groups", "active"],
		queryFn: () => api<LifecycleClassGroup[]>("/academic/class-groups?activeOnly=true"),
	});
	const targetName = classGroups.data?.find((group) => group.id === target)?.name;
	const studentsAlreadyInTarget = target
		? students.filter((student) =>
				student.class_group_id
					? student.class_group_id === target
					: Boolean(targetName && student.class_name === targetName),
			)
		: [];
	const isToday = effectiveOn === localDate(new Date(), timeZone);
	const hasConflict = isToday && studentsAlreadyInTarget.length > 0;
	const valid = students.length > 0 && Boolean(target) && !hasConflict;
	async function submit() {
		if (!valid) return;
		setSaving(true);
		onError("");
		try {
			const result = await api<{ processed?: number; submitted?: number }>(
				isTeacher ? "/lifecycle/proposals/transfers" : "/lifecycle/transfers",
				{
					method: "POST",
					body: JSON.stringify({
						items: students.map((student) => ({
							studentId: student.id,
							targetClassGroupId: target,
							effectiveOn,
							reason: reason || undefined,
						})),
						reason: reason || undefined,
						resubmittedFromRequestId: initialProposal?.id,
					}),
				},
			);
			await onSuccess(
				isTeacher
					? initialProposal
						? `${result.submitted} pengajuan perpindahan yang diperbaiki telah dikirim ke Kepala Sekolah.`
						: `${result.submitted} pengajuan perpindahan telah dikirim ke Kepala Sekolah.`
					: `${result.processed} murid berhasil dipindahkan.`,
			);
		} catch (error) {
			onError(error instanceof Error ? error.message : "Perpindahan tidak dapat diproses.");
		} finally {
			setSaving(false);
		}
	}
	return (
		<LifecycleActionPanel
			title={initialProposal ? "Perbaiki pengajuan perpindahan" : term("Atur perpindahan kelas")}
			onClose={onClose}
		>
			{initialProposal?.review_note ? (
				<p className="mt-3 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-900">
					<b>Catatan Kepala Sekolah:</b> {initialProposal.review_note}
				</p>
			) : null}
			<div className="mt-5 grid gap-3 md:grid-cols-2">
				<label className="text-sm font-medium">
					{term("Kelas tujuan")}
					<select
						value={target}
						onChange={(event) => setTarget(event.target.value)}
						className="mt-1 w-full rounded-xl border p-3"
					>
						<option value="">{term("Pilih kelas")}</option>
						{classGroups.data?.map((group) => (
							<option key={group.id} value={group.id}>
								{group.name}
							</option>
						))}
					</select>
				</label>
				<label className="text-sm font-medium">
					Tanggal efektif
					<input
						type="date"
						value={effectiveOn}
						onChange={(event) => setEffectiveOn(event.target.value)}
						className="mt-1 w-full rounded-xl border p-3"
					/>
				</label>
				<label className="text-sm font-medium md:col-span-2">
					Alasan atau catatan (opsional)
					<textarea
						value={reason}
						onChange={(event) => setReason(event.target.value)}
						className="mt-1 min-h-20 w-full rounded-xl border p-3"
					/>
				</label>
			</div>
			{previousTargets.size > 1 ? (
				<p className="mt-4 text-sm text-amber-800">
					Pengajuan sebelumnya memiliki beberapa tujuan. Pilih satu tujuan untuk semua murid.
				</p>
			) : null}
			{studentsAlreadyInTarget.length > 0 ? (
				<div
					role={hasConflict ? "alert" : "status"}
					className="mt-4 rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900"
				>
					<p>
						{studentsAlreadyInTarget.map((student) => student.name).join(", ")} saat ini sudah
						berada di {targetName}.
					</p>
					<p className="mt-1">
						{hasConflict
							? "Pilih tujuan lain atau batalkan dan hapus murid tersebut dari pilihan sebelum melanjutkan."
							: "Periksa kembali penempatan murid pada tanggal efektif yang dipilih."}
					</p>
				</div>
			) : null}
			<TransferStudentList students={students} />
			<div className="mt-6 flex justify-end gap-2">
				<Button variant="secondary" onClick={onClose}>
					Batal
				</Button>
				<Button disabled={!valid || saving} onClick={() => void submit()}>
					{saving ? "Memproses…" : isTeacher ? "Ajukan perpindahan" : "Konfirmasi perpindahan"}
				</Button>
			</div>
		</LifecycleActionPanel>
	);
}
