import chromium from "@sparticuz/chromium";
import puppeteer from "puppeteer-core";
import { REPORT_DOCUMENT_CSS, renderReportDocument, type ReportDocumentData } from "../reports/report-document";

/** Render the exact same document and print stylesheet as the guardian view. */
export async function renderReportPdf(snapshot: ReportDocumentData, logoDataUrl?: string, photoDataUrl?: string): Promise<Buffer> {
  const localExecutable = process.env.CHROMIUM_EXECUTABLE_PATH;
  const executablePath = localExecutable || (process.platform === "linux" ? await chromium.executablePath() : undefined);
  if (!executablePath) throw new Error("CHROMIUM_EXECUTABLE_PATH diperlukan untuk membuat PDF di komputer lokal.");
  const browser = await puppeteer.launch({ args: chromium.args, executablePath, headless: true });
  try {
    const page = await browser.newPage();
    await page.setRequestInterception(true);
    page.on("request", (request) => { void (request.url().startsWith("data:") ? request.continue() : request.abort()); });
    await page.setViewport({ width: 1024, height: 768, deviceScaleFactor: 1 });
    const endorsementDate = new Intl.DateTimeFormat("id-ID", { dateStyle: "long", timeZone: snapshot.school?.time_zone || "Asia/Makassar" }).format(new Date());
    await page.setContent(`<!doctype html><html lang="id"><head><meta charset="utf-8"><style>body{margin:0;background:#f8f5ed}@media print{body{background:#fff}}${REPORT_DOCUMENT_CSS}</style></head><body>${renderReportDocument(snapshot, logoDataUrl, photoDataUrl, endorsementDate)}</body></html>`, { waitUntil: "load" });
    await page.emulateMediaType("print");
    return Buffer.from(await page.pdf({ format: "A4", printBackground: true, preferCSSPageSize: true }));
  } finally {
    await browser.close();
  }
}
