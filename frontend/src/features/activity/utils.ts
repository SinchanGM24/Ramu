const labels: Record<string, string> = {
	"student.created": "Murid ditambahkan",
	"teacher_class_assignment.created": "Guru ditugaskan ke kelas",
	"teacher_class_assignment.ended": "Penugasan guru diakhiri",
	"report.published": "Raport diterbitkan",
	"report_book.token_changed": "Token buku raport dibuat atau diperbarui",
	GRADUATED: "Murid dinyatakan lulus",
	GRADUATION_REVERSED: "Kelulusan dibatalkan",
	TRANSFERRED: "Murid dipindahkan",
	TRANSFER: "Murid dipindahkan",
};
export function activityLabel(action: string) {
	return labels[action] || "Perubahan administrasi murid";
}
export function activityDate(value: string, timeZone: string) {
	return new Intl.DateTimeFormat("id-ID", {
		dateStyle: "medium",
		timeStyle: "short",
		timeZone,
	}).format(new Date(value));
}
