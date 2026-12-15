import assert from "node:assert/strict";
import test from "node:test";
import { chromium } from "playwright";
import {
	REPORT_DOCUMENT_CSS,
	renderReportDocument,
} from "../../backend/src/reports/report-document";

test("bingkai foto pada raport wali dan PDF berukuran 3 x 4 cm dalam mode cetak", async () => {
	const browser = await chromium.launch({
		headless: true,
		executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH || undefined,
	});
	try {
		const page = await browser.newPage({ viewport: { width: 1024, height: 768 } });
		await page.emulateMedia({ media: "print" });
		const positions = [];
		for (const photo of [
			undefined,
			"data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///ywAAAAAAQABAAACAUwAOw==",
		]) {
			await page.setContent(
				`<style>${REPORT_DOCUMENT_CSS}</style>${renderReportDocument({ student: { name: "Siti" } }, undefined, photo)}`,
			);
			const frame = page.locator(".student-photo-frame");
			assert.equal(await frame.count(), 1);
			assert.equal(await frame.locator("img").count(), photo ? 1 : 0);
			assert.equal(
				await frame.evaluate((element) => getComputedStyle(element).borderTopWidth),
				photo ? "0px" : "1px",
			);
			const bounds = await frame.boundingBox();
			assert.ok(bounds);
			assert.ok(Math.abs(bounds.width - (30 * 96) / 25.4) < 0.1);
			assert.ok(Math.abs(bounds.height - (40 * 96) / 25.4) < 0.1);
			positions.push({ x: bounds.x, y: bounds.y });
		}
		assert.deepEqual(positions[0], positions[1]);
	} finally {
		await browser.close();
	}
});
