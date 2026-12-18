import assert from "node:assert/strict";
import test from "node:test";
import { chromium } from "playwright";

test(
	"penyesuaian tersedia untuk revisi yang belum terbit pada desktop dan ponsel",
	{ timeout: 120_000 },
	async () => {
		const browser = await chromium.launch({
			headless: true,
			executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH || undefined,
		});
		try {
			for (const width of [390, 1440]) {
				const context = await browser.newContext({ viewport: { width, height: 900 } });
				const requests: unknown[] = [];
				await context.route("**/api/**", async (route) => {
					const request = route.request();
					const path = new URL(request.url()).pathname;
					let data: unknown = {};
					if (path === "/api/auth/session")
						data = {
							userId: "guru",
							schoolId: "sekolah",
							role: "TEACHER",
							email: "guru@sekolah.id",
							mustChangePassword: false,
						};
					else if (path === "/api/schools/current")
						data = { id: "sekolah", name: "Sekolah", time_zone: "Asia/Makassar" };
					else if (path === "/api/academic/active-semester")
						data = { id: "semester", name: "Semester I", academic_year_name: "2026" };
					else if (path === "/api/academic/class-groups") data = [];
					else if (path === "/api/academic/terminology") data = { terminology: "KELOMPOK" };
					else if (path === "/api/reports/progress")
						data = {
							items: [
								{
									id: "siswa",
									name: "Murid Revisi",
									report_id: "raport",
									status: "REVISION_REQUIRED",
									template_age_min: 4,
									current_age_min: 5,
									current_age_max: 6,
									completion_percent: 50,
								},
								{
									id: "terbit",
									name: "Murid Terbit",
									report_id: "terbit",
									status: "REVISION_REQUIRED",
									template_age_min: 4,
									current_age_min: 5,
									current_age_max: 6,
									completion_percent: 50,
									latest_published_version_number: 1,
								},
							],
							total: 2,
							page: 1,
							limit: 10,
							summary: { total: 2, notCreated: 0, draft: 2, review: 0, publish: 0, published: 0 },
						};
					else if (path === "/api/reports/raport/workspace/reset-template") {
						requests.push(request.postDataJSON());
						data = { ok: true };
					}
					return route.fulfill({ json: data });
				});
				const page = await context.newPage();
				await page.goto("http://localhost:3001/app/reports/progress");
				const actions = page
					.getByRole("button", { name: "Penyesuaian raport" })
					.filter({ visible: true });
				await actions.first().waitFor();
				assert.equal(await actions.count(), 1);
				await actions.click();
				await page.getByText(/Nilai indikator dan narasi draf akan dihapus/).waitFor();
				await page.getByRole("button", { name: "Mulai ulang draf" }).click();
				await page.getByText("Draf dimulai ulang dengan template kelompok saat ini.").waitFor();
				assert.deepEqual(requests, [
					{ confirmed: true, expectedCurrentAge: 5, expectedTemplateAge: 4 },
				]);
				await context.close();
			}
		} finally {
			await browser.close();
		}
	},
);
