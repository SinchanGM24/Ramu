import assert from "node:assert/strict";
import test from "node:test";
import { chromium } from "playwright";

test("wali dapat mencetak raport dari buku dan tautan lama tanpa tombol unduh", async () => {
	const browser = await chromium.launch({
		headless: true,
		executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH || undefined,
	});
	try {
		const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
		await context.addInitScript(() => {
			window.print = () => document.body.setAttribute("data-print-called", "yes");
		});
		await context.route("**/api/**", async (route) => {
			const path = new URL(route.request().url()).pathname;
			const report = { student: { name: "Siti" }, semester: { name: "Semester I" } };
			if (path === "/api/parent/book") {
				return route.fulfill({
					json: {
						studentName: "Siti",
						reports: [{ id: "version", semester: "Semester I", academicYear: "2026/2027" }],
					},
				});
			}
			if (path === "/api/parent/book/versions/version" || path === "/api/parent/report") {
				return route.fulfill({ json: { report, media: { hasPhoto: true, hasLogo: true } } });
			}
			if (path === "/api/parent/book/versions/version/response") {
				return route.fulfill({ json: { content: null, updatedAt: null } });
			}
			return route.fulfill({ status: 404, json: { message: "Tidak ditemukan" } });
		});
		const page = await context.newPage();
		for (const route of ["/raport", "/r/token"]) {
			await page.goto(`http://localhost:3001${route}`);
			if (route === "/raport") await page.getByRole("button", { name: /2026\/2027/ }).click();
			await page.getByText("Keterangan Anak Didik").waitFor();
			assert.equal(await page.locator(".endorsement").count(), 0);
			assert.match(
				(await page.locator('img[alt="Foto murid"]').getAttribute("src")) ?? "",
				/(?:report-photo|\/photo)$/,
			);
			assert.match(
				(await page.locator('img[alt="Logo sekolah"]').getAttribute("src")) ?? "",
				/(?:report-logo|\/logo)$/,
			);
			assert.equal(await page.getByLabel("Tanggal pengesahan").count(), 0);
			await page.getByRole("button", { name: "Cetak raport" }).click();
			assert.equal(await page.locator("body").getAttribute("data-print-called"), "yes");
			assert.equal(await page.getByRole("button", { name: /unduh/i }).count(), 0);
			await page.emulateMedia({ media: "print" });
			assert.equal(
				await page.getByRole("button", { name: "Cetak raport", includeHidden: true }).isVisible(),
				false,
			);
			await page.emulateMedia({ media: "screen" });
		}
	} finally {
		await browser.close();
	}
});
