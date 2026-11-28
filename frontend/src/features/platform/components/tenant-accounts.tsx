"use client";

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { PaginationControls } from "@/components/shared/pagination-controls";
import { api } from "@/lib/api";
import type { Paginated, PlatformAccount } from "../types";

const roles: Record<PlatformAccount["role"], string> = {
	SCHOOL_ADMIN: "Admin sekolah",
	TEACHER: "Guru",
	PRINCIPAL: "Kepala sekolah",
};

export function TenantAccounts({ schoolId }: { schoolId: string }) {
	const [page, setPage] = useState(1);
	const accounts = useQuery({
		queryKey: ["platform-tenant-accounts", schoolId, page],
		queryFn: () =>
			api<Paginated<PlatformAccount>>(
				`/platform/accounts?${new URLSearchParams({ schoolId, page: String(page) })}`,
			),
	});
	const rows = accounts.data?.data ?? [];
	const message = accounts.isLoading
		? "Memuat akun…"
		: accounts.isError
			? "Akun tidak dapat dimuat."
			: !rows.length
				? "Belum ada akun."
				: "";
	return (
		<section className="mt-5 border-t border-[#ead9cc] pt-4" aria-label="Akun tenant">
			<h3 className="font-semibold">Akun sekolah</h3>
			<p className="mt-1 text-sm text-slate-600">Daftar akun hanya dapat dilihat.</p>
			<div className="mt-3 hidden md:block">
				<table className="w-full table-fixed text-left text-sm">
					<colgroup>
						<col className="w-1/2" />
						<col className="w-1/4" />
						<col className="w-1/4" />
					</colgroup>
					<thead className="border-b border-[#e7e7dc] text-xs text-slate-500">
						<tr>
							<th className="px-4 py-3">Akun</th>
							<th className="px-4 py-3">Peran</th>
							<th className="px-4 py-3">Status</th>
						</tr>
					</thead>
					<tbody>
						{message ? (
							<tr>
								<td colSpan={3} className="px-4 py-8 text-center">
									{message}
								</td>
							</tr>
						) : (
							rows.map((account) => (
								<tr key={account.id} className="border-b border-slate-100 hover:bg-[#f5faf6]">
									<td className="break-words px-4 py-4">
										<p className="font-semibold">{account.name}</p>
										<p className="text-xs text-slate-500">{account.email}</p>
									</td>
									<td className="px-4 py-4">{roles[account.role]}</td>
									<td className="px-4 py-4">{account.is_active ? "Aktif" : "Ditangguhkan"}</td>
								</tr>
							))
						)}
					</tbody>
				</table>
			</div>
			<div className="mt-3 space-y-3 md:hidden">
				{message ? (
					<p className="py-4 text-sm" role={accounts.isError ? "alert" : "status"}>
						{message}
					</p>
				) : (
					rows.map((account) => (
						<article key={account.id} className="rounded-xl border border-[#dfcdbf] p-4">
							<p className="font-semibold">{account.name}</p>
							<p className="break-words text-sm text-slate-500">{account.email}</p>
							<p className="mt-2 text-sm">
								{roles[account.role]} · {account.is_active ? "Aktif" : "Ditangguhkan"}
							</p>
						</article>
					))
				)}
			</div>
			<PaginationControls
				page={page}
				pageSize={15}
				total={accounts.data?.total ?? 0}
				onPageChange={setPage}
				activeClassName="bg-[#765646] text-[#fff9f4]"
			/>
		</section>
	);
}
