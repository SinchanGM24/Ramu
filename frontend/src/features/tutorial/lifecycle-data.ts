import type { TutorialGuide, TutorialStep } from "./types";

function archiveSteps(canReverse: boolean): TutorialStep[] {
	const image = canReverse ? "lifecycle-arsip" : "lifecycle-arsip-readonly";
	return [
		{
			title: "Cari murid di arsip",
			instructions: [
				"Buka menu Arsip.",
				"Cari nama atau nomor induk murid.",
				"Pilih Lihat untuk membuka profil murid.",
			],
			image: `/tutorial/${image}.png`,
			imageMobile: `/tutorial/${image}-mobile.png`,
			imageAlt: "Daftar murid dalam arsip",
		},
		{
			title: "Lihat riwayat administrasi",
			instructions: [
				"Gulir ke bagian Riwayat administrasi.",
				"Pilih bulan atau tahun jika ingin menyaring riwayat.",
			],
		},
	];
}

export const lifecycleGuides: TutorialGuide[] = [
	{
		id: "ajukan-perpindahan",
		title: "Mengajukan perpindahan murid",
		description: "Ajukan perpindahan murid pada kelompok penugasan kepada Kepala Sekolah.",
		keywords: "guru murid pindah perpindahan kelas kelompok pengajuan",
		roles: ["TEACHER"],
		actionHref: "/app/academic/lifecycle",
		actionLabel: "Buka perpindahan dan kelulusan",
		steps: [
			{
				title: "Pilih murid",
				instructions: [
					"Buka Perpindahan & Kelulusan.",
					"Pilih Perpindahan kelompok atau Perpindahan kelas.",
					"Pilih murid yang akan dipindahkan.",
					"Pilih Atur perpindahan.",
				],
				image: "/tutorial/lifecycle-pilih.png",
				imageMobile: "/tutorial/lifecycle-pilih-mobile.png",
				imageAlt: "Pemilihan murid untuk perpindahan",
			},
			{
				title: "Isi tujuan dan ajukan",
				instructions: [
					"Pilih kelompok tujuan.",
					"Tentukan tanggal efektif dan isi catatan jika diperlukan.",
					"Periksa murid dan tujuan.",
					"Pilih Ajukan perpindahan.",
				],
				image: "/tutorial/lifecycle-ajukan.png",
				imageMobile: "/tutorial/lifecycle-ajukan-mobile.png",
				imageAlt: "Formulir pengajuan perpindahan",
			},
			{
				title: "Lihat hasil pengajuan",
				instructions: [
					"Buka Perpindahan & Kelulusan.",
					"Lihat keputusan pada bagian Pengajuan saya.",
					"Jika perlu diperbaiki, pilih Perbaiki dan ajukan ulang.",
				],
			},
		],
	},
	{
		id: "ajukan-kelulusan",
		title: "Mengajukan kelulusan murid",
		description: "Ajukan kelulusan murid kepada Kepala Sekolah.",
		keywords: "guru kelulusan lulus pengajuan murid arsip",
		roles: ["TEACHER"],
		actionHref: "/app/academic/lifecycle",
		actionLabel: "Buka perpindahan dan kelulusan",
		steps: [
			{
				title: "Pilih murid yang akan lulus",
				instructions: [
					"Buka Perpindahan & Kelulusan.",
					"Pilih Kelulusan.",
					"Pilih murid yang akan dinyatakan lulus.",
					"Pilih Tinjau kelulusan.",
				],
			},
			{
				title: "Ajukan kelulusan",
				instructions: [
					"Tentukan tanggal kelulusan.",
					"Isi catatan jika diperlukan.",
					"Periksa daftar murid.",
					"Pilih Ajukan kelulusan.",
				],
				image: "/tutorial/lifecycle-ajukan-lulus.png",
				imageMobile: "/tutorial/lifecycle-ajukan-lulus-mobile.png",
				imageAlt: "Formulir pengajuan kelulusan murid",
			},
			{
				title: "Lihat hasil pengajuan",
				instructions: [
					"Buka Perpindahan & Kelulusan.",
					"Lihat keputusan pada bagian Pengajuan saya.",
					"Jika perlu diperbaiki, pilih Perbaiki dan ajukan ulang.",
				],
			},
		],
	},
	{
		id: "tinjau-perpindahan-kelulusan",
		title: "Meninjau pengajuan perpindahan dan kelulusan",
		description: "Periksa pengajuan guru dan berikan keputusan.",
		keywords: "kepala sekolah tinjau setujui tolak pengajuan perpindahan kelulusan",
		roles: ["PRINCIPAL"],
		actionHref: "/app/academic/lifecycle",
		actionLabel: "Buka pengajuan",
		steps: [
			{
				title: "Periksa pengajuan",
				instructions: [
					"Buka Perpindahan & Kelulusan.",
					"Temukan pengajuan dari guru.",
					"Periksa nama murid, tujuan atau tanggal, dan catatan guru.",
				],
				image: "/tutorial/lifecycle-tinjau.png",
				imageMobile: "/tutorial/lifecycle-tinjau-mobile.png",
				imageAlt: "Pengajuan perpindahan untuk ditinjau Kepala Sekolah",
			},
			{
				title: "Berikan keputusan",
				description: "Pilih salah satu tindakan berikut.",
				instructions: [
					"Pilih Setujui untuk menyetujui dan menerapkan pengajuan.",
					"Jika perlu diperbaiki, isi Catatan keputusan dan pilih Tolak.",
					"Guru dapat memperbaiki pengajuan dan mengirimkannya kembali.",
				],
			},
		],
	},
	{
		id: "proses-perpindahan-kelulusan",
		title: "Memproses perpindahan atau kelulusan",
		description: "Proses tindakan administrasi murid secara langsung.",
		keywords: "admin murid pindah perpindahan kelas kelompok kelulusan lulus",
		roles: ["SCHOOL_ADMIN"],
		actionHref: "/app/academic/lifecycle",
		actionLabel: "Buka perpindahan dan kelulusan",
		steps: [
			{
				title: "Pilih tindakan dan murid",
				instructions: [
					"Buka Perpindahan & Kelulusan.",
					"Pilih Perpindahan kelompok atau Kelulusan.",
					"Pilih murid yang akan diproses.",
				],
			},
			{
				title: "Untuk perpindahan",
				instructions: [
					"Pilih Atur perpindahan.",
					"Pilih kelompok tujuan dan tanggal efektif.",
					"Periksa murid dan tujuan.",
					"Pilih Konfirmasi perpindahan.",
				],
				image: "/tutorial/lifecycle-admin.png",
				imageMobile: "/tutorial/lifecycle-admin-mobile.png",
				imageAlt: "Formulir konfirmasi perpindahan oleh Admin Sekolah",
			},
			{
				title: "Untuk kelulusan",
				instructions: [
					"Pilih Tinjau kelulusan.",
					"Isi tanggal kelulusan dan catatan jika diperlukan.",
					"Periksa daftar murid.",
					"Pilih Konfirmasi kelulusan.",
				],
			},
		],
	},
	{
		id: "melihat-arsip",
		title: "Melihat arsip murid",
		description: "Cari murid yang telah lulus dan lihat riwayatnya.",
		keywords: "arsip lulus kelulusan murid cari riwayat administrasi",
		roles: ["SCHOOL_ADMIN"],
		actionHref: "/app/academic/archive",
		actionLabel: "Buka arsip",
		steps: archiveSteps(true),
	},
	{
		id: "melihat-arsip",
		title: "Melihat arsip murid",
		description: "Cari murid yang telah lulus dan lihat riwayatnya.",
		keywords: "arsip lulus kelulusan murid cari riwayat administrasi",
		roles: ["TEACHER", "PRINCIPAL"],
		actionHref: "/app/academic/archive",
		actionLabel: "Buka arsip",
		steps: archiveSteps(false),
	},
	{
		id: "batalkan-kelulusan",
		title: "Membatalkan kelulusan murid",
		description: "Kembalikan murid dari arsip menjadi aktif.",
		keywords: "admin arsip batalkan pembatalan kelulusan aktif",
		roles: ["SCHOOL_ADMIN"],
		actionHref: "/app/academic/archive",
		actionLabel: "Buka arsip",
		steps: [
			{
				title: "Pilih murid",
				instructions: [
					"Buka menu Arsip.",
					"Cari murid yang akan diaktifkan kembali.",
					"Pilih Batalkan kelulusan pada murid tersebut.",
				],
			},
			{
				title: "Isi alasan dan konfirmasi",
				instructions: [
					"Isi alasan pembatalan.",
					"Pilih Batalkan kelulusan.",
					"Buka daftar Siswa untuk melihat murid yang kembali aktif.",
				],
				image: "/tutorial/lifecycle-batal-lulus.png",
				imageMobile: "/tutorial/lifecycle-batal-lulus-mobile.png",
				imageAlt: "Formulir pembatalan kelulusan",
			},
		],
	},
];
