"use client";

import { useMutation, useQueryClient, useQuery } from "@tanstack/react-query";
import { Card } from "@/components/ui/card";
import { authSessionQueryOptions } from "@/features/auth/session";
import { api } from "@/lib/api";
import { useAcademicTerminology, type GroupTerminology } from "../../terminology";

export function TerminologySetting() {
	const { terminology, query, queryKey } = useAcademicTerminology();
	const session = useQuery(authSessionQueryOptions);
	const client = useQueryClient();
	const update = useMutation({
		mutationFn: (value: GroupTerminology) =>
			api<{ terminology: GroupTerminology }>("/academic/terminology", {
				method: "PATCH",
				body: JSON.stringify({ terminology: value }),
			}),
		onSuccess: (value) => client.setQueryData(queryKey, value),
	});
	if (session.data?.role !== "SCHOOL_ADMIN") return null;
	return (
		<Card className="mt-5">
			<div className="flex flex-wrap items-center justify-between gap-4">
				<div>
					<h2 className="font-bold text-brand-950">Istilah yang digunakan sekolah</h2>
					<p className="mt-1 text-sm text-slate-600">
						Pilih sebutan untuk penempatan murid di seluruh sekolah.
					</p>
				</div>
				<label className="text-sm font-semibold">
					Sebutan{" "}
					<select
						className="ml-2 rounded-xl border border-slate-300 bg-white px-3 py-2"
						value={terminology}
						disabled={query.isLoading || query.isError || update.isPending}
						onChange={(event) => update.mutate(event.target.value as GroupTerminology)}
					>
						<option value="KELOMPOK">Kelompok</option>
						<option value="KELAS">Kelas</option>
					</select>
				</label>
			</div>
			{query.isError || update.isError ? (
				<p role="alert" className="mt-2 text-sm text-red-700">
					Pengaturan istilah belum dapat disimpan atau dimuat.{" "}
					{query.isError ? (
						<button
							type="button"
							className="font-semibold underline"
							onClick={() => void query.refetch()}
						>
							Coba lagi
						</button>
					) : (
						"Coba pilih kembali."
					)}
				</p>
			) : null}
		</Card>
	);
}
