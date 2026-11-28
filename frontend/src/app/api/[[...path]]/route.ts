import { NextResponse } from "next/server";
import { handleServerlessRequest } from "../../../../../backend/src/http/serverless-handler";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

async function handle(request: Request) {
	const url = new URL(request.url);
	let result;
	try {
		result = await handleServerlessRequest({
			method: request.method,
			url: `${url.pathname}${url.search}`,
			headers: request.headers.entries(),
			arrayBuffer: () => request.arrayBuffer(),
		});
	} catch (error) {
		const correlationId = crypto.randomUUID();
		const code =
			typeof error === "object" &&
			error !== null &&
			"code" in error &&
			typeof error.code === "string" &&
			/^[A-Z0-9_]{1,40}$/.test(error.code)
				? error.code
				: undefined;
		console.error(JSON.stringify({ event: "api.serverless_unhandled", correlationId, code }));
		return NextResponse.json(
			{ message: "Layanan sedang mengalami gangguan. Silakan coba lagi.", correlationId },
			{ status: 503, headers: { "X-Correlation-Id": correlationId, "Cache-Control": "no-store" } },
		);
	}
	const body = result.body.buffer.slice(
		result.body.byteOffset,
		result.body.byteOffset + result.body.byteLength,
	) as ArrayBuffer;
	// The Fetch standard forbids a response body for these statuses. Passing even
	// an empty ArrayBuffer makes Next.js throw, which turns valid Fastify 204
	// responses (such as logout) into a 500 at the Vercel boundary.
	const noContentStatus = [204, 205, 304].includes(result.status);
	const response = new NextResponse(noContentStatus ? null : body, {
		status: result.status,
	});
	for (const [name, value] of result.headers) response.headers.append(name, value);
	return response;
}

export const GET = handle;
export const POST = handle;
export const PUT = handle;
export const PATCH = handle;
export const DELETE = handle;
export const OPTIONS = handle;
