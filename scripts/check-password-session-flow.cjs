// Requires a running frontend and Playwright. All API responses are synthetic.
// Optionally set RAMU_TEST_URL and PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH.
const assert = require("node:assert/strict");
const { chromium } = require("playwright");

const base = process.env.RAMU_TEST_URL || "http://localhost:3001";

async function check(browser, platform, outcome) {
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  let changed = false;
  let sessionCalls = 0;
  const sessionPath = platform ? "/api/platform/auth/session" : "/api/auth/session";
  const profilePath = platform ? "/api/platform/profile" : "/api/auth/profile";
  try {
    await page.route("**/api/**", async (route) => {
      const path = new URL(route.request().url()).pathname;
      let status = 200;
      let body = {};
      if (path === sessionPath) {
        sessionCalls++;
        if (changed && (outcome === "offline" || outcome === "unauthorized")) {
          status = outcome === "unauthorized" ? 401 : 503;
          body = { message: "Tidak tersedia" };
        } else {
          body = {
            userId: "test",
            schoolId: "school",
            role: "SCHOOL_ADMIN",
            email: "uji@example.test",
            mustChangePassword: !changed || outcome === "still-required",
          };
        }
      } else if (path === profilePath) {
        if (route.request().method() === "PATCH") changed = true;
        body = { id: "test", name: "Pengguna Uji", email: "uji@example.test", phone: null };
      } else {
        status = 503;
        body = { message: "Data uji tidak tersedia" };
      }
      await route.fulfill({
        status,
        contentType: "application/json",
        headers: { "access-control-allow-origin": base, "access-control-allow-credentials": "true" },
        body: JSON.stringify(body),
      });
    });
    const path = platform ? "/platform/profile" : "/app/settings/profile";
    await page.goto(`${base}${path}?gantiSandi=1`);
    await page.getByText("Kata sandi sementara harus diganti").waitFor();
    await page.locator("input[name=name]").fill("Pengguna Uji");
    await page.locator(`input[name=${platform ? "currentPassword" : "currentAccountPassword"}]`).fill("Sementara123");
    await page.locator(`input[name=${platform ? "newPassword" : "newAccountPassword"}]`).fill("BaruAman123");
    await page.locator(`input[name=${platform ? "passwordConfirmation" : "newAccountPasswordConfirmation"}]`).fill("BaruAman123");
    await page.getByRole("button", { name: "Simpan profil" }).click();
    if (outcome === "success") {
      await page.waitForURL(platform ? "**/platform" : "**/app/dashboard");
      await page.waitForTimeout(800);
      assert(!page.url().includes("gantiSandi"), "The session guard should stay unlocked");
    } else if (outcome === "unauthorized") {
      await page.waitForURL("**/platform/login");
    } else {
      const message = outcome === "still-required"
        ? "Kata sandi tersimpan, tetapi status sesi masih memerlukan penggantian. Muat ulang halaman atau masuk kembali."
        : "Perubahan sudah disimpan, tetapi status sesi belum dapat diperiksa. Muat ulang halaman atau masuk kembali.";
      await page.getByText(message).waitFor();
      assert(page.url().includes(path));
      assert(await page.getByText("Kata sandi sementara harus diganti").isVisible());
      assert.equal(await page.getByText("Kata sandi berhasil diganti. Anda dapat melanjutkan menggunakan RAMU.").count(), 0);
    }
    assert(sessionCalls >= 2, "The server must be queried after the update");
    console.log(`Lulus: ${platform ? "Super Admin" : "akun sekolah"}, ${outcome}`);
  } finally {
    await page.close();
  }
}

(async () => {
  const executablePath = process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH;
  const browser = await chromium.launch({ headless: true, ...(executablePath ? { executablePath } : {}) });
  try {
    for (const platform of [false, true]) {
      for (const outcome of ["success", "still-required", "offline"]) await check(browser, platform, outcome);
    }
    await check(browser, true, "unauthorized");
  } finally {
    await browser.close();
  }
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
