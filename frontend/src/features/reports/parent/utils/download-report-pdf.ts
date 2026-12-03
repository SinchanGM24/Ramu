import { API_URL } from "@/lib/api";

export async function downloadReportPdf(path: string) {
	const response = await fetch(`${API_URL}/api${path}`, { credentials: "include" });
	if (!response.ok) throw new Error("PDF raport belum dapat diunduh. Silakan coba lagi.");
	const url = URL.createObjectURL(await response.blob());
	const link = document.createElement("a");
	link.href = url;
	link.download = "raport-anak.pdf";
	link.click();
	window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
}
