import { expect, test, type Page } from "@playwright/test";

async function waitForVideo(page: Page) {
  await page.waitForFunction(() => {
    const video = document.querySelector<HTMLVideoElement>("[data-burger-video]");
    return Boolean(video && video.readyState >= 1 && Number.isFinite(video.duration));
  });
}

test("burger assembly scrubs with scroll", async ({ page }, testInfo) => {
  await page.goto("/");
  const section = page.locator(".burger-reveal-section");
  const video = page.locator("[data-burger-video]");
  await section.scrollIntoViewIfNeeded();
  await page.evaluate(() => {
    document.documentElement.style.scrollBehavior = "auto";
    const target = document.querySelector<HTMLElement>(".burger-reveal-section");
    if (target) window.scrollTo(0, target.getBoundingClientRect().top + window.scrollY);
  });
  await page.waitForTimeout(100);
  await waitForVideo(page);
  await page.locator(".pin-spacer").waitFor();
  await page.screenshot({ path: testInfo.outputPath(`${testInfo.project.name}-burger-start.png`), fullPage: false });

  const start = await video.evaluate((element) => element.currentTime);
  await page.evaluate((distance) => window.scrollBy(0, distance), testInfo.project.name === "webkit-mobile" ? 420 : 850);
  await page.waitForTimeout(450);
  const middle = await video.evaluate((element) => element.currentTime);
  await page.screenshot({ path: testInfo.outputPath(`${testInfo.project.name}-burger-middle.png`), fullPage: false });

  await page.evaluate((distance) => window.scrollBy(0, distance), testInfo.project.name === "webkit-mobile" ? 700 : 1200);
  await page.waitForTimeout(450);
  const end = await video.evaluate((element) => element.currentTime);
  await page.screenshot({ path: testInfo.outputPath(`${testInfo.project.name}-burger-end.png`), fullPage: false });

  expect(middle).toBeGreaterThan(start + 0.2);
  expect(end).toBeGreaterThan(middle);
  expect(end).toBeGreaterThan(4.5);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(await page.evaluate(() => innerWidth));
});

test.describe("reduced motion", () => {
  test.use({ reducedMotion: "reduce" });

  test("shows the completed burger without pinning", async ({ page }, testInfo) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("/");
    const section = page.locator(".burger-reveal-section");
    await section.scrollIntoViewIfNeeded();
    await page.evaluate(() => {
      document.documentElement.style.scrollBehavior = "auto";
      const target = document.querySelector<HTMLElement>(".burger-reveal-section");
      if (target) window.scrollTo(0, target.getBoundingClientRect().top + window.scrollY);
    });
    await page.locator('.burger-reveal-section[data-reduced-motion="true"]').waitFor();
    await expect(page.locator(".burger-reveal-poster")).toBeVisible();
    await expect(page.locator("[data-burger-video]")).toBeHidden();
    await expect(page.locator("[data-reveal-heading]")).toBeVisible();
    expect(await section.evaluate((element) => element.parentElement?.classList.contains("pin-spacer"))).toBe(false);
    await page.screenshot({ path: testInfo.outputPath(`${testInfo.project.name}-burger-reduced.png`), fullPage: false });
  });
});
