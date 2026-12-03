import { useMemo } from "react";
import { FormalAssessmentTable } from "@/features/reports/presentation/formal-assessment-table";
import { ReportScaleLegend } from "@/features/reports/presentation/report-scale-legend";
import { ParentReportToolbar } from "./parent-report-toolbar";
import type { ParentReport, ParentReportItem } from "../types";

type ParentReportContentProps = {
	error: string;
	report: ParentReport;
	onDownload: () => void;
	showToolbar?: boolean;
};

export function ParentReportContent({
	error,
	report,
	onDownload,
	showToolbar = true,
}: ParentReportContentProps) {
	const areas = useMemo(() => groupAreas(report.assessments ?? []), [report.assessments]);
	const narratives = new Map((report.narratives ?? []).map((item) => [item.name, item.content]));
	return (
		<main className="min-h-screen bg-[#f8f5ed]">
			{showToolbar ? (
				<ParentReportToolbar studentName={report.student?.name} onDownload={onDownload} />
			) : null}
			<article className="mx-auto max-w-5xl space-y-5 p-4 sm:p-6">
				<section className="rounded-[1.75rem] bg-[#2c704d] p-6 text-white shadow-[0_16px_32px_rgba(31,93,62,0.2)] print:rounded-none print:bg-white print:text-black print:shadow-none sm:p-8">
					<p>Laporan Perkembangan Anak Didik</p>
					<h1 className="mt-2 text-2xl font-bold tracking-[-0.035em] sm:text-3xl">
						{report.student?.name}
					</h1>
					<p className="mt-2 text-sm">
						{report.student?.class_name} · {report.semester?.name} ·{" "}
						{report.semester?.academic_year_name}
					</p>
					{report.school?.name ? <p className="mt-2 text-sm">{report.school.name}</p> : null}
				</section>
				<ParentStudentInformation report={report} />
				<section className="rounded-2xl border border-[#e5e7dc] bg-[#fffdf8] p-5 shadow-soft">
					<h2 className="font-bold text-[#17251b]">Keterangan skala penilaian</h2>
					<ReportScaleLegend />
				</section>
				{error ? <p className="rounded-xl bg-red-50 p-3 text-sm text-red-700">{error}</p> : null}
				{areas.map(([name, items], index) => (
					<section
						key={name}
						className="rounded-2xl border border-[#e5e7dc] bg-[#fffdf8] p-5 shadow-soft"
					>
						<h2 className="font-bold uppercase text-[#17251b]">
							{["I", "II", "III", "IV", "V", "VI"][index]}. {name}
						</h2>
						<div className="mt-4">
							<FormalAssessmentTable items={items} />
						</div>
						<div className="mt-4 rounded-xl bg-[#f4f6f0] p-4">
							<b className="text-sm text-[#35443a]">Narasi perkembangan</b>
							<p className="mt-2 whitespace-pre-wrap text-sm leading-6 text-[#35443a]">
								{narratives.get(name) || "-"}
							</p>
						</div>
					</section>
				))}
				<h2 className="font-bold text-[#17251b]">Data Akhir Semester</h2>
				<section className="grid gap-4 sm:grid-cols-2">
					<SummaryBox
						title="Pertumbuhan"
						rows={[
							[
								"Berat badan",
								report.growth?.weight_kg == null ? "-" : `${report.growth.weight_kg} kg`,
							],
							[
								"Tinggi badan",
								report.growth?.height_cm == null ? "-" : `${report.growth.height_cm} cm`,
							],
							[
								"Lingkar kepala",
								report.growth?.head_circumference_cm == null
									? "-"
									: `${report.growth.head_circumference_cm} cm`,
							],
						]}
					/>
					<SummaryBox
						title="Kehadiran"
						rows={[
							["Sakit", `${report.attendance?.sick_days ?? "-"} hari`],
							["Izin", `${report.attendance?.permission_days ?? "-"} hari`],
							["Tanpa keterangan", `${report.attendance?.unexcused_days ?? "-"} hari`],
						]}
					/>
				</section>
				{report.extracurricular ? (
					<SummaryBox
						title="Ekstrakurikuler"
						rows={
							report.extracurricular.length
								? report.extracurricular.map((item) => [item.activity_name, item.grade])
								: [["Tidak ada kegiatan tercatat.", ""]]
						}
					/>
				) : null}
				{report.portfolio ? (
					<SummaryBox
						title="Portofolio Perkembangan"
						rows={
							report.portfolio.length
								? report.portfolio.map((item) => [
										item.original_filename || "Foto kegiatan",
										item.caption || "",
									])
								: [["Tidak ada portofolio yang disertakan.", ""]]
						}
					/>
				) : null}
				{report.teachers ? (
					<SummaryBox
						title="Guru yang Bertanggung Jawab"
						rows={
							report.teachers.length
								? report.teachers.map((teacher) => [teacher.name || "-", teacher.phone || ""])
								: [["Guru", "-"]]
						}
					/>
				) : null}
				<section className="grid grid-cols-2 gap-4 pt-6 text-center text-sm text-[#17251b]">
					<div>
						<p>Guru kelas</p>
						<p className="mt-16">(________________________)</p>
					</div>
					<div>
						<p>Kepala PAUD</p>
						<p className="mt-16">(________________________)</p>
					</div>
				</section>
			</article>
		</main>
	);
}

function ParentStudentInformation({ report }: { report: ParentReport }) {
	const student = report.student;
	const date = student?.birth_date
		? new Intl.DateTimeFormat("id-ID", { dateStyle: "long" }).format(new Date(student.birth_date))
		: "-";
	const rows = [
		["Nama anak didik", student?.name || "-"],
		["Nama panggilan", student?.nickname || "-"],
		["Nomor induk", student?.student_number || "-"],
		[
			"Jenis kelamin",
			student?.gender === "MALE" ? "Laki-laki" : student?.gender === "FEMALE" ? "Perempuan" : "-",
		],
		["Tempat, tanggal lahir", student?.birth_place ? `${student.birth_place}, ${date}` : date],
		["Agama", student?.religion || "-"],
		["Anak ke", student?.child_order == null ? "-" : String(student.child_order)],
		["Alamat", student?.address || "-"],
		...(report.guardians ?? []).map((guardian) => [
			`Orang tua/wali (${guardian.relationship || "-"})`,
			[guardian.name || "-", guardian.occupation, guardian.phone].filter(Boolean).join(", "),
		]),
	];
	return (
		<section className="rounded-2xl border border-[#e5e7dc] bg-[#fffdf8] p-5 shadow-soft">
			<h2 className="font-bold text-[#17251b]">Keterangan Anak Didik</h2>
			<dl className="mt-3 grid gap-3 text-sm sm:grid-cols-2">
				{rows.map(([label, value], index) => (
					<div key={`${label}-${index}`}>
						<dt className="text-[#526156]">{label}</dt>
						<dd className="mt-1 font-semibold text-[#17251b]">{value}</dd>
					</div>
				))}
			</dl>
		</section>
	);
}

function groupAreas(items: ParentReportItem[]) {
	const map = new Map<string, ParentReportItem[]>();
	for (const item of items) {
		const name = item.area_name || "Perkembangan Anak Didik";
		map.set(name, [...(map.get(name) || []), item]);
	}
	return [...map.entries()];
}

function SummaryBox({ title, rows }: { title: string; rows: string[][] }) {
	return (
		<section className="rounded-2xl border border-[#e5e7dc] bg-[#fffdf8] p-5 shadow-soft">
			<h2 className="font-bold text-[#17251b]">{title}</h2>
			{rows.map(([label, value]) => (
				<p key={label} className="mt-2 flex justify-between text-sm text-[#526156]">
					<span>{label}</span>
					<b>{value}</b>
				</p>
			))}
		</section>
	);
}
