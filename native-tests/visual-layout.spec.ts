import sharp from "sharp";
import { expect, type Page, test } from "./safari";
import { openScene, seedCompletedSave } from "./helpers";

type Rect = {
  left: number;
  right: number;
  top: number;
  bottom: number;
  width: number;
  height: number;
};

async function screenshotVisualStats(page: Page) {
  const bounds = await page.evaluate(() => {
    const rect = document.querySelector(".game-host canvas")!.getBoundingClientRect();
    return {
      left: Math.max(0, rect.left) / innerWidth,
      top: Math.max(0, rect.top) / innerHeight,
      right: Math.min(innerWidth, rect.right) / innerWidth,
      bottom: Math.min(innerHeight, rect.bottom) / innerHeight
    };
  });
  // A WebDriver element snapshot can repaint the element without its GPU
  // surface. Crop the displayed viewport, accounting for Retina pixel density.
  const frame = sharp(await page.screenshot());
  const { width, height } = await frame.metadata();
  if (!width || !height) throw new Error("Safari returned an empty viewport");
  const left = Math.ceil(bounds.left * width);
  const top = Math.ceil(bounds.top * height);
  const crop = {
    left, top,
    width: Math.floor(bounds.right * width) - left,
    height: Math.floor(bounds.bottom * height) - top
  };
  const { data, info } = await frame.extract(crop).toColourspace("srgb").ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const pixels = { data, width: info.width, height: info.height };
  const colors = new Set<string>();
  let nonTransparent = 0;
  let colorful = 0;
  let minLuminance = 255;
  let maxLuminance = 0;
  const step = Math.max(1, Math.floor(pixels.width / 160));

  for (let y = 0; y < pixels.height; y += step) {
    for (let x = 0; x < pixels.width; x += step) {
      const index = (y * pixels.width + x) * 4;
      const red = pixels.data[index];
      const green = pixels.data[index + 1];
      const blue = pixels.data[index + 2];
      const alpha = pixels.data[index + 3];
      if (alpha < 16) {
        continue;
      }
      nonTransparent += 1;
      colors.add(`${red >> 4}-${green >> 4}-${blue >> 4}`);
      if (Math.max(red, green, blue) - Math.min(red, green, blue) > 18) {
        colorful += 1;
      }
      const luminance = 0.2126 * red + 0.7152 * green + 0.0722 * blue;
      minLuminance = Math.min(minLuminance, luminance);
      maxLuminance = Math.max(maxLuminance, luminance);
    }
  }

  return {
    colorfulRatio: colorful / Math.max(1, nonTransparent),
    luminanceSpread: maxLuminance - minLuminance,
    nonTransparent,
    uniqueColors: colors.size
  };
}

test("keeps the first world screen readable on desktop", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("canvas")).toBeVisible();
  await expect(page.getByLabel("进度").getByText("河岸")).toBeVisible();
  await page.waitForTimeout(800);

  const metrics = await page.evaluate(() => {
    const rect = (selector: string) => {
      const node = document.querySelector(selector);
      if (!node) {
        return null;
      }
      const box = node.getBoundingClientRect();
      return {
        left: box.left,
        right: box.right,
        top: box.top,
        bottom: box.bottom,
        width: box.width,
        height: box.height
      };
    };
    const overlaps = (a: Rect | null, b: Rect | null) =>
      Boolean(
        a &&
          b &&
          a.left < b.right &&
          a.right > b.left &&
          a.top < b.bottom &&
          a.bottom > b.top
      );
    const canvas = rect("canvas");
    const progress = rect(".progress-strip");
    const inventory = rect(".inventory-dock");
    const route = rect(".route-rail");
    const dialogue = rect(".dialogue-bar");
    const toolbar = rect(".toolbar");
    return {
      title: document.title,
      canvas,
      canvasRatio: canvas ? canvas.width / canvas.height : 0,
      loadedWorldAsset: performance
        .getEntriesByType("resource")
        .some((entry) => entry.name.includes("world-cinematic-v3.webp")),
      progressOverlapsDialogue: overlaps(progress, dialogue),
      inventoryOverlapsDialogue: overlaps(inventory, dialogue),
      routeOverlapsDialogue: overlaps(route, dialogue),
      routeOverlapsInventory: overlaps(route, inventory),
      routeOverlapsProgress: overlaps(route, progress),
      toolbarOverlapsInventory: overlaps(toolbar, inventory)
    };
  });

  expect(metrics.canvas?.width ?? 0).toBeGreaterThan(1000);
  expect(metrics.canvas?.height ?? 0).toBeGreaterThan(560);
  expect(metrics.canvasRatio).toBeGreaterThan(1.7);
  expect(metrics.canvasRatio).toBeLessThan(1.9);
  expect(metrics.title).toBe("狮城秘语 | Lion City Whispers");
  await expect(page.getByLabel("修复路线")).toBeVisible();
  await expect(page.locator(".route-step[data-state='current']")).toContainText("巨石");
  expect(metrics.progressOverlapsDialogue).toBe(false);
  expect(metrics.inventoryOverlapsDialogue).toBe(false);
  expect(metrics.routeOverlapsDialogue).toBe(false);
  expect(metrics.routeOverlapsInventory).toBe(false);
  expect(metrics.routeOverlapsProgress).toBe(false);
  expect(metrics.toolbarOverlapsInventory).toBe(false);
  expect(metrics.loadedWorldAsset).toBe(true);
});

test("keeps polished ritual, puzzle, and museum scenes stable", async ({ page }) => {
  await seedCompletedSave(page);

  await page.goto("/");
  await expect(page.locator("canvas")).toBeVisible();
  await expect(page.getByLabel("进度").getByText("河岸")).toBeVisible({ timeout: 15000 });
  await expect(page.locator(".route-step[data-state='done']")).toHaveCount(4);
  await expect(page.locator(".route-step[data-state='current']")).toContainText("展厅");

  for (const [scene, label] of [
    ["JigsawPuzzle", "拼图"],
    ["RunesPuzzle", "符文"],
    ["LockPuzzle", "机关"],
    ["RhythmScene", "仪式"],
    ["MuseumScene", "博物馆"]
  ] as const) {
    await openScene(page, scene, label);
    const canvas = await page.locator("canvas").boundingBox();
    expect(canvas?.width ?? 0).toBeGreaterThan(1000);
    expect(canvas?.height ?? 0).toBeGreaterThan(560);
  }

  const errors = await page.evaluate(() => (
    window as Window & { lcwTestErrors?: { type: string; text: string }[] }
  ).lcwTestErrors ?? []);
  expect(errors.filter(({type,text}) => type === "pageerror" || (
    type === "error" && !/AudioContext encountered an error from the audio device/.test(text)
  ))).toEqual([]);
});

test("keeps key canvas scenes visually nonblank", async ({ page }) => {
  test.setTimeout(90000);
  await seedCompletedSave(page);

  await page.goto("/?mode=2d");
  await expect(page.locator("canvas")).toBeVisible();
  await expect(page.getByLabel("进度").getByText("河岸")).toBeVisible({ timeout: 15000 });
  await page.waitForTimeout(800);

  for (const scene of [
    ["WorldScene", "河岸"],
    ["JigsawPuzzle", "拼图"],
    ["RunesPuzzle", "符文"],
    ["LockPuzzle", "机关"],
    ["RhythmScene", "仪式"],
    ["MuseumScene", "博物馆"]
  ] as const) {
    if (scene[0] !== "WorldScene") {
      await openScene(page, scene[0], scene[1]);
    }
    // Sample Safari's composited frame with the HUD hidden so overlays cannot
    // make an empty game canvas pass the color checks.
    await page.evaluate(() => {
      const style = document.createElement("style");
      style.id = "capture-game-canvas";
      style.textContent = ".stage > :not(.game-host), .stage::before, .stage::after {visibility:hidden !important}";
      document.head.append(style);
    });
    try {
      await expect.poll(async () => {
        const stats = await screenshotVisualStats(page);
        return {
          nonTransparentOk: stats.nonTransparent > 2000,
          uniqueColorsOk: stats.uniqueColors > 24,
          luminanceSpreadOk: stats.luminanceSpread > 35,
          colorfulRatioOk: stats.colorfulRatio > 0.02,
          stats
        };
      }, { message: scene[1], timeout: 10_000 }).toMatchObject({
        nonTransparentOk: true,
        uniqueColorsOk: true,
        luminanceSpreadOk: true,
        colorfulRatioOk: true
      });
    } finally {
      await page.evaluate(() => document.getElementById("capture-game-canvas")?.remove());
    }
  }
});
