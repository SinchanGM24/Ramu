import { useCallback, useEffect, useRef, useState } from "react";
import { api } from "@/lib/api";
import type { ReportWorkspace } from "../types";

export type SemesterDataValues = {
	weightKg: string;
	heightCm: string;
	headCircumferenceCm: string;
	sickDays: string;
	permissionDays: string;
	unexcusedDays: string;
};

function fromData(
	growth: ReportWorkspace["growth"],
	attendance: ReportWorkspace["attendance"],
): SemesterDataValues {
	return {
		weightKg: growth?.weight_kg?.toString() ?? "",
		heightCm: growth?.height_cm?.toString() ?? "",
		headCircumferenceCm: growth?.head_circumference_cm?.toString() ?? "",
		sickDays: attendance?.sick_days?.toString() ?? "0",
		permissionDays: attendance?.permission_days?.toString() ?? "0",
		unexcusedDays: attendance?.unexcused_days?.toString() ?? "0",
	};
}

function valid(values: SemesterDataValues) {
	const measurements = [values.weightKg, values.heightCm, values.headCircumferenceCm];
	const days = [values.sickDays, values.permissionDays, values.unexcusedDays];
	return (
		measurements.every(
			(value) =>
				value === "" ||
				(Number.isFinite(Number(value)) && Number(value) >= 0 && Number(value) <= 999.99),
		) &&
		days.every(
			(value) =>
				value !== "" &&
				Number.isSafeInteger(Number(value)) &&
				Number(value) >= 0 &&
				Number(value) <= 2147483647,
		)
	);
}

export function useSemesterAutosave({
	reportId,
	growth,
	attendance,
	editable,
	onSaved,
}: {
	reportId: string;
	growth: ReportWorkspace["growth"];
	attendance: ReportWorkspace["attendance"];
	editable: boolean;
	onSaved: () => void;
}) {
	const [values, setValues] = useState(() => fromData(growth, attendance));
	const [status, setStatus] = useState<"idle" | "pending" | "saving" | "saved" | "error">("idle");
	const [error, setError] = useState("");
	const current = useRef(values);
	const saved = useRef<string | null>(attendance ? JSON.stringify(values) : null);
	const dirty = useRef(false);
	const inflight = useRef<Promise<unknown> | null>(null);
	const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
	const savedCallback = useRef(onSaved);
	savedCallback.current = onSaved;

	useEffect(() => {
		if (dirty.current || inflight.current) return;
		const next = fromData(growth, attendance);
		current.current = next;
		saved.current = attendance ? JSON.stringify(next) : null;
		setValues(next);
	}, [growth, attendance]);
	useEffect(
		() => () => {
			if (timer.current) clearTimeout(timer.current);
		},
		[],
	);

	const flush = useCallback(async () => {
		if (timer.current) {
			clearTimeout(timer.current);
			timer.current = null;
		}
		if (!editable) throw new Error("Data akhir semester tidak dapat diubah saat ini.");
		try {
			while (true) {
				if (inflight.current) {
					await inflight.current;
					continue;
				}
				const snapshot = current.current;
				const serialized = JSON.stringify(snapshot);
				if (saved.current === serialized) return;
				if (!valid(snapshot))
					throw new Error(
						"Periksa data kehadiran dan pengukuran. Kehadiran harus berupa bilangan bulat minimal 0.",
					);
				setError("");
				setStatus("saving");
				const optional = (value: string) => (value === "" ? undefined : Number(value));
				const request = api(`/reports/${reportId}/semester-data`, {
					method: "PUT",
					body: JSON.stringify({
						weightKg: optional(snapshot.weightKg),
						heightCm: optional(snapshot.heightCm),
						headCircumferenceCm: optional(snapshot.headCircumferenceCm),
						sickDays: Number(snapshot.sickDays),
						permissionDays: Number(snapshot.permissionDays),
						unexcusedDays: Number(snapshot.unexcusedDays),
					}),
				});
				inflight.current = request;
				try {
					await request;
					saved.current = serialized;
				} finally {
					if (inflight.current === request) inflight.current = null;
				}
				if (JSON.stringify(current.current) === serialized) {
					dirty.current = false;
					setStatus("saved");
					savedCallback.current();
					return;
				}
			}
		} catch (cause) {
			dirty.current = true;
			setStatus("error");
			setError(
				cause instanceof Error ? cause.message : "Data akhir semester belum dapat disimpan.",
			);
			throw cause;
		}
	}, [editable, reportId]);

	function update(field: keyof SemesterDataValues, value: string) {
		const next = { ...current.current, [field]: value };
		current.current = next;
		dirty.current = true;
		setValues(next);
		setError("");
		setStatus("pending");
		if (timer.current) clearTimeout(timer.current);
		timer.current = setTimeout(() => {
			timer.current = null;
			void flush().catch(() => undefined);
		}, 1200);
	}
	return { values, status, error, update, flush };
}
