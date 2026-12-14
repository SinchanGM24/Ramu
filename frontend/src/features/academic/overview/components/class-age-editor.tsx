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
	const [age, setAge] = useState(
		ageMin != null && ageMax === ageMin + 1 && [3, 4, 5].includes(ageMin) ? String(ageMin) : "",
	);
	const [error, setError] = useState("");
	const [notice, setNotice] = useState("");
	const client = useQueryClient();
	const update = useMutation({
		mutationFn: () =>
			api(`/academic/class-groups/${groupId}`, {
				method: "POST",
				body: JSON.stringify({
					ageMin: Number(age),
					ageMax: Number(age) + 1,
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
		if (!["3", "4", "5"].includes(age)) {
			setError("Pilih kategori usia.");
			return;
		}
		update.mutate();
	}
	return (
		<form onSubmit={submit} className="mt-4 rounded-xl border border-slate-200 p-3">
			<label className="block text-sm font-semibold">
				Kategori usia
				<select
					required
					value={age}
					onChange={(event) => {
						setAge(event.target.value);
						setNotice("");
						setError("");
						update.reset();
					}}
					disabled={update.isPending}
					className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2"
				>
					<option value="" disabled>
						Pilih kategori usia
					</option>
					<option value="3">3–4 tahun</option>
					<option value="4">4–5 tahun</option>
					<option value="5">5–6 tahun</option>
				</select>
			</label>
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
