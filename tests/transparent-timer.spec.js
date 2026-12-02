const path = require("node:path");
const { test, expect, _electron: electron } = require("@playwright/test");

test("transparent timer follows the native window lifecycle", async ({}, testInfo) => {
  const app = await electron.launch({
    args: [path.join(__dirname, ".."), `--user-data-dir=${testInfo.outputPath("electron-user-data")}`]
  });

  try {
    const page = await app.firstWindow();
    await page.clock.install({ time: new Date("2026-01-01T09:00:00") });
    await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].minimize());
    expect(await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows().length)).toBe(1);
    await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].restore());
    await page.locator("#duration").fill("1");
    await page.locator("#duration").dispatchEvent("change");
    for (const name of ["Sam", "Alex"]) {
      await page.locator("#person-name").fill(name);
      await page.locator("#add-person-form").evaluate((form) => form.requestSubmit());
    }

    const overlayPromise = app.waitForEvent("window");
    await page.locator("#start-pause").click();
    const overlay = await overlayPromise;
    await expect(overlay.locator("#time")).toHaveText("01:00");
    await expect(overlay.locator("#driver")).toHaveText("Sam");
    await expect(overlay.locator("#navigator")).toHaveText("Alex");
    expect(await overlay.locator("body").evaluate((body) => getComputedStyle(body).backgroundColor))
      .toBe("rgba(255, 255, 255, 0.7)");
    expect(await overlay.locator("body").evaluate((body) => getComputedStyle(body).color)).toBe("rgb(0, 0, 0)");

    const windowInfo = () => app.evaluate(({ BrowserWindow, screen }) => {
      const windows = BrowserWindow.getAllWindows();
      const main = windows.find((window) => window.webContents.getURL().endsWith("/index.html"));
      const timer = windows.find((window) => window.webContents.getURL().endsWith("/timer.html"));
      return {
        minimized: main.isMinimized(),
        visible: timer.isVisible(),
        bounds: timer.getBounds(),
        workArea: screen.getDisplayMatching(main.getBounds()).workArea
      };
    });
    await expect.poll(async () => (await windowInfo()).visible).toBe(true);
    let info = await windowInfo();
    expect(info.minimized).toBe(true);
    expect(info.bounds.x + info.bounds.width).toBe(info.workArea.x + info.workArea.width);
    expect(info.bounds.y + info.bounds.height).toBe(info.workArea.y + info.workArea.height);

    await overlay.locator("body").hover();
    await expect.poll(async () => (await windowInfo()).bounds.x).toBe(info.workArea.x);
    await page.clock.fastForward(11000);
    await expect(overlay.locator("#time")).toHaveText("00:49");

    await app.evaluate(({ BrowserWindow }) =>
      BrowserWindow.getAllWindows().find((window) => window.webContents.getURL().endsWith("/index.html")).restore()
    );
    await expect.poll(async () => (await windowInfo()).visible).toBe(false);
    await app.evaluate(({ BrowserWindow }) =>
      BrowserWindow.getAllWindows().find((window) => window.webContents.getURL().endsWith("/index.html")).minimize()
    );
    await expect.poll(async () => (await windowInfo()).visible).toBe(true);
    info = await windowInfo();
    expect(info.bounds.x + info.bounds.width).toBe(info.workArea.x + info.workArea.width);

    await page.clock.fastForward(50000);
    await expect.poll(async () => (await windowInfo()).visible).toBe(false);
    await expect(page.locator("#expiry-title")).toHaveText("Time's up!");
  } finally {
    await app.close();
  }
});
