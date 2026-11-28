import { lighterBerths, lighterWakeOrigin } from "../src/game/three/world/lighterBerths";
import { quay, bridge, portalHalfSpacing, riverCenterZ, stepsEnd } from "../src/game/three/world/riverfrontLayout";
import { expect, test } from "@playwright/test";
import * as THREE from "three";
import {
  HydrodynamicRiverSystem,
  WaterSurfaceSample
} from "../src/game/three/world/World3DHydrodynamics";

test.describe("Challenger 2 Empirical Stress Test: Hydrodynamic Guarantees & Boundaries", () => {
  /* ========================================================================= */
  /* 1. Memory Allocation Stress Check Across 10,000 Simulation Ticks          */
  /* ========================================================================= */
  test("C2-1. Zero Three.js heap allocations and stable V8 heap across 10,000 simulation ticks", () => {
    const hydro = new HydrodynamicRiverSystem();
    const dt = 1.0 / 60.0; // 60 FPS tick interval

    // Pre-allocated scratch objects for sampling
    const scratchDisp = new THREE.Vector3();
    const scratchNormal = new THREE.Vector3();
    const scratchColor = new THREE.Color();
    const scratchSample: WaterSurfaceSample = {
      x: 0,
      y: 0,
      z: 0,
      normalX: 0,
      normalY: 1,
      normalZ: 0,
      foam: 0,
      currentVx: 0,
      depth: 0.65
    };

    // Warm-up phase (100 ticks) to stabilize JIT optimization
    for (let f = 0; f < 100; f++) {
      const t = f * dt;
      hydro.update(t, dt);
      hydro.computeDisplacement(0.0, 2.5, t, scratchDisp);
      hydro.computeSurfaceNormal(0.0, 2.5, t, scratchNormal);
      hydro.computeDepthColor(0.65, scratchColor);
      hydro.computeFoam(0.0, 2.5, t);
      hydro.sampleSurface(0.0, 2.5, t, scratchSample);
    }

    // Instrument Three.js object constructors
    let threeAllocations = 0;
    const trackedConstructors = [
      "Vector2",
      "Vector3",
      "Vector4",
      "Matrix3",
      "Matrix4",
      "Quaternion",
      "Euler",
      "Color",
      "Box3",
      "Sphere",
      "Group",
      "Mesh",
      "BufferGeometry"
    ];

    const originals: Record<string, any> = {};
    for (const name of trackedConstructors) {
      const orig = (THREE as any)[name];
      if (typeof orig === "function") {
        originals[name] = orig;
        (THREE as any)[name] = function (...args: any[]) {
          threeAllocations++;
          return new orig(...args);
        };
        (THREE as any)[name]._orig = orig;
      }
    }

    // Spatial test points covering key hydrodynamic regions:
    // 1. Fairway center
    // 2. Upstream pier stagnation
    // 3. Downstream pier vortex shedding
    // 4. Bumboat Kelvin wake cusp
    // 5. Shoreline damping zone (North wall)
    // 6. Shoreline damping zone (South wall)
    // 7. Water steps damping zone
    // 8. Riverbed shallow margin
    const wake = lighterWakeOrigin(lighterBerths[0]);
    const pierX = bridge.x - portalHalfSpacing, pierZ = quay.northWater + 0.75;
    const testPoints = [
      { x: 0, z: riverCenterZ }, { x: pierX - 0.2, z: pierZ }, { x: pierX + 2, z: pierZ },
      { x: wake.x + 8, z: wake.z + 8 * 0.353553 }, { x: -10, z: quay.northWater },
      { x: 10, z: quay.southWater - 0.15 }, { x: quay.stepsX, z: stepsEnd }, { x: -20, z: 0 }
    ];

    const totalTicks = 10000;
    const initialHeapUsed = process.memoryUsage().heapUsed;
    let heapAt1000 = initialHeapUsed;
    let heapAt10000 = initialHeapUsed;

    try {
      for (let tick = 1; tick <= totalTicks; tick++) {
        const time = tick * dt;
        hydro.update(time, dt);

        for (let p = 0; p < testPoints.length; p++) {
          const pt = testPoints[p];
          hydro.computeDisplacement(pt.x, pt.z, time, scratchDisp);
          hydro.computeSurfaceNormal(pt.x, pt.z, time, scratchNormal);
          hydro.computeDepthColor(0.65, scratchColor);
          hydro.computeFoam(pt.x, pt.z, time);
          hydro.sampleSurface(pt.x, pt.z, time, scratchSample);
          hydro.computeVelocity(pt.x, pt.z);
          hydro.getCausticIntensity(pt.x, pt.z, time);
        }

        if (tick === 1000) {
          heapAt1000 = process.memoryUsage().heapUsed;
        } else if (tick === 10000) {
          heapAt10000 = process.memoryUsage().heapUsed;
        }
      }
    } finally {
      // Restore Three.js constructors
      for (const name of trackedConstructors) {
        if (originals[name]) {
          (THREE as any)[name] = originals[name];
        }
      }
    }

    // 1. Strict zero Three.js heap allocations across 10,000 ticks
    expect(threeAllocations).toBe(0);

    // 2. V8 heap stability: heap does not run away unbounded (under 30 MB growth in worker)
    const netGrowth = Math.max(0, heapAt10000 - heapAt1000);
    expect(netGrowth).toBeLessThan(30 * 1024 * 1024);
  });

  /* ========================================================================= */
  /* 2. Shoreline Damping & Retaining Wall Boundary Zero-Amplitude Check       */
  /* ========================================================================= */
  test("C2-2. Shoreline damping reaches zero on both retaining walls and water steps", () => {
    const hydro = new HydrodynamicRiverSystem();
    const disp = new THREE.Vector3(), norm = new THREE.Vector3();
    const times = [0, 0.05, 0.5, 1.25, 5, 15, 60, 150, 500, 1000];
    const xs = Array.from({ length: 53 }, (_, i) => quay.centerX - quay.width / 2 + i * quay.width / 52);
    const zs = [quay.northWater, quay.southWater, quay.northWater - 0.01, quay.southWater + 0.01,
      quay.northWater - 5, quay.southWater + 5];
    for (const x of xs) for (const z of zs) for (const t of times) {
      hydro.computeDisplacement(x, z, t, disp);
      hydro.computeSurfaceNormal(x, z, t, norm);
      expect(hydro.getShorelineDamping(x, z)).toBe(0);
      expect(disp.lengthSq()).toBe(0);
      expect(norm.y).toBe(1);
    }
    // The two lateral ends of the water mesh must join the cutaway without motion.
    for (const x of [quay.centerX - quay.width / 2, quay.centerX + quay.width / 2]) {
      for (const z of [quay.northWater, riverCenterZ, quay.southWater]) for (const t of times) {
        hydro.computeDisplacement(x, z, t, disp);
        hydro.computeSurfaceNormal(x, z, t, norm);
        expect(disp.lengthSq()).toBe(0);
        expect(norm.y).toBe(1);
      }
    }
    for (const [edge, inward] of [[quay.northWater, 1], [quay.southWater, -1]]) {
      let prior = 0;
      for (let s = 0; s <= 17; s++) {
        const d = hydro.getShorelineDamping(0, edge + inward * s * 0.05);
        expect(d).toBeGreaterThanOrEqual(prior);
        expect(d).toBeLessThanOrEqual(1);
        prior = d;
      }
      expect(prior).toBeCloseTo(1, 4);
    }
    for (let x = quay.stepsX - 1.5; x < quay.stepsX + 1.6; x += 0.4) {
      expect(hydro.getShorelineDamping(x, stepsEnd)).toBe(0);
      expect(hydro.getShorelineDamping(x, stepsEnd + 0.425)).toBeCloseTo(0.5, 4);
      hydro.computeDisplacement(x, stepsEnd, 1, disp);
      expect(Math.abs(disp.y)).toBe(0);
    }

    // F. Geometry clearance verification (no clipping above retaining wall / promenade)
    // Wall top elevation is Y = 1.0; curb top is Y = 1.275
    // Water base elevation is Y = 0.20
    let maxGlobalElevation = -Infinity;
    for (const x of xs) {
      for (let z = quay.northWater; z <= quay.southWater; z += 0.5) {
        for (const t of [0, 1.0, 5.0, 10.0]) {
          hydro.computeDisplacement(x, z, t, disp);
          const surfaceY = hydro.baseElevation + disp.y;
          if (surfaceY > maxGlobalElevation) {
            maxGlobalElevation = surfaceY;
          }
        }
      }
    }

    // Maximum water elevation must remain well below quay ground (Y = 1.0)
    // Clearance buffer >= 0.65m
    expect(maxGlobalElevation).toBeLessThan(0.35);
    const wallClearance = 1.0 - maxGlobalElevation;
    expect(wallClearance).toBeGreaterThan(0.65);
  });

  /* ========================================================================= */
  /* 3. Kelvin Wake Interference Boundaries Around Bumboats                   */
  /* ========================================================================= */
  test("C2-3. Kelvin wake interference boundaries around bumboats: upstream cutoff, wedge angle, cusp caustic", () => {
    const hydro = new HydrodynamicRiverSystem();
    const tanKelvin = 0.353553; // tan(arcsin(1/3))

    const origins = lighterBerths.map(lighterWakeOrigin);
    const origin = origins[0];
    const first = Math.min(...origins.map(p => p.x)), last = Math.max(...origins.map(p => p.x));
    const times = [0.0, 0.5, 1.0, 2.0, 3.5];

    // A. Upstream boundary condition: for all x <= boat.x (prior to any vessel wake source)
    for (const x of [first - 10, first - 1, first]) {
      for (let z = quay.northWater; z <= quay.southWater; z += 1) {
        for (const t of times) {
          const wake = hydro.getKelvinWakeDisplacement(x, z, t);
          expect(wake).toBe(0.0);
        }
      }
    }

    // B. Universal Kelvin wedge envelope boundary:
    const dxBoat1 = [1.0, 2.5, 4.0, 6.0];
    for (const dx of dxBoat1) {
      const x = origin.x + dx;
      const wedgeHalfWidth = dx * tanKelvin + lighterBerths[0].beam / 2;
      const outerBoundary = wedgeHalfWidth + 0.6;

      // Points outside envelope: wake must be strictly 0
      const outsideOffsets = [outerBoundary + 0.1, outerBoundary + 1.0, outerBoundary + 2.5];
      for (const offset of outsideOffsets) {
        for (const t of times) {
          const wakeNorth = hydro.getKelvinWakeDisplacement(x, origin.z - offset, t);
          const wakeSouth = hydro.getKelvinWakeDisplacement(x, origin.z + offset, t);
          expect(wakeNorth).toBe(0.0);
          expect(wakeSouth).toBe(0.0);
        }
      }

      // C. Constructive interference at the caustic cusp line:
      // The cusp line is at |dzRel| = dx * tanKelvin.
      // Compare amplitude at cusp line vs near-boundary point.
      const zCusp = origin.z + dx * tanKelvin;
      const zNearBoundary = origin.z + outerBoundary - 0.05;

      let maxCuspAmp = 0;
      let maxBoundaryAmp = 0;
      for (let t = 0; t < 4.0; t += 0.1) {
        const cuspVal = Math.abs(hydro.getKelvinWakeDisplacement(x, zCusp, t));
        const boundVal = Math.abs(hydro.getKelvinWakeDisplacement(x, zNearBoundary, t));
        if (cuspVal > maxCuspAmp) maxCuspAmp = cuspVal;
        if (boundVal > maxBoundaryAmp) maxBoundaryAmp = boundVal;
      }

      expect(maxCuspAmp).toBeGreaterThan(0.005);
      expect(maxCuspAmp).toBeGreaterThan(maxBoundaryAmp);
    }

    // All wakes decay within 18 metres of their own downstream ends.
    const farDownstreamXs = [last + 18.01, last + 22, last + 30];
    for (const x of farDownstreamXs) {
      for (let z = quay.northWater; z <= quay.southWater; z += 1) {
        for (const t of times) {
          const wake = hydro.getKelvinWakeDisplacement(x, z, t);
          expect(wake).toBe(0.0);
        }
      }
    }

    // Sample the area downstream of the north wharf.
    // Ensure linear superposition is stable and finite with no resonance or NaN
    const overlapXs = [1, 2, 4, 8, 12].map(dx => origin.x + dx);
    for (const x of overlapXs) {
      for (let z = 0.0; z <= 5.0; z += 0.5) {
        for (const t of times) {
          const wake = hydro.getKelvinWakeDisplacement(x, z, t);
          expect(Number.isFinite(wake)).toBe(true);
          expect(Number.isNaN(wake)).toBe(false);
          // Combined wakes must remain within realistic physical bounds (< 0.08m)
          expect(Math.abs(wake)).toBeLessThan(0.08);
        }
      }
    }
  });

  /* ========================================================================= */
  /* 4. Empirical Exploration: Kelvin Wake Cusp vs Dynamic Foam Alignment      */
  /* ========================================================================= */
  test("C2-4. Current-induced wake displacement and foam share the same cusp", () => {
    const hydro = new HydrodynamicRiverSystem();
    for (const berth of lighterBerths) {
      const src = lighterWakeOrigin(berth);
      const x = src.x + 8;
      const z = src.z + (berth.bank === "north" ? 1 : -1) * 8 / Math.sqrt(8);
      const foam = hydro.computeFoam(x, z, 1);
      expect(foam).toBeGreaterThan(hydro.computeFoam(x, z + 0.65, 1));
      expect(foam).toBeLessThanOrEqual(1);
      expect(Math.abs(hydro.getKelvinWakeDisplacement(x, z, 1))).toBeGreaterThan(0.001);
    }
  });
});
