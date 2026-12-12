import { useAcademicTerminology } from "@/features/academic/terminology";
import { CalendarDays } from "lucide-react";
import { PageHeader } from "@/components/shared/page-header";
import { Button } from "@/components/ui/button";

export function AcademicHeader({
	canManage,
	onAddYear,
}: {
	canManage: boolean;
	onAddYear: () => void;
}) {
	const { term } = useAcademicTerminology();
	return (
		<PageHeader
			eyebrow="Akademik"
			title={term("Kelas dan tahun ajaran")}
			description={term(
				canManage
					? "Tentukan konteks tahun ajaran, lalu siapkan kelas dan penugasan guru."
					: "Lihat tahun ajaran, semester, kelas, dan guru yang ditugaskan.",
			)}
			action={
				canManage ? (
					<Button variant="secondary" onClick={onAddYear}>
						<CalendarDays size={16} />
						Tambah tahun ajaran
					</Button>
				) : undefined
			}
		/>
	);
}
