"use client";
import { useAcademicTerminology } from "@/features/academic/terminology";

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { api } from "@/lib/api";
import { localDate } from "@/lib/local-date";
import { useSchoolTimeZone } from "@/features/settings/school-time-zone";
import { LifecycleActionPanel } from "./lifecycle-action-panel";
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
	const [defaultTarget, setDefaultTarget] = useState(previousItems[0]?.targetClassGroupId ?? "");
	const [destinations, setDestinations] = useState<Record<string, string>>(
		Object.fromEntries(previousItems.map((item) => [item.studentId, item.targetClassGroupId])),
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
	const valid = students.every((student) => destinations[student.id] || defaultTarget);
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
							targetClassGroupId: destinations[student.id] || defaultTarget,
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
					{term("\n\t\t\t\t\tKelas tujuan default\n\t\t\t\t\t")}
					<select
						value={defaultTarget}
						onChange={(event) => setDefaultTarget(event.target.value)}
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
			<h3 className="mt-6 font-bold">Tinjau murid dan tujuan</h3>
			<div className="mt-3 max-h-64 divide-y overflow-y-auto rounded-xl border">
				{students.map((student) => (
					<div key={student.id} className="grid gap-2 p-3 text-sm md:grid-cols-[1fr_220px]">
						<span>
							<b>{student.name}</b>
							<span className="ml-2 text-slate-500">
								{student.class_name || "Belum ditempatkan"}
							</span>
						</span>
						<select
							value={destinations[student.id] || defaultTarget}
							onChange={(event) =>
								setDestinations((value) => ({ ...value, [student.id]: event.target.value }))
							}
							className="rounded-lg border p-2"
						>
							<option value="">Pilih tujuan</option>
							{classGroups.data?.map((group) => (
								<option key={group.id} value={group.id}>
									{group.name}
								</option>
							))}
						</select>
					</div>
				))}
			</div>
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
