import { expect, test } from "./safari";

test.use({
  viewport: { width: 390, height: 780 },
  isMobile: true,
  hasTouch: true
});

test("keeps mobile controls usable without horizontal overflow @ios-simulator", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("canvas")).toBeVisible();
  await expect(page.getByLabel("触控操作")).toBeVisible();

  const metrics = await page.evaluate(() => {
    const canvas = document.querySelector("canvas")?.getBoundingClientRect();
    const route = document.querySelector(".route-rail");
    return {
      innerWidth: window.innerWidth,
      scrollWidth: document.documentElement.scrollWidth,
      canvasRatio: canvas ? canvas.width / canvas.height : 0,
      routeClientWidth: route?.clientWidth ?? 0,
      routeScrollWidth: route?.scrollWidth ?? 0
    };
  });
  expect(metrics.scrollWidth).toBeLessThanOrEqual(metrics.innerWidth + 1);
  expect(metrics.canvasRatio).toBeGreaterThan(1.7);
  expect(metrics.canvasRatio).toBeLessThan(1.9);
  expect(metrics.routeScrollWidth).toBeLessThanOrEqual(metrics.routeClientWidth + 1);

  // The saved HUD publishes a river label before Phaser has loaded its scenes.
  await expect(page.locator(".loading-layer")).toBeHidden();
  await expect(page.getByLabel("进度").getByText("河岸")).toBeVisible({ timeout: 5000 });
  await page.evaluate(() => {
    window.dispatchEvent(new CustomEvent("lcw:chapter", { detail: "RhythmScene" }));
  });
  await expect(page.getByLabel("进度").getByText("仪式")).toBeVisible({ timeout: 5000 });
  await expect(page.locator(".rhythm-controls button")).toHaveCount(4);
});

test("uses the full stage in mobile landscape @ios-simulator @landscape", async ({ nativeBrowser }) => {
  const page = await nativeBrowser.newPage({
    viewport: { width: 780, height: 390 },
    isMobile: true,
    hasTouch: true
  });
  await page.goto("/");
  await expect(page.locator("canvas")).toBeVisible();
  const metrics = await page.evaluate(() => {
    const canvas = document.querySelector("canvas")?.getBoundingClientRect();
    const objective = document.querySelector(".objective")?.getBoundingClientRect();
    const progress = document.querySelector(".progress-strip")?.getBoundingClientRect();
    const toolbar = document.querySelector(".toolbar")?.getBoundingClientRect();
    const inventory = document.querySelector(".inventory-dock")?.getBoundingClientRect();
    const route = document.querySelector(".route-rail")?.getBoundingClientRect();
    const touchControls = document.querySelector(".touch-controls")?.getBoundingClientRect();
    const dialogue = document.querySelector(".dialogue-bar")?.getBoundingClientRect();
    return {
      innerWidth: window.innerWidth,
      innerHeight: window.innerHeight,
      scrollWidth: document.documentElement.scrollWidth,
      canvasRatio: canvas ? canvas.width / canvas.height : 0,
      canvasHeight: canvas?.height ?? 0,
      visibleHeight: Math.min(innerHeight, visualViewport?.height ?? innerHeight),
      objectiveBottom: objective?.bottom ?? 0,
      progressTop: progress?.top ?? 0,
      toolbarBottom: toolbar?.bottom ?? 0,
      inventoryTop: inventory?.top ?? 0,
      routeVisible: Boolean(route && route.height > 0),
      routeBottom: route?.bottom ?? 0,
      touchControlsTop: touchControls?.top ?? 0,
      touchControlsBottom: touchControls?.bottom ?? 0,
      dialogueTop: dialogue?.top ?? 0
    };
  });
  expect(metrics.scrollWidth).toBeLessThanOrEqual(metrics.innerWidth + 1);
  expect(metrics.canvasRatio).toBeGreaterThan(1.7);
  expect(metrics.canvasRatio).toBeLessThan(1.9);
  // Preserve the 320px-of-390px stage budget after Safari's toolbar reduces
  // the available landscape viewport on a real device.
  expect(metrics.canvasHeight).toBeGreaterThan(metrics.visibleHeight * (320 / 390));
  expect(metrics.objectiveBottom, JSON.stringify(metrics)).toBeLessThanOrEqual(metrics.progressTop - 1);
  expect(metrics.toolbarBottom).toBeLessThanOrEqual(metrics.inventoryTop - 1);
  if (metrics.routeVisible) {
    expect(metrics.routeBottom).toBeLessThanOrEqual(metrics.touchControlsTop - 1);
  }
  expect(metrics.touchControlsBottom).toBeLessThanOrEqual(metrics.dialogueTop - 1);
  await page.close();
});
