import assert from "node:assert/strict";
import test from "node:test";
import { chromium, type BrowserContext, type Page } from "playwright";

const baseUrl = process.env.RAMU_TEST_WEB_URL || "http://localhost:3001";
const roles = ["SCHOOL_ADMIN", "TEACHER", "PRINCIPAL"] as const;

test("kontrol murid dan akademik mengikuti izin peran", { timeout: 120_000 }, async () => {
	const browser = await chromium.launch({
		headless: true,
		executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH || undefined,
	});
	try {
		for (const role of roles) {
			for (const width of [1440, 390]) {
				const context = await browser.newContext({ viewport: { width, height: 900 } });
				try {
					const calls: string[] = [];
					await mockApi(context, role, calls);
					const page = await context.newPage();
					await page.goto(`${baseUrl}/app/academic/students`);
					await page
						.getByText("Alya Putri", { exact: true })
						.filter({ visible: true })
						.first()
						.waitFor();
					if (role === "PRINCIPAL") {
						assert.equal(await page.getByRole("button", { name: "Tambah murid" }).count(), 0);
						assert.equal(await page.getByRole("tab", { name: /Pengajuan/ }).count(), 0);
						assert.ok(
							await page
								.getByRole("link", { name: "Lihat", exact: true })
								.filter({ visible: true })
								.count(),
						);
						assert.ok(!calls.includes("/api/students/requests"));
					} else {
						assert.equal(await page.getByRole("button", { name: "Tambah murid" }).count(), 1);
						const tabName = role === "TEACHER" ? "Pengajuan saya" : "Pengajuan guru";
						await page.getByRole("tab", { name: tabName }).click();
						await page.getByText("Bima Contoh", { exact: true }).waitFor();
						assert.equal(
							await page.getByRole("button", { name: "Setujui", exact: true }).count(),
							role === "SCHOOL_ADMIN" ? 1 : 0,
						);
					}
					await checkProfile(page, role);
					if (role !== "TEACHER") await checkAcademic(page, role);
					assert.ok(
						!calls.some((call) => call.startsWith("WRITE ")),
						`${role}: terjadi perubahan data`,
					);
				} finally {
					await context.close();
				}
			}
		}
	} finally {
		await browser.close();
	}
});

async function checkProfile(page: Page, role: (typeof roles)[number]) {
	await page.goto(`${baseUrl}/app/academic/students/murid-contoh`);
	await page.getByRole("heading", { name: "Profil Alya Putri" }).waitFor();
	const readOnly = role === "PRINCIPAL";
	assert.equal(await page.locator('input[name="name"]').isDisabled(), readOnly);
	assert.equal(
		await page.getByRole("button", { name: "Simpan profil murid" }).count(),
		readOnly ? 0 : 1,
	);
	assert.equal(await page.getByRole("button", { name: "Tambah kontak" }).count(), readOnly ? 0 : 1);
	assert.equal(
		await page.getByRole("button", { name: "Ubah", exact: true }).count(),
		readOnly ? 0 : 1,
	);
	assert.ok(await page.getByText("Wali Contoh", { exact: false }).first().isVisible());
}

async function checkAcademic(page: Page, role: (typeof roles)[number]) {
	await page.goto(`${baseUrl}/app/academic`);
	await page
		.getByText("Kelompok Apel", { exact: true })
		.filter({ visible: true })
		.first()
		.waitFor();
	const allowed = role === "SCHOOL_ADMIN";
	for (const name of ["Tambah tahun ajaran", "Ganti konteks akademik", "Tambah kelompok"]) {
		assert.equal(
			await page.getByRole("button", { name }).count(),
			allowed ? 1 : 0,
			`${role}: ${name}`,
		);
	}
	assert.equal(
		await page
			.getByRole("button", { name: "Kelola", exact: true })
			.filter({ visible: true })
			.count(),
		allowed ? 1 : 0,
	);
}

async function mockApi(context: BrowserContext, role: (typeof roles)[number], calls: string[]) {
	await context.route("**/api/**", (route) => {
		const request = route.request();
		const path = new URL(request.url()).pathname;
		if (request.method() !== "GET") {
			calls.push(`WRITE ${request.method()} ${path}`);
			return route.abort();
		}
		calls.push(path);
		let data: unknown;
		if (path === "/api/auth/session")
			data = {
				userId: "contoh",
				schoolId: "contoh",
				role,
				email: "contoh@sekolah.id",
				mustChangePassword: false,
			};
		else if (path === "/api/schools/current")
			data = { id: "contoh", name: "Sekolah Contoh", time_zone: "Asia/Makassar" };
		else if (path === "/api/academic/terminology") data = { terminology: "KELOMPOK" };
		else if (path === "/api/academic/class-groups")
			data = [{ id: "kelompok", name: "Kelompok Apel" }];
		else if (path === "/api/students")
			data = {
				items: [
					{
						id: "murid-contoh",
						name: "Alya Putri",
						student_number: "TK-001",
						class_name: "Kelompok Apel",
					},
				],
				total: 1,
				page: 1,
			};
		else if (path === "/api/students/murid-contoh")
			data = {
				id: "murid-contoh",
				name: "Alya Putri",
				guardians: [
					{
						id: "wali",
						name: "Wali Contoh",
						relationship: "Ibu",
						phone: "08000000000",
						is_primary: true,
					},
				],
				enrollments: [],
				publishedReports: [],
			};
		else if (path === "/api/students/requests")
			data = [
				{
					id: "pengajuan",
					status: "PENDING",
					payload: { name: "Bima Contoh" },
					class_name: "Kelompok Apel",
					requester_name: "Guru Contoh",
					target_class_group_id: "kelompok",
					created_at: "2026-06-01T00:00:00Z",
				},
			];
		else if (path === "/api/academic/years")
			data = [{ id: "tahun", name: "2026", is_active: true }];
		else if (path === "/api/academic/semesters")
			data = [
				{
					id: "semester",
					name: "Semester I",
					academic_year_id: "tahun",
					academic_year_name: "2026",
					is_active: true,
				},
			];
		else if (path === "/api/academic/class-periods")
			data = [
				{
					id: "periode",
					name: "Kelompok Apel",
					class_group_id: "kelompok",
					is_active: true,
					student_count: 1,
				},
			];
		else return route.fulfill({ status: 404, json: { message: "Tidak ditemukan" } });
		return route.fulfill({
			status: 200,
			headers: {
				"access-control-allow-origin": baseUrl,
				"access-control-allow-credentials": "true",
			},
			json: data,
		});
	});
}
