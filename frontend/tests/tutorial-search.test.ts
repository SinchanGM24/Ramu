import assert from "node:assert/strict";
import test from "node:test";
import { rankTutorialGuides } from "../src/features/tutorial/search";
import { lifecycleGuides } from "../src/features/tutorial/lifecycle-data";
import { roleCoverageGuides } from "../src/features/tutorial/role-coverage-data";
import { roleGuides, setupSteps, sharingSteps } from "../src/features/tutorial/data";
import type { TutorialGuide, TutorialStep } from "../src/features/tutorial/types";

const text = (steps: TutorialStep[]) =>
	steps.flatMap((step) => [step.title, step.description ?? "", ...step.instructions]).join(" ");
const guide = (item: TutorialGuide) => ({
	id: item.id,
	title: item.title,
	description: item.description,
	searchText: `${item.keywords} ${text(item.steps)}`,
});
const shared = {
	id: "bagikan-raport",
	title: "Membagikan raport kepada wali",
	description: "Siapkan akses buku raport dan kontak wali.",
	searchText: text(sharingSteps),
};
const setup = {
	id: "persiapan-sekolah",
	title: "Siapkan sekolah sampai guru dapat mengisi raport",
	description: "Siapkan tahun ajaran, kelompok, guru, dan murid.",
	searchText: text(setupSteps),
};
const admin = [
	setup,
	...roleGuides.filter((item) => item.roles.includes("SCHOOL_ADMIN")).map(guide),
	...lifecycleGuides.filter((item) => item.roles.includes("SCHOOL_ADMIN")).map(guide),
	...roleCoverageGuides.filter((item) => item.roles.includes("SCHOOL_ADMIN")).map(guide),
	shared,
];
const teacher = [
	...roleGuides.filter((item) => item.roles.includes("TEACHER")).map(guide),
	...lifecycleGuides.filter((item) => item.roles.includes("TEACHER")).map(guide),
	...roleCoverageGuides.filter((item) => item.roles.includes("TEACHER")).map(guide),
	shared,
];
const principal = [
	...roleGuides.filter((item) => item.roles.includes("PRINCIPAL")).map(guide),
	...lifecycleGuides.filter((item) => item.roles.includes("PRINCIPAL")).map(guide),
	...roleCoverageGuides.filter((item) => item.roles.includes("PRINCIPAL")).map(guide),
];

test("memahami pertanyaan, istilah sehari-hari, dan isi langkah", () => {
	for (const [query, expected] of [
		["bagaimana cara kirim rapor ke orang tua", "bagikan-raport"],
		["nomor hp wali murid", "bagikan-raport"],
		["bagaimana mendaftarkan anak ke kelas", "persiapan-sekolah"],
		["guru menulis nilai dan narasi perkembangan", "pengisian-raport"],
		["kembalikan siswa yang sudah lulus dari arsip", "batalkan-kelulusan"],
		["bagaimana tugaskan guru ke kelas", "persiapan-sekolah"],
	] as const) {
		assert.equal(rankTutorialGuides(admin, query)[0]?.id, expected, query);
	}
});

test("mendukung salah ketik tanpa menampilkan hasil tanpa hubungan", () => {
	assert.equal(
		rankTutorialGuides(teacher, "mengirim raporr ke orangtuaa")[0]?.id,
		"bagikan-raport",
	);
	assert.deepEqual(rankTutorialGuides(admin, "resep masakan nusantara"), []);
	assert.deepEqual(rankTutorialGuides(admin, "bagaimana cara"), []);
});

test("mempertahankan panduan yang dibatasi oleh peran", () => {
	assert.equal(rankTutorialGuides(teacher, "tambah murid baru")[0]?.id, "ajukan-murid-baru");
	assert.equal(
		rankTutorialGuides(principal, "lihat progres raport")[0]?.id,
		"pantau-progres-raport",
	);
	assert.equal(rankTutorialGuides(teacher, "baca tanggapan wali")[0]?.id, "membaca-tanggapan-wali");
	assert.equal(
		rankTutorialGuides(principal, "baca tanggapan wali")[0]?.id,
		"membaca-tanggapan-wali",
	);
	assert.ok(!teacher.some((item) => item.id === "tinjau-pengajuan-murid"));
	assert.ok(!principal.some((item) => item.id === "ajukan-murid-baru"));
	assert.ok(admin.some((item) => item.id === "tinjau-pengajuan-murid"));
	assert.equal(
		rankTutorialGuides(teacher, "pindahkan anak ke kelas lain")[0]?.id,
		"ajukan-perpindahan",
	);
	assert.equal(
		rankTutorialGuides(principal, "setujui pengajuan kelulusan")[0]?.id,
		"tinjau-perpindahan-kelulusan",
	);
	assert.ok(
		!rankTutorialGuides(teacher, "tambah akun guru").some(
			(item) => item.id === "persiapan-sekolah",
		),
	);
	assert.ok(
		!rankTutorialGuides(principal, "batalkan kelulusan").some(
			(item) => item.id === "batalkan-kelulusan",
		),
	);
});
