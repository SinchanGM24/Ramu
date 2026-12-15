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

test("kolom data murid dan orang tua sejajar di layar dan saat dicetak", async () => {
	const browser = await chromium.launch({
		headless: true,
		executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH || undefined,
	});
	try {
		const page = await browser.newPage({ viewport: { width: 1195, height: 900 } });
		for (const media of ["screen", "print"] as const) {
			await page.emulateMedia({ media });
			await page.setContent(`<style>${REPORT_DOCUMENT_CSS}</style>${renderReportDocument({ student: { name: "Lestari", parent_identity: { parentName: "Abdul", fatherOccupation: "PNS", streetAddress: "Alamat" } } })}`);
			const student = page.locator(".identity > div").nth(0);
			const studentSecond = page.locator(".identity > div").nth(1);
			const parent = page.locator(".parent-start");
			const parentSecond = parent.locator("+ div");
			const [a, b, c, d] = await Promise.all([student.boundingBox(), studentSecond.boundingBox(), parent.boundingBox(), parentSecond.boundingBox()]);
			assert.ok(a && b && c && d);
			assert.ok(Math.abs(a.x - c.x) < 0.1);
			assert.ok(Math.abs(b.x - d.x) < 0.1);
			assert.ok(c.y > a.y);
		}
	} finally {
		await browser.close();
	}
});
