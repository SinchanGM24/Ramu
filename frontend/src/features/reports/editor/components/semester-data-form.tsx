import { forwardRef, useImperativeHandle } from "react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { ExtracurricularSection } from "./extracurricular-section";
import { useSemesterAutosave } from "../hooks/use-semester-autosave";
import type { ReportWorkspace } from "../types";

type SemesterDataFormProps = {
	attendance: ReportWorkspace["attendance"];
	editable: boolean;
	growth: ReportWorkspace["growth"];
	reportId: string;
	submitting: boolean;
	onSaved: () => void;
};

export type SemesterDataFormHandle = { flush: () => Promise<void> };

export const SemesterDataForm = forwardRef<SemesterDataFormHandle, SemesterDataFormProps>(
	function SemesterDataForm({ attendance, editable, growth, reportId, submitting, onSaved }, ref) {
		const { values, status, error, update, flush } = useSemesterAutosave({
			reportId,
			growth,
			attendance,
			editable,
			onSaved,
		});
		useImperativeHandle(ref, () => ({ flush }), [flush]);

		return (
			<Card id="data-akhir-semester" className="scroll-mt-6" data-report-semester-data="true">
				<div>
					<p className="text-xs font-bold text-brand-700">DATA AKHIR SEMESTER</p>
					<h2 className="mt-1 text-lg font-bold text-slate-900">Pertumbuhan dan kehadiran</h2>
				</div>
				<div className="mt-5 space-y-5">
					<fieldset disabled={!editable || submitting}>
						<legend className="text-sm font-semibold text-slate-800">Data pertumbuhan</legend>
						<p className="mt-1 text-sm text-slate-600">
							Opsional. Kosongkan pengukuran yang belum tersedia.
						</p>
						<div className="mt-3 grid gap-4 sm:grid-cols-3">
							<NumberField
								label="Berat badan (kg)"
								min="0"
								name="weightKg"
								step="0.01"
								value={values.weightKg}
								onChange={(value) => update("weightKg", value)}
							/>
							<NumberField
								label="Tinggi badan (cm)"
								min="0"
								name="heightCm"
								step="0.01"
								value={values.heightCm}
								onChange={(value) => update("heightCm", value)}
							/>
							<NumberField
								label="Lingkar kepala (cm)"
								min="0"
								name="headCircumferenceCm"
								step="0.01"
								value={values.headCircumferenceCm}
								onChange={(value) => update("headCircumferenceCm", value)}
							/>
						</div>
					</fieldset>
					<fieldset disabled={!editable || submitting} data-report-attendance="true">
						<legend className="text-sm font-semibold text-slate-800">Kehadiran</legend>
						<div className="mt-3 grid gap-4 sm:grid-cols-3">
							<NumberField
								label="Sakit (hari)"
								min="0"
								name="sickDays"
								required
								step="1"
								value={values.sickDays}
								onChange={(value) => update("sickDays", value)}
							/>
							<NumberField
								label="Izin (hari)"
								min="0"
								name="permissionDays"
								required
								step="1"
								value={values.permissionDays}
								onChange={(value) => update("permissionDays", value)}
							/>
							<NumberField
								label="Tanpa keterangan (hari)"
								min="0"
								name="unexcusedDays"
								required
								step="1"
								value={values.unexcusedDays}
								onChange={(value) => update("unexcusedDays", value)}
							/>
						</div>
					</fieldset>
					{editable && status !== "idle" ? (
						<div
							role={status === "error" ? "alert" : "status"}
							className={`text-sm ${status === "error" ? "text-red-700" : "text-slate-600"}`}
						>
							{status === "pending" ? (
								"Menunggu penyimpanan…"
							) : status === "saving" ? (
								"Menyimpan…"
							) : status === "saved" ? (
								"Tersimpan"
							) : (
								<>
									<p>Perubahan belum tersimpan. {error}</p>
									<Button
										type="button"
										variant="secondary"
										className="mt-2"
										disabled={submitting}
										onClick={() => void flush().catch(() => undefined)}
									>
										Coba lagi
									</Button>
								</>
							)}
						</div>
					) : null}
				</div>
				<ExtracurricularSection reportId={reportId} editable={editable && !submitting} />
			</Card>
		);
	},
);

function NumberField({
	label,
	min,
	name,
	required,
	step,
	value,
	onChange,
}: {
	label: string;
	min: string;
	name: string;
	required?: boolean;
	step: string;
	value: string;
	onChange: (value: string) => void;
}) {
	return (
		<label className="block text-sm font-medium text-slate-700">
			{label}
			<input
				min={min}
				name={name}
				required={required}
				step={step}
				type="number"
				value={value}
				onChange={(event) => onChange(event.target.value)}
				className="mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-100"
			/>
		</label>
	);
}
