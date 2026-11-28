import { lighterBerths } from "../src/game/three/world/lighterBerths";
import { floatLighter } from "../src/game/three/world/lighterBuoyancy";
import { HydrodynamicRiverSystem } from "../src/game/three/world/World3DHydrodynamics";
import { quay, riverCenterZ } from "../src/game/three/world/riverfrontLayout";
import { expect, test } from "@playwright/test";
import * as THREE from "three";
import { getRiverWaveElevation } from "../src/game/three/world/World3DEnvironment";

test.describe("Empirical Wave Dynamics & Buoyancy Stress Test", () => {
  test("1. Analytical River Wave Elevation: bounds, continuity, smoothness, and NaN absence", () => {
    // 1. Theoretical bounds:
    // y = 0.2 + sin(u * 0.35 + 2.2t) * 0.08 + cos(v * 0.5 + 1.8t) * 0.06 + sin((u + v) * 0.25 + 1.4t) * 0.04
    // Min theoretical: 0.2 - 0.08 - 0.06 - 0.04 = 0.02
    // Max theoretical: 0.2 + 0.08 + 0.06 + 0.04 = 0.38
    const MIN_THEORETICAL = 0.02;
    const MAX_THEORETICAL = 0.38;

    let minSampled = Infinity;
    let maxSampled = -Infinity;
    let sampleCount = 0;

    // A. Regular spatial and temporal grid sampling across t in [0, 1000], x in [-30, 30], z in [-2, 8]
    const timeMilestones = [0, 0.001, 0.1, 1.0, 5.0, 25.0, 100.0, 333.33, 500.0, 750.0, 999.0, 1000.0];
    const xCoords = [-30, -25, -20, -14, -10, -6, 0, 6, 12, 18, 24, 30];
    const zCoords = [-2, -1, 0, 1.2, 2.2, 2.5, 3.5, 5.0, 6.5, 8.0];

    for (const t of timeMilestones) {
      for (const x of xCoords) {
        for (const z of zCoords) {
          const elev = getRiverWaveElevation(x, z, t);
          sampleCount++;
          expect(Number.isFinite(elev)).toBe(true);
          expect(Number.isNaN(elev)).toBe(false);
          expect(elev).toBeGreaterThanOrEqual(MIN_THEORETICAL - 1e-9);
          expect(elev).toBeLessThanOrEqual(MAX_THEORETICAL + 1e-9);

          if (elev < minSampled) minSampled = elev;
          if (elev > maxSampled) maxSampled = elev;
        }
      }
    }

    // B. High-density pseudo-random Monte Carlo sampling (50,000 points)
    // Seeded-like LCG generator for deterministic empirical repeatability
    let rngState = 123456789;
    const nextRand = () => {
      rngState = (1103515245 * rngState + 12345) & 0x7fffffff;
      return rngState / 0x7fffffff;
    };

    for (let i = 0; i < 50000; i++) {
      const rx = -30 + nextRand() * 60; // [-30, 30]
      const rz = -2 + nextRand() * 10;  // [-2, 8]
      const rt = nextRand() * 1000;     // [0, 1000]

      const elev = getRiverWaveElevation(rx, rz, rt);
      sampleCount++;
      if (!Number.isFinite(elev) || Number.isNaN(elev) || elev < MIN_THEORETICAL - 1e-9 || elev > MAX_THEORETICAL + 1e-9) {
        throw new Error(`River wave elevation out of bounds at (${rx}, ${rz}, ${rt}): ${elev}`);
      }

      if (elev < minSampled) minSampled = elev;
      if (elev > maxSampled) maxSampled = elev;
    }
    expect(sampleCount).toBeGreaterThan(50000);

    // Ensure range is actually exercised
    expect(minSampled).toBeLessThan(0.08);
    expect(maxSampled).toBeGreaterThan(0.32);

    // C. Derivative Smoothness & Continuity Verification:
    // Compare finite differences with analytical partial derivatives
    // u = x + 4.0, v = riverCenterZ - z
    // dy/dx = 0.08 * 0.35 * cos(0.35u + 2.2t) + 0.04 * 0.25 * cos(0.25(u+v) + 1.4t)
    // dy/dz = 0.06 * 0.5 * sin(0.5v + 1.8t) - 0.04 * 0.25 * cos(0.25(u+v) + 1.4t)
    // dy/dt = 0.08 * 2.2 * cos(...) - 0.06 * 1.8 * sin(...) + 0.04 * 1.4 * cos(...)
    const h = 1e-5;
    for (let i = 0; i < 1000; i++) {
      const x = -30 + nextRand() * 60;
      const z = -2 + nextRand() * 10;
      const t = nextRand() * 1000;

      const u = x + 4.0;
      const v = riverCenterZ - z;

      // Analytical derivatives
      const expectedDx =
        0.08 * 0.35 * Math.cos(u * 0.35 + t * 2.2) +
        0.04 * 0.25 * Math.cos((u + v) * 0.25 + t * 1.4);

      const expectedDz =
        0.06 * 0.5 * Math.sin(v * 0.5 + t * 1.8) -
        0.04 * 0.25 * Math.cos((u + v) * 0.25 + t * 1.4);

      const expectedDt =
        0.08 * 2.2 * Math.cos(u * 0.35 + t * 2.2) -
        0.06 * 1.8 * Math.sin(v * 0.5 + t * 1.8) +
        0.04 * 1.4 * Math.cos((u + v) * 0.25 + t * 1.4);

      // Numerical finite differences
      const numDx = (getRiverWaveElevation(x + h, z, t) - getRiverWaveElevation(x - h, z, t)) / (2 * h);
      const numDz = (getRiverWaveElevation(x, z + h, t) - getRiverWaveElevation(x, z - h, t)) / (2 * h);
      const numDt = (getRiverWaveElevation(x, z, t + h) - getRiverWaveElevation(x, z, t - h)) / (2 * h);

      expect(Math.abs(numDx - expectedDx)).toBeLessThan(1e-4);
      expect(Math.abs(numDz - expectedDz)).toBeLessThan(1e-4);
      expect(Math.abs(numDt - expectedDt)).toBeLessThan(1e-4);

      // Lipschitz bounds
      expect(Math.abs(numDx)).toBeLessThanOrEqual(0.08 * 0.35 + 0.04 * 0.25 + 1e-5); // <= 0.038
      expect(Math.abs(numDz)).toBeLessThanOrEqual(0.06 * 0.5 + 0.04 * 0.25 + 1e-5);  // <= 0.040
      expect(Math.abs(numDt)).toBeLessThanOrEqual(0.08 * 2.2 + 0.06 * 1.8 + 0.04 * 1.4 + 1e-5); // <= 0.340
    }
  });

  test("2. Moored hulls remain immersed and stable across variable frame intervals", () => {
    const water = new HydrodynamicRiverSystem(), scratch = new THREE.Vector3();
    const vessels = [...lighterBerths,
      { ...lighterBerths[0], x: 0, z: riverCenterZ, yaw: Math.PI / 4 },
      { ...lighterBerths[1], x: quay.centerX - quay.width / 2, z: quay.northWater }];
    const regimes = [
      [0.001], [1 / 60], [0.05], [0.2], [0.001, 0.2], [0.016, 1.5],
      Array.from({ length: 47 }, (_, i) => 0.001 + ((i * 9301 + 49297) % 233280) / 233280 * 0.199)
    ];
    for (const vessel of vessels) for (const intervals of regimes) {
      const hull = new THREE.Group();
      hull.position.y = water.baseElevation;
      let t = 0, maxHeave = 0, maxPitch = 0, maxRoll = 0;
      for (let step = 0; step < 3000; step++) {
        const dt = intervals[step % intervals.length];
        t += dt;
        floatLighter(hull, vessel, water, t, dt, scratch);
        maxHeave = Math.max(maxHeave, Math.abs(hull.position.y - water.baseElevation));
        maxPitch = Math.max(maxPitch, Math.abs(hull.rotation.x));
        maxRoll = Math.max(maxRoll, Math.abs(hull.rotation.z));
      }
      expect(maxHeave).toBeLessThan(0.15);
      expect(maxPitch).toBeLessThan(Math.atan2(0.30, 0.78 * vessel.length));
      expect(maxRoll).toBeLessThan(Math.atan2(0.30, 0.78 * vessel.beam));
      expect(hull.position.y - vessel.draft).toBeGreaterThan(quay.bedY);
      expect(hull.position.y - vessel.draft).toBeLessThan(water.baseElevation);
    }
  });

  test("3. A displaced hull recovers its load waterline and upright attitude", () => {
    const water = new HydrodynamicRiverSystem(), scratch = new THREE.Vector3();
    for (const vessel of lighterBerths) {
      const hull = new THREE.Group();
      hull.position.y = 5;
      hull.rotation.set(1.5, vessel.yaw, 1.5, "YXZ");
      for (let i = 1; i <= 180; i++) floatLighter(hull, vessel, water, i / 60, 1 / 60, scratch);
      expect(Math.abs(hull.position.y - water.baseElevation)).toBeLessThan(0.10);
      expect(Math.abs(hull.rotation.x)).toBeLessThan(0.03);
      expect(Math.abs(hull.rotation.z)).toBeLessThan(0.09);
    }
  });
});
