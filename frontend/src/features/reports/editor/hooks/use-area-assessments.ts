import { useEffect, useMemo, useRef, useState } from "react";
import { api, ApiError } from "@/lib/api";
import type { ReportArea, ReportScale } from "../types";

type Values = Record<string, string>;
type Phase = "idle" | "saving" | "error" | "refresh" | "conflict" | "locked";

export function useAreaAssessments({
	area,
	scales,
	reportId,
	storageScope,
	editable,
	refresh,
	onPendingChange,
}: {
	area: ReportArea;
	scales: ReportScale[];
	reportId: string;
	storageScope: string;
	editable: boolean;
	refresh: () => void;
	onPendingChange: (areaId: string, pending: boolean) => void;
}) {
	const indicators = useMemo(() => area.subAreas.flatMap((sub) => sub.indicators), [area.subAreas]);
	const [saved, setSaved] = useState<Values>(() =>
		Object.fromEntries(
			indicators.filter((item) => item.scaleOptionId).map((item) => [item.id, item.scaleOptionId!]),
		),
	);
	const [values, setValues] = useState<Values>(saved);
	const [phase, setPhase] = useState<Phase>("idle");
	const [conflictValues, setConflictValues] = useState<Values | null>(null);
	const [hydrated, setHydrated] = useState(false);
	const [storageAvailable, setStorageAvailable] = useState(true);
	const initial = useRef({ indicators, scales, saved });
	const storageKey = `ramu:assessment-draft:${storageScope}:${reportId}:${area.id}`;
	const dirty = indicators.some((item) => values[item.id] !== saved[item.id]);
	const complete = indicators.length > 0 && indicators.every((item) => Boolean(values[item.id]));
	const pending = (editable && (dirty || phase !== "idle")) || phase === "locked";

	useEffect(() => {
		try {
			const stored = JSON.parse(sessionStorage.getItem(storageKey) || "null") as {
				values?: Values;
				baseline?: Values;
			} | null;
			if (editable && stored?.values && stored.baseline) {
				const allowed = new Set(initial.current.scales.map((scale) => scale.id));
				const restored = Object.fromEntries(
					initial.current.indicators.flatMap((item) => {
						const value = stored.values?.[item.id];
						return typeof value === "string" && allowed.has(value) ? [[item.id, value]] : [];
					}),
				);
				const stale = initial.current.indicators.some(
					(item) =>
						(stored.baseline?.[item.id] ?? null) !== (initial.current.saved[item.id] ?? null),
				);
				if (stale) {
					setConflictValues(restored);
					setPhase("conflict");
				} else setValues((current) => ({ ...current, ...restored }));
			} else if (!editable && stored?.values && stored.baseline) setPhase("locked");
		} catch {
			setStorageAvailable(false);
		}
		setHydrated(true);
	}, [editable, storageKey]);

	useEffect(() => {
		if (!hydrated) return;
		onPendingChange(area.id, pending);
		if (phase === "conflict" || phase === "locked") return;
		try {
			if (editable && dirty)
				sessionStorage.setItem(storageKey, JSON.stringify({ values, baseline: saved }));
			else sessionStorage.removeItem(storageKey);
		} catch {
			setStorageAvailable(false);
		}
	}, [
		area.id,
		dirty,
		editable,
		hydrated,
		onPendingChange,
		pending,
		phase,
		saved,
		storageKey,
		values,
	]);
	useEffect(() => () => onPendingChange(area.id, false), [area.id, onPendingChange]);

	useEffect(() => {
		if (!hydrated || !editable || !dirty || !complete || phase !== "idle") return;
		const timer = window.setTimeout(async () => {
			setPhase("saving");
			try {
				await api(`/reports/${reportId}/workspace/areas/${area.id}/assessments`, {
					method: "PUT",
					body: JSON.stringify({
						assessments: indicators.map((item) => ({
							indicatorId: item.id,
							scaleOptionId: values[item.id],
							expectedScaleOptionId: saved[item.id] ?? null,
						})),
					}),
				});
				setSaved(values);
				setPhase("idle");
				refresh();
			} catch (error) {
				setPhase(error instanceof ApiError && error.status === 409 ? "refresh" : "error");
			}
		}, 800);
		return () => window.clearTimeout(timer);
	}, [
		area.id,
		complete,
		dirty,
		editable,
		hydrated,
		indicators,
		phase,
		refresh,
		reportId,
		saved,
		values,
	]);

	function choose(indicatorId: string, scaleOptionId: string) {
		onPendingChange(area.id, true);
		setPhase("idle");
		setValues((current) => ({ ...current, [indicatorId]: scaleOptionId }));
	}
	function resolveConflict(keepLocal: boolean) {
		setValues(keepLocal ? { ...saved, ...conflictValues } : saved);
		setConflictValues(null);
		setPhase("idle");
	}
	return {
		values,
		dirty,
		complete,
		phase,
		hydrated,
		storageAvailable,
		choose,
		resolveConflict,
		retry: () => setPhase("idle"),
	};
}
