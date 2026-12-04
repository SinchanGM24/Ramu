import { useAcademicTerminology } from "@/features/academic/terminology";
import type { Option } from "../types";

export function ResponseFilters({
	search,
	yearId,
	semesterId,
	classGroupId,
	years,
	semesters,
	classes,
	onChange,
}: {
	search: string;
	yearId: string;
	semesterId: string;
	classGroupId: string;
	years: Option[];
	semesters: Option[];
	classes: Option[];
	onChange: (name: "search" | "yearId" | "semesterId" | "classGroupId", value: string) => void;
}) {
	const { term } = useAcademicTerminology();
	const inputClass = "w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm";
	return (
		<div className="grid gap-3 md:grid-cols-4">
			<label>
				<span className="sr-only">Cari nama murid</span>
				<input
					className={inputClass}
					placeholder="Cari nama murid"
					value={search}
					onChange={(e) => onChange("search", e.target.value)}
				/>
			</label>
			<label>
				<span className="sr-only">Tahun ajaran</span>
				<select
					className={inputClass}
					value={yearId}
					onChange={(e) => onChange("yearId", e.target.value)}
				>
					<option value="">Semua tahun ajaran</option>
					{years.map((o) => (
						<option key={o.id} value={o.id}>
							{o.name}
						</option>
					))}
				</select>
			</label>
			<label>
				<span className="sr-only">Semester</span>
				<select
					className={inputClass}
					value={semesterId}
					onChange={(e) => onChange("semesterId", e.target.value)}
				>
					<option value="">Semua semester</option>
					{semesters
						.filter((o) => !yearId || o.academic_year_id === yearId)
						.map((o) => (
							<option key={o.id} value={o.id}>
								{o.name}
							</option>
						))}
				</select>
			</label>
			<label>
				<span className="sr-only">{term("Kelas")}</span>
				<select
					className={inputClass}
					value={classGroupId}
					onChange={(e) => onChange("classGroupId", e.target.value)}
				>
					<option value="">{term("Semua kelas")}</option>
					{classes.map((o) => (
						<option key={o.id} value={o.id}>
							{o.name}
						</option>
					))}
				</select>
			</label>
		</div>
	);
}
