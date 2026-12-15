import { Printer } from "lucide-react";

type ParentReportToolbarProps = {
	studentName?: string;
	onPrint?: () => void;
	disabled?: boolean;
};

export function ParentReportToolbar({
	studentName,
	onPrint,
	disabled = false,
}: ParentReportToolbarProps) {
	return (
		<header className="sticky top-0 z-10 flex items-center justify-between border-b border-[#dfe4da] bg-[#fffdf8]/95 px-4 py-3 shadow-[0_4px_16px_rgba(33,63,42,0.06)] backdrop-blur print:hidden sm:px-6">
			<div>
				<p className="text-xs font-bold text-brand-700">RAMU · RAPORT WALI</p>
				<b className="text-[#17251b]">{studentName || "Anak didik"}</b>
			</div>
			<div className="flex gap-2">
				<button
					onClick={onPrint ?? (() => window.print())}
					disabled={disabled}
					aria-label="Cetak raport"
					title="Cetak atau simpan sebagai PDF"
					className="flex items-center gap-2 rounded-xl px-3 py-2 text-sm font-semibold text-brand-700 transition hover:bg-brand-50"
				>
					<Printer size={19} />
					Cetak
				</button>
			</div>
		</header>
	);
}
