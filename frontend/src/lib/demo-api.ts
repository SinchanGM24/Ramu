import { demoParentProfileByToken } from "./demo-parent-reports";
import { DOMICILE_TIME_ZONE } from "./local-date";

const reportId = "demo-report";
const studentId = "demo-student";
let demoGuardians = [
	{
		id: "guardian-1",
		name: "Sari Wulandari",
		relationship: "Ibu",
		phone: "0812-0000-0000",
		occupation: "Wiraswasta" as string | null,
		is_primary: true,
		is_delivery_recipient: true,
	},
];
const semesterId = "demo-semester";
const academicYearId = "demo-year";
let demoSchoolTimeZone = DOMICILE_TIME_ZONE;
let reviewStatus: "SUBMITTED" | "IN_REVIEW" | "APPROVED" = "SUBMITTED";
let verifiedDemoParentToken: string | null = null;

const demoSession = {
	userId: "demo-admin",
	schoolId: "demo-school",
	role: "SCHOOL_ADMIN" as const,
	email: "admin@tkcontohceria.id",
};

const classGroups = [
	{ id: "demo-group-apel", name: "Kelas Apel", is_active: true },
	{ id: "demo-group-melati", name: "Kelas Melati", is_active: true },
	{ id: "demo-group-merpati", name: "Kelas Merpati", is_active: true },
];

const activeStudents = [
	{
		id: studentId,
		name: "Alya Putri",
		student_number: "TK-2026-014",
		class_name: "Kelas Apel",
		lifecycle_status: "ACTIVE" as const,
	},
	{
		id: "demo-student-2",
		name: "Bima Pratama",
		student_number: "TK-2026-021",
		class_name: "Kelas Melati",
		lifecycle_status: "ACTIVE" as const,
	},
	{
		id: "demo-student-3",
		name: "Citra Lestari",
		student_number: "TK-2026-028",
		class_name: "Kelas Merpati",
		lifecycle_status: "ACTIVE" as const,
	},
];

const archivedStudents = [
	{
		id: "demo-archived-student",
		name: "Dimas Pratama",
		student_number: "TK-2024-003",
		class_name: "Kelas Apel",
		lifecycle_status: "GRADUATED" as const,
	},
];

const scales = [
	{ id: "scale-bb", code: "BB", label: "Belum Berkembang" },
	{ id: "scale-mb", code: "MB", label: "Mulai Berkembang" },
	{ id: "scale-bsh", code: "BSH", label: "Berkembang Sesuai Harapan" },
	{ id: "scale-bsb", code: "BSB", label: "Berkembang Sangat Baik" },
];

const defaultIndicatorDescriptions: Record<string, string[]> = {
	"Nilai-Nilai Agama dan Moral": [
		"Mengetahui agama yang dianutnya",
		"Meniru gerakan beribadah dengan urutan yang benar",
		"Mengucapkan doa sebelum dan/atau sesudah melakukan sesuatu",
		"Mengenal perilaku baik/sopan dan buruk",
		"Membiasakan diri berperilaku baik",
		"Mengucapkan salam dan membalas salam",
	],
	"Motorik Kasar": [
		"Menirukan gerakan binatang, pohon tertiup angin, pesawat terbang, dan sebagainya",
		"Melakukan gerakan menggantung (bergelayut)",
		"Melakukan gerakan melompat, meloncat, dan berlari secara terkoordinasi",
		"Melempar sesuatu secara terarah",
		"Menangkap sesuatu secara tepat",
		"Melakukan gerakan antisipasi",
		"Menendang sesuatu secara terarah",
		"Memanfaatkan alat permainan di luar kelas",
	],
	"Motorik Halus": [
		"Membuat garis vertikal, horizontal, lengkung kiri/kanan, miring kiri/kanan, dan lingkaran",
		"Menjiplak bentuk",
		"Mengkoordinasikan mata dan tangan untuk melakukan gerakan yang rumit",
		"Melakukan gerakan manipulatif untuk menghasilkan suatu bentuk dengan menggunakan berbagai media",
		"Mengekspresikan diri dengan berkarya seni menggunakan berbagai media",
		"Mengontrol gerakan tangan yang menggunakan otot halus",
	],
	"Kesehatan dan Perilaku Keselamatan": [
		"Berat badan sesuai tingkat usia",
		"Tinggi badan sesuai tingkat usia",
		"Berat badan sesuai dengan standar tinggi badan",
		"Lingkar kepala sesuai tingkat usia",
		"Menggunakan toilet dengan bantuan minimal",
		"Memahami berbagai alarm bahaya",
		"Mengenal rambu lalu lintas yang ada di jalan",
	],
	"Belajar dan Pemecahan Masalah": [
		"Mengenal benda berdasarkan fungsi",
		"Menggunakan benda-benda sebagai permainan simbolik",
		"Mengenal konsep sederhana dalam kehidupan sehari-hari",
		"Mengetahui konsep banyak dan sedikit",
		"Mengkreasikan sesuatu sesuai dengan idenya sendiri yang terkait dengan berbagai pemecahan masalah",
		"Mengamati benda dan gejala dengan rasa ingin tahu",
		"Mengenal pola kegiatan dan menyadari pentingnya waktu",
		"Memahami posisi atau kedudukan dalam keluarga, ruang, dan lingkungan sosial",
	],
	"Berpikir Logis": [
		"Mengklasifikasikan benda berdasarkan fungsi, bentuk, warna, atau ukuran",
		"Mengenal gejala sebab-akibat yang terkait dengan dirinya",
		"Mengklasifikasikan benda ke dalam kelompok yang sama, sejenis, atau berpasangan dengan dua variasi",
		"Mengenal pola dan mengulanginya",
		"Mengurutkan benda berdasarkan lima seriasi ukuran atau warna",
	],
	"Berpikir Simbolik": [
		"Membilang banyak benda satu sampai sepuluh",
		"Mengenal konsep bilangan",
		"Mengenal lambang bilangan",
		"Mengenal lambang huruf",
	],
	"Memahami Bahasa": [
		"Menyimak perkataan orang lain",
		"Mengerti dua perintah yang diberikan bersamaan",
		"Memahami cerita yang dibacakan",
		"Mengenal perbendaharaan kata mengenai kata sifat",
		"Mendengar dan membedakan bunyi-bunyian dalam Bahasa Indonesia",
	],
	"Mengungkapkan Bahasa": [
		"Mengulang kalimat sederhana",
		"Bertanya dengan kalimat yang benar",
		"Menjawab pertanyaan sesuai pertanyaan",
		"Mengungkapkan perasaan dengan kata sifat",
		"Menyebutkan kata-kata yang dikenal",
		"Mengutarakan pendapat kepada orang lain",
		"Menyatakan alasan terhadap sesuatu yang diinginkan atau ketidaksetujuan",
		"Menceritakan kembali cerita atau dongeng yang pernah didengar",
		"Memperkaya perbendaharaan kata",
		"Berpartisipasi dalam percakapan",
	],
	Keaksaraan: [
		"Mengenal simbol-simbol",
		"Mengenal suara-suara hewan atau benda yang ada di sekitarnya",
		"Membuat coretan yang bermakna",
		"Meniru huruf A-Z",
	],
	"Kesadaran Diri": [
		"Menunjukkan sikap mandiri dalam memilih kegiatan",
		"Mengendalikan perasaan",
		"Menunjukkan rasa percaya diri",
		"Memahami peraturan dan disiplin",
		"Memiliki sikap gigih",
		"Bangga terhadap hasil karya sendiri",
	],
	"Tanggungjawab Diri dan Orang Lain": [
		"Menjaga diri sendiri dari lingkungannya",
		"Menghargai keunggulan orang lain",
		"Mau berbagi, menolong, dan membantu teman",
	],
	"Perilaku Prososial": [
		"Menunjukkan antusiasme dalam melakukan permainan kompetitif secara positif",
		"Menaati aturan yang berlaku dalam suatu permainan",
		"Menghargai orang lain",
		"Menunjukkan rasa empati",
	],
	"Menikmati Lagu dan Suara": [
		"Senang mendengarkan berbagai macam musik atau lagu kesukaannya",
		"Memainkan alat musik, instrumen, atau benda yang dapat membentuk irama teratur",
	],
	"Tertarik dengan Kegiatan Seni": [
		"Memilih jenis lagu yang disukai",
		"Bernyanyi sendiri",
		"Menggunakan imajinasi untuk mencerminkan perasaan dalam sebuah peran",
		"Membedakan peran fantasi dan kenyataan",
		"Menggunakan dialog, perilaku, dan berbagai materi dalam menceritakan suatu cerita",
		"Mengekspresikan gerakan dengan irama yang bervariasi",
		"Menggambar objek di sekitarnya",
		"Membentuk berdasarkan objek yang dilihatnya",
		"Mendeskripsikan sesuatu dengan ekspresif yang berirama",
		"Mengkombinasikan berbagai warna ketika menggambar atau mewarnai",
	],
};

function demoIndicators(idPrefix: string, subAreaName: string, count: number) {
	const descriptions =
		defaultIndicatorDescriptions[subAreaName] ??
		Array.from({ length: count }, (_, index) => `Indikator ${index + 1}: ${subAreaName}`);

	return descriptions.map((description, index) => ({
		id: `${idPrefix}-${index + 1}`,
		description,
		scaleOptionId: index % 4 === 0 ? "scale-bsb" : "scale-bsh",
	}));
}

const workspace = {
	report: {
		student_name: "Alya Putri",
		student_number: "TK-2026-014",
		class_name: "Kelas Apel",
		semester_name: "Semester I",
		academic_year_name: "2026",
		status: "DRAFT",
	},
	scales,
	areas: [
		{
			id: "area-moral",
			name: "Nilai-Nilai Agama dan Moral",
			narrative: "Alya mengikuti kegiatan doa bersama dengan tertib dan mandiri.",
			subAreas: [
				{
					id: "sub-area-moral",
					name: "Nilai-Nilai Agama dan Moral",
					indicators: demoIndicators("indicator-moral", "Nilai-Nilai Agama dan Moral", 6),
				},
			],
		},
		{
			id: "area-fisik-motorik",
			name: "Fisik Motorik",
			narrative: "Alya bergerak lincah saat kegiatan luar ruang dan teliti saat berkarya.",
			subAreas: [
				{
					id: "sub-area-motorik-kasar",
					name: "Motorik Kasar",
					indicators: demoIndicators("indicator-motorik-kasar", "Motorik Kasar", 8),
				},
				{
					id: "sub-area-motorik-halus",
					name: "Motorik Halus",
					indicators: demoIndicators("indicator-motorik-halus", "Motorik Halus", 6),
				},
				{
					id: "sub-area-kesehatan-keselamatan",
					name: "Kesehatan dan Perilaku Keselamatan",
					indicators: demoIndicators(
						"indicator-kesehatan-keselamatan",
						"Kesehatan dan Perilaku Keselamatan",
						7,
					),
				},
			],
		},
		{
			id: "area-kognitif",
			name: "Kognitif",
			narrative:
				"Alya mampu membandingkan benda dan mencoba beberapa cara saat memecahkan masalah.",
			subAreas: [
				{
					id: "sub-area-pemecahan-masalah",
					name: "Belajar dan Pemecahan Masalah",
					indicators: demoIndicators(
						"indicator-pemecahan-masalah",
						"Belajar dan Pemecahan Masalah",
						8,
					),
				},
				{
					id: "sub-area-logis",
					name: "Berpikir Logis",
					indicators: demoIndicators("indicator-logis", "Berpikir Logis", 5),
				},
				{
					id: "sub-area-simbolik",
					name: "Berpikir Simbolik",
					indicators: demoIndicators("indicator-simbolik", "Berpikir Simbolik", 4),
				},
			],
		},
		{
			id: "area-bahasa",
			name: "Bahasa",
			narrative: "Alya mampu menyampaikan pengalaman sederhana dengan percaya diri.",
			subAreas: [
				{
					id: "sub-area-memahami-bahasa",
					name: "Memahami Bahasa",
					indicators: demoIndicators("indicator-memahami-bahasa", "Memahami Bahasa", 5),
				},
				{
					id: "sub-area-mengungkapkan-bahasa",
					name: "Mengungkapkan Bahasa",
					indicators: demoIndicators("indicator-mengungkapkan-bahasa", "Mengungkapkan Bahasa", 10),
				},
				{
					id: "sub-area-keaksaraan",
					name: "Keaksaraan",
					indicators: demoIndicators("indicator-keaksaraan", "Keaksaraan", 4),
				},
			],
		},
		{
			id: "area-sosem",
			name: "Sosial Emosional",
			narrative:
				"Alya mampu menunggu giliran dan menunjukkan kepedulian kepada teman saat bermain bersama.",
			subAreas: [
				{
					id: "sub-area-kesadaran-diri",
					name: "Kesadaran Diri",
					indicators: demoIndicators("indicator-kesadaran-diri", "Kesadaran Diri", 6),
				},
				{
					id: "sub-area-tanggung-jawab",
					name: "Tanggungjawab Diri dan Orang Lain",
					indicators: demoIndicators(
						"indicator-tanggung-jawab",
						"Tanggungjawab Diri dan Orang Lain",
						3,
					),
				},
				{
					id: "sub-area-prososial",
					name: "Perilaku Prososial",
					indicators: demoIndicators("indicator-prososial", "Perilaku Prososial", 4),
				},
			],
		},
		{
			id: "area-seni",
			name: "Seni",
			narrative:
				"Alya menikmati kegiatan musik dan mampu mengekspresikan gagasan melalui karya sederhana.",
			subAreas: [
				{
					id: "sub-area-lagu-suara",
					name: "Menikmati Lagu dan Suara",
					indicators: demoIndicators("indicator-lagu-suara", "Menikmati Lagu dan Suara", 2),
				},
				{
					id: "sub-area-kegiatan-seni",
					name: "Tertarik dengan Kegiatan Seni",
					indicators: demoIndicators(
						"indicator-kegiatan-seni",
						"Tertarik dengan Kegiatan Seni",
						10,
					),
				},
			],
		},
	],
	growth: { weight_kg: 18.5, height_cm: 108, head_circumference_cm: null },
	attendance: { sick_days: 1, permission_days: 0, unexcused_days: 0 },
};

let demoActivities = [{ id: "extra-1", activity_name: "Menari", grade: "A" }];

const preview = {
	report: {
		student_name: "Alya Putri",
		student_number: "TK-2026-014",
		semester_name: "Semester I",
	},
	areas: workspace.areas.map(({ id, name, narrative }) => ({ id, name, narrative })),
	growth: workspace.growth,
	attendance: workspace.attendance,
	get extracurricular() {
		return demoActivities;
	},
	assessments: workspace.areas.flatMap((area) =>
		area.subAreas.flatMap((subArea) =>
			subArea.indicators.map((indicator) => ({
				area_id: area.id,
				sub_area_name: subArea.name,
				description: indicator.description,
				scale_code: scales.find((scale) => scale.id === indicator.scaleOptionId)?.code ?? null,
			})),
		),
	),
};

const publishedVersion = {
	current_status: "DRAFT",
	student_lifecycle_status: "ACTIVE",
	id: "demo-version-1",
	version_number: 1,
	published_at: "2026-10-01T08:00:00.000Z",
	snapshot: {
		school: { name: "TK Contoh Ceria", address: "Kota Contoh", logo_storage_key: null },
		student: { name: "Alya Putri", student_number: "TK-2026-014", class_name: "Kelas Apel" },
		semester: { name: "Semester I", academic_year_name: "2026" },
		assessments: preview.assessments.map((item) => ({
			area_name: workspace.areas.find((area) => area.id === item.area_id)?.name ?? "-",
			sub_area_name: item.sub_area_name,
			description: item.description,
			code: item.scale_code,
		})),
		narratives: workspace.areas.map((area) => ({ name: area.name, content: area.narrative })),
		growth: workspace.growth,
		attendance: workspace.attendance,
	},
};

const deliveries = [
	{
		id: "delivery-1",
		guardian_name: "Ibu Sari",
		relationship: "Ibu",
		recipient_phone: "0812-0000-0000",
		version_number: 1,
		status: "SENT" as const,
		queued_at: "2026-10-02T08:00:00.000Z",
		created_at: "2026-10-02T08:00:00.000Z",
		whatsapp_opened_at: "2026-10-02T08:01:00.000Z",
		attempt_count: 1,
		failure_reason: null,
	},
];

function parentReport(profile: NonNullable<ReturnType<typeof demoParentProfileByToken>>) {
	return {
		student: profile.student,
		semester: profile.semester,
		assessments: publishedVersion.snapshot.assessments.map((assessment, index) => ({
			...assessment,
			code: profile.assessmentPattern[index % profile.assessmentPattern.length],
		})),
		narratives: workspace.areas.map((area) => ({
			name: area.name,
			content: profile.narratives[area.name] ?? "-",
		})),
		growth: profile.growth,
		attendance: profile.attendance,
		extracurricular: profile.extracurricular,
	};
}

function page<T>(items: T[]) {
	return { items, total: items.length, page: 1, limit: 10 };
}

function periodPage<T>(request: URL, items: T[], dateOf: (item: T) => string) {
	const month = request.searchParams.get("month");
	const year = request.searchParams.get("year");
	const currentPage = Math.max(1, Number(request.searchParams.get("page")) || 1);
	const filtered = items.filter((item) => {
		const parts = new Intl.DateTimeFormat("en-CA", {
			timeZone: demoSchoolTimeZone,
			year: "numeric",
			month: "numeric",
		}).formatToParts(new Date(dateOf(item)));
		return (
			(!year || parts.find((part) => part.type === "year")?.value === year) &&
			(!month || Number(parts.find((part) => part.type === "month")?.value) === Number(month))
		);
	});
	return {
		items: filtered.slice((currentPage - 1) * 10, currentPage * 10),
		total: filtered.length,
		page: currentPage,
		limit: 10,
	};
}

let demoTerminology: "KELAS" | "KELOMPOK" = "KELOMPOK";

export function demoResponse(path: string, options: RequestInit): unknown {
	const request = new URL(path, "https://demo.ramu.local");
	const pathname = request.pathname;
	const method = options.method ?? "GET";

	if (pathname === "/auth/login" && method === "POST") return demoSession;
	if (pathname === "/auth/logout" && method === "POST") return undefined;
	if (pathname === "/auth/session") return demoSession;
	if (pathname === "/academic/terminology") {
		if (typeof window !== "undefined") {
			const stored = window.sessionStorage.getItem("ramu-demo-terminology");
			if (stored === "KELAS" || stored === "KELOMPOK") demoTerminology = stored;
		}
		if (method === "PATCH" && typeof options.body === "string") {
			const input = JSON.parse(options.body) as { terminology?: string };
			if (input.terminology === "KELAS" || input.terminology === "KELOMPOK") {
				demoTerminology = input.terminology;
				if (typeof window !== "undefined")
					window.sessionStorage.setItem("ramu-demo-terminology", demoTerminology);
			}
		}
		return { terminology: demoTerminology };
	}
	if (pathname === "/auth/profile") {
		return {
			id: demoSession.userId,
			name: "Admin Sekolah",
			email: demoSession.email,
			phone: "0812-0000-0000",
			time_zone: demoSchoolTimeZone,
			role: demoSession.role,
		};
	}
	if (pathname === "/dashboard/summary") {
		return {
			role: demoSession.role,
			schoolName: "TK Contoh Ceria",
			academicYearName: "2026",
			semesterName: "Semester I",
			stats: [
				{
					id: "students",
					label: "Murid aktif",
					value: 60,
					description: "Terdaftar pada semester aktif",
					href: "/app/academic/students",
				},
				{
					id: "reports",
					label: "Raport berjalan",
					value: 42,
					description: "Sedang diisi atau ditinjau",
					href: "/app/reports/progress",
				},
				{
					id: "classes",
					label: "Kelas aktif",
					value: 3,
					description: "Kelas pada tahun ajaran ini",
					href: "/app/academic",
				},
			],
		};
	}

	if (pathname === "/schools/current/logo" && method === "POST") {
		return {
			id: "demo-school",
			name: "TK Contoh Ceria",
			address: "Kota Contoh",
			phone: "0812-0000-0000",
			has_logo: false,
		};
	}
	if (pathname === "/schools/current") {
		const data = typeof options.body === "string" ? JSON.parse(options.body) : {};
		if (typeof data.timeZone === "string") demoSchoolTimeZone = data.timeZone;
		return {
			id: "demo-school",
			name: data.name || "TK Contoh Ceria",
			address: data.address || "Kota Contoh",
			phone: data.phone || "0812-0000-0000",
			time_zone: demoSchoolTimeZone,
			has_logo: false,
		};
	}

	if (pathname === "/academic/semesters") {
		return [
			{
				id: semesterId,
				name: "Semester I",
				academic_year_id: academicYearId,
				academic_year_name: "2026",
				is_active: true,
			},
		];
	}
	if (pathname === "/academic/active-semester") {
		return {
			id: semesterId,
			name: "Semester I",
			academic_year_id: academicYearId,
			academic_year_name: "2026",
			is_active: true,
		};
	}
	if (pathname === "/academic/years")
		return [{ id: academicYearId, name: "2026", is_active: true }];
	if (pathname === "/academic/class-groups") return classGroups;
	const classGroupMatch = pathname.match(/^\/academic\/class-groups\/([^/]+)$/);
	if (classGroupMatch && method === "POST") {
		const group = classGroups.find((item) => item.id === classGroupMatch[1]);
		if (!group) throw new Error("Kelompok tidak ditemukan.");
		const input = JSON.parse(String(options.body)) as { name?: string; isActive?: boolean };
		if (input.name !== undefined) {
			const nextName = input.name.trim();
			if (nextName.length < 2 || nextName.length > 100)
				throw new Error("Nama harus terdiri dari 2 sampai 100 karakter.");
			if (classGroups.some((item) => item.id !== group.id && item.name === nextName))
				throw new Error("Nama kelompok sudah digunakan di sekolah ini.");
			for (const student of [...activeStudents, ...archivedStudents])
				if (student.class_name === group.name) student.class_name = nextName;
			group.name = nextName;
		}
		if (input.isActive !== undefined) group.is_active = input.isActive;
		return { ...group };
	}
	if (pathname === "/academic/class-periods") {
		return classGroups.map((group, index) => ({
			id: `demo-class-${index + 1}`,
			class_group_id: group.id,
			name: group.name,
			is_active: group.is_active,
			academic_year_name: "2026",
			teacher_names: index === 0 ? "Guru Aisyah, Guru Budi" : "Guru Citra",
			student_count: 20,
		}));
	}
	if (pathname === "/academic/enrollments") {
		return activeStudents.map((student) => ({
			id: `enrollment-${student.id}`,
			student_name: student.name,
			class_name: student.class_name,
		}));
	}

	if (pathname.match(/^\/staff\/class-periods\/[^/]+\/assignments$/)) {
		return [
			{ id: "assignment-1", teacher_name: "Guru Aisyah", teacher_user_id: "demo-teacher" },
			{ id: "assignment-2", teacher_name: "Guru Budi", teacher_user_id: "demo-teacher-2" },
		];
	}
	if (pathname === "/staff") {
		return {
			items: [
				{
					id: "demo-teacher",
					name: "Guru Aisyah",
					email: "guru.aisyah@ramu.test",
					phone: "0812-0000-0001",
					role: "TEACHER",
					is_active: true,
				},
				{
					id: "demo-teacher-2",
					name: "Guru Budi",
					email: "guru.budi@ramu.test",
					phone: "0812-0000-0002",
					role: "TEACHER",
					is_active: true,
				},
				{
					id: "demo-principal",
					name: "Kepala Sekolah",
					email: "kepsek@ramu.test",
					phone: "0812-0000-0003",
					role: "PRINCIPAL",
					is_active: true,
				},
			],
			total: 3,
			page: 1,
		};
	}

	if (pathname === "/students/requests") return [];
	if (pathname === `/students/${studentId}/guardians` && method === "POST") {
		const input = JSON.parse(String(options.body)) as {
			name: string;
			relationship: string;
			phone: string;
			occupation: string | null;
			isDeliveryRecipient: boolean;
		};
		if (input.isDeliveryRecipient)
			demoGuardians = demoGuardians.map((guardian) => ({
				...guardian,
				is_primary: false,
				is_delivery_recipient: false,
			}));
		const guardian = {
			id: `guardian-${Date.now()}`,
			name: input.name,
			relationship: input.relationship,
			phone: input.phone,
			occupation: input.occupation,
			is_primary: input.isDeliveryRecipient,
			is_delivery_recipient: input.isDeliveryRecipient,
		};
		demoGuardians = [...demoGuardians, guardian];
		return guardian;
	}
	if (pathname === `/students/${studentId}`) {
		return {
			id: studentId,
			name: "Alya Putri",
			student_number: "TK-2026-014",
			nickname: "Alya",
			gender: "FEMALE",
			birth_place: "Bandung",
			birth_date: "2021-04-14",
			religion: "Islam",
			child_order: 1,
			address: "Jl. Melati No. 12, Kota Contoh",
			guardians: demoGuardians,
			enrollments: [
				{
					id: "enrollment-1",
					academic_year_name: "2026",
					class_name: "Kelas Apel",
					status: "ACTIVE",
				},
			],
			publishedReports: [
				{
					id: reportId,
					academic_year_name: "2026",
					semester_name: "Semester I",
					version_number: 1,
					published_at: "2026-10-01T08:00:00.000Z",
				},
			],
		};
	}
	if (pathname === "/students") {
		const archived = request.searchParams.get("lifecycleStatus") === "GRADUATED";
		return archived ? page(archivedStudents) : page(activeStudents);
	}

	if (pathname === "/lifecycle/history") {
		return periodPage(
			request,
			[
				{
					id: "history-1",
					student_id: "demo-archived-student",
					student_name: "Dimas Pratama",
					action: "GRADUATED",
					effective_on: "2026-06-20",
					reason: "Menyelesaikan pendidikan PAUD.",
				},
			],
			(item) => item.effective_on,
		);
	}
	if (pathname === "/lifecycle/proposals") return [];

	const areaSave = pathname.match(
		/^\/reports\/demo-report\/workspace\/areas\/([^/]+)\/assessments$/,
	);
	if (areaSave && method === "PUT") {
		const area = workspace.areas.find((item) => item.id === areaSave[1]);
		const input = JSON.parse(String(options.body)) as {
			assessments: {
				indicatorId: string;
				scaleOptionId: string;
				expectedScaleOptionId: string | null;
			}[];
		};
		const indicators = area?.subAreas.flatMap((sub) => sub.indicators) ?? [];
		if (
			!area ||
			input.assessments.length !== indicators.length ||
			new Set(input.assessments.map((item) => item.indicatorId)).size !== indicators.length ||
			input.assessments.some(
				(item) =>
					!indicators.some((indicator) => indicator.id === item.indicatorId) ||
					!scales.some((scale) => scale.id === item.scaleOptionId),
			)
		)
			throw new Error("Lengkapi seluruh indikator pada aspek yang sesuai dengan raport.");
		if (
			input.assessments.some(
				(item) =>
					indicators.find((indicator) => indicator.id === item.indicatorId)?.scaleOptionId !==
					item.expectedScaleOptionId,
			)
		)
			throw new Error("Penilaian aspek berubah. Muat ulang halaman.");
		for (const item of input.assessments) {
			const indicator = indicators.find((entry) => entry.id === item.indicatorId)!;
			indicator.scaleOptionId = item.scaleOptionId;
			const previewItem = preview.assessments.find(
				(entry) => entry.area_id === area.id && entry.description === indicator.description,
			);
			if (previewItem)
				previewItem.scale_code =
					scales.find((scale) => scale.id === item.scaleOptionId)?.code ?? null;
		}
		return { ok: true };
	}
	if (pathname === `/reports/${reportId}/workspace`) return workspace;
	if (pathname === `/reports/${reportId}/editor`) return preview;
	if (pathname === `/reports/${reportId}/review-summary`) {
		return {
			areas: workspace.areas.map((area) => {
				const assessments = preview.assessments.filter((item) => item.area_id === area.id);
				return {
					name: area.name,
					bb: assessments.filter((item) => item.scale_code === "BB").length,
					mb: assessments.filter((item) => item.scale_code === "MB").length,
					bsh: assessments.filter((item) => item.scale_code === "BSH").length,
					bsb: assessments.filter((item) => item.scale_code === "BSB").length,
					unfilled: assessments.filter((item) => !item.scale_code).length,
				};
			}),
			growth: workspace.growth,
			attendance: workspace.attendance,
			extracurricular: demoActivities,
		};
	}
	if (pathname === `/reports/${reportId}/published-version`) return publishedVersion;
	if (pathname === `/reports/${reportId}/completeness`) {
		return {
			complete: true,
			missingAssessments: [],
			missingNarratives: [],
			missingSemesterData: false,
		};
	}
	if (pathname === `/reports/${reportId}/portfolio`) {
		return [
			{
				id: "portfolio-1",
				original_filename: "kegiatan-seni.jpg",
				content_type: "image/jpeg",
				byte_size: 245000,
				caption: "Membuat karya kolase bersama teman.",
				included_in_report: true,
				created_at: "2026-09-20T08:00:00.000Z",
			},
		];
	}
	if (pathname === `/reports/${reportId}/extracurricular`) {
		if (method === "POST") {
			const input = JSON.parse(String(options.body)) as { activityName: string; grade: string };
			const current = demoActivities.find((item) => item.activity_name === input.activityName);
			const saved = {
				id: current?.id ?? `extra-${Date.now()}`,
				activity_name: input.activityName,
				grade: input.grade,
			};
			demoActivities = [...demoActivities.filter((item) => item.id !== saved.id), saved];
			return saved;
		}
		return demoActivities;
	}
	if (pathname.startsWith(`/reports/${reportId}/extracurricular/`) && method === "DELETE") {
		const id = pathname.split("/").at(-1);
		const deleted = demoActivities.find((item) => item.id === id);
		demoActivities = demoActivities.filter((item) => item.id !== id);
		return deleted;
	}
	if (pathname === `/reports/${reportId}/delivery-recipients`) {
		return demoGuardians
			.filter((guardian) => guardian.is_delivery_recipient)
			.map((guardian) => ({ ...guardian, student_lifecycle_status: "ACTIVE" }));
	}
	if (pathname === `/reports/${reportId}/delivery-context`) return { studentId };
	if (pathname === `/reports/${reportId}/deliveries`)
		return periodPage(request, deliveries, (item) => item.created_at);
	if (pathname === "/dashboard/activity")
		return periodPage(request, [] as { created_at: string }[], (item) => item.created_at);
	if (pathname === "/dashboard/analytics") {
		return {
			semester: { name: "Semester I", year: "2026" },
			classes: classGroups.map((group) => {
				const students = activeStudents.filter((student) => student.class_name === group.name);
				const draft = students.some((student) => student.id === studentId) ? 1 : 0;
				return {
					id: group.id,
					name: group.name,
					students: students.length,
					not_created: students.length - draft,
					draft,
					review: 0,
					approved: 0,
					published: 0,
				};
			}),
		};
	}
	if (pathname === "/reports/review-queue") {
		return [
			{
				id: reportId,
				status: reviewStatus,
				submitted_at: "2026-10-01T08:00:00.000Z",
				student_name: "Alya Putri",
				semester_name: "Semester I",
			},
		];
	}
	if (pathname === "/reports/publishable-ids") return [reportId];
	if (pathname === "/reports/publication-jobs") {
		return {
			id: "demo-publication-job",
			status: "COMPLETED",
			total_count: 1,
			completed_count: 1,
			failed_count: 0,
		};
	}
	if (pathname.startsWith("/reports/publication-jobs/")) {
		return {
			id: pathname.split("/").at(-1),
			status: "COMPLETED",
			total_count: 1,
			completed_count: 1,
			failed_count: 0,
		};
	}
	if (pathname === "/reports/progress") {
		const publication = request.searchParams.get("view") === "PUBLICATION";
		const items = publication
			? [
					{
						id: studentId,
						name: "Alya Putri",
						report_id: reportId,
						status: "APPROVED",
						delivery_status: null,
						latest_published_version_number: null,
					},
				]
			: activeStudents.map((student, index) => ({
					id: student.id,
					name: student.name,
					report_id: index === 0 ? reportId : null,
					status: index === 0 ? "DRAFT" : null,
					completion_percent: index === 0 ? 82 : 0,
				}));
		return {
			items,
			total: items.length,
			page: 1,
			limit: 10,
			summary: publication
				? { waitingReview: 0, approved: 1, published: 0, correction: 0 }
				: { total: items.length, notCreated: 2, draft: 1, review: 0, publish: 0, published: 0 },
		};
	}

	if (pathname.startsWith("/assessment/students/")) {
		return {
			student: { id: studentId, name: "Alya Putri" },
			scales,
			indicators: [
				{
					id: "indicator-moral",
					area_name: "Nilai Agama dan Moral",
					description: "Mengikuti kegiatan doa bersama",
					scale_option_id: "scale-bsh",
				},
			],
		};
	}

	if (pathname === "/parent/verify" && method === "POST") {
		const body = typeof options.body === "string" ? JSON.parse(options.body) : {};
		const profile =
			typeof body.token === "string" ? demoParentProfileByToken(body.token) : undefined;
		if (!profile || body.pin !== profile.pin) throw new Error("PIN atau tautan tidak valid.");
		verifiedDemoParentToken = profile.token;
		return { expiresAt: "2026-10-07T12:00:00.000Z" };
	}
	if (pathname === "/parent/report") {
		const profile = verifiedDemoParentToken
			? demoParentProfileByToken(verifiedDemoParentToken)
			: undefined;
		if (!profile) throw new Error("Akses wali belum diverifikasi.");
		return {
			report: parentReport(profile),
		};
	}

	if (pathname.includes("/transition") && method === "POST") {
		const body = typeof options.body === "string" ? JSON.parse(options.body) : {};
		if (body.action === "review") reviewStatus = "IN_REVIEW";
		if (body.action === "approve") reviewStatus = "APPROVED";
		if (body.action === "revision") reviewStatus = "SUBMITTED";
		return { id: reportId, status: reviewStatus };
	}
	if (pathname.includes("/publish") && method === "POST") {
		return { parentAccess: { link: "/r/demo-parent", pin: "123456" } };
	}
	if (pathname.includes("open-whatsapp") || pathname.includes("regenerate-access")) {
		return { whatsAppUrl: "https://wa.me/628120000000?text=Raport%20Alya%20Putri" };
	}
	if (method !== "GET") return { id: reportId, status: "DRAFT" };

	return {};
}
