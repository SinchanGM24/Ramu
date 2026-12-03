import { CalendarDays, Ruler, Sparkles } from "lucide-react";
import type { ReviewSummary } from "../types";

type Props = Pick<ReviewSummary, "attendance" | "extracurricular" | "growth">;

export function ReviewSemesterInformation({ attendance, extracurricular, growth }: Props) {
	const attendanceItems = attendance
		? [
				["Sakit", `${attendance.sick_days} hari`],
				["Izin", `${attendance.permission_days} hari`],
				["Tanpa keterangan", `${attendance.unexcused_days} hari`],
			]
		: [];
	const growthItems = [
		["Berat badan", measurement(growth?.weight_kg, "kg")],
		["Tinggi badan", measurement(growth?.height_cm, "cm")],
		["Lingkar kepala", measurement(growth?.head_circumference_cm, "cm")],
	];
	return (
		<section aria-labelledby="review-semester-title">
			<div className="flex items-start gap-3">
				<span aria-hidden="true" className="mt-1 h-9 w-1 shrink-0 rounded-full bg-[#91ad82]" />
				<div>
					<h3 id="review-semester-title" className="text-base font-bold text-[#183b29]">
						Informasi semester
					</h3>
					<p className="mt-1 text-sm text-[#64756a]">Kehadiran, kegiatan, dan pertumbuhan murid.</p>
				</div>
			</div>
			<div className="mt-4 overflow-hidden rounded-2xl border border-[#e3ebe3] bg-[#fbfdf9]">
				<div className="p-4 sm:p-5">
					<h4 className="flex items-center gap-2 text-sm font-semibold text-[#31523a]">
						<CalendarDays aria-hidden="true" className="size-4 text-[#64866b]" />
						Kehadiran
					</h4>
					{attendanceItems.length ? (
						<dl className="mt-3 grid grid-cols-3 gap-2">
							{attendanceItems.map(([label, value]) => (
								<div key={label} className="rounded-xl bg-white px-3 py-2.5">
									<dt className="text-xs leading-4 text-[#65776a]">{label}</dt>
									<dd className="mt-1 text-sm font-semibold tabular-nums text-[#263f2d]">
										{value}
									</dd>
								</div>
							))}
						</dl>
					) : (
						<p className="mt-2 text-sm text-[#78877b]">Belum diisi</p>
					)}
				</div>
				<div className="border-t border-[#e7eee6] p-4 sm:p-5">
					<h4 className="flex items-center gap-2 text-sm font-semibold text-[#31523a]">
						<Sparkles aria-hidden="true" className="size-4 text-[#64866b]" />
						Ekstrakurikuler
					</h4>
					{extracurricular.length ? (
						<ul className="mt-3 space-y-2">
							{extracurricular.map((item) => (
								<li
									key={item.activity_name}
									className="flex items-center justify-between gap-3 rounded-xl bg-white px-3 py-2 text-sm text-[#344c39]"
								>
									<span>{item.activity_name}</span>
									<span className="rounded-md bg-[#edf5ee] px-2 py-1 font-semibold text-[#315d3e]">
										{item.grade}
									</span>
								</li>
							))}
						</ul>
					) : (
						<p className="mt-2 text-sm text-[#78877b]">Tidak ada kegiatan tercatat.</p>
					)}
				</div>
				<div className="border-t border-[#e7eee6] p-4 sm:p-5">
					<h4 className="flex items-center gap-2 text-sm font-semibold text-[#31523a]">
						<Ruler aria-hidden="true" className="size-4 text-[#64866b]" />
						Pertumbuhan
					</h4>
					<dl className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-3">
						{growthItems.map(([label, value]) => (
							<div
								key={label}
								className="flex justify-between gap-2 rounded-xl bg-white px-3 py-2.5 sm:block"
							>
								<dt className="text-xs text-[#65776a]">{label}</dt>
								<dd className="text-sm font-semibold text-[#263f2d] sm:mt-1">{value}</dd>
							</div>
						))}
					</dl>
				</div>
			</div>
		</section>
	);
}

function measurement(value: number | string | null | undefined, unit: string) {
	return value == null ? "Belum diisi" : `${value} ${unit}`;
}
