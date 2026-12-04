import { PeriodFilters } from "@/components/shared/period-filters";

export function ActivityFilters({
	month,
	year,
	search,
	onMonthChange,
	onYearChange,
	onSearchChange,
}: {
	month: string;
	year: string;
	search: string;
	onMonthChange: (value: string) => void;
	onYearChange: (value: string) => void;
	onSearchChange: (value: string) => void;
}) {
	const inputClass =
		"mt-1 w-full rounded-xl border border-[#dfe2d6] bg-white px-3 py-2.5 text-sm outline-none focus:border-brand-500 focus:ring-4 focus:ring-brand-50";
	return (
		<PeriodFilters
			className="my-4 grid gap-3 sm:grid-cols-2 md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_minmax(0,2fr)]"
			month={month}
			year={year}
			onMonthChange={onMonthChange}
			onYearChange={onYearChange}
		>
			<label className="block min-w-0 text-sm font-semibold text-[#35443a] sm:col-span-2 md:col-span-1">
				Cari aktivitas
				<input
					className={inputClass}
					type="search"
					maxLength={100}
					placeholder="Cari tanggal, petugas, murid, atau aktivitas"
					value={search}
					onChange={(event) => onSearchChange(event.target.value)}
				/>
			</label>
		</PeriodFilters>
	);
}
