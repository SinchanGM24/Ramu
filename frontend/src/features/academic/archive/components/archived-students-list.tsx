import Link from "next/link";
import { Button } from "@/components/ui/button";
import type { ArchivedStudent } from "../types";

export function ArchivedStudentsList({
	students,
	loading,
	error,
	canReverse,
	onReverse,
	onRetry,
}: {
	students: ArchivedStudent[];
	loading: boolean;
	error: boolean;
	canReverse: boolean;
	onReverse: (student: ArchivedStudent) => void;
	onRetry: () => void;
}) {
	const message = loading
		? "Memuat murid arsip…"
		: error
			? "Murid arsip belum dapat dimuat."
			: "Tidak ada murid yang ditemukan.";
	return (
		<>
			<div className="mt-4 hidden md:block">
				<table className="w-full table-fixed text-left text-sm">
					<colgroup>
						<col className="w-[45%]" />
						<col className="w-[25%]" />
						<col className="w-[30%]" />
					</colgroup>
					<thead className="border-b border-[#e7e7dc] text-[#637065]">
						<tr>
							<th className="px-5 py-3">Murid</th>
							<th className="px-4 py-3">Nomor induk</th>
							<th className="px-5 py-3 text-right">Aksi</th>
						</tr>
					</thead>
					<tbody>
						{loading || error || !students.length ? (
							<tr>
								<td colSpan={3} className="px-5 py-10 text-center">
									{message}{" "}
									{error ? (
										<button type="button" className="font-semibold underline" onClick={onRetry}>
											Coba lagi
										</button>
									) : null}
								</td>
							</tr>
						) : (
							students.map((student) => (
								<tr key={student.id} className="border-b border-[#e7e7dc] hover:bg-brand-50/35">
									<td className="px-5 py-4 font-semibold">{student.name}</td>
									<td className="px-4 py-4">{student.student_number || "Belum diisi"}</td>
									<td className="px-5 py-4 text-right">
										<div className="flex justify-end gap-3">
											<Link
												href={`/app/academic/students/${student.id}`}
												className="self-center font-semibold text-brand-700"
											>
												Lihat
											</Link>
											{canReverse ? (
												<Button variant="secondary" onClick={() => onReverse(student)}>
													Batalkan kelulusan
												</Button>
											) : null}
										</div>
									</td>
								</tr>
							))
						)}
					</tbody>
				</table>
			</div>
			<div className="mt-4 space-y-3 md:hidden">
				{loading || error || !students.length ? (
					<p className="p-4 text-center text-sm">
						{message}{" "}
						{error ? (
							<button type="button" className="font-semibold underline" onClick={onRetry}>
								Coba lagi
							</button>
						) : null}
					</p>
				) : (
					students.map((student) => (
						<article key={student.id} className="rounded-2xl border border-[#e7e7dc] bg-white p-4">
							<h3 className="font-semibold">{student.name}</h3>
							<p className="mt-1 text-sm text-[#637065]">
								Nomor induk: {student.student_number || "Belum diisi"}
							</p>
							<div className="mt-4 flex items-center justify-end gap-3">
								<Link
									href={`/app/academic/students/${student.id}`}
									className="text-sm font-semibold text-brand-700"
								>
									Lihat
								</Link>
								{canReverse ? (
									<Button variant="secondary" onClick={() => onReverse(student)}>
										Batalkan kelulusan
									</Button>
								) : null}
							</div>
						</article>
					))
				)}
			</div>
		</>
	);
}
