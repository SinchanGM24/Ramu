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
		<div className="my-4">
			<PeriodFilters
				month={month}
				year={year}
				onMonthChange={onMonthChange}
				onYearChange={onYearChange}
			/>
			<div className="sm:max-w-md">
				<label className="block text-sm font-semibold text-[#35443a]">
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
			</div>
		</div>
	);
}
