import { test } from "@playwright/test";
import { bridge, bridgeDeckHeight, riverCenterZ } from "../src/game/three/world/riverfrontLayout";
import { join } from "node:path";

test("captures milestone showcase screenshots", async ({ page }, testInfo) => {
  test.slow();
  const artifactDir = process.env.ARTIFACT_DIR || testInfo.outputDir;

  // Set viewport to crisp 16:9 1280x720
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.goto("/?mode=3d");

  const worldContainer = page.locator(".world-3d-fullscreen");
  await worldContainer.waitFor({ state: "visible" });
  await page.waitForFunction(() => Boolean((window as any).__lcwWorld3D?.player));

  // 1. Hydrodynamics Focus: Singapore River, Gerstner Waves, Wakes & Caustics
  await page.evaluate(() => {
    const lcw = (window as any).__lcwWorld3D;
    if (lcw) {
      if (!(window as any).__origCamUpdate && lcw.camController) {
        (window as any).__origCamUpdate = lcw.camController.update.bind(lcw.camController);
        lcw.camController.update = () => {};
      }
      lcw.player.root.visible = true;
      lcw.player.position.set(-7.4, 1, -1.75);
      lcw.player.root.position.copy(lcw.player.position);
      lcw.player.root.rotation.y = 0.45;
      lcw.camera.position.set(-4.0, 2.85, 0.2);
      lcw.camera.lookAt(-7.6, 0.95, 2.5);
    }
  });
  await page.waitForTimeout(600);
  await page.screenshot({ path: join(artifactDir, "preview-r1-hydrodynamics.png") });

  // 1.5 Museum-Grade Artisan Twakow Bumboat Close-Up Feature Shot
  await page.evaluate(() => {
    const lcw = (window as any).__lcwWorld3D;
    if (lcw) {
      if (!(window as any).__origCamUpdate && lcw.camController) {
        (window as any).__origCamUpdate = lcw.camController.update.bind(lcw.camController);
        lcw.camController.update = () => {};
      }
      lcw.player.root.visible = false;
      lcw.player.position.set(-35, 1, -13); // Move away from triggers
      lcw.camera.position.set(-4.4, 2.35, 6.7);
      lcw.camera.lookAt(-6.0, 0.85, 3.5);
    }
  });
  await page.waitForTimeout(600);
  await page.screenshot({ path: join(artifactDir, "preview-artisan-bumboat.png") });

  // 1.6 Badang Megalith Geological Fractured Monolith Feature Shot
  await page.evaluate(() => {
    const lcw = (window as any).__lcwWorld3D;
    if (lcw) {
      lcw.player.root.visible = false;
      lcw.player.position.set(-35, 1, -13);
      lcw.camera.position.set(-4.8, 3.3, -4.1);
      lcw.camera.lookAt(-6, 2.6, -10.9);
    }
  });
  await page.waitForTimeout(600);
  await page.screenshot({ path: join(artifactDir, "preview-badang-megalith.png") });

  // 1.7 Centennial Banyan Tree Botanical Cloud Canopy Feature Shot
  await page.evaluate(() => {
    const lcw = (window as any).__lcwWorld3D;
    if (lcw) {
      lcw.player.root.visible = false;
      lcw.player.position.set(-35, 1, -13);
      lcw.camera.position.set(4.4, 4.8, -9.2);
      lcw.camera.lookAt(-2.2, 4.6, -24);
    }
  });
  await page.waitForTimeout(600);
  await page.screenshot({ path: join(artifactDir, "preview-centennial-banyan.png") });

  // 1.75 Sculpted Continuous S-Curve Merlion Statue Feature Shot
  await page.evaluate(() => {
    const lcw = (window as any).__lcwWorld3D;
    if (lcw) {
      lcw.player.root.visible = false;
      lcw.player.position.set(-35, 1, -13);
      lcw.camera.position.set(8.4, 5.9, 2.4);
      lcw.camera.lookAt(15.6, 5.15, -9.8);
    }
  });
  await page.waitForTimeout(600);
  await page.screenshot({ path: join(artifactDir, "preview-merlion-sculpted.png") });

  // 1.8 Colonial National Museum Neoclassical Facade Feature Shot
  await page.evaluate(() => {
    const lcw = (window as any).__lcwWorld3D;
    if (lcw) {
      lcw.player.root.visible = false;
      lcw.player.position.set(-35, 1, -13);
      lcw.camera.position.set(-21, 5.6, 0.8);
      lcw.camera.lookAt(-22.5, 5.2, -19.0);
    }
  });
  await page.waitForTimeout(600);
  await page.screenshot({ path: join(artifactDir, "preview-colonial-museum.png") });

  // The figure stands on the cambered bridge deck at midspan.
  await page.evaluate(({ x, y, z }) => {
    const lcw = (window as any).__lcwWorld3D;
    if (lcw?.player) {
      lcw.player.root.visible = true;
      lcw.player.targetPosition = null;
      lcw.player.position.set(x, y, z);
      lcw.player.root.position.copy(lcw.player.position);
      lcw.player.root.rotation.y = 0.22;
      lcw.camera.position.set(x + 0.85, y + 1.37, z + 4.05);
      lcw.camera.lookAt(x, y + 1.14, z);
    }
  }, { x: bridge.x, y: bridgeDeckHeight(riverCenterZ), z: riverCenterZ });
  await page.waitForTimeout(600);
  await page.screenshot({ path: join(artifactDir, "preview-r2-artisan-locomotion.png") });

  // 3. Aquatic Ecosystem: Koi School, Peeking Otter, Wading Egret, Dragonflies & Lotus Pads
  await page.evaluate(() => {
    const lcw = (window as any).__lcwWorld3D;
    if (lcw) {
      lcw.player.root.visible = false;
      lcw.camera.position.set(-6.8, 2.45, 5.6);
      lcw.camera.lookAt(-8.2, 0.45, 2.4);
    }
  });
  await page.waitForTimeout(1000);
  await page.screenshot({ path: join(artifactDir, "preview-r3-aquatic-ecology.png") });

  // Restore camera controller & player visibility for Bird's Eye View
  await page.evaluate(() => {
    const lcw = (window as any).__lcwWorld3D;
    if (lcw) {
      if ((window as any).__origCamUpdate && lcw.camController) {
        lcw.camController.update = (window as any).__origCamUpdate;
      }
      if (lcw.player) {
        lcw.player.root.visible = true;
        lcw.player.position.set(-12, 1, -3.6);
      }
    }
  });

  // 4. Living Diorama Bird's Eye View: Unified Wind Field & Full Realm
  const viewToggleBtn = worldContainer.getByTitle("切换俯瞰全景视角");
  if (await viewToggleBtn.isVisible()) {
    await viewToggleBtn.click();
    await page.waitForTimeout(1000);
  }
  await page.screenshot({ path: join(artifactDir, "preview-r3-living-diorama.png") });

  // 5. Hop Hing Tea House Guests & Pier Coolies Artisan Figurines Close-Up
  await page.evaluate(() => {
    const lcw = (window as any).__lcwWorld3D;
    if (lcw) {
      lcw.camController.update = () => {};
      lcw.player.root.visible = false;
      const tea = lcw.env.landmarks.find((site: { id: string }) => site.id === "hop-hing").position;
      lcw.camera.position.set(tea.x - 2.1, 2.35, tea.z - 2.6);
      lcw.camera.lookAt(tea.x, 1.85, tea.z);
    }
  });
  await page.waitForTimeout(600);
  await page.screenshot({ path: join(artifactDir, "preview-npc-tea-guests.png") });

  await page.evaluate(() => {
    const lcw = (window as any).__lcwWorld3D;
    if (lcw) {
      const pier = lcw.env.landmarks.find((site: { id: string }) => site.id === "boatman").position;
      lcw.camera.position.set(pier.x + 2.7, 2.7, pier.z + 4.5);
      lcw.camera.lookAt(pier.x, 2.4, pier.z);
    }
  });
  await page.waitForTimeout(600);
  await page.screenshot({ path: join(artifactDir, "preview-npc-boatman-coolies.png") });

  await page.evaluate(() => {
    const lcw = (window as any).__lcwWorld3D;
    if (lcw) {
      lcw.camera.position.set(-15.1, 2.55, -4.8);
      lcw.camera.lookAt(-16, 2.25, -8.3);
    }
  });
  await page.waitForTimeout(600);
  await page.screenshot({ path: join(artifactDir, "preview-npc-curator.png") });

  // 6. 3D Astrolabe Box Mechanical Workshop (True 3D Extruded Beveled Rings & Gear Teeth)
  await page.evaluate(() => {
    window.dispatchEvent(new CustomEvent("lcw:open-3d-workshop", { detail: "lock" }));
  });
  await page.getByRole("dialog", { name: "浑天秘匣 · 3D工坊" }).waitFor({ state: "visible" });
  await page.waitForTimeout(900);
  await page.screenshot({ path: join(artifactDir, "preview-workshop-astrolabe-3d.png") });
  await page.getByRole("button", { name: "关闭工坊" }).click();
  await page.waitForTimeout(400);

  // 7. 3D Artifact Hologram Vault (Carved Flat Jade Bi-disc & Flared Bamboo Culm Nodes)
  await page.evaluate(() => {
    window.dispatchEvent(new CustomEvent("lcw:open-3d-vault", { detail: "spirit-chime" }));
  });
  const vaultDialog = page.getByRole("dialog", { name: "三维全息鉴赏" });
  await vaultDialog.waitFor({ state: "visible" });
  await vaultDialog.getByRole("button", { name: "辟邪碧玉神竹铃" }).click();
  await page.waitForTimeout(900);
  await page.screenshot({ path: join(artifactDir, "preview-vault-spirit-chime-3d.png") });

  // 8. 2D Riverside Scene with Painterly Nanyang Characters (Player, Curator Lin & Old Boatman)
  await page.goto("/?mode=2d");
  await page.locator(".game-host canvas").waitFor({ state: "visible" });
  await page.getByLabel("进度").getByText("河岸").waitFor({ state: "visible", timeout: 30000 });
  await page.waitForTimeout(300);
  await page.keyboard.press("Space");
  await page.waitForTimeout(1000);
  await page.screenshot({ path: join(artifactDir, "preview-2d-rebuilt.png") });
});
