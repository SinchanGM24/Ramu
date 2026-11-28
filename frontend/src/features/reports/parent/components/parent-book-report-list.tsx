import { Card } from "@/components/ui/card";
import type { ParentBook } from "../types";

export function ParentBookReportList({
	book,
	onOpen,
}: {
	book: ParentBook;
	onOpen: (id: string) => void;
}) {
	return (
		<Card className="mt-6">
			<h2 className="font-bold">Raport {book.studentName}</h2>
			<p className="mt-1 text-sm text-[#637065]">
				Pilih tahun ajaran dan semester yang ingin dilihat.
			</p>
			<div className="mt-4 space-y-2">
				{book.reports.length ? (
					book.reports.map((item) => (
						<button
							key={item.id}
							type="button"
							onClick={() => onOpen(item.id)}
							className="block w-full rounded-xl border border-[#dfe3d9] p-4 text-left hover:bg-brand-50"
						>
							<span className="font-semibold">
								{item.academicYear} · {item.semester}
							</span>
							<span className="ml-2 text-sm text-[#637065]">Versi {item.version}</span>
						</button>
					))
				) : (
					<p className="text-sm text-[#637065]">Belum ada raport yang diterbitkan.</p>
				)}
			</div>
		</Card>
	);
}
