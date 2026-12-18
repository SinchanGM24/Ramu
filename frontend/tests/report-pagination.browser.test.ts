import assert from "node:assert/strict";
import test from "node:test";
import { chromium } from "playwright";
import {
	REPORT_DOCUMENT_CSS,
	renderReportDocument,
} from "../../backend/src/reports/report-document";

test("penilaian dimulai pada halaman baru saat raport dicetak", async () => {
	const browser = await chromium.launch({
		headless: true,
		executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH || undefined,
	});
	try {
		const page = await browser.newPage();
		const html = renderReportDocument({
			student: { name: "Murid Uji" },
			assessments: [
				{ area_name: "Nilai-Nilai Agama dan Moral", description: "Indikator pertama" },
				{ area_name: "Fisik Motorik", description: "Indikator kedua" },
			],
		});
		await page.setContent(`<style>${REPORT_DOCUMENT_CSS}</style>${html}`);
		const areas = page.locator(".assessment-area");
		assert.equal(await areas.count(), 2);
		assert.equal(
			await areas.first().evaluate((element) => getComputedStyle(element).breakBefore),
			"auto",
		);
		await page.emulateMedia({ media: "print" });
		assert.equal(
			await areas.first().evaluate((element) => getComputedStyle(element).breakBefore),
			"page",
		);
		assert.equal(
			await areas.nth(1).evaluate((element) => getComputedStyle(element).breakBefore),
			"auto",
		);
		assert.equal(
			await areas
				.first()
				.locator("h2")
				.evaluate((element) => getComputedStyle(element).breakAfter),
			"avoid",
		);
		assert.ok((await page.pdf({ format: "A4", preferCSSPageSize: true })).length > 0);
	} finally {
		await browser.close();
	}
});

test("akhir tanggal sejajar dengan ujung garis nama guru kelas", async () => {
	const browser = await chromium.launch({
		headless: true,
		executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH || undefined,
	});
	try {
		for (const width of [390, 1024]) {
			const page = await browser.newPage({ viewport: { width, height: 900 } });
			const html = renderReportDocument(
				{ school: { address: "Bagik Polak, Kec. Labuapi" } },
				undefined,
				undefined,
				"18 Desember 2026",
			);
			await page.setContent(`<style>${REPORT_DOCUMENT_CSS}</style>${html}`);
			for (const media of ["screen", "print"] as const) {
				await page.emulateMedia({ media });
				const edges = await page.evaluate(() => {
					const date = document.querySelector("[data-endorsement-date]")!;
					const range = document.createRange();
					range.selectNodeContents(date);
					return {
						date: range.getBoundingClientRect().right,
						line: document.querySelectorAll(".signature-name")[1].getBoundingClientRect().right,
					};
				});
				assert.ok(
					Math.abs(edges.date - edges.line) < 1,
					`${media} ${width}: ${JSON.stringify(edges)}`,
				);
			}
			await page.close();
		}
	} finally {
		await browser.close();
	}
});
