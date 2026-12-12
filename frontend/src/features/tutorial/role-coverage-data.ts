import type { TutorialGuide, TutorialRole, TutorialStep } from "./types";

function image(name: string, imageAlt: string) {
	return { image: `/tutorial/${name}.png`, imageMobile: `/tutorial/${name}-mobile.png`, imageAlt };
}

function accountSteps(prefix: string): TutorialStep[] {
	return [
		{
			title: "Perbarui informasi akun",
			instructions: ["Buka Profil akun.", "Ubah nama atau nomor telepon.", "Pilih Simpan profil."],
			...image(`${prefix}-profil-akun`, "Halaman profil akun"),
		},
		{
			title: "Ganti kata sandi",
			instructions: [
				"Buka Profil akun dan temukan bagian Keamanan akun.",
				"Isi kata sandi saat ini, kata sandi baru, dan ulangi kata sandi baru.",
				"Pilih Simpan profil.",
			],
		},
	];
}

function responsesSteps(prefix: string): TutorialStep[] {
	return [
		{
			title: "Cari tanggapan wali",
			instructions: [
				"Buka Raport → Tanggapan wali.",
				"Cari nama murid atau pilih tahun ajaran, semester, dan kelompok jika diperlukan.",
				"Baca tanggapan yang ditampilkan pada daftar.",
				"Pilih Lihat raport untuk membuka raport terkait.",
			],
			...image(`${prefix}-tanggapan-wali`, "Daftar tanggapan wali dan pilihan pencarian"),
		},
	];
}

function roleVariants(
	id: string,
	title: string,
	description: string,
	keywords: string,
	actionHref: string,
	actionLabel: string,
	steps: (prefix: string) => TutorialStep[],
): TutorialGuide[] {
	return (
		[
			["TEACHER", "guru"],
			["PRINCIPAL", "kepala"],
		] as [TutorialRole, string][]
	).map(([role, prefix]) => ({
		id,
		title,
		description,
		keywords,
		roles: [role],
		actionHref,
		actionLabel,
		steps: steps(prefix),
	}));
}

export const roleCoverageGuides: TutorialGuide[] = [
	{
		id: "ajukan-murid-baru",
		title: "Mengajukan penambahan murid",
		description: "Ajukan murid baru ke kelompok penugasan untuk ditinjau Admin Sekolah.",
		keywords: "guru tambah murid siswa baru daftar kelas kelompok pengajuan admin persetujuan",
		roles: ["TEACHER"],
		actionHref: "/app/academic/students",
		actionLabel: "Buka data murid",
		steps: [
			{
				title: "Isi pengajuan murid baru",
				description: "Pilih kelompok atau kelas yang sudah ditugaskan kepada Anda.",
				instructions: [
					"Buka menu Siswa → pilih Tambah murid.",
					"Isi nama lengkap murid dan pilih kelompok atau kelas penugasan.",
					"Isi nomor induk dan jenis kelamin jika tersedia.",
					"Pilih Simpan murid untuk mengirim pengajuan kepada Admin Sekolah.",
				],
				...image("guru-ajukan-murid", "Formulir pengajuan murid baru oleh guru"),
			},
			{
				title: "Lihat hasil pengajuan",
				instructions: [
					"Buka menu Siswa → pilih Pengajuan saya.",
					"Lihat status dan catatan dari Admin Sekolah.",
					"Jika perlu diperbaiki, pilih Perbaiki dan ajukan ulang → ubah data → pilih Ajukan ulang.",
					"Setelah disetujui, temukan murid pada Daftar murid.",
				],
				...image("guru-pengajuan-murid", "Daftar pengajuan murid oleh guru"),
			},
		],
	},
	{
		id: "tinjau-pengajuan-murid",
		title: "Meninjau pengajuan murid dari guru",
		description: "Periksa dan tentukan keputusan untuk murid yang diajukan guru.",
		keywords: "admin persetujuan murid baru pengajuan guru setujui tolak",
		roles: ["SCHOOL_ADMIN"],
		actionHref: "/app/academic/students",
		actionLabel: "Buka data murid",
		steps: [
			{
				title: "Periksa pengajuan guru",
				instructions: [
					"Buka menu Siswa → pilih Pengajuan guru.",
					"Periksa nama murid, kelompok, dan nama guru.",
					"Pilih Setujui untuk menambahkan murid ke kelompok.",
					"Untuk meminta perbaikan, isi Catatan keputusan → pilih Tolak.",
				],
				...image("admin-tinjau-murid", "Pengajuan murid untuk ditinjau Admin Sekolah"),
			},
		],
	},
	{
		id: "melengkapi-data-murid",
		title: "Melengkapi profil murid",
		description: "Cari murid pada kelompok penugasan dan perbarui identitasnya.",
		keywords: "guru siswa anak identitas biodata profil edit ubah alamat induk",
		roles: ["TEACHER"],
		actionHref: "/app/academic/students",
		actionLabel: "Buka data murid",
		steps: [
			{
				title: "Buka dan lengkapi profil",
				instructions: [
					"Buka menu Siswa → cari nama atau nomor induk murid.",
					"Pilih Kelola pada murid yang akan dilengkapi.",
					"Isi atau ubah data pada bagian profil murid.",
					"Pilih Simpan profil murid.",
				],
				...image("guru-daftar-murid", "Daftar murid pada kelompok penugasan guru"),
			},
		],
	},
	{
		id: "melihat-data-murid",
		title: "Mencari dan melihat data murid",
		description: "Cari murid dan buka profil serta riwayatnya.",
		keywords: "kepala sekolah daftar siswa nama induk kelompok cari profil riwayat murid",
		roles: ["PRINCIPAL"],
		actionHref: "/app/academic/students",
		actionLabel: "Buka data murid",
		steps: [
			{
				title: "Cari profil murid",
				instructions: [
					"Buka menu Siswa.",
					"Cari nama atau nomor induk, atau pilih kelompok untuk menyaring daftar.",
					"Pilih Lihat pada murid untuk membuka profil dan riwayatnya.",
				],
				...image("kepala-daftar-murid", "Daftar murid sekolah"),
			},
		],
	},
	{
		id: "pantau-progres-raport",
		title: "Memantau progres raport per kelompok",
		description: "Lihat ringkasan pekerjaan raport pada semester aktif.",
		keywords:
			"kepala sekolah pantau progres kemajuan laporan kelompok kelas semester riwayat aktivitas",
		roles: ["PRINCIPAL"],
		actionHref: "/app/dashboard#progres-raport",
		actionLabel: "Buka dashboard",
		steps: [
			{
				title: "Lihat progres setiap kelompok",
				instructions: [
					"Buka Dashboard → gulir ke bagian Riwayat aktivitas.",
					"Lihat tahun ajaran dan semester aktif.",
					"Periksa jumlah raport pada setiap tahap di masing-masing kelompok.",
				],
				...image("kepala-progres-raport", "Ringkasan progres raport setiap kelompok"),
			},
			{
				title: "Cari aktivitas sekolah",
				instructions: [
					"Pada bagian Riwayat aktivitas, pilih bulan atau tahun jika diperlukan.",
					"Isi Cari aktivitas untuk menemukan petugas, murid, tanggal, atau kegiatan.",
					"Lihat hasil pada daftar Aktivitas sekolah.",
				],
			},
		],
	},
	{
		id: "pantau-aktivitas-sekolah",
		title: "Melihat riwayat aktivitas sekolah",
		description: "Pantau progres raport dan cari aktivitas sekolah di Dashboard.",
		keywords: "dashboard riwayat aktivitas sekolah cari petugas murid progres bulan tahun",
		roles: ["SCHOOL_ADMIN"],
		actionHref: "/app/dashboard#riwayat-aktivitas",
		actionLabel: "Buka dashboard",
		steps: [
			{
				title: "Buka riwayat aktivitas",
				instructions: [
					"Buka Dashboard → gulir ke bagian Riwayat aktivitas.",
					"Lihat progres raport setiap kelompok.",
					"Pilih bulan atau tahun dan gunakan Cari aktivitas jika diperlukan.",
					"Lihat hasil pada daftar Aktivitas sekolah.",
				],
				...image("admin-riwayat-aktivitas", "Progres raport dan riwayat aktivitas pada Dashboard"),
			},
		],
	},
	{
		id: "melihat-konteks-akademik",
		title: "Melihat tahun ajaran dan kelompok",
		description: "Periksa konteks akademik dan daftar kelompok sekolah.",
		keywords: "kepala sekolah akademik tahun ajaran semester aktif daftar kelompok kelas",
		roles: ["PRINCIPAL"],
		actionHref: "/app/academic",
		actionLabel: "Buka akademik",
		steps: [
			{
				title: "Periksa konteks sekolah",
				instructions: [
					"Buka menu Akademik.",
					"Lihat tahun ajaran dan semester aktif.",
					"Lihat daftar kelompok atau kelas yang tersedia.",
				],
				...image("kepala-konteks-akademik", "Tahun ajaran dan semester aktif"),
			},
		],
	},
	{
		id: "melihat-profil-sekolah",
		title: "Melihat profil sekolah",
		description: "Periksa identitas sekolah yang digunakan pada raport.",
		keywords: "kepala sekolah profil identitas nama alamat telepon logo",
		roles: ["PRINCIPAL"],
		actionHref: "/app/settings/school",
		actionLabel: "Buka profil sekolah",
		steps: [
			{
				title: "Buka informasi sekolah",
				instructions: [
					"Buka Profil sekolah.",
					"Lihat nama, alamat, nomor telepon, zona waktu, dan logo sekolah.",
				],
				...image("kepala-profil-sekolah", "Informasi profil sekolah"),
			},
		],
	},
	{
		id: "melihat-raport-terbit",
		title: "Melihat raport yang sudah diterbitkan",
		description: "Cari raport terbit dan buka tampilannya.",
		keywords: "kepala sekolah lihat publikasi raport terbit laporan cetak",
		roles: ["PRINCIPAL"],
		actionHref: "/app/reports/publication",
		actionLabel: "Buka publikasi raport",
		steps: [
			{
				title: "Cari raport terbit",
				instructions: [
					"Buka Raport → Publikasi & kirim.",
					"Cari nama murid pada daftar publikasi.",
					"Pada raport yang sudah diterbitkan, pilih Lihat raport.",
				],
				...image("kepala-raport-terbit", "Daftar publikasi raport untuk Kepala Sekolah"),
			},
			{
				title: "Buat draf koreksi jika diperlukan",
				instructions: [
					"Pada raport terbit, pilih Buat koreksi.",
					"Pilih Buat draf koreksi pada jendela konfirmasi.",
					"Guru melanjutkan perbaikan pada draf dan mengirimnya kembali untuk ditinjau.",
				],
			},
		],
	},
	...roleVariants(
		"membaca-tanggapan-wali",
		"Membaca tanggapan wali",
		"Cari dan baca tanggapan wali pada raport murid.",
		"tanggapan komentar pesan wali orang tua raport",
		"/app/reports/responses",
		"Buka tanggapan wali",
		responsesSteps,
	),
	...roleVariants(
		"mengatur-profil-akun",
		"Mengatur profil dan kata sandi akun",
		"Perbarui nama, nomor telepon, atau kata sandi akun.",
		"profil akun sandi password nama telepon",
		"/app/settings/profile",
		"Buka profil akun",
		accountSteps,
	),
];
