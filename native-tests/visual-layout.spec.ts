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

async function canvasVisualStats(page: Page) {
  // SafariDriver can return the window background for an entire composited
  // screenshot. Read the presented game buffer so the HUD cannot mask a blank scene.
  return page.evaluate(() => {
    const canvas = document.querySelector<HTMLCanvasElement>(".game-host canvas")!;
    const gl = canvas.getContext("webgl") ?? canvas.getContext("webgl2");
    let width = canvas.width;
    let height = canvas.height;
    let pixels: Uint8Array | Uint8ClampedArray;
    if (gl) {
      if (gl.isContextLost() || gl.getParameter(gl.FRAMEBUFFER_BINDING) !== null) return null;
      width = gl.drawingBufferWidth;
      height = gl.drawingBufferHeight;
      pixels = new Uint8Array(width * height * 4);
      gl.readPixels(0, 0, width, height, gl.RGBA, gl.UNSIGNED_BYTE, pixels);
    } else {
      const context = canvas.getContext("2d");
      if (!context) return null;
      pixels = context.getImageData(0, 0, width, height).data;
    }
    const colors = new Set<string>();
    let nonTransparent = 0;
    let colorful = 0;
    let minLuminance = 255;
    let maxLuminance = 0;
    const step = Math.max(1, Math.floor(width / 160));

    for (let y = 0; y < height; y += step) {
      for (let x = 0; x < width; x += step) {
        const index = (y * width + x) * 4;
        const red = pixels[index];
        const green = pixels[index + 1];
        const blue = pixels[index + 2];
        const alpha = pixels[index + 3];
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
  });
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
    await expect(page.locator(".game-host canvas")).toBeVisible();
    await expect.poll(async () => {
      const stats = await canvasVisualStats(page);
      return stats && {
        nonTransparentOk: stats.nonTransparent > 2000,
        uniqueColorsOk: stats.uniqueColors > 24,
        luminanceSpreadOk: stats.luminanceSpread > 35,
        colorfulRatioOk: stats.colorfulRatio > 0.02
      };
    }, { message: scene[1], timeout: 10_000 }).toEqual({
      nonTransparentOk: true,
      uniqueColorsOk: true,
      luminanceSpreadOk: true,
      colorfulRatioOk: true
    });
  }
});
