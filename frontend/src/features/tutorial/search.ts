type SearchableGuide = {
	id: string;
	title: string;
	description: string;
	searchText?: string;
};

const ignoredWords = new Set([
	"apa",
	"apakah",
	"bagaimana",
	"begini",
	"bisa",
	"boleh",
	"buat",
	"cara",
	"dalam",
	"dan",
	"dari",
	"di",
	"dengan",
	"ini",
	"itu",
	"jadi",
	"jika",
	"ke",
	"kita",
	"mau",
	"melalui",
	"membuat",
	"mengenai",
	"saya",
	"sebuah",
	"seorang",
	"sudah",
	"tentang",
	"untuk",
	"yang",
	"yg",
	"agar",
	"aplikasi",
	"dapat",
	"gimana",
	"harus",
	"ingin",
	"mohon",
	"perlu",
	"ramu",
	"saja",
	"supaya",
	"tertentu",
	"tolong",
	"website",
]);

// Istilah yang dipakai sekolah dan istilah sehari-hari dipetakan ke konsep yang sama.
const synonyms: Record<string, string[]> = {
	murid: ["anak", "anakdidik", "peserta", "siswa", "siswi", "murid"],
	raport: ["rapor", "raport", "laporan", "lapor"],
	wali: ["wali", "ortu", "orangtua"],
	kelompok: ["kelas", "kelompok", "rombongan", "rombel"],
	kontak: ["kontak", "nomor", "no", "telepon", "telpon", "hp", "ponsel", "nomer"],
	whatsapp: ["whatsapp", "wa", "whatsap"],
	kirim: [
		"kirim",
		"mengirim",
		"mengirimkan",
		"dikirim",
		"bagikan",
		"membagikan",
		"share",
		"berbagi",
	],
	tambah: [
		"tambah",
		"menambah",
		"menambahkan",
		"tambahkan",
		"daftar",
		"mendaftar",
		"daftarkan",
		"pendaftaran",
		"buatkan",
	],
	isi: ["isi", "mengisi", "pengisian", "mengisikan", "isikan", "melengkapi", "lengkapi"],
	pindah: ["pindah", "pindahkan", "memindahkan", "perpindahan", "mutasi"],
	lulus: ["lulus", "kelulusan", "meluluskan", "tamat", "wisuda"],
	batal: ["batal", "batalkan", "membatalkan", "pembatalan", "kembalikan", "aktifkan", "reaktivasi"],
	tinjau: ["tinjau", "meninjau", "peninjauan", "ditinjau", "review", "periksa", "memeriksa"],
	setuju: ["setuju", "setujui", "menyetujui", "persetujuan", "approve"],
	terbit: [
		"terbit",
		"terbitkan",
		"menerbitkan",
		"diterbitkan",
		"penerbitan",
		"publikasi",
		"publish",
	],
	token: ["token", "pin", "kode"],
	penilaian: ["penilaian", "nilai", "menilai", "dinilai", "asesmen", "assessment"],
	arsip: ["arsip", "arsipkan", "arsipnya", "riwayat", "lulusan"],
	penugasan: ["penugasan", "tugaskan", "menugaskan", "tugas", "kaitkan", "mengaitkan", "hubungkan"],
	semester: ["semester", "smt"],
	ajaran: ["ajaran", "pelajaran", "akademik"],
	video: ["video", "tonton", "tayangan"],
};

const aliases = new Map(
	Object.entries(synonyms).flatMap(([canonical, words]) =>
		words.filter((word) => !word.includes(" ")).map((word) => [word, canonical] as const),
	),
);

const guideIntents: Record<string, string> = {
	"persiapan-sekolah":
		"tambah murid siswa anak daftar guru akun kelas kelompok tahun ajaran semester aktif tugaskan kaitkan mulai sekolah baru",
	"pengisian-raport":
		"isi raport perkembangan anak nilai narasi data akhir semester kirim tinjau guru",
	"tinjau-raport": "periksa setuju revisi raport kepala sekolah guru",
	"bagikan-raport":
		"kirim bagikan raport wali orangtua whatsapp nomor telepon kontak token buku akses",
	"ajukan-perpindahan": "ajukan pindah murid kelompok kelas guru tujuan",
	"ajukan-kelulusan": "ajukan lulus murid guru tamat",
	"tinjau-perpindahan-kelulusan": "kepala sekolah tinjau setuju tolak pengajuan guru pindah lulus",
	"proses-perpindahan-kelulusan": "admin proses pindah lulus murid kelompok secara langsung",
	"melihat-arsip": "cari lihat arsip murid lulusan riwayat administrasi",
	"batalkan-kelulusan": "batal lulus kembalikan murid dari arsip aktif lagi",
	"alur-raport": "alur proses perjalanan raport guru isi kepala sekolah tinjau admin terbit video",
	"alur-perpindahan-kelulusan":
		"alur proses perjalanan murid pindah lulus guru kepala sekolah admin arsip video",
};

function words(text: string): string[] {
	const normalized = text
		.toLocaleLowerCase("id-ID")
		.normalize("NFKD")
		.replace(/[\u0300-\u036f]/g, "")
		.replace(/orang\s+tua(?:\s+murid)?/g, "orangtua");
	return (normalized.match(/[a-z0-9]+/g) ?? [])
		.filter((word) => !ignoredWords.has(word) && word.length > 1)
		.map((word) => {
			const exact = aliases.get(word);
			if (exact) return exact;
			const candidates = new Set(
				[...aliases]
					.filter(([alias]) => oneEditApart(word, alias))
					.map(([, canonical]) => canonical),
			);
			return candidates.size === 1 ? [...candidates][0] : word;
		});
}

function oneEditApart(a: string, b: string): boolean {
	if (Math.min(a.length, b.length) < 5 || Math.abs(a.length - b.length) > 1) return false;
	let i = 0;
	let j = 0;
	let edits = 0;
	while (i < a.length && j < b.length) {
		if (a[i] === b[j]) {
			i++;
			j++;
			continue;
		}
		if (++edits > 1) return false;
		if (a.length >= b.length) i++;
		if (b.length >= a.length) j++;
	}
	return edits + Number(i < a.length || j < b.length) <= 1;
}

function tokenScore(token: string, field: Set<string>, weight: number): number {
	if (field.has(token)) return weight;
	for (const candidate of field) {
		if (oneEditApart(token, candidate)) return weight * 0.55;
	}
	return 0;
}

export function rankTutorialGuides<T extends SearchableGuide>(items: T[], query: string): T[] {
	if (!query.trim()) return items;
	const tokens = [...new Set(words(query))];
	if (!tokens.length) return [];

	return items
		.map((item, index) => {
			const title = new Set(words(item.title));
			const intent = new Set(words(guideIntents[item.id] ?? ""));
			const content = new Set(words(`${item.description} ${item.searchText ?? ""}`));
			let matched = 0;
			let score = 0;
			for (const token of tokens) {
				const value = Math.max(
					tokenScore(token, title, 6),
					tokenScore(token, intent, 4),
					tokenScore(token, content, 2),
				);
				if (value) matched++;
				score += value;
			}
			return { item, index, matched, score: score * (matched / tokens.length) };
		})
		.filter(({ matched, score }) => matched >= Math.ceil(tokens.length / 2) && score > 0)
		.sort((a, b) => b.score - a.score || a.index - b.index)
		.map(({ item }) => item);
}
