"use client";
import type { ReactNode } from "react";
import { useSchoolTimeZone } from "@/features/settings/school-time-zone";

const months = [
	"Januari",
	"Februari",
	"Maret",
	"April",
	"Mei",
	"Juni",
	"Juli",
	"Agustus",
	"September",
	"Oktober",
	"November",
	"Desember",
];
const selectClass =
	"mt-1 w-full rounded-xl border border-[#dfe2d6] bg-white px-3 py-2.5 text-sm outline-none focus:border-brand-500 focus:ring-4 focus:ring-brand-50";

export function PeriodFilters({
	month,
	year,
	className,
	children,
	onMonthChange,
	onYearChange,
}: {
	month: string;
	year: string;
	className?: string;
	children?: ReactNode;
	onMonthChange: (value: string) => void;
	onYearChange: (value: string) => void;
}) {
	const timeZone = useSchoolTimeZone();
	const currentYear = Math.min(
		2100,
		Number(new Intl.DateTimeFormat("en", { year: "numeric", timeZone }).format(new Date())),
	);
	return (
		<div className={className ?? "my-4 grid gap-3 sm:max-w-md sm:grid-cols-2"}>
			<label className="text-sm font-semibold text-[#35443a]">
				Bulan
				<select
					className={selectClass}
					value={month}
					onChange={(event) => onMonthChange(event.target.value)}
				>
					<option value="">Semua bulan</option>
					{months.map((name, index) => (
						<option key={name} value={index + 1}>
							{name}
						</option>
					))}
				</select>
			</label>
			<label className="text-sm font-semibold text-[#35443a]">
				Tahun
				<select
					className={selectClass}
					value={year}
					onChange={(event) => onYearChange(event.target.value)}
				>
					<option value="">Semua tahun</option>
					{Array.from({ length: currentYear - 1899 }, (_, index) => currentYear - index).map(
						(value) => (
							<option key={value} value={value}>
								{value}
							</option>
						),
					)}
					{currentYear < 2100 ? (
						<optgroup label="Tahun mendatang">
							{Array.from(
								{ length: 2100 - currentYear },
								(_, index) => currentYear + index + 1,
							).map((value) => (
								<option key={value} value={value}>
									{value}
								</option>
							))}
						</optgroup>
					) : null}
				</select>
			</label>
			{children}
		</div>
	);
}
