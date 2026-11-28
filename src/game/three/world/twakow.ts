import * as THREE from "three";
import { getSurfaceFinish } from "../surfaceFinish";
import { batchArchitecture } from "./batchArchitecture";
import type { LighterBerth } from "./lighterBerths";
import { getCargoCrateTexture, getSpiceSackTexture, getTwakowHullTexture, getWoodPlankTexture, getWovenBambooTexture } from "./World3DTextures";

// Each station gives distance along the vessel, sheer half-breadth, rise of the
// sheer above midships and rise of the bottom towards the raked ends (metres).
const stations = [
  [0, 0.42, 0.50, 0.63], [0.045, 0.60, 0.35, 0.37], [0.12, 0.78, 0.21, 0.17],
  [0.24, 0.93, 0.08, 0.04], [0.39, 0.99, 0.015, 0.00], [0.53, 1, 0, 0],
  [0.67, 0.97, 0.045, 0.02], [0.79, 0.86, 0.16, 0.10], [0.89, 0.64, 0.35, 0.25],
  [0.96, 0.31, 0.62, 0.55], [1, 0.035, 0.84, 0.89]
];
const crossSection = [[0, 0.02], [0.12, 0.49], [0.29, 0.74], [0.57, 0.88], [0.8, 0.96], [1, 1]];

function interpolate(table: number[][], at: number, channel: number) {
  let i = 1;
  while (i < table.length - 1 && table[i][0] < at) i++;
  const a = table[i - 1], b = table[i];
  return THREE.MathUtils.lerp(a[channel], b[channel], THREE.MathUtils.clamp((at - a[0]) / (b[0] - a[0]), 0, 1));
}

export function createTwakow(b: LighterBerth) {
  const boat = new THREE.Group();
  boat.name = b.name;
  const mat = (color: number, settings: THREE.MeshStandardMaterialParameters = {}) =>
    new THREE.MeshStandardMaterial({ color, roughness: 0.84, ...settings });
  const plank = mat(0xf5d3a1, { map: getWoodPlankTexture(), side: THREE.DoubleSide });
  const rail = mat(0x694735), coaming = mat(0x815937), iron = mat(0x343936, { metalness: 0.38 });
  const rope = mat(0x97825b), pole = mat(0xb09359), tar = mat(0x343431);
  const linen = getSurfaceFinish("linen");
  const canvas = mat(b.canvas, { side: THREE.DoubleSide, bumpMap: linen, bumpScale: 0.012 });
  const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
  const longitudinal = (t: number) => (t - 0.5) * b.length;
  const sheer = (t: number) => b.freeboard + interpolate(stations, t, 2);
  const breadth = (t: number) => b.beam * 0.5 * interpolate(stations, t, 1);
  const shell = (t: number, h: number, side: number, outset = 0) => {
    const bottom = -b.draft + interpolate(stations, t, 3);
    return V(side * (breadth(t) * interpolate(crossSection, h, 1) + outset),
      THREE.MathUtils.lerp(bottom, sheer(t), h), longitudinal(t));
  };
  function place(g: THREE.BufferGeometry, m: THREE.Material, x = 0, y = 0, z = 0) {
    const o = new THREE.Mesh(g, m);
    o.position.set(x, y, z);
    o.castShadow = o.receiveShadow = true;
    boat.add(o);
    return o;
  }
  const box = (x: number, y: number, z: number, w: number, h: number, d: number, m: THREE.Material) =>
    place(new THREE.BoxGeometry(w, h, d), m, x, y, z);
  function rod(a: THREE.Vector3, end: THREE.Vector3, radius: number, m: THREE.Material) {
    const d = end.clone().sub(a);
    const o = place(new THREE.CylinderGeometry(radius, radius, d.length(), 8), m);
    o.position.copy(a).lerp(end, 0.5);
    o.quaternion.setFromUnitVectors(V(0, 1, 0), d.normalize());
  }
  function sweep(points: THREE.Vector3[], radius: number, m: THREE.Material) {
    const path = new THREE.CatmullRomCurve3(points);
    return place(new THREE.TubeGeometry(path, Math.max(8, points.length * 2), radius, 6), m);
  }
  // Grid UVs in metres keep boards, cloth and grain their own size on each hull.
  function sheet(n: number, k: number, point: (u: number, v: number) => THREE.Vector3,
    m: THREE.Material, uv: (p: THREE.Vector3, u: number, v: number) => number[] = (_, u, v) => [u, v]) {
    const pos: number[] = [], tex: number[] = [], idx: number[] = [];
    for (let j = 0; j <= k; j++) for (let i = 0; i <= n; i++) {
      const u = i / n, v = j / k;
      const p = point(u, v);
      pos.push(p.x, p.y, p.z);
      tex.push(...uv(p, u, v));
      if (i < n && j < k) {
        const a = j * (n + 1) + i;
        idx.push(a, a + 1, a + n + 1, a + 1, a + n + 2, a + n + 1);
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setIndex(idx);
    geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute("uv", new THREE.Float32BufferAttribute(tex, 2));
    geo.computeVertexNormals();
    return place(geo, m);
  }

  // The hull has separate strakes with slightly proud seams and a rounded bilge.
  const hullMap = getTwakowHullTexture();
  const hullColors = [0x8d918d, 0x98a79c, 0xa6b2a9, 0xbabdb2, 0xc6c6b4, 0xd3cabc, 0xd6ceba, 0xe0d4bd];
  const strakes = hullColors.map(c => mat(c, { map: hullMap, side: THREE.DoubleSide }));
  const bowPaint = mat(b.bowPaint, { side: THREE.DoubleSide });
  const palePaint = mat(0xd7c29e, { side: THREE.DoubleSide });
  const eyeBlack = mat(0x272822, { side: THREE.DoubleSide });
  for (const side of [-1, 1]) {
    for (let i = 0; i < strakes.length; i++) {
      sheet(38, 2, (u, v) => shell(u, (i + v) / strakes.length, side, 0.01 * (1 - v)), strakes[i],
        (p, _, v) => [p.z / 3.7 + i * 0.55, (2 + (i % 4) + 0.96 * v) / 8]);
    }
    // Painted cheeks follow the taper in two dimensions, including the eyes.
    sheet(12, 4, (u, v) => shell(0.812 + u * 0.185, 0.64 + v * 0.34, side, 0.021), bowPaint);
    sheet(12, 1, (u, v) => shell(0.812 + u * 0.185, 0.655 + v * 0.035, side, 0.027), palePaint);
    for (const [width, height, lift, paint] of [
      [0.038, 0.112, 0.037, palePaint], [0.016, 0.083, 0.050, eyeBlack]
    ] as const) {
      sheet(12, 2, (u, v) => {
        const t = 0.918 + (u - 0.5) * width * 2;
        const h = 0.833 + (v * 2 - 1) * height * Math.sin(u * Math.PI);
        return shell(t, h, side, lift);
      }, paint);
    }
    sweep(stations.map(([t]) => shell(t, 1, side)), 0.068, rail);
    sweep(stations.map(([t]) => shell(t, 0.63, side, 0.032)), 0.045, tar);
  }
  for (const t of [0, 1]) {
    sheet(1, 8, (u, v) => shell(t, v, 2 * u - 1), strakes[5]);
  }
  sheet(38, 1, (u, v) => shell(u, 0, v * 2 - 1), strakes[0]);
  const inner = b.beam * 0.31;
  const deckUV = (p: THREE.Vector3) => [p.x / 1.45, p.z / 3.8];
  const deckBetween = (start: number, end: number) =>
    sheet(24, 2, (u, v) => {
      const t = THREE.MathUtils.lerp(start, end, u);
      return V((v * 2 - 1) * breadth(t), sheer(t) - 0.047 + 0.02 * Math.sin(Math.PI * v), longitudinal(t));
    }, plank, deckUV);
  const aft = 0.30, fore = 0.785;
  deckBetween(0, aft);
  deckBetween(fore, 1);
  const holdA = longitudinal(aft), holdB = longitudinal(fore), holdL = holdB - holdA;
  const coamingY = b.freeboard + 0.11;
  for (const side of [-1, 1]) {
    sheet(24, 1, (u, v) => {
      const t = THREE.MathUtils.lerp(aft, fore, u);
      return V(side * THREE.MathUtils.lerp(inner, breadth(t), v), sheer(t) - 0.045, longitudinal(t));
    }, plank, deckUV);
    box(side * inner, coamingY - 0.20, (holdA + holdB) / 2, 0.105, 0.65, holdL, coaming);
    box(side * inner, coamingY + 0.13, (holdA + holdB) / 2, 0.145, 0.065, holdL + 0.12, rail);
  }
  for (const z of [holdA, holdB]) box(0, coamingY - 0.14, z, inner * 2 + 0.11, 0.54, 0.12, coaming);
  const floor = 0.18;
  box(0, floor - 0.055, (holdA + holdB) / 2, inner * 2, 0.11, holdL, plank);
  for (let z = holdA + 0.34; z < holdB; z += 0.68) {
    for (const side of [-1, 1]) box(side * (inner - 0.093), (floor + coamingY) / 2, z, 0.09, coamingY - floor, 0.10, rail);
  }
  const boards = Math.ceil(holdL / 0.30);
  const boarded = Math.round(boards * (b.cargo === "covered" ? 0.88 : b.cargo === "chests" ? 0.42 : 0.17));
  for (let i = 0; i < boarded; i++) {
    const z = holdA + holdL * (i + 0.5) / boards;
    box(0, coamingY + 0.10, z, inner * 2 - 0.04, 0.075, holdL / boards - 0.013, plank);
  }
  const openStart = holdA + boarded * holdL / boards;
  if (b.cargo === "sacks") {
    const bagPrint = getSpiceSackTexture("RANGOON · RICE", "新米 · 一等");
    const jute = mat(0xf5e6c8, { map: bagPrint, bumpMap: linen, bumpScale: 0.021 });
    const juteLight = mat(0xfff4de, { map: bagPrint, bumpMap: linen, bumpScale: 0.021 });
    const bag = new THREE.SphereGeometry(1, 22, 12);
    const pos = bag.getAttribute("position"), bagUV = bag.getAttribute("uv");
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
      const sx = Math.sign(x) * Math.pow(Math.abs(x), 0.54);
      const sz = Math.sign(z) * Math.pow(Math.abs(z), 0.56) * (1 - 0.15 * x * x);
      const pleat = Math.cos(12 * z + 3 * y) * (x ** 4) * 0.12;
      const sy = Math.sign(y) * Math.pow(Math.abs(y), 0.60) * (1 - 0.35 * x * x) + pleat;
      pos.setXYZ(i, sx, sy, sz);
      bagUV.setXY(i, (sx + 1) * 0.5, (sz + 1) * 0.5);
    }
    bag.computeVertexNormals();
    const rows = Math.min(7, Math.floor((holdB - openStart - 0.3) / 0.69));
    const cols = Math.floor((inner * 2 - 0.12) / 0.84);
    for (let layer = 0; layer < 3; layer++) {
      for (let row = 0; row < rows - layer; row++) for (let col = 0; col < cols - (layer === 2 ? 1 : 0); col++) {
        const x = (col - (cols - 1) / 2) * 0.82 + (layer === 2 ? 0.38 : 0) + 0.035 * Math.sin(row + col * 8);
        const z = openStart + 0.55 + (row + layer * 0.39) * 0.69;
        const y = floor + 0.19 + layer * 0.325;
        const o = place(bag, (row + col) % 3 ? jute : juteLight, x, y, z);
        o.scale.set(0.43, 0.205, 0.345);
        o.rotation.y = 0.18 * Math.sin(row * 7 + col * 9 + layer) + (row % 2 === 1 ? Math.PI : 0);
        // The pinched mouth is hemmed shut across one end of each filled sack.
        const side = row % 2 === 1 ? -1 : 1;
        sweep([V(x + side * 0.34, y + 0.005, z - 0.18), V(x + side * 0.418, y + 0.021, z),
          V(x + side * 0.34, y + 0.005, z + 0.18)], 0.016, rope);
      }
    }
  } else if (b.cargo === "chests") {
    const tea = mat(0xe4d4b3, { map: getCargoCrateTexture("tea") });
    for (let z = openStart + 0.50; z < holdB - 0.36; z += 0.86) {
      for (let col = -1; col <= 1; col++) {
        const x = col * 0.71;
        box(x, floor + 0.30, z, 0.65, 0.60, 0.72, tea);
        if (col <= 0 && z < holdB - 1.05) box(x + 0.02, floor + 0.90, z + 0.015, 0.65, 0.60, 0.72, tea);
      }
    }
  } else {
    const coverLength = holdL * boarded / boards;
    const cover = mat(0x67756c, { bumpMap: linen, bumpScale: 0.018, side: THREE.DoubleSide });
    const tarpY = (v: number) => coamingY + 0.15 + 0.23 * (1 - Math.pow(v * 2 - 1, 2));
    sheet(20, 10, (u, v) => V(inner * 2 * (v - 0.5), tarpY(v) + 0.021 * Math.sin(16 * u + 5 * v), holdA + u * coverLength), cover);
    for (let z = holdA + 0.42; z < openStart - 0.10; z += 1.15) {
      sweep([V(-inner, tarpY(0) - 0.04, z), V(-inner * 0.6, tarpY(0.2) + 0.026, z),
        V(0, tarpY(0.5) + 0.026, z), V(inner * 0.6, tarpY(0.8) + 0.026, z), V(inner, tarpY(1) - 0.04, z)], 0.016, rope);
    }
  }

  // Stern shelter: the working clearance is dimensioned against a standing adult.
  // The cloth sags between bent frames, leaving both sides open for the helmsman.
  const start = longitudinal(0.075), end = longitudinal(0.29), halfRoof = b.beam * 0.29;
  const roof = (u: number, v: number) => {
    const across = 2 * v - 1;
    return V(across * halfRoof, b.freeboard + 1.62 + 0.43 * (1 - across * across) -
      0.065 * Math.sin(3 * Math.PI * u) ** 2, THREE.MathUtils.lerp(start, end, u));
  };
  sheet(24, 16, roof, canvas);
  for (let i = 0; i <= 3; i++) {
    const u = i / 3, z = THREE.MathUtils.lerp(start, end, u);
    const points = Array.from({ length: 11 }, (_, k) => roof(u, k / 10).add(V(0, -0.032, 0)));
    sweep(points, 0.026, pole);
    for (const side of [-1, 1]) {
      const t = THREE.MathUtils.lerp(0.075, 0.29, u);
      rod(V(side * halfRoof * 0.91, sheer(t) - 0.03, z), roof(u, (side + 1) / 2), 0.034, pole);
    }
  }
  for (const side of [-1, 1]) {
    const v = (side + 1) / 2;
    sheet(24, 1, (u, down) => roof(u, v).add(V(0.014 * side, -down * 0.16, 0)), canvas);
  }
  const screen = mat(0xbfaa86, { map: getWovenBambooTexture(), side: THREE.DoubleSide });
  box(0, b.freeboard + 0.83, start, halfRoof * 1.68, 1.12, 0.055, screen);
  box(0, b.freeboard + 0.50, start + 0.28, halfRoof * 1.60, 0.10, 0.40, rail);
  rod(V(0, sheer(0) + 0.03, longitudinal(0)), V(0.30, b.freeboard + 0.70, start + 0.9), 0.051, rail);
  const stern = longitudinal(0);
  const rudder = box(0, (sheer(0) - b.draft) / 2 - 0.12, stern - 0.13, 0.12, (sheer(0) + b.draft) * 0.81, 0.34, rail);
  rudder.rotation.x = -0.09;
  for (const y of [sheer(0) - 0.28, 0.16]) box(0, y, stern - 0.06, 0.24, 0.055, 0.27, iron);
  const coilX = breadth(0.82) * 0.51, coilZ = longitudinal(0.824);
  const coilPoints = Array.from({ length: 115 }, (_, k) => {
    const phase = k * 0.23, rad = 0.105 + 0.00142 * k;
    return V(coilX + rad * Math.cos(phase), sheer(0.824) + 0.015 + k * 0.00025, coilZ + rad * Math.sin(phase));
  });
  sweep(coilPoints, 0.021, rope);
  // A punt pole rests in timber chocks along the offside gunwale.
  const quaySide = (b.bank === "north" ? 1 : -1) * Math.sign(Math.sin(b.yaw));
  for (const t of [0.41, 0.70]) box(-quaySide * (breadth(t) - 0.24), sheer(t) + 0.04, longitudinal(t), 0.21, 0.15, 0.15, coaming);
  rod(V(-quaySide * (breadth(0.41) - 0.24), sheer(0.41) + 0.145, longitudinal(0.32)),
    V(-quaySide * (breadth(0.70) - 0.24), sheer(0.70) + 0.145, longitudinal(0.79)), 0.032, pole);

  const bitts: THREE.Vector3[] = [];
  for (const t of [0.10, 0.86]) {
    const x = quaySide * (breadth(t) - 0.31), y = sheer(t), z = longitudinal(t);
    rod(V(x, y - 0.05, z), V(x, y + 0.32, z), 0.069, iron);
    rod(V(x, y + 0.255, z - 0.14), V(x, y + 0.255, z + 0.14), 0.036, iron);
    bitts.push(V(x, y + 0.185, z));
    for (let k = 0; k < 3; k++) {
      const turn = place(new THREE.TorusGeometry(0.078, 0.018, 6, 16), rope, x, y + 0.10 + k * 0.034, z);
      turn.rotation.x = Math.PI / 2;
    }
  }
  for (const t of [0.23, 0.49, 0.77]) {
    const upper = shell(t, 1, quaySide, 0.06), center = shell(t, 0.85, quaySide, 0.14);
    center.y = upper.y - 0.46;
    const fender = place(new THREE.TorusGeometry(0.232, 0.075, 8, 24), tar, center.x, center.y, center.z);
    fender.rotation.y = Math.PI / 2;
    for (const dz of [-0.10, 0.10]) rod(upper.clone().add(V(0, -0.015, 1.1 * dz)), center.clone().add(V(0, 0.19, dz)), 0.017, rope);
  }
  batchArchitecture(boat);
  return { boat, bitts };
}

const ropeSegments = 10, ropeSides = 6;
const ropeSection = Array.from({ length: ropeSides }, (_, j) => {
  const angle = j * (Math.PI * 2) / ropeSides;
  return { c: Math.cos(angle), s: Math.sin(angle) };
});

export function createMooringLine(material: THREE.Material) {
  const g = new THREE.BufferGeometry();
  for (const key of ["position", "normal"]) {
    g.setAttribute(key, new THREE.BufferAttribute(new Float32Array((ropeSegments + 1) * ropeSides * 3), 3).setUsage(THREE.DynamicDrawUsage));
  }
  const indices: number[] = [];
  for (let i = 0; i < ropeSegments; i++) for (let j = 0; j < ropeSides; j++) {
    const a = i * ropeSides + j, b = i * ropeSides + (j + 1) % ropeSides;
    indices.push(a, b, a + ropeSides, b, b + ropeSides, a + ropeSides);
  }
  g.setIndex(indices);
  const line = new THREE.Mesh(g, material);
  line.frustumCulled = false;
  return line;
}

export function updateMooringLine(line: THREE.Mesh, from: THREE.Vector3, to: THREE.Vector3) {
  const dx = to.x - from.x, dz = to.z - from.z, dy = to.y - from.y;
  const span = Math.max(0.001, Math.hypot(dx, dz)), sag = Math.min(0.35, span * 0.064);
  const pos = line.geometry.getAttribute("position"), norm = line.geometry.getAttribute("normal");
  for (let i = 0; i <= ropeSegments; i++) {
    const t = i / ropeSegments, y = from.y + t * dy - 4 * sag * t * (1 - t);
    const slope = dy - 4 * sag * (1 - 2 * t), hyp = Math.hypot(span, slope);
    for (let j = 0; j < ropeSides; j++) {
      const { c, s } = ropeSection[j];
      const nx = c * dz / span - s * dx * slope / (span * hyp);
      const ny = s * span / hyp;
      const nz = -c * dx / span - s * dz * slope / (span * hyp);
      const v = i * ropeSides + j;
      pos.setXYZ(v, from.x + t * dx + 0.027 * nx, y + 0.027 * ny, from.z + t * dz + 0.027 * nz);
      norm.setXYZ(v, nx, ny, nz);
    }
  }
  pos.needsUpdate = norm.needsUpdate = true;
}
