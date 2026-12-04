import { useState, type FormEvent } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { api } from "@/lib/api";

export function ClassAgeEditor({
	groupId,
	ageMin,
	ageMax,
}: {
	groupId: string;
	ageMin?: number | null;
	ageMax?: number | null;
}) {
	const [min, setMin] = useState(ageMin?.toString() ?? "");
	const [max, setMax] = useState(ageMax?.toString() ?? "");
	const [error, setError] = useState("");
	const [notice, setNotice] = useState("");
	const client = useQueryClient();
	const update = useMutation({
		mutationFn: () =>
			api(`/academic/class-groups/${groupId}`, {
				method: "POST",
				body: JSON.stringify({
					ageMin: min === "" ? null : Number(min),
					ageMax: max === "" ? null : Number(max),
				}),
			}),
		onSuccess: () => {
			setError("");
			setNotice("Rentang usia berhasil disimpan.");
			void client.invalidateQueries({ queryKey: ["academic", "class-periods"] });
			void client.invalidateQueries({ queryKey: ["academic", "class-groups"] });
			void client.invalidateQueries({ queryKey: ["report-preview"] });
		},
	});
	function submit(event: FormEvent) {
		event.preventDefault();
		setNotice("");
		setError("");
		if ((min === "") !== (max === "") || (min !== "" && Number(min) > Number(max))) {
			setError("Isi kedua batas rentang usia dengan urutan yang sesuai.");
			return;
		}
		update.mutate();
	}
	return (
		<form onSubmit={submit} className="mt-4 rounded-xl border border-slate-200 p-3">
			<p className="text-sm font-semibold">Rentang usia (opsional)</p>
			<div className="mt-2 grid grid-cols-2 gap-3">
				<label className="text-sm">
					Usia minimum (tahun)
					<input
						value={min}
						onChange={(e) => {
							setMin(e.target.value);
							setNotice("");
							setError("");
							update.reset();
						}}
						disabled={update.isPending}
						type="number"
						min="0"
						max="18"
						step="1"
						className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2"
					/>
				</label>
				<label className="text-sm">
					Usia maksimum (tahun)
					<input
						value={max}
						onChange={(e) => {
							setMax(e.target.value);
							setNotice("");
							setError("");
							update.reset();
						}}
						disabled={update.isPending}
						type="number"
						min="0"
						max="18"
						step="1"
						className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2"
					/>
				</label>
			</div>
			{notice ? (
				<p role="status" className="mt-2 text-sm text-emerald-700">
					{notice}
				</p>
			) : null}
			{error || update.error ? (
				<p role="alert" className="mt-2 text-sm text-red-700">
					{error ||
						(update.error instanceof Error
							? update.error.message
							: "Rentang usia belum dapat disimpan.")}
				</p>
			) : null}
			<Button type="submit" variant="secondary" className="mt-3" disabled={update.isPending}>
				{update.isPending ? "Menyimpan…" : "Simpan rentang usia"}
			</Button>
		</form>
	);
}
