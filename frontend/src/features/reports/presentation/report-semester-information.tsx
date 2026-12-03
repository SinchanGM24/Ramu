type SemesterInformation = {
	growth?: {
		weight_kg?: number | string | null;
		height_cm?: number | string | null;
		head_circumference_cm?: number | string | null;
	} | null;
	attendance?: {
		sick_days?: number | null;
		permission_days?: number | null;
		unexcused_days?: number | null;
	} | null;
	extracurricular?: { activity_name: string; grade: string }[];
};

export function ReportSemesterInformation({
	growth,
	attendance,
	extracurricular,
}: SemesterInformation) {
	return (
		<section className="mt-7 border border-slate-500 p-4 text-sm">
			<h2 className="font-bold">Informasi Semester</h2>
			<div className="mt-3 space-y-3">
				<div>
					<h3 className="font-semibold">Kehadiran</h3>
					<p>
						{attendance
							? `Sakit ${days(attendance.sick_days)} · Izin ${days(attendance.permission_days)} · Tanpa keterangan ${days(attendance.unexcused_days)}`
							: "Belum diisi"}
					</p>
				</div>
				<div>
					<h3 className="font-semibold">Ekstrakurikuler</h3>
					{extracurricular?.length ? (
						<ul>
							{extracurricular.map((item, index) => (
								<li key={`${item.activity_name}-${index}`}>
									{item.activity_name} — {item.grade}
								</li>
							))}
						</ul>
					) : (
						<p>Tidak ada kegiatan tercatat.</p>
					)}
				</div>
				<div>
					<h3 className="font-semibold">Pertumbuhan</h3>
					<p>
						Berat badan: {measurement(growth?.weight_kg, "kg")} · Tinggi badan:{" "}
						{measurement(growth?.height_cm, "cm")} · Lingkar kepala:{" "}
						{measurement(growth?.head_circumference_cm, "cm")}
					</p>
				</div>
			</div>
		</section>
	);
}

function days(value: number | null | undefined) {
	return value == null ? "belum diisi" : `${value} hari`;
}
function measurement(value: number | string | null | undefined, unit: string) {
	return value == null ? "belum diisi" : `${value} ${unit}`;
}
