import assert from "node:assert/strict";
import test from "node:test";
import { chromium } from "playwright";

test(
	"pihak sekolah dapat memilih tanggal cetak tanpa mengubah raport",
	{ timeout: 120_000 },
	async () => {
		const browser = await chromium.launch({
			headless: true,
			executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH || undefined,
		});
		try {
			for (const role of ["SCHOOL_ADMIN", "TEACHER", "PRINCIPAL"]) {
				const context = await browser.newContext({ timezoneId: "Asia/Makassar" });
				const writes: string[] = [];
				await context.route("**/api/**", async (route) => {
					const request = route.request();
					const path = new URL(request.url()).pathname;
					if (request.method() !== "GET") writes.push(request.method());
					let data: unknown = {};
					if (path === "/api/auth/session")
						data = {
							userId: "u",
							schoolId: "s",
							role,
							email: "uji@sekolah.id",
							mustChangePassword: false,
						};
					else if (path === "/api/schools/current")
						data = { id: "s", name: "Sekolah", time_zone: "Asia/Makassar" };
					else if (path === "/api/reports/uji/published-version")
						data = {
							current_status: "PUBLISHED",
							student_lifecycle_status: "GRADUATED",
							id: "v",
							version_number: 1,
							current_has_photo: true,
							current_has_logo: true,
							published_at: "2026-01-01T00:00:00Z",
							snapshot: {
								school: { name: "Sekolah", time_zone: "Asia/Makassar" },
								student: { name: "Murid Uji" },
							},
						};
					return route.fulfill({ json: data });
				});
				const page = await context.newPage();
				await page.goto("http://localhost:3001/app/reports/uji/preview");
				const date = page.getByLabel("Tanggal pengesahan");
				await date.waitFor();
				assert.match(
					(await page.locator('img[alt="Foto murid"]').getAttribute("src")) ?? "",
					/\/reports\/uji\/photo$/,
				);
				assert.match(
					(await page.locator('img[alt="Logo sekolah"]').getAttribute("src")) ?? "",
					/\/schools\/current\/logo$/,
				);
				await date.fill("2027-06-15");
				await page.getByText("15 Juni 2027").waitFor();
				await page.evaluate(() => window.dispatchEvent(new Event("beforeprint")));
				assert.equal(await page.locator("[data-endorsement-date]").textContent(), "15 Juni 2027");
				assert.equal(await page.locator(".endorsement").count(), 1);
				await page.emulateMedia({ media: "print" });
				assert.equal(await date.isVisible(), false);
				await page.emulateMedia({ media: "screen" });
				await date.fill("");
				await page.evaluate(() => window.dispatchEvent(new Event("beforeprint")));
				const today = new Intl.DateTimeFormat("id-ID", {
					dateStyle: "long",
					timeZone: "Asia/Makassar",
				}).format(new Date());
				assert.equal(await page.locator("[data-endorsement-date]").textContent(), today);
				assert.deepEqual(writes, []);
				await context.close();
			}
		} finally {
			await browser.close();
		}
	},
);
