import * as THREE from "three";

type Point = [number, number];

// Both workbench and museum use the same two fractures, in assembled coordinates.
export const stoneFaults: Point[][] = [
  [
    [-0.82, -1.22],
    [-0.67, -0.91],
    [-0.72, -0.72],
    [-0.46, -0.48],
    [-0.37, -0.24],
    [-0.51, -0.07],
    [-0.62, 0.15],
    [-0.49, 0.36],
    [-0.66, 0.59],
    [-0.56, 0.76],
    [-0.42, 1.14]
  ],
  [
    [0.44, -1.24],
    [0.48, -0.98],
    [0.68, -0.76],
    [0.65, -0.54],
    [0.4, -0.39],
    [0.51, -0.16],
    [0.38, 0.03],
    [0.62, 0.26],
    [0.76, 0.31],
    [0.63, 0.52],
    [0.86, 0.79],
    [0.94, 0.94]
  ]
];
const [west, east] = stoneFaults;
const outlines: Point[][] = [
  [
    ...west,
    [-0.81, 1.25],
    [-1.02, 1.14],
    [-1.23, 1.17],
    [-1.35, 0.84],
    [-1.56, 0.73],
    [-1.47, 0.34],
    [-1.68, 0.09],
    [-1.72, -0.45],
    [-1.6, -0.63],
    [-1.62, -0.88],
    [-1.42, -1.17]
  ],
  [
    ...east,
    [0.63, 1.21],
    [0.33, 1.24],
    [0.16, 1.48],
    [-0.12, 1.38],
    [-0.25, 1.42],
    ...[...west].reverse(),
    [-0.32, -1.16],
    [0.12, -1.27]
  ],
  [
    [1.16, -1.18],
    [1.51, -0.97],
    [1.48, -0.72],
    [1.72, -0.53],
    [1.63, -0.3],
    [1.79, 0.02],
    [1.65, 0.32],
    [1.44, 0.41],
    [1.41, 0.66],
    [1.19, 0.81],
    ...[...east].reverse()
  ]
];
export const stoneCenters = [-1.08, 0, 1.08];
export const stoneDepths = [0.58, 0.64, 0.54];

export function createStoneFragment(index: number) {
  const shape = new THREE.Shape(outlines[index].map(([x, y]) => new THREE.Vector2(x, y)));
  const depth = stoneDepths[index];
  const g = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelThickness: 0.042,
    bevelSize: 0.021,
    bevelOffset: -0.026,
    bevelSegments: 1,
    steps: 3
  });
  g.translate(0, 0, -depth / 2);
  const pos = g.getAttribute("position");
  const uv = g.getAttribute("uv");
  for (const group of g.groups) {
    for (let i = group.start; i < group.start + group.count; i++) {
      const x = pos.getX(i),
        y = pos.getY(i),
        z = pos.getZ(i);
      // Adjacent fragments share the same shear through the thickness of the slab.
      const shear = 0.12 * z * Math.sin(5 * y + x) + 0.085 * z;
      const relief = 0.028 * Math.sin(3.1 * x + 2.2 * y) + 0.013 * Math.cos(6 * y - x);
      pos.setXYZ(i, x - stoneCenters[index] + shear, y, z + relief);
      if (group.materialIndex === 0) uv.setXY(i, (x + 1.85) / 3.7, (y + 1.36) / 3.0);
      else uv.setXY(i, (x * 0.65 + y + z) * 0.9, y * 0.22 + z * 1.4);
    }
  }
  g.computeVertexNormals();
  return g;
}

export function createRepairSeam(index: number, back: boolean) {
  const z = (Math.max(stoneDepths[index], stoneDepths[index + 1]) / 2 + 0.045) * (back ? -1 : 1);
  const points = stoneFaults[index].map(
    ([x, y]) =>
      new THREE.Vector3(
        x + 0.12 * z * Math.sin(5 * y + x) + 0.085 * z,
        y,
        z + 0.028 * Math.sin(3.1 * x + 2.2 * y) + 0.013 * Math.cos(6 * y - x)
      )
  );
  return new THREE.TubeGeometry(
    new THREE.CatmullRomCurve3(points, false, "catmullrom", 0.22),
    points.length * 3,
    0.017,
    6,
    false
  );
}

// Seeded mineral grain, bedding planes and worn cuts. The exposed fracture gets
// the same rock palette without the inscription cut into the dressed face.
type StoneTextures = {
  diffuse: THREE.Texture | null;
  bump: THREE.Texture | null;
  sides: THREE.Texture | null;
};
let textures: StoneTextures | undefined;

export function getStoneTextures(): StoneTextures {
  if (textures) return textures;
  const untextured = { diffuse: null, bump: null, sides: null };
  if (typeof document === "undefined") return untextured;
  const size = 512;
  const canvas = () => Object.assign(document.createElement("canvas"), { width: size, height: size });
  const stone = canvas(),
    height = canvas(),
    fracture = canvas();
  const ctx = stone.getContext("2d")!,
    bump = height.getContext("2d")!;
  if (!ctx?.createImageData || !bump?.createImageData) return untextured;
  let seed = 3719;
  const rand = () => {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  const grain = ctx.createImageData(size, size);
  const relief = bump.createImageData(size, size);
  const fields = [4, 12, 40].map((n) => ({ n, data: Float32Array.from({ length: n * n }, rand) }));
  function sample(field: (typeof fields)[number], x: number, y: number) {
    const fx = (x * field.n) / size,
      fy = (y * field.n) / size;
    const ix = Math.floor(fx),
      iy = Math.floor(fy);
    const at = (a: number, b: number) => field.data[((iy + b) % field.n) * field.n + ((ix + a) % field.n)];
    const u = fx - ix,
      v = fy - iy;
    return (at(0, 0) * (1 - u) + at(1, 0) * u) * (1 - v) + (at(0, 1) * (1 - u) + at(1, 1) * u) * v;
  }
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      const broad = sample(fields[0], x, y),
        fleck = sample(fields[2], x, y);
      const drift = sample(fields[1], x, y);
      const layer = Math.abs(Math.sin(y * 0.081 + x * 0.02 + broad * 5 + drift * 2.2));
      const quartz = rand() > 0.974 ? 29 : 0;
      const grit = (rand() - 0.5) * 26;
      const value = 77 * broad + 39 * drift + 21 * fleck - 18 * layer ** 9 + grit + quartz;
      const i = (y * size + x) * 4;
      grain.data[i] = 91 + value;
      grain.data[i + 1] = 69 + value * 0.84;
      grain.data[i + 2] = 59 + value * 0.72;
      grain.data[i + 3] = 255;
      const h = 90 + 56 * drift + 22 * fleck + grit + quartz - 14 * layer ** 9;
      relief.data[i] = relief.data[i + 1] = relief.data[i + 2] = h;
      relief.data[i + 3] = 255;
    }
  ctx.putImageData(grain, 0, 0);
  bump.putImageData(relief, 0, 0);
  fracture.getContext("2d")!.drawImage(stone, 0, 0);
  for (let row = 0; row < 10; row++) {
    let x = 28 + rand() * 18;
    const baseline = 44 + row * 43;
    while (x < 476) {
      const y = baseline + Math.sin(x / 76 + row) * 3 + rand() * 3;
      const w = 8 + rand() * 10,
        h = 6 + rand() * 8;
      const shape = new Path2D();
      shape.moveTo(x, y - h);
      shape.quadraticCurveTo(x - w * 0.14, y + 2, x + w * 0.33, y);
      shape.bezierCurveTo(x + w * 0.84, y - h * 1.3, x + w, y + h * 0.45, x + w * 0.48, y + 2);
      if (rand() > 0.36) {
        shape.moveTo(x + w * 0.72, y - h);
        shape.lineTo(x + w, y + 4);
      }
      const worn = 0.22 + rand() * 0.59;
      ctx.lineWidth = 1.8 + rand() * 0.8;
      ctx.strokeStyle = `rgba(66,43,31,${worn})`;
      ctx.stroke(shape);
      bump.lineWidth = ctx.lineWidth + 0.6;
      bump.strokeStyle = `rgba(32,32,32,${worn})`;
      bump.stroke(shape);
      x += w + 4 + rand() * 6;
    }
  }
  const diffuse = new THREE.CanvasTexture(stone),
    sides = new THREE.CanvasTexture(fracture);
  diffuse.colorSpace = sides.colorSpace = THREE.SRGBColorSpace;
  sides.wrapS = sides.wrapT = THREE.RepeatWrapping;
  textures = { diffuse, bump: new THREE.CanvasTexture(height), sides };
  return textures;
}
