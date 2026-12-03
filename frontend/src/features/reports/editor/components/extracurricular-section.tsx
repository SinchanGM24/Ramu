import { useState, type FormEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { Button } from "@/components/ui/button";

type Grade = "A" | "B" | "C" | "D";
type Activity = { id: string; activity_name: string; grade: Grade };
const grades: Grade[] = ["A", "B", "C", "D"];

export function ExtracurricularSection({
	reportId,
	editable,
}: {
	reportId: string;
	editable: boolean;
}) {
	const queryClient = useQueryClient();
	const [activityName, setActivityName] = useState("");
	const [grade, setGrade] = useState<Grade>("A");
	const [message, setMessage] = useState("");
	const [error, setError] = useState("");
	const key = ["report-extracurricular", reportId];
	const activities = useQuery({
		queryKey: key,
		queryFn: () => api<Activity[]>(`/reports/${reportId}/extracurricular`),
	});
	const refresh = () => {
		void queryClient.invalidateQueries({ queryKey: key });
		void queryClient.invalidateQueries({ queryKey: ["report-preview", reportId] });
		void queryClient.invalidateQueries({ queryKey: ["reports", reportId, "review-summary"] });
	};
	const save = useMutation({
		mutationFn: ({
			activityName,
			grade,
		}: {
			activityName: string;
			grade: Grade;
			isNew?: boolean;
		}) =>
			api(`/reports/${reportId}/extracurricular`, {
				method: "POST",
				body: JSON.stringify({ activityName, grade }),
			}),
		onSuccess: (_, input) => {
			if (input.isNew) {
				setActivityName("");
				setGrade("A");
			}
			setMessage("Kegiatan tersimpan.");
			setError("");
			refresh();
		},
		onError: (cause) => {
			setMessage("");
			setError(cause instanceof Error ? cause.message : "Kegiatan belum dapat disimpan.");
		},
	});
	const remove = useMutation({
		mutationFn: (id: string) =>
			api(`/reports/${reportId}/extracurricular/${id}`, { method: "DELETE" }),
		onSuccess: () => {
			setMessage("Kegiatan dihapus.");
			setError("");
			refresh();
		},
		onError: (cause) => {
			setMessage("");
			setError(cause instanceof Error ? cause.message : "Kegiatan belum dapat dihapus.");
		},
	});
	function submit(event: FormEvent<HTMLFormElement>) {
		event.preventDefault();
		const name = activityName.trim();
		if (name.length < 2) {
			setError("Nama kegiatan harus terdiri dari minimal 2 karakter.");
			return;
		}
		setError("");
		setMessage("");
		save.mutate({ activityName: name, grade, isNew: true });
	}
	const pending = save.isPending || remove.isPending;
	return (
		<section
			className="mt-6 border-t border-slate-200 pt-5"
			aria-labelledby="extracurricular-title"
		>
			<h3 id="extracurricular-title" className="text-sm font-semibold text-slate-800">
				Ekstrakurikuler
			</h3>
			<p className="mt-1 text-sm text-slate-600">
				Tambahkan kegiatan dan nilai murid untuk semester ini.
			</p>
			{activities.isLoading ? (
				<p className="mt-3 text-sm text-slate-600">Memuat kegiatan...</p>
			) : activities.isError ? (
				<div className="mt-3" role="alert">
					<p className="text-sm text-red-700">Kegiatan belum dapat dimuat.</p>
					<Button
						type="button"
						variant="secondary"
						className="mt-2"
						onClick={() => void activities.refetch()}
					>
						Coba lagi
					</Button>
				</div>
			) : activities.data?.length ? (
				<ul className="mt-4 space-y-2">
					{activities.data.map((activity) => (
						<li
							key={activity.id}
							className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50 px-4 py-3"
						>
							<span className="min-w-0 break-words text-sm font-medium text-slate-800">
								{activity.activity_name}
							</span>
							<div className="flex items-center gap-3">
								<label className="flex items-center gap-2 text-sm text-slate-600">
									Nilai{" "}
									<select
										aria-label={`Nilai ${activity.activity_name}`}
										value={activity.grade}
										disabled={!editable || pending}
										onChange={(event) => {
											setMessage("");
											setError("");
											save.mutate({
												activityName: activity.activity_name,
												grade: event.target.value as Grade,
											});
										}}
										className="rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-slate-800"
									>
										{grades.map((item) => (
											<option key={item} value={item}>
												{item}
											</option>
										))}
									</select>
								</label>
								{editable && (
									<Button
										type="button"
										variant="secondary"
										disabled={pending}
										onClick={() => {
											if (window.confirm(`Hapus kegiatan ${activity.activity_name}?`)) {
												setMessage("");
												setError("");
												remove.mutate(activity.id);
											}
										}}
									>
										Hapus
									</Button>
								)}
							</div>
						</li>
					))}
				</ul>
			) : (
				<p className="mt-3 text-sm text-slate-600">Belum ada kegiatan ekstrakurikuler.</p>
			)}
			{editable && (
				<form className="mt-4 flex flex-col items-end gap-3 sm:flex-row" onSubmit={submit}>
					<label className="w-full flex-1 text-sm font-medium text-slate-700">
						Nama kegiatan
						<input
							required
							minLength={2}
							maxLength={160}
							value={activityName}
							disabled={pending}
							onChange={(event) => setActivityName(event.target.value)}
							placeholder="Contoh: Menari"
							className="mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-100"
						/>
					</label>
					<label className="w-full text-sm font-medium text-slate-700 sm:w-24">
						Nilai
						<select
							value={grade}
							disabled={pending}
							onChange={(event) => setGrade(event.target.value as Grade)}
							className="mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5"
						>
							{grades.map((item) => (
								<option key={item} value={item}>
									{item}
								</option>
							))}
						</select>
					</label>
					<Button type="submit" disabled={pending || activities.isLoading || activities.isError}>
						{save.isPending ? "Menyimpan…" : "Tambah kegiatan"}
					</Button>
				</form>
			)}
			{error && (
				<p role="alert" className="mt-3 text-sm text-red-700">
					{error}
				</p>
			)}
			{message && (
				<p role="status" className="mt-3 text-sm text-emerald-700">
					{message}
				</p>
			)}
		</section>
	);
}
