"use client";

import { useState } from "react";
import { PaginationControls } from "@/components/shared/pagination-controls";
import { useAcademicTerminology } from "@/features/academic/terminology";
import type { LifecycleStudent } from "../types";

const PAGE_SIZE = 5;

export function TransferStudentList({ students }: { students: LifecycleStudent[] }) {
	const { term } = useAcademicTerminology();
	const [page, setPage] = useState(1);
	const currentPage = Math.min(page, Math.max(1, Math.ceil(students.length / PAGE_SIZE)));
	const visibleStudents = students.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE);

	return (
		<section className="mt-6">
			<h3 className="font-bold">Murid yang dipindahkan ({students.length})</h3>
			<ul className="mt-3 divide-y rounded-xl border">
				{visibleStudents.map((student) => (
					<li key={student.id} className="p-3 text-sm font-medium">
						<p>{student.name}</p>
						<p className="mt-1 font-normal text-slate-600">
							{term("Kelas asal")}: {student.class_name || "Belum ditempatkan"}
						</p>
					</li>
				))}
			</ul>
			<PaginationControls
				page={currentPage}
				pageSize={PAGE_SIZE}
				total={students.length}
				onPageChange={setPage}
			/>
		</section>
	);
}
