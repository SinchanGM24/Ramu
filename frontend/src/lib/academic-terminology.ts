export type GroupTerminology = "KELAS" | "KELOMPOK";

export function translateAcademicText(text: string, terminology: GroupTerminology) {
	return text.replace(/\bkelas\b/gi, (match) =>
		terminology === "KELAS"
			? match
			: match === "KELAS"
				? "KELOMPOK"
				: match[0] === "K"
					? "Kelompok"
					: "kelompok",
	);
}

export const academicErrorMessages = new Set([
	"Kelas tidak ditemukan.",
	"Nama kelas sudah digunakan di sekolah ini.",
	"Kelas yang sudah dipakai pada tahun ajaran tidak dapat dihapus. Nonaktifkan kelas tersebut.",
	"Kelas yang masih memiliki murid aktif tidak dapat dihapus.",
	"Kelas tersebut sudah ada pada tahun ajaran ini.",
	"Murid, tahun ajaran, atau kelas tidak ditemukan.",
	"Anda tidak ditugaskan pada kelas murid di semester ini.",
	"Pilih kelas penugasan Anda untuk murid baru.",
	"Pilih kelas penugasan untuk murid ini.",
	"Kelas tujuan tidak aktif atau tidak ditemukan.",
	"Aktifkan tahun ajaran sebelum menempatkan murid ke kelas.",
	"Kelas tersebut bukan penugasan aktif Anda.",
	"Murid ini bukan bagian dari kelas penugasan Anda.",
	"Anda hanya dapat mengajukan tindakan untuk murid pada kelas penugasan Anda.",
	"Murid sudah berada pada kelas tujuan.",
	"Anda bukan wali kelas untuk raport ini.",
	"Murid tidak berada pada kelas yang dapat dikelola.",
]);
