import { expect, test, type Page } from "@playwright/test";

async function scrollToProgress(page: Page, progress: number) {
  await page.locator("#burger").evaluate((section, progress) => {
    const start = section.getBoundingClientRect().top + window.scrollY;
    const distance = section.clientHeight - section.firstElementChild!.clientHeight;
    window.scrollTo({ top: start + distance * progress, behavior: "instant" });
  }, progress);
}

async function expectProgress(page: Page, progress: number) {
  await expect.poll(() => page.locator(".burger-track span").evaluate((bar) =>
    new DOMMatrix(getComputedStyle(bar).transform).a
  )).toBeCloseTo(progress, 3);
}

test("the WebGL burger assembles one layer at a time and reverses", async ({ page }, testInfo) => {
  await page.goto("/");
  await scrollToProgress(page, 0);
  const section = page.locator("#burger");
  await expect(section).toHaveAttribute("data-motion", "ready");
  await expect(section.locator("canvas")).toHaveCSS("opacity", "1");
  await expect(section.locator("video")).toHaveCount(0);
  const description = section.getByText("A toasted bun. Crisp greens. Sharp onion. Melted cheese. A hard-seared patty. Every layer earns its place before the whole bite comes together.", { exact: true });
  await expect(description).toBeVisible();
  const positions = [
    ["start", 0, "Toasted brioche"],
    ["patty", 0.23, "Smash patty"],
    ["cheese", 0.38, "Melted cheddar"],
    ["onion", 0.54, "Red onion"],
    ["lettuce", 0.69, "Crisp lettuce"],
    ["crown", 0.84, "Sesame bun"],
    ["end", 1, "The full stack"],
    ["reverse", 0, "Toasted brioche"],
  ] as const;
  let previous: Buffer | undefined;
  for (const [stage, progress, label] of positions) {
    await scrollToProgress(page, progress);
    await expectProgress(page, progress);
    await expect(section.locator(".burger-progress")).toHaveText(label);
    await expect(description).toBeInViewport({ ratio: 1 });
    const frame = await section.locator("canvas").screenshot();
    if (previous) expect(frame.equals(previous)).toBe(false);
    previous = frame;
    await page.screenshot({ path: testInfo.outputPath(`burger-${stage}.png`) });
  }
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});

test("small scrolls move the stack and resizing keeps the correct position", async ({ page }) => {
  await page.goto("/");
  await scrollToProgress(page, 0.5);
  await expectProgress(page, 0.5);
  const canvas = page.locator("#burger canvas");
  const before = await canvas.screenshot();
  await scrollToProgress(page, 0.502);
  await expectProgress(page, 0.502);
  expect((await canvas.screenshot()).equals(before)).toBe(false);
  await page.setViewportSize({ width: 1024, height: 768 });
  await scrollToProgress(page, 0.68);
  await expectProgress(page, 0.68);
  await expect(page.locator(".burger-progress")).toHaveText("Crisp lettuce");
});

for (const mode of ["reduced motion", "no WebGL"] as const) {
  test(`${mode} shows a static burger without extra scrolling`, async ({ page }, testInfo) => {
    if (mode === "reduced motion") {
      await page.emulateMedia({ reducedMotion: "reduce" });
    } else {
      await page.addInitScript(() => {
        const getContext = HTMLCanvasElement.prototype.getContext;
        HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, type, ...args) {
          return type === "webgl2" ? null : getContext.call(this, type, ...args);
        } as typeof getContext;
      });
    }
    await page.goto("/");
    await scrollToProgress(page, 0);
    const section = page.locator("#burger");
    if (mode === "no WebGL") await expect(section).toHaveAttribute("data-motion", "still");
    await expect(section.locator(".burger-reveal-poster")).toBeVisible();
    await expect(section.locator(".burger-progress")).toBeHidden();
    await expect(section.getByRole("heading")).toBeVisible();
    expect(await section.evaluate((el) => el.clientHeight - el.firstElementChild!.clientHeight)).toBe(0);
    await page.screenshot({ path: testInfo.outputPath("burger-static.png") });
  });
}

test("changing motion preferences keeps the burger in view and restarts WebGL", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("link", { name: "See the stack" }).click();
  const section = page.locator("#burger");
  await expect(section).toHaveAttribute("data-motion", "ready");
  await expect.poll(() => section.evaluate(el => Math.abs(el.getBoundingClientRect().top))).toBeLessThan(1);
  await scrollToProgress(page, 0.5);
  await expectProgress(page, 0.5);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await expect(section).toHaveAttribute("data-motion", "still");
  await expect(section.locator(".burger-reveal-poster")).toBeInViewport();
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await expect(section).toHaveAttribute("data-motion", "ready");
  await scrollToProgress(page, 0.75);
  await expectProgress(page, 0.75);
  expect(await section.locator("canvas").evaluate((el: HTMLCanvasElement) => el.getContext("webgl2")?.getError())).toBe(0);
});
