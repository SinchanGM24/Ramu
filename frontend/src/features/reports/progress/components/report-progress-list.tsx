import { useAcademicTerminology } from "@/features/academic/terminology";
import Link from "next/link";
import { Search, UsersRound } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { PaginationControls } from "@/components/shared/pagination-controls";
import { StatusBadge } from "@/components/shared/status-badge";
import { ReportRevisionNote } from "@/features/reports/components/report-revision-note";
import type { ProgressItem } from "../types";
import { getReportDestination, pageSize, statusCopy } from "../utils";
import { ReportTemplateAdjustment } from "./report-template-adjustment";

type Props = {
	canAdjust: boolean;
	classes: { id: string; name: string }[];
	classGroupId: string;
	counts: {
		total: number;
		notCreated: number;
		draft: number;
		review: number;
		publish: number;
		published: number;
	};
	items: ProgressItem[];
	creatingStudentId: string | null;
	error: boolean;
	loading: boolean;
	page: number;
	search: string;
	total: number;
	onCreateDraft: (studentId: string) => void;
	onClassGroupIdChange: (value: string) => void;
	onPageChange: (page: number) => void;
	onRetry: () => void;
	onSearchChange: (value: string) => void;
};

export function ReportProgressList({
	canAdjust,
	classes,
	classGroupId,
	counts,
	creatingStudentId,
	error,
	items,
	loading,
	page,
	search,
	total,
	onCreateDraft,
	onClassGroupIdChange,
	onPageChange,
	onRetry,
	onSearchChange,
}: Props) {
	const { term } = useAcademicTerminology();
	return (
		<Card className="overflow-hidden p-0">
			<div className="flex flex-col gap-4 border-b border-[#e7e7dc] px-5 py-5 sm:flex-row sm:items-center sm:justify-between sm:px-6">
				<div>
					<h2 className="font-bold text-[#17251b]">Raport yang perlu diisi</h2>
					<p className="mt-1 text-sm text-[#637065]">
						Pilih murid untuk membuat draf atau melanjutkan pengisian raport.
					</p>
				</div>
				<div className="flex items-center gap-2 rounded-lg bg-[#f0f4ed] px-3 py-1.5 text-sm font-semibold text-[#526156]">
					<UsersRound className="size-4" />
					{counts.notCreated + counts.draft} murid
				</div>
			</div>
			<div className="grid gap-3 px-5 py-4 sm:px-6 md:grid-cols-[minmax(0,1fr)_240px]">
				<label className="relative block">
					<span className="sr-only">Cari nama murid</span>
					<Search
						className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-[#7b867d]"
						aria-hidden="true"
					/>
					<input
						value={search}
						onChange={(event) => onSearchChange(event.target.value)}
						placeholder="Cari nama murid"
						className="w-full rounded-xl border border-[#dfe3d9] bg-[#fffefa] py-2.5 pl-10 pr-3 text-sm text-[#17251b] outline-none transition placeholder:text-[#899188] focus:border-brand-500 focus:ring-2 focus:ring-brand-100"
					/>
				</label>
				<label>
					<span className="sr-only">{term("Filter kelas")}</span>
					<select
						value={classGroupId}
						onChange={(event) => onClassGroupIdChange(event.target.value)}
						className="w-full rounded-xl border border-[#dfe3d9] bg-[#fffefa] px-3 py-2.5 text-sm text-[#17251b]"
					>
						<option value="">{term("Semua kelas")}</option>
						{classes.map((item) => (
							<option key={item.id} value={item.id}>
								{item.name}
							</option>
						))}
					</select>
				</label>
			</div>
			<div className="hidden border-t border-[#edf0e8] md:block">
				<table className="w-full table-fixed text-left text-sm">
					<colgroup>
						<col className="w-[calc(35%_-_6.3rem)]" />
						<col className="w-[calc(25%_-_4.5rem)]" />
						<col className="w-[calc(40%_-_7.2rem)]" />
						<col className="w-[18rem]" />
					</colgroup>
					<thead className="border-b border-[#e7e9df] bg-[#f5f7f1] text-xs text-[#667168]">
						<tr>
							<th className="px-5 py-3 font-semibold sm:px-6">Murid</th>
							<th className="px-4 py-3 font-semibold">Tahap raport</th>
							<th className="px-4 py-3 font-semibold">Kelengkapan</th>
							<th className="px-5 py-3 text-right font-semibold sm:px-6">Tindakan</th>
						</tr>
					</thead>
					<tbody>
						{loading ? (
							<tr>
								<td colSpan={4} className="px-5 py-10 text-[#68746a]">
									Memuat raport murid…
								</td>
							</tr>
						) : error ? (
							<tr>
								<td colSpan={4} className="px-5 py-10 text-center text-red-700">
									Daftar raport belum dapat dimuat.{" "}
									<button type="button" className="font-semibold underline" onClick={onRetry}>
										Coba lagi
									</button>
								</td>
							</tr>
						) : !items.length ? (
							<tr>
								<td colSpan={4} className="px-5 py-12 text-center text-[#68746a]">
									Tidak ada murid yang cocok dengan pencarian.
								</td>
							</tr>
						) : (
							items.map((item) => {
								const next = getReportDestination(item);
								return (
									<tr
										key={item.id}
										className="border-b border-[#edf0e8] transition-colors hover:bg-[#f8faf5] last:border-0"
									>
										<td className="px-5 py-4 font-semibold text-[#17251b] sm:px-6">
											<p className="truncate" title={item.name}>
												{item.name}
											</p>
											<p className="mt-1 text-xs font-normal text-[#637065]">
												{item.class_name || term("Kelas belum tersedia")}
											</p>
											{item.status === "REVISION_REQUIRED" ? (
												<ReportRevisionNote compact note={item.revision_note} />
											) : null}
											<PublishedVersionNote item={item} />
										</td>
										<td className="px-4 py-4">
											{item.status ? (
												<StatusBadge tone={statusCopy[item.status].tone}>
													{statusCopy[item.status].label}
												</StatusBadge>
											) : (
												<span className="text-[#68746a]">Belum dibuat</span>
											)}
										</td>
										<td className="px-4 py-4">
											<CompletionProgress percent={item.completion_percent} />
										</td>
										<td className="px-5 py-4 text-right sm:px-6">
											<div className="flex items-start justify-end gap-2">
												{next ? (
													<Link href={next.href}>
														<Button variant="secondary" className="min-h-9 px-2 text-xs">
															{next.label}
														</Button>
													</Link>
												) : (
													<Button
														disabled={Boolean(creatingStudentId)}
														onClick={() => onCreateDraft(item.id)}
													>
														{creatingStudentId === item.id ? "Menyiapkan…" : "Buat draf"}
													</Button>
												)}
												{canAdjust &&
												["DRAFT", "REVISION_REQUIRED"].includes(item.status ?? "") &&
												item.report_id &&
												!item.latest_published_version_number ? (
													<ReportTemplateAdjustment item={item} />
												) : null}
											</div>
										</td>
									</tr>
								);
							})
						)}
					</tbody>
				</table>
			</div>
			<div className="space-y-3 border-t border-[#edf0e8] p-4 md:hidden">
				{loading ? (
					<p className="py-6 text-center text-sm text-[#68746a]">Memuat raport murid…</p>
				) : error ? (
					<p role="alert" className="py-6 text-center text-sm text-red-700">
						Daftar raport belum dapat dimuat.{" "}
						<button type="button" className="font-semibold underline" onClick={onRetry}>
							Coba lagi
						</button>
					</p>
				) : !items.length ? (
					<p className="py-8 text-center text-sm text-[#68746a]">
						Tidak ada murid yang cocok dengan pencarian.
					</p>
				) : (
					items.map((item) => {
						const next = getReportDestination(item);
						return (
							<article
								key={item.id}
								className="rounded-2xl border border-[#e7e9df] bg-[#fffefa] p-4"
							>
								<div className="flex items-start justify-between gap-3">
									<div>
										<h3 className="font-semibold text-[#17251b]">{item.name}</h3>
										<p className="mt-1 text-xs text-[#637065]">
											{item.class_name || term("Kelas belum tersedia")}
										</p>
										{item.status === "REVISION_REQUIRED" ? (
											<ReportRevisionNote compact note={item.revision_note} />
										) : null}
										<PublishedVersionNote item={item} />
									</div>
									{item.status ? (
										<StatusBadge tone={statusCopy[item.status].tone}>
											{statusCopy[item.status].label}
										</StatusBadge>
									) : (
										<span className="text-xs text-[#68746a]">Belum dibuat</span>
									)}
								</div>
								<div className="mt-4 border-t border-[#edf0e8] pt-3">
									<CompletionProgress percent={item.completion_percent} />
									<div className="mt-3 flex flex-wrap items-start gap-2">
										{next ? (
											<Link href={next.href}>
												<Button variant="secondary">{next.label}</Button>
											</Link>
										) : (
											<Button
												className="w-full"
												disabled={Boolean(creatingStudentId)}
												onClick={() => onCreateDraft(item.id)}
											>
												{creatingStudentId === item.id ? "Menyiapkan…" : "Buat draf"}
											</Button>
										)}
										{canAdjust &&
										["DRAFT", "REVISION_REQUIRED"].includes(item.status ?? "") &&
										item.report_id &&
										!item.latest_published_version_number ? (
											<ReportTemplateAdjustment item={item} />
										) : null}
									</div>
								</div>
							</article>
						);
					})
				)}
			</div>
			<div className="px-5 py-4 sm:px-6">
				<PaginationControls
					page={page}
					pageSize={pageSize}
					total={total}
					onPageChange={onPageChange}
				/>
			</div>
		</Card>
	);
}

function PublishedVersionNote({ item }: { item: ProgressItem }) {
	if (
		!item.latest_published_version_number ||
		!["DRAFT", "REVISION_REQUIRED"].includes(item.status ?? "")
	) {
		return null;
	}

	return (
		<p className="mt-1 text-xs font-medium text-amber-800">
			Koreksi versi {item.latest_published_version_number}; versi terbit sebelumnya tetap tersimpan.
		</p>
	);
}

function CompletionProgress({ percent }: { percent: number }) {
	const safePercent = Math.min(100, Math.max(0, percent));

	return (
		<div className="min-w-28">
			<div className="flex items-center justify-between gap-2 text-xs font-semibold text-[#526156]">
				<span>{safePercent}%</span>
				<span className="font-normal text-[#7b867d]">terisi</span>
			</div>
			<div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-[#e4eadf]">
				<div className="h-full rounded-full bg-brand-600" style={{ width: `${safePercent}%` }} />
			</div>
		</div>
	);
}
