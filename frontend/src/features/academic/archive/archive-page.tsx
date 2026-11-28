"use client";
import { useEffect, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { History, Search } from "lucide-react";
import { PageHeader } from "@/components/shared/page-header";
import { PaginationControls } from "@/components/shared/pagination-controls";
import { PeriodFilters } from "@/components/shared/period-filters";
import { Card } from "@/components/ui/card";
import { useDebouncedValue } from "@/hooks/use-debounced-value";
import { api } from "@/lib/api";
import { authSessionQueryOptions } from "@/features/auth/session";
import { ArchivedStudentsList } from "./components/archived-students-list";
import { ArchiveHistoryList } from "./components/archive-history-list";
import { ReverseGraduationDialog } from "./components/reverse-graduation-dialog";
import type { ArchivedStudent, ArchiveHistory } from "./types";
type Paginated<T> = { items: T[]; total: number; page: number; limit: number };

const pageSize = 10;

export function ArchivePage() {
	const qc = useQueryClient(),
		[search, setSearch] = useState(""),
		[studentPage, setStudentPage] = useState(1),
		[historyPage, setHistoryPage] = useState(1),
		[month, setMonth] = useState(""),
		[year, setYear] = useState(""),
		[notice, setNotice] = useState(""),
		[error, setError] = useState(""),
		[reversingStudentId, setReversingStudentId] = useState<string | null>(null),
		[selectedStudent, setSelectedStudent] = useState<ArchivedStudent | null>(null);
	const debouncedSearch = useDebouncedValue(search);
	const students = useQuery({
		queryKey: ["students", "archive", studentPage, debouncedSearch],
		queryFn: ({ signal }) =>
			api<Paginated<ArchivedStudent>>(
				`/students?page=${studentPage}&limit=${pageSize}&lifecycleStatus=GRADUATED&search=${encodeURIComponent(debouncedSearch)}`,
				{ signal },
			),
	});
	const session = useQuery(authSessionQueryOptions);
	const canReverseGraduation = session.data?.role === "SCHOOL_ADMIN";
	const history = useQuery({
		queryKey: ["lifecycle", "history", historyPage, debouncedSearch, month, year],
		queryFn: ({ signal }) =>
			api<Paginated<ArchiveHistory>>(
				`/lifecycle/history?page=${historyPage}&limit=${pageSize}&search=${encodeURIComponent(debouncedSearch)}&actions=GRADUATED,GRADUATION_REVERSED${month ? `&month=${month}` : ""}${year ? `&year=${year}` : ""}`,
				{ signal },
			),
	});
	const archived = students.data?.items ?? [];

	useEffect(() => {
		setStudentPage(1);
		setHistoryPage(1);
	}, [debouncedSearch]);
	async function reverse(studentId: string, reason: string) {
		if (reversingStudentId) return;
		setError("");
		setNotice("");
		setReversingStudentId(studentId);
		try {
			await api("/lifecycle/graduations/reverse", {
				method: "POST",
				body: JSON.stringify({
					studentId,
					effectiveOn: new Intl.DateTimeFormat("en-CA", {
						year: "numeric",
						month: "2-digit",
						day: "2-digit",
					}).format(new Date()),
					reason,
				}),
			});
			setNotice("Kelulusan dibatalkan dan murid kembali aktif.");
			setSelectedStudent(null);
			await Promise.all([
				qc.invalidateQueries({ queryKey: ["students"] }),
				qc.invalidateQueries({ queryKey: ["lifecycle", "history"] }),
			]);
		} catch (e) {
			setError(e instanceof Error ? e.message : "Kelulusan tidak dapat dibatalkan.");
		} finally {
			setReversingStudentId(null);
		}
	}
	return (
		<>
			<PageHeader
				eyebrow="Manajemen siswa"
				title="Arsip"
				description="Riwayat murid yang telah dinyatakan lulus tetap tersimpan bersama riwayat akademiknya."
			/>
			{error && !selectedStudent && (
				<p
					role="alert"
					className="mb-4 rounded-xl border border-red-100 bg-red-50 p-3 text-sm text-red-700"
				>
					{error}
				</p>
			)}
			{notice && (
				<p
					role="status"
					className="mb-4 rounded-xl border border-emerald-100 bg-emerald-50 p-3 text-sm text-emerald-700"
				>
					{notice}
				</p>
			)}
			<Card>
				<div className="flex flex-col gap-4 border-b border-[#e7e7dc] pb-4 sm:flex-row sm:items-end sm:justify-between">
					<div>
						<h2 className="font-bold tracking-[-0.02em] text-brand-950">Murid dalam arsip</h2>
						<p className="mt-1 text-sm text-[#637065]">
							Riwayat akademik tetap tersimpan setelah murid dinyatakan lulus.
						</p>
					</div>
					<p className="rounded-full bg-brand-50 px-3 py-1 text-sm font-medium text-brand-700">
						{students.data?.total ?? 0} murid
					</p>
				</div>
				<label className="relative mt-4 block">
					<span className="sr-only">Cari murid arsip</span>
					<Search
						className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-[#637065]"
						aria-hidden="true"
					/>
					<input
						value={search}
						onChange={(e) => setSearch(e.target.value)}
						placeholder="Cari nama atau nomor induk"
						className="w-full rounded-xl border border-[#dfe2d6] bg-white py-3 pl-9 pr-3 text-sm outline-none transition focus:border-brand-500 focus:ring-4 focus:ring-brand-50"
					/>
				</label>
				<ArchivedStudentsList
					students={archived}
					loading={students.isLoading}
					error={students.isError}
					canReverse={canReverseGraduation}
					onRetry={() => void students.refetch()}
					onReverse={(student) => {
						setError("");
						setSelectedStudent(student);
					}}
				/>
				<PaginationControls
					page={studentPage}
					pageSize={pageSize}
					total={students.data?.total ?? 0}
					onPageChange={setStudentPage}
				/>
			</Card>
			{selectedStudent ? (
				<ReverseGraduationDialog
					student={selectedStudent}
					pending={Boolean(reversingStudentId)}
					error={error}
					onClose={() => {
						if (!reversingStudentId) {
							setSelectedStudent(null);
							setError("");
						}
					}}
					onSubmit={(reason) => void reverse(selectedStudent.id, reason)}
				/>
			) : null}
			<Card className="mt-5">
				<div className="flex items-center gap-3">
					<span className="grid size-10 place-items-center rounded-2xl bg-brand-50 text-brand-700">
						<History size={19} />
					</span>
					<div>
						<h2 className="font-bold tracking-[-0.02em] text-brand-950">Riwayat administrasi</h2>
						<p className="mt-1 text-sm text-[#637065]">Catatan kelulusan dan pembatalannya.</p>
					</div>
				</div>
				<PeriodFilters
					month={month}
					year={year}
					onMonthChange={(value) => {
						setMonth(value);
						setHistoryPage(1);
					}}
					onYearChange={(value) => {
						setYear(value);
						setHistoryPage(1);
					}}
				/>
				<ArchiveHistoryList
					entries={history.data?.items ?? []}
					loading={history.isLoading}
					error={history.isError}
					onRetry={() => void history.refetch()}
				/>
				<PaginationControls
					page={historyPage}
					pageSize={pageSize}
					total={history.data?.total ?? 0}
					onPageChange={setHistoryPage}
				/>
			</Card>
		</>
	);
}
