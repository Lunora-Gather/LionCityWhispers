import { expect, test } from "@playwright/test";

test("opens and explores the 3D Miniature Realm with locomotion, time of day, and diorama views", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("canvas")).toBeVisible();

  // 1. Open 3D World from toolbar
  const world3DBtn = page.getByRole("button", { name: "3D微缩世界" });
  await expect(world3DBtn).toBeVisible();
  await world3DBtn.click();

  // 2. 3D World container and Three.js canvas should be visible
  const worldContainer = page.locator(".world-3d-fullscreen");
  await expect(worldContainer).toBeVisible();
  await expect(worldContainer.locator("canvas.world-3d-canvas")).toBeVisible();
  await expect(worldContainer.getByText("狮城微缩探索世界")).toBeVisible();

  // 3. Switch Time of Day (Dawn, Dusk, Night)
  const nightBtn = worldContainer.getByTitle("璀璨夜市");
  await nightBtn.click();
  await page.waitForTimeout(300);

  const dawnBtn = worldContainer.getByTitle("晨曦初晓");
  await dawnBtn.click();
  await page.waitForTimeout(300);

  const duskBtn = worldContainer.getByTitle("暮色金辉");
  await duskBtn.click();
  await page.waitForTimeout(300);

  // 4. Toggle Birds-Eye Diorama view
  const viewToggleBtn = worldContainer.getByTitle("切换俯瞰全景视角");
  await viewToggleBtn.click();
  await page.waitForTimeout(400);
  await viewToggleBtn.click();
  await page.waitForTimeout(400);

  // 5. Walk player character with WASD keys
  await page.keyboard.down("KeyW");
  await page.waitForTimeout(500);
  await page.keyboard.up("KeyW");

  await page.keyboard.down("KeyD");
  await page.waitForTimeout(400);
  await page.keyboard.up("KeyD");

  // 6. Click ground to trigger click-to-move
  await worldContainer.locator("canvas.world-3d-canvas").click({ position: { x: 450, y: 380 } });
  await page.waitForTimeout(500);

  // 7. Close 3D World
  const closeBtn = worldContainer.getByRole("button", { name: "退出 3D 世界" });
  await closeBtn.click();
  await expect(worldContainer).not.toBeVisible();
});

test("loads directly into 3D Miniature Realm when mode=3d", async ({ page }) => {
  await page.goto("/?mode=3d");
  const worldContainer = page.locator(".world-3d-fullscreen");
  await expect(worldContainer).toBeVisible();
  await expect(worldContainer.locator("canvas.world-3d-canvas")).toBeVisible();
  await expect(worldContainer.getByText("狮城微缩探索世界")).toBeVisible();

  // On approach the automatic camera should include the crown and the terrace.
  await page.waitForFunction(() => Boolean((window as any).__lcwWorld3D?.player));
  const dimensions = await page.evaluate(() => {
    const { player, env } = (window as any).__lcwWorld3D;
    const sculpture = env.root.getObjectByName("merlionSculpture");
    const point = player.position.clone();
    let base = Infinity, crown = -Infinity;
    sculpture.updateWorldMatrix(true, true);
    sculpture.traverse((node: any) => {
      const positions = node.geometry?.attributes.position;
      if (!positions) return;
      for (let i = 0; i < positions.count; i++) {
        point.fromBufferAttribute(positions, i).applyMatrix4(node.matrixWorld);
        base = Math.min(base, point.y);
        crown = Math.max(crown, point.y);
      }
    });
    const trigger = env.landmarks.find((item: any) => item.id === "merlion").position;
    player.position.copy(trigger);
    player.position.z += 2.65;
    player.clearDestination();
    return { x: trigger.x, z: trigger.z, base, crown };
  });
  expect(dimensions.crown - dimensions.base).toBeCloseTo(8.6, 2);
  await page.waitForFunction(({ x, z, base, crown }) => {
    const { player, camera, camState } = (window as any).__lcwWorld3D;
    if (!camState.isCloseUp) return false;
    const projected = (y: number) => player.position.clone().set(x, y, z).project(camera);
    const top = projected(crown), bottom = projected(base);
    const canvas = document.querySelector(".world-3d-canvas")!.getBoundingClientRect();
    const objective = document.querySelector(".world-3d-objective-bar")!.getBoundingClientRect();
    const crownPixelY = canvas.top + (1 - top.y) * canvas.height / 2;
    return crownPixelY > objective.bottom + 3
      && [top, bottom].every(p => Math.abs(p.x) < .96 && Math.abs(p.y) < .96 && Math.abs(p.z) < 1)
      && top.y - bottom.y > .9;
  }, dimensions);

  // Switch to 2D view using the header button
  const closeBtn = worldContainer.getByRole("button", { name: "退出 3D 世界" });
  await closeBtn.click();
  await expect(worldContainer).not.toBeVisible();
});

test("interacts with NPC in 3D world and steps through dialogue", async ({ page }) => {
  await page.goto("/?mode=3d");
  const worldContainer = page.locator(".world-3d-fullscreen");
  await expect(worldContainer).toBeVisible();

  // Wait for 3D world environment & player to be mounted
  await page.waitForFunction(() => Boolean((window as any).__lcwWorld3D?.player));

  // Position player near Curator Lin: (-16, 1.0, -7)
  await page.evaluate(() => {
    const lcw = (window as any).__lcwWorld3D;
    if (lcw?.player) {
      lcw.player.position.copy(lcw.env.landmarks.find((item: any) => item.id === "curator").position);
      lcw.player.clearDestination();
    }
  });

  // Interaction prompt should appear
  const interactBadge = worldContainer.locator(".world-3d-interact-badge");
  await expect(interactBadge).toBeVisible();
  await expect(interactBadge).toContainText("林馆长");

  // Click the interaction action button to start dialogue
  const talkBtn = interactBadge.locator(".interact-action-btn");
  await expect(talkBtn).toBeVisible();
  await talkBtn.click({ force: true });

  // NPC dialogue card appears
  const dialogueCard = worldContainer.locator(".world-3d-npc-dialogue");
  await expect(dialogueCard).toBeVisible();
  await expect(dialogueCard.locator(".world-3d-npc-speaker-pill")).toContainText("林馆长");

  // Advance dialogue with next button or Space
  const nextBtn = dialogueCard.locator(".world-3d-npc-next-btn");
  await expect(nextBtn).toBeVisible();
  await nextBtn.click();

  // Step through remaining line or complete
  const isStillVisible = await dialogueCard.isVisible();
  if (isStillVisible) {
    await page.keyboard.press("Space");
  }
  await expect(dialogueCard).not.toBeVisible();
});

test("triggers 3D puzzle workshop from in-world landmark", async ({ page }) => {
  await page.goto("/?mode=3d");
  const worldContainer = page.locator(".world-3d-fullscreen");
  await expect(worldContainer).toBeVisible();

  // Wait for 3D world environment & player to be mounted
  await page.waitForFunction(() => Boolean((window as any).__lcwWorld3D?.player));

  // Position player near Badang Megalith: (-6, 1.0, -8)
  await page.evaluate(() => {
    const lcw = (window as any).__lcwWorld3D;
    if (lcw?.player) {
      lcw.player.position.copy(lcw.env.landmarks.find((item: any) => item.id === "badang-stone").position);
      lcw.player.clearDestination();
    }
  });

  const interactBadge = worldContainer.locator(".world-3d-interact-badge");
  await expect(interactBadge).toBeVisible();
  await expect(interactBadge).toContainText("巴当巨石遗址");

  // Trigger interaction via KeyE
  await page.keyboard.press("KeyE");

  // 3D Workshop modal should open on top of the 3D world
  const workshop = page.locator(".artifact-3d-overlay");
  await expect(workshop).toBeVisible();
  await expect(workshop.getByText("古石重铸 · 3D工坊")).toBeVisible();

  // Close workshop and return to 3D exploration
  const closeWorkshop = workshop.getByRole("button", { name: "关闭工坊" });
  await closeWorkshop.click();
  await expect(workshop).not.toBeVisible();
  await expect(worldContainer).toBeVisible();
});


test("releasing an orbit over the quay keeps the camera angle and does not send the player walking", async ({ page }) => {
  await page.goto("/?mode=3d");
  await page.waitForFunction(() => Boolean((window as any).__lcwWorld3D?.player));
  const origin = await page.evaluate(() => {
    const world = (window as any).__lcwWorld3D;
    world.camState.azimuth = 0.62;
    return world.player.position.toArray();
  });
  const canvas = page.locator(".world-3d-canvas");
  const box = (await canvas.boundingBox())!;
  const x = box.x + box.width * 0.54;
  const y = box.y + box.height * 0.63;
  for (const overview of [false, true]) {
    if (overview) {
      await page.getByTitle("切换俯瞰全景视角").click();
      await page.waitForFunction(() => (window as any).__lcwWorld3D.camState.currentDistance > 105);
    }
    await page.mouse.move(x - 54, y - 32);
    await page.mouse.down();
    await page.mouse.move(x, y, { steps: 8 });
    await page.waitForTimeout(150); // Rest the pointer before release so no fling is expected.
    const angle = await page.evaluate(() => {
      const { azimuth, currentPolar } = (window as any).__lcwWorld3D.camState;
      return [azimuth, currentPolar];
    });
    await page.mouse.up();
    await page.waitForTimeout(700);
    const state = await page.evaluate(() => {
      const { camState, player } = (window as any).__lcwWorld3D;
      return { position: player.position.toArray(), navigating: !!player.targetPosition, azimuth: camState.azimuth, pitch: camState.currentPolar };
    });
    expect(state.position).toEqual(origin);
    expect(state.navigating).toBe(false);
    expect(state.azimuth).toBeCloseTo(angle[0], 5);
    expect(state.pitch).toBeCloseTo(angle[1], 5);
  }
  // A new tap after the consumed drag must still reach the ordinary ground picker.
  await page.getByTitle("切换俯瞰全景视角").click();
  await page.waitForFunction(() => {
    const { camState, player } = (window as any).__lcwWorld3D;
    return Math.abs(camState.currentDistance - camState.targetDistance) < .02
      && Math.abs(camState.target.z - player.position.z) < .035;
  });
  const ground = await page.evaluate(() => {
    const { camera, player } = (window as any).__lcwWorld3D;
    const r = document.querySelector(".world-3d-canvas")!.getBoundingClientRect();
    const target = player.position.clone();
    target.z -= 2.4;
    const projected = target.clone().project(camera);
    return { x: r.left + (1 + projected.x) * r.width / 2, y: r.top + (1 - projected.y) * r.height / 2, targetZ: target.z };
  });
  await page.mouse.click(ground.x, ground.y);
  await page.waitForFunction((z) => (window as any).__lcwWorld3D.player.position.z < z + .35, ground.targetZ);
});

test("zooms to the coat under the cursor and releases it when the player starts walking", async ({ page }) => {
  await page.goto("/?mode=3d");
  await page.waitForFunction(() => {
    const world = (window as any).__lcwWorld3D;
    return world?.camState.lookAtYOffset > 1 && world?.camera.position.lengthSq() > 1;
  });
  await page.evaluate(() => {
    const { player, camera } = (window as any).__lcwWorld3D;
    const chest = player.position.clone();
    chest.y += 1.31;
    chest.project(camera);
    const canvas = document.querySelector<HTMLCanvasElement>(".world-3d-canvas")!;
    const r = canvas.getBoundingClientRect();
    const x = r.left + (chest.x + 1) * 0.5 * r.width;
    const y = r.top + (1 - chest.y) * 0.5 * r.height;
    document.elementFromPoint(x, y)?.dispatchEvent(new WheelEvent("wheel", {
      clientX: x, clientY: y, deltaY: -960, bubbles: true, cancelable: true
    }));
  });
  await page.waitForFunction(() => {
    const w = (window as any).__lcwWorld3D;
    return w.camController.inspectingDetail && w.camState.currentDistance < 1.8 &&
      Math.abs(w.camState.target.y - (w.player.position.y + 1.31)) < 0.16;
  });
  await page.keyboard.down("w");
  try {
    await page.waitForFunction(() => !(window as any).__lcwWorld3D.camController.inspectingDetail);
  } finally {
    await page.keyboard.up("w");
  }
});
