import assert from "node:assert/strict";
import test from "node:test";
import { chromium } from "playwright";

const baseUrl = process.env.RAMU_TEST_WEB_URL || "http://localhost:3001";
const scaleOne = "00000000-0000-4000-8000-000000000001";
const scaleTwo = "00000000-0000-4000-8000-000000000002";
const indicatorOne = "00000000-0000-4000-8000-000000000003";
const indicatorTwo = "00000000-0000-4000-8000-000000000004";

test(
	"penilaian disimpan per aspek dan melindungi draf saat nilai server berubah",
	{ timeout: 120_000 },
	async () => {
		const browser = await chromium.launch({
			headless: true,
			executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH || undefined,
		});
		const context = await browser.newContext({ viewport: { width: 390, height: 900 } });
		const server: Record<string, string | null> = { [indicatorOne]: null, [indicatorTwo]: null };
		const writes: unknown[] = [];
		let failNext = false;
		try {
			await context.route("**/api/**", async (route) => {
				const request = route.request();
				const path = new URL(request.url()).pathname;
				let data: unknown;
				if (path === "/api/auth/session")
					data = {
						userId: "guru",
						schoolId: "sekolah",
						role: "TEACHER",
						email: "guru@example.test",
						mustChangePassword: false,
					};
				else if (path === "/api/schools/current")
					data = { id: "sekolah", name: "Sekolah", time_zone: "Asia/Makassar" };
				else if (path === "/api/academic/terminology") data = { terminology: "KELOMPOK" };
				else if (path === "/api/reports/report/workspace")
					data = {
						report: {
							status: "DRAFT",
							student_name: "Siti",
							semester_name: "Semester I",
							academic_year_name: "2026",
							template_age_min: 4,
						},
						scales: [
							{ id: scaleOne, code: "BB", label: "Belum Berkembang" },
							{ id: scaleTwo, code: "MB", label: "Mulai Berkembang" },
						],
						areas: [
							{
								id: "area",
								name: "Bahasa",
								narrative: "Narasi guru",
								subAreas: [
									{
										id: "sub",
										name: "Komunikasi",
										indicators: [
											{
												id: indicatorOne,
												description: "Indikator satu",
												scaleOptionId: server[indicatorOne],
											},
											{
												id: indicatorTwo,
												description: "Indikator dua",
												scaleOptionId: server[indicatorTwo],
											},
										],
									},
								],
							},
						],
						attendance: null,
						growth: null,
					};
				else if (path === "/api/reports/report/completeness")
					data = {
						complete: false,
						missingAssessments: Object.values(server).includes(null) ? ["Indikator"] : [],
						missingNarratives: [],
						missingSemesterData: true,
					};
				else if (path === "/api/reports/report/extracurricular") data = [];
				else if (
					path === "/api/reports/report/workspace/areas/area/assessments" &&
					request.method() === "PUT"
				) {
					const body = request.postDataJSON() as {
						assessments: {
							indicatorId: string;
							scaleOptionId: string;
							expectedScaleOptionId: string | null;
						}[];
					};
					writes.push(body);
					if (failNext) {
						failNext = false;
						return route.fulfill({ status: 500, json: { message: "Gagal menyimpan." } });
					}
					if (
						body.assessments.some((item) => server[item.indicatorId] !== item.expectedScaleOptionId)
					)
						return route.fulfill({
							status: 409,
							json: { message: "Penilaian aspek berubah di perangkat lain." },
						});
					for (const item of body.assessments) server[item.indicatorId] = item.scaleOptionId;
					data = { ok: true };
				} else return route.fulfill({ status: 404, json: { message: "Tidak ditemukan" } });
				return route.fulfill({ status: 200, json: data });
			});
			const page = await context.newPage();
			let cancelNavigation = false;
			let navigationWarnings = 0;
			page.on("dialog", (dialog) => {
				navigationWarnings += 1;
				return cancelNavigation ? dialog.dismiss() : dialog.accept();
			});
			await page.goto(`${baseUrl}/app/reports/report`);
			const radio = (indicator: string, scale: string) =>
				page
					.getByRole("radio", {
						name: `${indicator}: ${scale} (${scale === "BB" ? "Belum Berkembang" : "Mulai Berkembang"})`,
					})
					.filter({ visible: true });
			const choose = async (indicator: string, scale: string) =>
				radio(indicator, scale).locator("..").click();
			await choose("Indikator satu", "BB");
			await page.getByText(/Pilihan disimpan sementara di tab ini/).waitFor();
			await page.waitForTimeout(1200);
			assert.equal(writes.length, 0);
			cancelNavigation = true;
			await page.getByRole("link", { name: "Pratinjau formal" }).click();
			assert.equal(new URL(page.url()).pathname, "/app/reports/report");
			assert.equal(navigationWarnings, 1);
			cancelNavigation = false;
			await page.reload();
			await radio("Indikator satu", "BB").waitFor();
			await page.waitForFunction(() =>
				Boolean(
					document.querySelector<HTMLInputElement>(
						'input[aria-label="Indikator satu: BB (Belum Berkembang)"]:checked',
					),
				),
			);
			assert.equal(writes.length, 0);
			await choose("Indikator dua", "BB");
			await page.getByText("Penilaian aspek tersimpan.").waitFor();
			assert.equal(writes.length, 1);
			assert.deepEqual((writes[0] as { assessments: unknown[] }).assessments, [
				{ indicatorId: indicatorOne, scaleOptionId: scaleOne, expectedScaleOptionId: null },
				{ indicatorId: indicatorTwo, scaleOptionId: scaleOne, expectedScaleOptionId: null },
			]);
			await choose("Indikator satu", "MB");
			await choose("Indikator dua", "MB");
			await page.getByText("Penilaian aspek tersimpan.").waitFor();
			assert.equal(writes.length, 2);
			failNext = true;
			await choose("Indikator satu", "BB");
			const retry = page
				.getByRole("button", { name: "Coba lagi" })
				.filter({ visible: true })
				.last();
			await retry.waitFor();
			await retry.click();
			await page.getByText("Penilaian aspek tersimpan.").waitFor();
			assert.equal(writes.length, 4);
			await choose("Indikator satu", "MB");
			server[indicatorTwo] = scaleOne;
			await page.getByRole("button", { name: "Muat ulang" }).waitFor();
			await page.getByRole("button", { name: "Muat ulang" }).click();
			await page.getByRole("button", { name: "Gunakan nilai terbaru" }).waitFor();
			assert.equal(writes.length, 5);
			await page.getByRole("button", { name: "Gunakan nilai terbaru" }).click();
			assert.equal(await radio("Indikator satu", "BB").isChecked(), true);
			assert.equal(await radio("Indikator dua", "BB").isChecked(), true);
		} finally {
			await context.close();
			await browser.close();
		}
	},
);
