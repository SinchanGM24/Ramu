import type { TutorialGuide, TutorialStep } from "./types";

export const setupSteps: TutorialStep[] = [
	{
		title: "Buat tahun ajaran",
		description: "Semester I dan II dibuat otomatis saat tahun ajaran disimpan.",
		instructions: [
			"Buka menu Akademik.",
			"Pilih Tambah tahun ajaran.",
			"Tentukan tanggal mulai.",
			"Pilih Simpan tahun ajaran.",
		],
		image: "/tutorial/tahun-ajaran.png",
		imageMobile: "/tutorial/tahun-ajaran-mobile.png",
		imageAlt: "Formulir tambah tahun ajaran",
	},
	{
		title: "Periksa tahun ajaran dan semester aktif",
		description:
			"Tahun ajaran pertama dan Semester I aktif secara otomatis. Untuk memilih tahun atau semester lain:",
		instructions: [
			"Pilih Ganti konteks akademik.",
			"Pilih tahun ajaran.",
			"Pilih semester yang akan digunakan.",
			"Pilih Gunakan konteks ini.",
		],
		image: "/tutorial/semester.png",
		imageMobile: "/tutorial/semester-mobile.png",
		imageAlt: "Pilihan tahun ajaran dan semester aktif",
	},
	{
		title: "Tambahkan kelompok atau kelas",
		instructions: [
			"Buka menu Akademik.",
			"Pilih Tambah kelompok atau Tambah kelas.",
			"Isi nama kelompok atau kelas.",
			"Isi rentang usia jika diperlukan.",
			"Pilih Simpan kelompok atau Simpan kelas.",
		],
		image: "/tutorial/kelompok.png",
		imageMobile: "/tutorial/kelompok-mobile.png",
		imageAlt: "Formulir menambahkan kelompok",
	},
	{
		title: "Buat akun guru",
		instructions: [
			"Buka menu Kelola akun.",
			"Pilih Tambah akun.",
			"Isi nama, email, dan kata sandi awal.",
			"Pilih Guru pada bagian Peran.",
			"Pilih Buat akun.",
		],
		image: "/tutorial/akun-guru.png",
		imageMobile: "/tutorial/akun-guru-mobile.png",
		imageAlt: "Formulir tambah akun guru",
	},
	{
		title: "Tugaskan guru ke kelompok",
		instructions: [
			"Buka menu Akademik.",
			"Temukan kelompok yang sesuai dan pilih Kelola.",
			"Pada bagian Tugaskan guru, pilih akun guru yang akan ditugaskan.",
			"Pilih Tugaskan.",
		],
		image: "/tutorial/penugasan-guru.png",
		imageMobile: "/tutorial/penugasan-guru-mobile.png",
		imageAlt: "Pengaturan guru yang ditugaskan pada kelompok",
		highlight: { left: "34%", top: "76%", width: "33%", height: "16%" },
		mobileHighlight: { left: "12%", top: "79%", width: "76%", height: "12%" },
	},
	{
		title: "Tambahkan murid ke kelompok yang sama",
		instructions: [
			"Buka menu Siswa.",
			"Pilih Tambah murid.",
			"Isi nama dan nomor induk murid.",
			"Pilih kelompok tempat guru ditugaskan.",
			"Pilih Simpan murid.",
		],
		image: "/tutorial/murid.png",
		imageMobile: "/tutorial/murid-mobile.png",
		imageAlt: "Formulir tambah murid dan pilihan kelompok",
	},
];

export const sharingSteps: TutorialStep[] = [
	{
		title: "Buka publikasi raport",
		instructions: [
			"Buka menu Raport.",
			"Pilih Publikasi & kirim.",
			"Cari murid yang raportnya sudah diterbitkan.",
			"Pilih Kirim ke wali.",
		],
		image: "/tutorial/publikasi.png",
		imageMobile: "/tutorial/publikasi-mobile.png",
		imageAlt: "Halaman publikasi dan kirim raport",
		highlight: { left: "41%", top: "4%", width: "12%", height: "6%" },
		mobileHighlight: { left: "12%", top: "68%", width: "76%", height: "5%" },
	},
	{
		title: "Siapkan akses buku raport",
		description: "Jika nomor induk belum diisi, lengkapi pada profil murid terlebih dahulu.",
		instructions: [
			"Buka halaman Bagikan buku raport.",
			"Jika murid belum memiliki token, pilih Buat token.",
			"Jika token aktif sudah tersedia, gunakan token tersebut.",
		],
		image: "/tutorial/akses-buku.png",
		imageMobile: "/tutorial/akses-buku-mobile.png",
		imageAlt: "Halaman akses buku raport dengan tombol buat token",
		highlight: { left: "24%", top: "44%", width: "9%", height: "7%" },
		mobileHighlight: { left: "9%", top: "65%", width: "28%", height: "6%" },
	},
	{
		title: "Tambahkan kontak wali jika diperlukan",
		description: "Lakukan langkah berikut jika kontak wali belum tersedia.",
		instructions: [
			"Pilih Tambah kontak wali.",
			"Isi nama, hubungan dengan murid, dan nomor telepon.",
			"Aktifkan Kirim raport ke kontak ini.",
			"Pilih Simpan kontak.",
		],
		image: "/tutorial/kontak-wali.png",
		imageMobile: "/tutorial/kontak-wali-mobile.png",
		imageAlt: "Formulir tambah kontak wali",
		highlight: { left: "30%", top: "5%", width: "40%", height: "45%" },
	},
	{
		title: "Pilih penerima dan kirim",
		instructions: [
			"Pilih kontak wali pada bagian Penerima.",
			"Pilih Kirim lewat WhatsApp.",
			"Kirim pesan melalui WhatsApp.",
		],
		image: "/tutorial/akses-buku.png",
		imageMobile: "/tutorial/kirim-wali-mobile.png",
		imageAlt: "Pilihan penerima dan tombol kirim lewat WhatsApp",
		highlight: { left: "24%", top: "70%", width: "73%", height: "24%" },
		mobileHighlight: { left: "9%", top: "47%", width: "46%", height: "6%" },
	},
];

export const roleGuides: TutorialGuide[] = [
	{
		id: "pengisian-raport",
		title: "Mengisi dan mengirim raport murid",
		description: "Lengkapi raport satu murid hingga siap ditinjau.",
		keywords: "guru penilaian narasi semester kirim tinjau pengisian raport murid",
		roles: ["SCHOOL_ADMIN", "TEACHER"],
		actionHref: "/app/reports/progress",
		actionLabel: "Buka pengisian raport",
		steps: [
			{
				title: "Pilih murid",
				instructions: [
					"Buka menu Raport.",
					"Pilih Pengisian raport.",
					"Pilih murid yang raportnya akan dikerjakan.",
				],
			},
			{
				title: "Isi penilaian dan narasi",
				instructions: [
					"Pilih hasil perkembangan untuk setiap indikator.",
					"Tulis narasi pada setiap area perkembangan.",
				],
				image: "/tutorial/penilaian.png",
				imageMobile: "/tutorial/penilaian-mobile.png",
				imageAlt: "Contoh penilaian indikator dan kolom narasi perkembangan",
			},
			{
				title: "Lengkapi dan kirim raport",
				instructions: [
					"Isi data akhir semester.",
					"Periksa kelengkapan dan pratinjau raport.",
					"Pilih Kirim untuk ditinjau.",
				],
			},
			{
				title: "Perbaiki raport yang dikembalikan",
				instructions: [
					"Buka Raport → Pengisian raport.",
					"Cari murid yang raportnya perlu diperbaiki, lalu buka raportnya.",
					"Baca catatan revisi → perbaiki bagian yang diminta.",
					"Periksa kelengkapan → pilih Kirim untuk ditinjau.",
				],
			},
		],
	},
	{
		id: "tinjau-raport",
		title: "Meninjau raport yang dikirim guru",
		description: "Periksa raport dan tentukan langkah berikutnya.",
		keywords: "kepala sekolah tinjau pemeriksaan revisi setujui persetujuan raport guru",
		roles: ["SCHOOL_ADMIN", "PRINCIPAL"],
		actionHref: "/app/reports/review",
		actionLabel: "Buka tinjauan raport",
		steps: [
			{
				title: "Buka antrean tinjauan",
				instructions: [
					"Buka menu Raport.",
					"Pilih Tinjauan raport.",
					"Pilih Detail pada raport yang akan diperiksa.",
				],
				image: "/tutorial/tinjauan.png",
				imageMobile: "/tutorial/tinjauan-mobile.png",
				imageAlt: "Halaman antrean tinjauan raport",
			},
			{
				title: "Periksa raport",
				instructions: [
					"Periksa ringkasan raport.",
					"Pilih Buka raport lengkap untuk melihat isinya.",
					"Pilih Mulai tinjau untuk memulai peninjauan.",
				],
			},
			{
				title: "Setujui atau minta perbaikan",
				instructions: [
					"Jika raport sudah sesuai, pilih Setujui raport.",
					"Jika perlu diperbaiki, tulis alasan revisi.",
					"Pilih Kirim permintaan revisi.",
				],
			},
		],
	},
];
