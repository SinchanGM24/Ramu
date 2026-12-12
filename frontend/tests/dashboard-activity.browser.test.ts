import assert from "node:assert/strict";
import test from "node:test";
import { chromium } from "playwright";

const baseUrl = process.env.RAMU_TEST_WEB_URL || "http://localhost:3001";

test(
	"dashboard menampilkan aktivitas sesuai peran dan mendukung filter",
	{ timeout: 120_000 },
	async () => {
		const browser = await chromium.launch({
			headless: true,
			executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH || undefined,
		});
		try {
			for (const role of ["SCHOOL_ADMIN", "PRINCIPAL", "TEACHER"] as const) {
				for (const width of [1440, 390]) {
					const context = await browser.newContext({ viewport: { width, height: 900 } });
					const calls: string[] = [];
					try {
						await context.route("**/api/**", (route) => {
							const request = route.request();
							const url = new URL(request.url());
							calls.push(`${request.method()} ${url.pathname}${url.search}`);
							if (request.method() !== "GET") return route.abort();
							let json: unknown;
							if (url.pathname === "/api/auth/session")
								json = {
									userId: "contoh",
									schoolId: "contoh",
									role,
									email: "contoh@sekolah.id",
									mustChangePassword: false,
								};
							else if (url.pathname === "/api/schools/current")
								json = { id: "contoh", name: "Sekolah Contoh", time_zone: "Asia/Makassar" };
							else if (url.pathname === "/api/academic/terminology")
								json = { terminology: "KELOMPOK" };
							else if (url.pathname === "/api/dashboard/summary")
								json = {
									role,
									schoolName: "Sekolah Contoh",
									academicYearName: "2026",
									semesterName: "Semester I",
									stats: [],
								};
							else if (url.pathname === "/api/dashboard/analytics")
								json = {
									semester: { name: "Semester I", year: "2026" },
									classes: [
										{
											id: "kelompok",
											name: "Kelompok Apel",
											students: 1,
											not_created: 0,
											draft: 1,
											review: 0,
											approved: 0,
											published: 0,
										},
									],
								};
							else if (url.pathname === "/api/dashboard/activity")
								json = {
									items: [
										{
											id: "aktivitas",
											action: "student.created",
											created_at: "2026-06-01T08:00:00Z",
											actor_name: "Admin Contoh",
											student_name: "Alya Putri",
											reason: null,
										},
									],
									total: 1,
									page: 1,
									limit: 10,
								};
							else if (url.pathname === "/api/dashboard/onboarding")
								json = {
									schoolProfile: true,
									academicYear: true,
									activeSemester: true,
									classGroup: true,
									teacherAssignment: true,
									placedStudent: true,
								};
							else return route.fulfill({ status: 404, json: { message: "Tidak ditemukan" } });
							return route.fulfill({
								status: 200,
								headers: {
									"access-control-allow-origin": baseUrl,
									"access-control-allow-credentials": "true",
								},
								json,
							});
						});
						const page = await context.newPage();
						await page.goto(`${baseUrl}/app/dashboard`);
						await page
							.getByRole("heading", { name: "Riwayat aktivitas" })
							.waitFor({ state: role === "TEACHER" ? "hidden" : "visible" });
						assert.equal(await page.locator('a[href="/app/activity"]').count(), 0);
						if (role === "TEACHER") {
							await page.getByText(/penugasan aktif/).waitFor();
							assert.ok(!calls.some((call) => call.includes("/api/dashboard/activity")));
							assert.ok(!calls.some((call) => call.includes("/api/dashboard/analytics")));
						} else {
							await page
								.getByText("Kelompok Apel", { exact: true })
								.filter({ visible: true })
								.first()
								.waitFor();
							await page
								.getByText("Alya Putri", { exact: false })
								.filter({ visible: true })
								.first()
								.waitFor();
							const filtered = page.waitForResponse(
								(response) =>
									response.url().includes("/api/dashboard/activity?") &&
									response.url().includes("search=Alya"),
							);
							await page.getByLabel("Cari aktivitas").fill("Alya");
							await filtered;
							assert.ok(calls.some((call) => call.includes("/api/dashboard/activity")));
						}
						assert.ok(
							!(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth)),
						);
						assert.ok(!calls.some((call) => !call.startsWith("GET ")));
					} finally {
						await context.close();
					}
				}
			}
			const page = await browser.newPage();
			await page.route("**/api/**", (route) => {
				const path = new URL(route.request().url()).pathname;
				const json =
					path === "/api/auth/session"
						? {
								userId: "contoh",
								schoolId: "contoh",
								role: "PRINCIPAL",
								email: "contoh@sekolah.id",
								mustChangePassword: false,
							}
						: path === "/api/schools/current"
							? { id: "contoh", name: "Sekolah Contoh", time_zone: "Asia/Makassar" }
							: path === "/api/dashboard/summary"
								? { role: "PRINCIPAL", schoolName: "Sekolah Contoh", stats: [] }
								: path === "/api/dashboard/analytics"
									? { semester: null, classes: [] }
									: path === "/api/dashboard/activity"
										? { items: [], total: 0, page: 1, limit: 10 }
										: { terminology: "KELOMPOK" };
				return route.fulfill({
					status: 200,
					headers: {
						"access-control-allow-origin": baseUrl,
						"access-control-allow-credentials": "true",
					},
					json,
				});
			});
			await page.goto(`${baseUrl}/app/activity`);
			await page.waitForURL(/\/app\/dashboard#riwayat-aktivitas/);
			await page.goto(`${baseUrl}/app/analytics`);
			await page.waitForURL(/\/app\/dashboard#progres-raport/);
			await page.close();
		} finally {
			await browser.close();
		}
	},
);
