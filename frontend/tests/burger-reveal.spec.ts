import { expect, test, type Page } from "@playwright/test";

async function scrollToProgress(page: Page, progress: number) {
  await page.locator(".pin-spacer").evaluate((spacer, progress) => {
    const start = spacer.getBoundingClientRect().top + window.scrollY;
    const distance = parseFloat(getComputedStyle(spacer).paddingBottom);
    window.scrollTo({ top: start + distance * progress, behavior: "instant" });
  }, progress);
}

async function waitForFrame(page: Page, progress: number) {
  await page.waitForFunction((progress) => {
    const video = document.querySelector<HTMLVideoElement>("[data-burger-video]");
    return video && video.readyState >= 2 && !video.seeking &&
      Math.abs(video.currentTime - video.duration * progress) < 1 / 24;
  }, progress);
}

test("burger assembly scrubs in both directions", async ({ page }, testInfo) => {
  await page.goto("/");
  for (const [stage, progress] of [["start", 0], ["middle", 0.5], ["end", 1], ["reverse", 0]] as const) {
    await scrollToProgress(page, progress);
    await waitForFrame(page, progress);
    await page.screenshot({ path: testInfo.outputPath(`${testInfo.project.name}-burger-${stage}.png`) });
  }

  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(await page.evaluate(() => innerWidth));
});

test("small scrolls within the first frame leave the video in place", async ({ page }) => {
  await page.goto("/");
  await waitForFrame(page, 0);
  await scrollToProgress(page, 0.002);
  await expect(page.locator("[data-reveal-copy]")).not.toHaveCSS("--copy-progress", "0%");
  await expect(page.locator("[data-burger-video]")).toHaveJSProperty("currentTime", 0);
});

test("a late video load catches up to the scroll position", async ({ page }) => {
  const load = Promise.withResolvers<void>();
  await page.route("**/burger-together-scroll.mp4", async (route) => {
    await load.promise;
    await route.continue();
  });
  await page.goto("/", { waitUntil: "domcontentloaded" });
  await scrollToProgress(page, 0.5);
  await expect(page.locator("[data-reveal-copy]")).toHaveCSS("--copy-progress", /^(49|50)(\.\d+)?%$/);
  load.resolve();
  await waitForFrame(page, 0.5);
});

test.describe("reduced motion", () => {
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
