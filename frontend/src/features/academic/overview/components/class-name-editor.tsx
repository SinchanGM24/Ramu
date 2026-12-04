import { useState, type FormEvent } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { useAcademicTerminology } from "@/features/academic/terminology";
import { api } from "@/lib/api";

export function ClassNameEditor({
	groupId,
	name,
	onRenamed,
}: {
	groupId: string;
	name: string;
	onRenamed: (name: string) => void;
}) {
	const { term } = useAcademicTerminology();
	const queryClient = useQueryClient();
	const [value, setValue] = useState(name);
	const [editing, setEditing] = useState(false);
	const update = useMutation({
		mutationFn: (newName: string) =>
			api<{ name: string }>(`/academic/class-groups/${groupId}`, {
				method: "POST",
				body: JSON.stringify({ name: newName }),
			}),
		onSuccess: async (group) => {
			onRenamed(group.name);
			setValue(group.name);
			setEditing(false);
			const keys = [
				"academic",
				"students",
				"student",
				"student-requests",
				"lifecycle",
				"lifecycle-students",
				"reports",
				"report-workspace",
				"report-preview",
				"dashboard",
			];
			await queryClient.invalidateQueries({
				predicate: (query) => keys.includes(String(query.queryKey[0])),
			});
		},
	});
	function submit(event: FormEvent<HTMLFormElement>) {
		event.preventDefault();
		const trimmed = value.trim();
		if (trimmed.length < 2 || trimmed === name || update.isPending) return;
		update.mutate(trimmed);
	}
	return (
		<section className="mt-4 rounded-xl border border-slate-200 px-3 py-3">
			{editing ? (
				<form onSubmit={submit}>
					<label htmlFor="class-management-name" className="text-sm font-semibold text-slate-800">
						{term("Nama kelas")}
					</label>
					<div className="mt-2 flex flex-col gap-2 sm:flex-row">
						<input
							id="class-management-name"
							className="min-w-0 flex-1 rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-100"
							value={value}
							onChange={(event) => setValue(event.target.value)}
							minLength={2}
							maxLength={100}
							required
							disabled={update.isPending}
							autoFocus
						/>
						<Button
							type="submit"
							disabled={update.isPending || value.trim().length < 2 || value.trim() === name}
						>
							{update.isPending ? "Menyimpan…" : "Simpan"}
						</Button>
						<Button
							type="button"
							variant="ghost"
							disabled={update.isPending}
							onClick={() => {
								setValue(name);
								setEditing(false);
								update.reset();
							}}
						>
							Batal
						</Button>
					</div>
					{update.isError ? (
						<p role="alert" className="mt-2 text-sm text-red-700">
							{update.error instanceof Error
								? update.error.message
								: term("Nama kelas tidak dapat diubah. Coba lagi.")}
						</p>
					) : null}
				</form>
			) : (
				<div className="flex items-center justify-between gap-3">
					<div className="min-w-0">
						<p className="text-sm font-semibold text-slate-700">{term("Nama kelas")}</p>
						<p className="mt-1 break-words text-sm text-slate-900">{name}</p>
					</div>
					<Button type="button" variant="secondary" onClick={() => setEditing(true)}>
						Ubah nama
					</Button>
				</div>
			)}
		</section>
	);
}
