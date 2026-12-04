import { notifyActionError } from "./action-notifications";
import { academicErrorMessages, translateAcademicText } from "./academic-terminology";

export const API_URL =
	process.env.NEXT_PUBLIC_API_URL ||
	(process.env.NODE_ENV === "production" ? "" : "http://localhost:4001");
const demoMode = process.env.NEXT_PUBLIC_DEMO_MODE === "true";

export class ApiError extends Error {
	constructor(
		message: string,
		public status: number,
	) {
		super(message);
	}
}

export async function api<T>(path: string, options: RequestInit = {}): Promise<T> {
	const method = (options.method ?? "GET").toUpperCase();
	const notifyFailure =
		!["GET", "HEAD", "OPTIONS"].includes(method) && !path.startsWith("/parent/");
	if (demoMode) {
		const { demoResponse } = await import("./demo-api");
		return demoResponse(path, options) as T;
	}
	const headers = new Headers(options.headers);
	if (options.body && !(options.body instanceof FormData) && !headers.has("Content-Type"))
		headers.set("Content-Type", "application/json");
	let response: Response;
	try {
		response = await fetch(`${API_URL}/api${path}`, {
			...options,
			credentials: "include",
			headers,
		});
	} catch (error) {
		if (error instanceof Error && error.name === "AbortError") throw error;
		const message = "Tidak dapat terhubung ke layanan. Periksa koneksi internet dan coba lagi.";
		if (notifyFailure) notifyActionError(message);
		throw new ApiError(message, 0);
	}
	if (!response.ok) {
		const fallback =
			response.status >= 500
				? "Layanan sedang mengalami gangguan. Silakan coba lagi."
				: "Permintaan tidak dapat diproses. Silakan coba lagi.";
		const body: unknown = await response.json().catch(() => null);
		const message =
			typeof body === "object" && body !== null && "message" in body ? body.message : undefined;
		let errorMessage = Array.isArray(message)
			? message.join(", ")
			: typeof message === "string" && message
				? message
				: fallback;
		if (academicErrorMessages.has(errorMessage)) {
			const setting = await fetch(`${API_URL}/api/academic/terminology`, { credentials: "include" })
				.then((result) => (result.ok ? result.json() : null))
				.catch(() => null);
			errorMessage = translateAcademicText(
				errorMessage,
				setting?.terminology === "KELAS" ? "KELAS" : "KELOMPOK",
			);
		}
		const error = new ApiError(errorMessage, response.status);
		if (notifyFailure) notifyActionError(error.message);
		throw error;
	}
	if (response.status === 204) return undefined as T;
	return response.json() as Promise<T>;
}
