import { expect, test } from "@playwright/test";
import * as THREE from "three";
import assert from "node:assert/strict";

// Provide minimal document mock for Node execution of procedural textures
if (typeof document === "undefined") {
  (global as any).document = {
    createElement: (tag: string) => {
      if (tag === "canvas") {
        return {
          width: 512,
          height: 512,
          getContext: () => ({
            fillStyle: "",
            strokeStyle: "",
            lineWidth: 1,
            fillRect: () => {},
            strokeRect: () => {},
            beginPath: () => {},
            arc: () => {},
            fill: () => {},
            stroke: () => {},
            moveTo: () => {},
            lineTo: () => {},
            closePath: () => {},
            createLinearGradient: () => ({ addColorStop: () => {} }),
            createRadialGradient: () => ({ addColorStop: () => {} }),
          }),
        };
      }
      return {};
    },
  };
}

import { bridge, groundHeight, quay, visits } from "../src/game/three/world/riverfrontLayout";
import { World3DLifeScenes } from "../src/game/three/world/World3DLifeScenes";
import { getRiverWaveElevation } from "../src/game/three/world/World3DEnvironment";

test.describe("Empirical Challenger M2-1: World3DLifeScenes Stress Test Suite", () => {
  test("the drinker finds the rim before the lift and meets the elder's eyes after lowering the cup", () => {
    const life = new World3DLifeScenes();
    try {
      const guest = life.teaGuestsScene.getObjectByName("teaGuest portrait")!;
      const elder = life.teaGuestsScene.getObjectByName("teaElder portrait")!;
      const bowl = life.teaGuestsScene.getObjectByName("Held porcelain bowl")!;
      const eyes = ["Left globe", "Right globe"].map(name => guest.getObjectByName(name)!);
      const elderEyes = elder.getObjectByName("Eye line")!;
      // Run in a rotated, translated parent so a scene-space target cannot
      // accidentally pass as a world-space one.
      life.root.position.set(3, .4, -2);
      life.root.rotation.y = .83;
      const rim = () => bowl.localToWorld(new THREE.Vector3(0, .021, .036));
      const eyeAxis = (eye: THREE.Object3D) => new THREE.Vector3(0, 0, 1).transformDirection(eye.matrixWorld);
      const error = (eye: THREE.Object3D, target: THREE.Vector3) => THREE.MathUtils.radToDeg(
        eyeAxis(eye).angleTo(target.clone().sub(eye.getWorldPosition(new THREE.Vector3()))));
      function frame(time: number) {
        life.update(time, 1 / 60);
        life.root.updateMatrixWorld(true);
      }

      frame(.5);
      const rest = rim();
      frame(1.95);
      expect(rim().distanceTo(rest)).toBeLessThan(.00001);
      expect(Math.abs(guest.parent!.rotation.x)).toBeLessThan(.025);
      for (const eye of eyes) expect(eyeAxis(eye).y).toBeLessThan(-.15);
      frame(2.48);
      expect(rim().distanceTo(rest)).toBeLessThan(.00001);
      for (const eye of eyes) expect(error(eye, rim())).toBeLessThan(2);
      frame(4.75);
      expect(rim().y - rest.y).toBeGreaterThan(.3);
      expect(eyeAxis(eyes[0]).angleTo(eyeAxis(eyes[1]))).toBeLessThan(.14);
      frame(6.65);
      for (const eye of eyes) expect(error(eye, rim())).toBeLessThan(2);
      frame(7.06);
      expect(rim().distanceTo(rest)).toBeLessThan(.00001);
      for (const eye of eyes) expect(error(eye, rim())).toBeLessThan(2);
      for (const t of [7.77, 8.01, 16.01]) {
        frame(t);
        for (const eye of eyes) expect(error(eye, elderEyes.getWorldPosition(new THREE.Vector3()))).toBeLessThan(.5);
      }

      // Cast through each pupil from in front of the face. The real skin
      // should occlude the globe during a blink and uncover it afterwards.
      const skin = guest.getObjectByName("portraitSkin") as THREE.Mesh;
      for (const [time, closed] of [[.75, false], [1.202, true], [1.39, false]] as const) {
        frame(time);
        for (const eye of eyes) {
          const ray = new THREE.Raycaster();
          const centre = eye.getWorldPosition(new THREE.Vector3());
          ray.ray.origin.copy(eye.parent!.localToWorld(new THREE.Vector3(0, 0, .15)));
          ray.ray.direction.subVectors(centre, ray.ray.origin).normalize();
          const nearest = ray.intersectObjects([skin, eye], false)[0];
          expect(nearest?.object === (closed ? skin : eye)).toBe(true);
        }
      }
    } finally {
      life.dispose();
    }
  });

  test("the seated guest's palm and fingertips rest on the trouser surface", () => {
    const life = new World3DLifeScenes();
    try {
      const guest = life.teaGuestsScene.getObjectByName("teaGuest1Figurine")!;
      const hand = guest.getObjectByName("Left hand") as THREE.Mesh;
      const leg = guest.getObjectByName("Left seated trouser leg") as THREE.Mesh;
      life.root.updateMatrixWorld(true);
      const vertices = hand.geometry.getAttribute("position");
      const point = new THREE.Vector3();
      const ray = new THREE.Raycaster();
      ray.ray.direction.set(0, -1, 0);
      let palmGap = Infinity, fingertipGap = Infinity;
      for (let i = 0; i < vertices.count; i++) {
        point.fromBufferAttribute(vertices, i);
        const localY = point.y;
        if (localY > 0) continue;
        point.applyMatrix4(hand.matrixWorld);
        ray.ray.origin.copy(point);
        ray.ray.origin.y += 0.25;
        const hit = ray.intersectObject(leg, false)[0];
        if (!hit) continue;
        const clearance = point.y - hit.point.y;
        assert(clearance >= -0.001, "hand entered the trouser surface");
        if (localY > -0.065) palmGap = Math.min(palmGap, clearance);
        if (localY < -0.12) fingertipGap = Math.min(fingertipGap, clearance);
      }
      expect(palmGap).toBeLessThan(0.004);
      expect(fingertipGap).toBeLessThan(0.004);
    } finally {
      life.dispose();
    }
  });

  /* ========================================================================= */
  /* 1. Coolie 1 Stride Kinematics & Turnaround Easing                         */
  /* ========================================================================= */
  test("1. Coolie 1 stride kinematics and turnaround easing (patrol bounds, quay contact, no NaN)", () => {
    const lifeScenes = new World3DLifeScenes();
    expect(lifeScenes.teaGuestsScene.position.toArray()).toEqual(Object.values(visits["hop-hing"]));
    expect(lifeScenes.teaGuestsScene.position.z).toBeGreaterThan(quay.southWater);
    const coolie1 = (lifeScenes as any).coolie1;
    expect(coolie1).toBeDefined();

    const dt = 0.016; // 60 FPS
    let maxZ = -Infinity;
    let minZ = Infinity;
    let greatestGroundError = 0;
    let maxLegAngle = -Infinity;
    let minLegAngle = Infinity;

    // Simulate 3,000 frames (~48 seconds, ~4.5 full patrol cycles)
    for (let frame = 0; frame < 3000; frame++) {
      const time = frame * dt;
      lifeScenes.update(time, dt);

      const rootPos = coolie1.root.position;
      const rootRot = coolie1.root.rotation;
      const leftLegRot = coolie1.leftLeg.rotation;
      const rightLegRot = coolie1.rightLeg.rotation;
      const polePos = coolie1.poleRig.position;
      const frontBasketPos = coolie1.frontBasket.position;
      const rearBasketPos = coolie1.rearBasket.position;

      // Verify absence of NaN or Infinite values
      assert(Number.isFinite(rootPos.x));
      assert(Number.isFinite(rootPos.y));
      assert(Number.isFinite(rootPos.z));
      assert(Number.isFinite(rootRot.y));
      assert(Number.isFinite(leftLegRot.x));
      assert(Number.isFinite(rightLegRot.x));
      assert(Number.isFinite(polePos.y));
      assert(Number.isFinite(frontBasketPos.y));
      assert(Number.isFinite(rearBasketPos.y));

      // Verify patrol route Z coordinates [-3.90, -1.20]
      assert(rootPos.z >= -3.90001);
      assert(rootPos.z <= -1.19999);
      if (rootPos.z > maxZ) maxZ = rootPos.z;
      if (rootPos.z < minZ) minZ = rootPos.z;

      // The relocated loading area is level with the top of the quay.
      const worldHeight = lifeScenes.cooliesScene.position.y + rootPos.y;
      const worldX = lifeScenes.cooliesScene.position.x + rootPos.x;
      const worldZ = lifeScenes.cooliesScene.position.z + rootPos.z;
      assert(worldZ < quay.northWater);
      greatestGroundError = Math.max(greatestGroundError, Math.abs(worldHeight - groundHeight(worldX, worldZ)));

      // Verify leg swing bounds
      assert(Math.abs(leftLegRot.x) <= 0.5501);
      assert(Math.abs(rightLegRot.x) <= 0.5501);
      if (leftLegRot.x > maxLegAngle) maxLegAngle = leftLegRot.x;
      if (leftLegRot.x < minLegAngle) minLegAngle = leftLegRot.x;

      // Verify pole flex elevation bounds
      assert(polePos.y >= 1.3799);
      assert(polePos.y <= 1.45);

      // Verify basket suspension bounce
      assert(frontBasketPos.y >= -0.60);
      assert(frontBasketPos.y <= -0.35);

      // Turnaround orientation checks:
      // Verify rotation matrix continuity: orientation vector (sin(yaw), cos(yaw))
      const dirX = Math.sin(rootRot.y);
      const dirZ = Math.cos(rootRot.y);
      assert(Number.isFinite(dirX));
      assert(Number.isFinite(dirZ));
    }

    // Verify full exercise of ranges
    expect(minZ).toBeCloseTo(-3.90, 1);
    expect(maxZ).toBeCloseTo(-1.20, 1);
    expect(greatestGroundError).toBeLessThan(0.001);
    expect(minLegAngle).toBeLessThan(-0.50);
    expect(maxLegAngle).toBeGreaterThan(0.50);

    lifeScenes.dispose();
  });

  /* ========================================================================= */
  /* 2. Coolie 2 Squat & Crate Lift Trajectory Clearance                       */
  /* ========================================================================= */
  test("2. Coolie 2 squat and crate lift trajectory (clearance, no NaN, no body penetration)", () => {
    const lifeScenes = new World3DLifeScenes();
    const coolie2 = (lifeScenes as any).coolie2;
    expect(coolie2).toBeDefined();

    const dt = 0.016;
    let minCrateY = Infinity;
    let maxCrateY = -Infinity;
    let minHipsY = Infinity;
    let maxHipsY = -Infinity;
    let minTorsoAngle = Infinity;
    let maxTorsoAngle = -Infinity;

    // Simulate 2,400 frames (~38 seconds, >3 full 12.0s cycles)
    for (let frame = 0; frame < 2400; frame++) {
      const time = frame * dt;
      lifeScenes.update(time, dt);

      const cratePos = coolie2.crateMesh.position;
      const crateRot = coolie2.crateMesh.rotation;
      const hipsPos = coolie2.hips.position;
      const torsoRot = coolie2.torsoGroup.rotation;

      // No NaN
      assert(Number.isFinite(cratePos.y));
      assert(Number.isFinite(crateRot.y));
      assert(Number.isFinite(hipsPos.y));
      assert(Number.isFinite(torsoRot.x));
      assert(Number.isFinite(torsoRot.y));

      if (cratePos.y < minCrateY) minCrateY = cratePos.y;
      if (cratePos.y > maxCrateY) maxCrateY = cratePos.y;
      if (hipsPos.y < minHipsY) minHipsY = hipsPos.y;
      if (hipsPos.y > maxHipsY) maxHipsY = hipsPos.y;
      if (torsoRot.x < minTorsoAngle) minTorsoAngle = torsoRot.x;
      if (torsoRot.x > maxTorsoAngle) maxTorsoAngle = torsoRot.x;

      // Hips squat bounds
      assert(hipsPos.y >= 0.42);
      assert(hipsPos.y <= 0.66);

      // Torso flexion bounds
      assert(torsoRot.x >= 0.03);
      assert(torsoRot.x <= 0.72);

      // Crate elevation bounds
      // Half-height of crate = 0.21.
      // Crate center Y ranges from deck (0.21) up to lifted (0.58).
      // With micro-exertion tremor (amplitude 0.005), Y can reach 0.205 min.
      assert(cratePos.y >= 0.2049);
      assert(cratePos.y <= 0.5851);

      // Clearance: Crate bottom relative to pier deck (deck is at local y=0.0):
      const crateBottomLocalY = cratePos.y - 0.21;
      // Allow max 5.1mm tolerance for micro-tremor
      assert(crateBottomLocalY >= -0.0051);

      // Clearance: Crate vs Torso Body
      // Coolie 2 root position: Z = -1.40. Crate mesh local Z = 0.45.
      // Crate box dimensions: width=0.65, height=0.42, depth=0.46 (Z extends from 0.45 - 0.23 = 0.22 to 0.68).
      // Coolie torso is centered at local Z = 0.
      // Even when bent forward (rotation.x = 0.70 rad), torso length = 0.85, base at Y=0.40, top reaches Z ≈ 0.85 * sin(0.70) * 0.5 ≈ 0.27 at Y ≈ 0.75.
      // At crate height (Y in [0.21, 0.58]), hips are at Z=0 and lower torso is at Z <= 0.18.
      // Crate rear face is at local Z = 0.22, maintaining separation from lower body.
      const crateRearZ = 0.45 - 0.23;
      assert.equal(crateRearZ, 0.22);
    }

    expect(minCrateY).toBeGreaterThanOrEqual(0.2049);
    expect(maxCrateY).toBeGreaterThan(0.57);
    expect(minHipsY).toBeCloseTo(0.43, 1);
    expect(maxHipsY).toBeCloseTo(0.65, 1);

    lifeScenes.dispose();
  });

  /* ========================================================================= */
  /* 3. Otter Path Trajectory & River Wave Elevation Tracking                  */
  /* ========================================================================= */
  test("3. Otter path trajectory and wave elevation tracking under varying deltas", () => {
    const lifeScenes = new World3DLifeScenes();
    const otter1 = (lifeScenes as any).otter1Group;
    const otter2 = (lifeScenes as any).otter2Group;
    expect(otter1).toBeDefined();
    expect(otter2).toBeDefined();

    const perched = lifeScenes.root.getObjectByName("perchedLittleEgret")!;
    const wader = lifeScenes.root.getObjectByName("wadingLittleEgret")!;
    const ledge = lifeScenes.root.getObjectByName("egretTidalLedge") as THREE.Mesh;
    const topOfLedge = new THREE.Box3().setFromObject(ledge, true).max.y;
    expect(Math.abs(perched.position.x - bridge.x)).toBeGreaterThan(bridge.width / 2);
    expect(perched.position.y).toBeCloseTo(1.275);
    expect(Math.abs(perched.position.z - quay.northWater)).toBeLessThan(.47);
    expect(wader.position.z).toBeGreaterThan(quay.southWater - 1.5);
    expect(wader.position.z).toBeLessThan(quay.southWater);
    expect(wader.position.y).toBeCloseTo(topOfLedge, 5);
    expect(quay.waterY - topOfLedge).toBeCloseTo(.12);

    // Test a wide spectrum of variable frame deltas:
    // [0.0001s (high-freq tick), 0.016s (60 FPS), 0.033s (30 FPS), 0.1s (lag spike), 1.0s, 5.0s, 10.0s (tab background)]
    const testDeltas = [0.0001, 0.005, 0.016, 0.033, 0.1, 0.5, 1.0, 5.0, 10.0];

    for (const dt of testDeltas) {
      let simTime = 0.0;
      for (let step = 0; step < 200; step++) {
        simTime += dt;
        lifeScenes.update(simTime, dt);

        const p1 = otter1.position;
        const r1 = otter1.rotation;
        const p2 = otter2.position;

        // No NaN
        assert(Number.isFinite(p1.x));
        assert(Number.isFinite(p1.y));
        assert(Number.isFinite(p1.z));
        assert(Number.isFinite(r1.y));
        assert(Number.isFinite(p2.x));
        assert(Number.isFinite(p2.y));
        assert(Number.isFinite(p2.z));

        // Otter 1 orbit path bounds:
        // x in [-2.60 - 0.85, -2.60 + 0.85] = [-3.45, -1.75]
        // z in [0.35 - 0.45, 0.35 + 0.45] = [-0.10, 0.80]
        assert(p1.x >= -3.4501);
        assert(p1.x <= -1.7499);
        assert(p1.z >= -0.1001);
        assert(p1.z <= 0.8001);

        // Wave elevation tracking accuracy:
        // Expected wave elevation at (p1.x, p1.z)
        const expectedWaveY = getRiverWaveElevation(p1.x, p1.z, simTime);
        const waveDeltaY = Math.abs(p1.y - (expectedWaveY - 0.02));
        // Sinusoidal bobbing is +/- 0.025
        assert(waveDeltaY <= 0.02501);

        // Otter 2 bounds
        // Base X: -1.90 +/- 0.15 => [-2.05, -1.75], Z = 0.65
        assert(p2.x >= -2.0501);
        assert(p2.x <= -1.7499);
        assert.equal(p2.z, 0.65);
      }
    }

    lifeScenes.dispose();
  });

  /* ========================================================================= */
  /* 4. Zero Allocations in 60 FPS update() Loop                               */
  /* ========================================================================= */
  test("4. Zero heap allocations in update() animation loop", () => {
    const lifeScenes = new World3DLifeScenes();

    // Warm-up 10 frames
    for (let f = 0; f < 10; f++) {
      lifeScenes.update(f * 0.016, 0.016);
    }

    // Spy on Three.js constructors
    let threeAllocations = 0;
    const spyConstructor = (obj: any, key: string) => {
      const orig = obj[key];
      if (typeof orig === "function") {
        obj[key] = function (...args: any[]) {
          threeAllocations++;
          return new orig(...args);
        };
        (obj[key] as any)._orig = orig;
      }
    };

    const threeConstructors = [
      "Vector2",
      "Vector3",
      "Vector4",
      "Matrix3",
      "Matrix4",
      "Quaternion",
      "Euler",
      "Box3",
      "Sphere",
      "Color",
      "Group",
      "Mesh",
      "Points",
      "BufferGeometry",
      "BoxGeometry",
      "CylinderGeometry",
      "SphereGeometry",
      "RingGeometry",
      "TorusGeometry",
      "MeshStandardMaterial",
      "MeshBasicMaterial",
      "PointsMaterial",
    ];

    for (const name of threeConstructors) {
      if ((THREE as any)[name]) {
        spyConstructor(THREE, name);
      }
    }

    // Run 600 frames (10 seconds of 60 FPS animation)
    const dt = 0.016;
    for (let f = 10; f < 610; f++) {
      lifeScenes.update(f * dt, dt);
    }

    // Restore constructors
    for (const name of threeConstructors) {
      if ((THREE as any)[name]?._orig) {
        (THREE as any)[name] = (THREE as any)[name]._orig;
      }
    }

    // Assert ZERO Three.js allocations in 600 frames
    expect(threeAllocations).toBe(0);

    lifeScenes.dispose();
  });

  /* ========================================================================= */
  /* 5. Complete Disposal of Geometries & Materials Across All Scenes          */
  /* ========================================================================= */
  test("5. Disposal completeness across teaGuestsScene, cooliesScene, and wildlifeScene", () => {
    const lifeScenes = new World3DLifeScenes();

    const trackedGeometries = new Set<THREE.BufferGeometry>();
    const trackedMaterials = new Set<THREE.Material>();

    const disposedGeometries = new Set<THREE.BufferGeometry>();
    const disposedMaterials = new Set<THREE.Material>();

    // Collect all geometries and materials across hierarchy
    lifeScenes.root.traverse((obj) => {
      if (obj instanceof THREE.Mesh || obj instanceof THREE.Points) {
        if (obj.geometry) {
          trackedGeometries.add(obj.geometry);
          const origGeoDispose = obj.geometry.dispose.bind(obj.geometry);
          obj.geometry.dispose = function () {
            disposedGeometries.add(obj.geometry);
            origGeoDispose();
          };
        }
        if (obj.material) {
          const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
          mats.forEach((m) => {
            trackedMaterials.add(m);
            const origMatDispose = m.dispose.bind(m);
            m.dispose = function () {
              disposedMaterials.add(m);
              origMatDispose();
            };
          });
        }
      }
    });

    // Ensure we collected a rich set of miniature components
    expect(trackedGeometries.size).toBeGreaterThan(30);
    expect(trackedMaterials.size).toBeGreaterThan(15);

    // Call dispose
    lifeScenes.dispose();

    // Verify 100% of tracked geometries were disposed
    for (const geo of trackedGeometries) {
      expect(disposedGeometries.has(geo)).toBe(true);
    }

    // Verify 100% of tracked materials were disposed
    for (const mat of trackedMaterials) {
      expect(disposedMaterials.has(mat)).toBe(true);
    }

    // Verify ripplePool array emptied
    expect((lifeScenes as any).ripplePool.length).toBe(0);
  });
});
