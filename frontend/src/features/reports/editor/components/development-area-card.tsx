import { CheckCircle2, Circle, CircleDot } from "lucide-react";
import { Card } from "@/components/ui/card";
import { NarrativeEditor } from "./narrative-editor";
import { ReportAssessmentTable } from "./report-assessment-table";
import type { ReportArea, ReportScale } from "../types";
import { useAreaAssessments } from "../hooks/use-area-assessments";
import { Button } from "@/components/ui/button";

type DevelopmentAreaCardProps = {
	area: ReportArea;
	editable: boolean;
	number: number;
	onPendingChange: (areaId: string, pending: boolean) => void;
	reportId: string;
	storageScope: string;
	refresh: () => void;
	scales: ReportScale[];
};

export function DevelopmentAreaCard({
	area,
	editable,
	number,
	onPendingChange,
	reportId,
	storageScope,
	refresh,
	scales,
}: DevelopmentAreaCardProps) {
	const assessment = useAreaAssessments({
		area,
		scales,
		reportId,
		storageScope,
		editable,
		refresh,
		onPendingChange,
	});
	const indicators = area.subAreas.flatMap((sub) => sub.indicators);
	const progress = {
		total: indicators.length,
		assessed: indicators.filter((item) => assessment.values[item.id]).length,
	};
	const complete =
		assessment.complete && !assessment.dirty && assessment.hydrated && assessment.phase === "idle";

	return (
		<Card className="border-[#e5e7dc] bg-[#fffefa]">
			<div className="flex justify-between gap-3">
				<div>
					<p className="text-xs font-bold tracking-[0.08em] text-brand-700">
						{number}. ASPEK PERKEMBANGAN
					</p>
					<h2 className="mt-1 text-lg font-bold text-[#17251b]">{area.name}</h2>
					<p className="mt-1 text-sm text-[#637065]">
						{progress.assessed}/{progress.total} indikator dinilai
					</p>
				</div>
				{complete && area.narrative ? (
					<CheckCircle2 className="text-emerald-600" />
				) : progress.assessed ? (
					<CircleDot className="text-amber-600" />
				) : (
					<Circle className="text-slate-400" />
				)}
			</div>
			{(editable || assessment.phase === "locked") && assessment.hydrated ? (
				<div
					className="mt-3 text-xs text-slate-600"
					role={assessment.phase === "error" ? "alert" : "status"}
				>
					{assessment.phase === "locked"
						? "Raport sudah tidak dapat diedit. Pilihan sementara tetap ada di tab ini; hubungi admin sekolah untuk membuka kembali draf."
						: assessment.phase === "refresh"
							? "Nilai pada server berubah. Muat ulang untuk membandingkan dengan pilihan sementara."
							: assessment.phase === "conflict"
								? "Nilai pada server berubah sejak pilihan sementara dibuat. Pilih nilai terbaru atau gunakan pilihan sementara untuk menggantinya."
								: assessment.phase === "saving"
									? "Menyimpan penilaian aspek…"
									: assessment.phase === "error"
										? "Penilaian belum tersimpan."
										: assessment.dirty
											? assessment.complete
												? "Menyiapkan penyimpanan aspek…"
												: "Pilihan disimpan sementara di tab ini. Lengkapi semua indikator agar tersimpan ke server."
											: assessment.complete
												? "Penilaian aspek tersimpan."
												: "Penilaian akan tersimpan setelah semua indikator pada aspek ini terisi."}
					{assessment.phase === "error" ? (
						<Button
							type="button"
							variant="ghost"
							className="ml-2 min-h-8 px-2 text-xs"
							onClick={assessment.retry}
						>
							Coba lagi
						</Button>
					) : null}
					{assessment.phase === "refresh" ? (
						<Button
							type="button"
							variant="ghost"
							className="ml-2 min-h-8 px-2 text-xs"
							onClick={() => window.location.reload()}
						>
							Muat ulang
						</Button>
					) : null}
					{assessment.phase === "conflict" ? (
						<div className="mt-2 flex flex-wrap gap-2">
							<Button
								type="button"
								variant="secondary"
								onClick={() => assessment.resolveConflict(false)}
							>
								Gunakan nilai terbaru
							</Button>
							<Button
								type="button"
								variant="secondary"
								onClick={() => assessment.resolveConflict(true)}
							>
								Gunakan pilihan sementara
							</Button>
						</div>
					) : null}
					{assessment.phase === "locked" ? (
						<Button
							type="button"
							variant="ghost"
							className="ml-2 min-h-8 px-2 text-xs"
							onClick={() => {
								if (window.confirm("Hapus pilihan sementara yang belum tersimpan di tab ini?"))
									assessment.resolveConflict(false);
							}}
						>
							Buang pilihan sementara
						</Button>
					) : null}
					{!assessment.storageAvailable && assessment.dirty ? (
						<p className="mt-1 text-amber-800">
							Penyimpanan tab tidak tersedia. Jangan tutup atau muat ulang halaman sampai aspek
							tersimpan.
						</p>
					) : null}
				</div>
			) : null}
			{area.subAreas.map((subArea) => (
				<div
					key={subArea.id}
					className="mt-4 overflow-hidden rounded-xl border border-[#e4e7de] bg-[#fffdf8]"
				>
					<ReportAssessmentTable
						subArea={subArea}
						scales={scales}
						editable={
							editable &&
							assessment.hydrated &&
							(assessment.phase === "idle" || assessment.phase === "error")
						}
						pendingScaleOptionIds={assessment.values}
						onChoose={assessment.choose}
					/>
				</div>
			))}
			<NarrativeEditor
				reportId={reportId}
				area={area}
				editable={editable}
				complete={complete}
				refresh={refresh}
			/>
		</Card>
	);
}
