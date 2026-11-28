import * as THREE from "three";

type Weave = "twill" | "linen" | "silk" | "cotton";
export type GarmentRing = { y: number; rx: number; rz: number; x?: number; z?: number };
export type GarmentCrease = {
  angle: number;
  y: number;
  height: number;
  width: number;
  depth: number;
  tilt?: number;
};

const tiles = new Map<string, THREE.DataTexture>();
const tau = Math.PI * 2;

// One tile spans eight centimetres by default. Mipmaps average the individual
// yarn crossings as the camera retreats; late afternoon light catches their relief.
function textileTile(weave: Weave, metres: number) {
  const key = weave + metres;
  const cached = tiles.get(key);
  if (cached) return cached;
  const size = 256,
    n = weave === "linen" ? 32 : weave === "silk" ? 64 : 48;
  const pixels = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const u = x / size,
        v = y / size;
      const warp = u * n + 0.065 * Math.sin(tau * (3 * v + u)) + 0.03 * Math.sin(9 * tau * v);
      const weft = v * n + 0.052 * Math.sin(tau * (4 * u - v));
      const ix = Math.floor(warp),
        iy = Math.floor(weft);
      const twilled = weave === "twill" || weave === "silk";
      const top = twilled
        ? (((ix - iy + n) % 4) + 4) % 4 < (weave === "silk" ? 3 : 2)
        : ((ix + iy) & 1) === 0;
      const strand = Math.sin(Math.PI * (top ? warp - ix : weft - iy));
      const under = Math.sin(Math.PI * (top ? weft - iy : warp - ix));
      const slub = weave === "linen" ? 5.5 * Math.sin(tau * (17 * u + v)) * Math.cos(tau * v) : 0;
      const variation =
        3.5 * Math.sin(tau * (7 * u + 3 * v)) +
        2.8 * Math.cos(tau * (u - 5 * v)) +
        (twilled ? 5 * Math.cos(tau * ((ix + iy) / 4)) : 2.0 * Math.sin(tau * (13 * u - v)));

      const high = weave === "silk" ? 18 : 45;
      const value = 194 + high * (strand * 0.78 + under * 0.22) + variation + slub;
      const offset = (y * size + x) * 4;
      pixels[offset] = pixels[offset + 1] = pixels[offset + 2] = value;
      pixels[offset + 3] = 255;
    }
  }
  const tex = new THREE.DataTexture(pixels, size, size);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.generateMipmaps = true;
  tex.anisotropy = 4;
  tex.repeat.set(1 / metres, 1 / metres);
  tex.needsUpdate = true;
  tiles.set(key, tex);
  return tex;
}

// The fold troughs receive less sky light than the adjacent outward-facing crest.
const shadedMaterials = new WeakMap<THREE.MeshStandardMaterial, THREE.MeshStandardMaterial>();
export function shadedCloth(fabric: THREE.MeshStandardMaterial) {
  let shaded = shadedMaterials.get(fabric);
  if (!shaded) {
    shaded = fabric.clone();
    shaded.vertexColors = true;
    shadedMaterials.set(fabric, shaded);
  }
  return shaded;
}

export function clothMaterial(color: number, weave: Weave, spotSize = 0.08) {
  const tile = textileTile(weave, spotSize);
  return new THREE.MeshStandardMaterial({
    color,
    map: tile,
    bumpMap: tile,
    bumpScale: weave === "silk" ? 0.0003 : 0.00105,
    roughness: weave === "silk" ? 0.6 : weave === "linen" ? 0.94 : 0.87,
    side: THREE.DoubleSide,
  });
}

function clothGeometry(vertices: number[], uv: number[], indices: number[]) {
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(vertices, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(indices);
  g.computeVertexNormals();
  return g;
}

// Vertical profiles are in metres, with the positive z axis at the wearer's
// front. Each tapered tuck has a shallow hollow beside the raised fold crest.
export function garmentPanel(
  rings: readonly GarmentRing[],
  creases: readonly GarmentCrease[] = [],
  segments = 36,
) {
  const vertices: number[] = [],
    uv: number[] = [],
    indices: number[] = [];
  const shades: number[] = [];
  const stride = segments + 1;
  const maxRadius = Math.max(...rings.map((r) => Math.sqrt(r.rx * r.rz)));
  const circumference = tau * maxRadius;
  const rowSpacing = creases.length
    ? Math.max(0.015, Math.min(0.032, ...creases.map((fold) => fold.height * 0.34)))
    : 0.07;
  let rows = 0;
  function addRow(y: number, rx: number, rz: number, x: number, z: number) {
    for (let i = 0; i <= segments; i++) {
      const angle = (i / segments) * tau - Math.PI;
      let ridge = 0,
        shade = 0;
      for (const fold of creases) {
        const dy = y - fold.y;
        const delta = angle - fold.angle - dy * (fold.tilt ?? 0);
        const arc = Math.atan2(Math.sin(delta), Math.cos(delta)) / fold.width;
        const reach = dy / fold.height;
        const taper = Math.exp(-reach * reach * 1.7);
        const trough = Math.exp(-((arc - 1.13) ** 2) * 1.8);
        const crest = Math.exp(-arc * arc * 1.6);
        ridge += fold.depth * taper * (crest - 0.48 * trough);
        const broadHollow = Math.exp(-((arc - 1.13) ** 2) * 0.55);
        const hollow = fold.depth > 0 ? trough * 0.66 + broadHollow * 0.34 : crest;
        shade -= Math.min(0.39, Math.abs(fold.depth) * 22) * taper * hollow;
      }
      vertices.push(x + Math.sin(angle) * (rx + ridge), y, z + Math.cos(angle) * (rz + ridge));
      uv.push((i / segments) * circumference, y);
      const value = THREE.MathUtils.clamp(1 + shade, 0.66, 1);
      shades.push(value, value, value);
      if (rows && i) {
        const a = (rows - 1) * stride + i - 1,
          b = a + 1,
          c = a + stride;
        indices.push(a, b, c, b, c + 1, c);
      }
    }
    rows++;
  }
  const first = rings[0];
  addRow(first.y, first.rx, first.rz, first.x ?? 0, first.z ?? 0);
  for (let k = 1; k < rings.length; k++) {
    const a = rings[k - 1],
      b = rings[k];
    const subdivisions = Math.max(1, Math.ceil((b.y - a.y) / rowSpacing));
    for (let j = 1; j <= subdivisions; j++) {
      const f = j / subdivisions,
        lerp = (start: number, end: number) => start + (end - start) * f;
      addRow(
        lerp(a.y, b.y),
        lerp(a.rx, b.rx),
        lerp(a.rz, b.rz),
        lerp(a.x ?? 0, b.x ?? 0),
        lerp(a.z ?? 0, b.z ?? 0),
      );
    }
  }
  // The turned-in edges have their own normals, so a hard cap never shades the hem.
  for (const r of [0, rows - 1]) {
    const section = r === 0 ? first : rings[rings.length - 1];
    const center = vertices.length / 3;
    vertices.push(section.x ?? 0, section.y, section.z ?? 0);
    shades.push(0.85, 0.85, 0.85);
    uv.push(0, 0);
    for (let i = 0; i <= segments; i++) {
      const j = (r * stride + i) * 3;
      vertices.push(vertices[j], vertices[j + 1], vertices[j + 2]);
      uv.push(vertices[j], vertices[j + 2]);
      shades.push(0.9, 0.9, 0.9);
      if (i > 0) {
        if (r === 0) indices.push(center, center + i + 1, center + i);
        else indices.push(center, center + i, center + i + 1);
      }
    }
  }
  const geo = clothGeometry(vertices, uv, indices);
  geo.setAttribute("color", new THREE.Float32BufferAttribute(shades, 3));
  const normals = geo.getAttribute("normal");
  const n = new THREE.Vector3(),
    seam = new THREE.Vector3();
  for (let row = 0; row < rows; row++) {
    const a = row * stride,
      b = a + segments;
    n.fromBufferAttribute(normals, a).add(seam.fromBufferAttribute(normals, b)).normalize();
    normals.setXYZ(a, n.x, n.y, n.z);
    normals.setXYZ(b, n.x, n.y, n.z);
  }
  return geo;
}

export type PatternPoint = readonly [x: number, y: number];

const shellSlices = new WeakMap<THREE.BufferGeometry, Map<number, number[]>>();
function trianglesAtHeight(shell: THREE.BufferGeometry, y: number) {
  let slices = shellSlices.get(shell);
  if (!slices) {
    slices = new Map();
    const positions = shell.getAttribute("position"),
      index = shell.getIndex()!;
    for (let i = 0; i < index.count; i += 3) {
      const y0 = positions.getY(index.getX(i)),
        y1 = positions.getY(index.getX(i + 1)),
        y2 = positions.getY(index.getX(i + 2));
      const from = Math.floor((Math.min(y0, y1, y2) - 1e-7) * 32);
      const to = Math.floor((Math.max(y0, y1, y2) + 1e-7) * 32);
      for (let bin = from; bin <= to; bin++) {
        let list = slices.get(bin);
        if (!list) {
          list = [];
          slices.set(bin, list);
        }
        list.push(i);
      }
    }
    shellSlices.set(shell, slices);
  }
  return slices.get(Math.floor(y * 32)) ?? [];
}

// Project collar, patch pockets and yoke onto the finished outer shell. Their
// free edges can then stand a few millimetres proud without floating off it.
export function surfaceZ(shell: THREE.BufferGeometry, x: number, y: number, side: 1 | -1 = 1) {
  const pos = shell.getAttribute("position"),
    index = shell.getIndex()!;
  let visible = -Infinity;
  for (const i of trianglesAtHeight(shell, y)) {
    const a = index.getX(i),
      b = index.getX(i + 1),
      c = index.getX(i + 2);
    const ay = pos.getY(a),
      by = pos.getY(b),
      cy = pos.getY(c);
    if (y < Math.min(ay, by, cy) - 1e-7 || y > Math.max(ay, by, cy) + 1e-7) continue;
    const ax = pos.getX(a),
      bx = pos.getX(b),
      cx = pos.getX(c);
    const det = (by - cy) * (ax - cx) + (cx - bx) * (ay - cy);
    if (Math.abs(det) < 1e-10) continue;
    const u = ((by - cy) * (x - cx) + (cx - bx) * (y - cy)) / det;
    const v = ((cy - ay) * (x - cx) + (ax - cx) * (y - cy)) / det;
    if (u < -1e-6 || v < -1e-6 || u + v > 1 + 1e-6) continue;
    visible = Math.max(visible, side * (pos.getZ(a) * u + pos.getZ(b) * v + pos.getZ(c) * (1 - u - v)));
  }
  return Number.isFinite(visible) ? side * visible : 0;
}

export function fabricPatch(
  shell: THREE.BufferGeometry,
  outline: readonly PatternPoint[],
  fabric: THREE.Material,
  lift: number,
  side: 1 | -1 = 1,
) {
  const verts: number[] = [],
    uv: number[] = [],
    indices: number[] = [];
  const points = outline.map(([x, y]) => new THREE.Vector2(x, y));
  function vertex(p: THREE.Vector2) {
    const i = verts.length / 3;
    verts.push(p.x, p.y, surfaceZ(shell, p.x, p.y, side) + side * lift);
    uv.push(p.x, p.y);
    return i;
  }
  for (const tri of THREE.ShapeUtils.triangulateShape(points, [])) {
    const [a, b, c] = tri.map((i) => points[i]);
    const level = Math.max(2, Math.ceil(Math.max(a.distanceTo(b), a.distanceTo(c), b.distanceTo(c)) / 0.042));
    let prev: number[] = [];
    for (let row = 0; row <= level; row++) {
      const current: number[] = [];
      for (let col = 0; col <= row; col++) {
        const ab = row / level,
          bc = row === 0 ? 0 : col / row;
        const p = a.clone().lerp(b.clone().lerp(c, bc), ab);
        const k = vertex(p);
        current.push(k);
        if (row && col < row) indices.push(prev[col], k, k + 1);
        if (row && col > 0 && col < row) indices.push(prev[col - 1], k, prev[col]);
      }
      prev = current;
    }
  }
  if (side < 0) indices.reverse();
  const mesh = new THREE.Mesh(clothGeometry(verts, uv, indices), fabric);
  mesh.castShadow = mesh.receiveShadow = true;
  return mesh;
}

export function topstitch(
  shell: THREE.BufferGeometry,
  path: readonly PatternPoint[],
  thread: THREE.Material,
  lift: number,
  side: 1 | -1 = 1,
  pitch = 0.009,
) {
  const verts: number[] = [],
    uv: number[] = [],
    indices: number[] = [];
  for (let i = 1; i < path.length; i++) {
    const [ax, ay] = path[i - 1],
      [bx, by] = path[i];
    const dx = bx - ax,
      dy = by - ay,
      length = Math.hypot(dx, dy);
    const n = Math.max(1, Math.round(length / pitch));
    const hw = 0.00085;
    const nx = (-dy / length) * hw,
      ny = (dx / length) * hw;
    for (let j = 0; j < n; j++) {
      const u = (j + 0.1) / n,
        v = (j + 0.76) / n;
      const x = ax + dx * u,
        y = ay + dy * u,
        ex = ax + dx * v,
        ey = ay + dy * v;
      const z = surfaceZ(shell, x, y, side) + side * lift,
        ez = surfaceZ(shell, ex, ey, side) + side * lift;
      const k = verts.length / 3;
      verts.push(x - nx, y - ny, z, ex - nx, ey - ny, ez, ex + nx, ey + ny, ez, x + nx, y + ny, z);
      uv.push(x, y, ex, ey, ex, ey, x, y);
      indices.push(k, k + 1, k + 2, k, k + 2, k + 3);
    }
  }
  if (side < 0) indices.reverse();
  return new THREE.Mesh(clothGeometry(verts, uv, indices), thread);
}

// Draft all decorations in the torso's x/y plane, including buttons and the
// paired needle holes around a raised pocket flap.
export function dressFieldCoat(
  group: THREE.Object3D,
  shell: THREE.BufferGeometry,
  fabric: THREE.Material,
  facing: THREE.Material,
  hardware: THREE.Material,
  thread: THREE.Material,
  shirt: THREE.Material,
) {
  group.add(
    fabricPatch(
      shell,
      [
        [-0.073, 0.739],
        [0.076, 0.739],
        [0.076, 0.669],
        [0.043, 0.565],
        [0.003, 0.5],
        [-0.051, 0.594],
        [-0.078, 0.673],
      ],
      shirt,
      0.005,
    ),
  );
  for (const side of [-1, 1]) {
    const points = (pairs: readonly PatternPoint[]) => pairs.map(([x, y]) => [side * x, y] as const);
    const armhole = points([
      [0.201, 0.665],
      [0.24, 0.623],
      [0.26, 0.566],
      [0.265, 0.509],
      [0.253, 0.457],
    ]);
    group.add(topstitch(shell, armhole, thread, 0.002));
    const pocket = points([
      [0.054, 0.424],
      [0.185, 0.442],
      [0.199, 0.307],
      [0.178, 0.29],
      [0.071, 0.278],
      [0.052, 0.295],
    ]);
    group.add(fabricPatch(shell, pocket, fabric, 0.006));
    const pocketEdge = points([
      [0.06, 0.414],
      [0.06, 0.299],
      [0.076, 0.285],
      [0.178, 0.3],
      [0.192, 0.312],
      [0.181, 0.431],
    ]);
    group.add(topstitch(shell, pocketEdge, thread, 0.0076));
    const boxPleat = points([
      [0.104, 0.422],
      [0.13, 0.429],
      [0.139, 0.299],
      [0.109, 0.293],
    ]);
    group.add(fabricPatch(shell, boxPleat, fabric, 0.01));
    const flap = points([
      [0.049, 0.467],
      [0.189, 0.481],
      [0.196, 0.428],
      [0.134, 0.403],
      [0.055, 0.414],
    ]);
    group.add(fabricPatch(shell, flap, facing, 0.014));
    group.add(
      topstitch(
        shell,
        points([
          [0.054, 0.461],
          [0.06, 0.42],
          [0.133, 0.41],
          [0.189, 0.431],
          [0.184, 0.473],
        ]),
        thread,
        0.0158,
      ),
    );
    const bx = side * 0.131,
      by = 0.433;
    const button = new THREE.Mesh(new THREE.CylinderGeometry(0.0105, 0.011, 0.004, 12), hardware);
    button.rotation.x = Math.PI / 2;
    button.position.set(bx, by, surfaceZ(shell, bx, by) + 0.017);
    group.add(button);
    const lapel = points([
      [0.057, 0.748],
      [0.145, 0.694],
      [0.178, 0.63],
      [0.131, 0.625],
      [0.147, 0.6],
      [0.045, 0.496],
      [0.076, 0.628],
    ]);
    group.add(fabricPatch(shell, lapel, facing, 0.011));
    group.add(
      topstitch(
        shell,
        points([
          [0.143, 0.684],
          [0.167, 0.639],
          [0.125, 0.63],
          [0.137, 0.6],
          [0.05, 0.506],
        ]),
        thread,
        0.013,
      ),
    );
  }
  const front: PatternPoint[] = [
    [-0.019, 0.016],
    [0.028, 0.016],
    [0.028, 0.495],
    [0.003, 0.501],
    [-0.019, 0.495],
  ];
  group.add(
    fabricPatch(shell, front, facing, 0.005),
    topstitch(
      shell,
      [
        [0.022, 0.024],
        [0.022, 0.489],
      ],
      thread,
      0.0068,
    ),
  );
  for (const y of [0.096, 0.226, 0.354, 0.492]) {
    const button = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.0055, 12), hardware);
    button.rotation.x = Math.PI / 2;
    button.position.set(0.004, y, surfaceZ(shell, 0.004, y) + 0.009);
    group.add(button);
  }
  const backYoke: PatternPoint[] = [
    [-0.218, 0.624],
    [-0.148, 0.711],
    [-0.065, 0.751],
    [0.069, 0.751],
    [0.155, 0.708],
    [0.219, 0.622],
    [0.215, 0.52],
    [0.105, 0.49],
    [0, 0.469],
    [-0.108, 0.489],
    [-0.216, 0.519],
  ];
  group.add(fabricPatch(shell, backYoke, fabric, 0.008, -1));
  group.add(
    topstitch(
      shell,
      [
        [-0.212, 0.532],
        [-0.102, 0.501],
        [0, 0.481],
        [0.104, 0.501],
        [0.211, 0.533],
      ],
      thread,
      0.0098,
      -1,
    ),
  );
  for (const side of [-1, 1]) {
    const yokePleat: PatternPoint[] = [
      [side * 0.082, 0.481],
      [side * 0.105, 0.487],
      [side * 0.09, 0.084],
      [side * 0.061, 0.053],
    ];
    group.add(fabricPatch(shell, yokePleat, fabric, 0.006, -1));
  }
}

export function cuffedSleeve(length: number, cap: number, cuff: number, elbowTilt: number, shoulderSide = 0) {
  const rings: GarmentRing[] = [
    { y: -length, rx: cuff * 0.98, rz: cuff * 0.94 },
    { y: -length + 0.009, rx: cuff * 1.04, rz: cuff },
    { y: -length + 0.034, rx: cuff * 1.06, rz: cuff * 0.98 },
    { y: -length + 0.04, rx: cuff * 0.97, rz: cuff * 0.95 },
    { y: -length * 0.66, rx: cap * 0.94, rz: cap * 0.96 },
    { y: -length * 0.32, rx: cap * 1.04, rz: cap * 1.03 },
    { y: -0.018, rx: cap, rz: cap },
    { y: 0.014, rx: cap * 0.83, rz: cap * 0.84 },
  ];
  if (shoulderSide)
    rings.push(
      { y: 0.03, rx: cap * 0.72, rz: cap * 0.71, x: -cap * 0.11 * shoulderSide },
      { y: 0.046, rx: cap * 0.48, rz: cap * 0.46, x: -cap * 0.25 * shoulderSide },
      { y: 0.054, rx: cap * 0.18, rz: cap * 0.2, x: -cap * 0.33 * shoulderSide },
    );
  return garmentPanel(
    rings,
    [
      { angle: 0.77, y: -length * 0.31, height: length * 0.29, width: 0.34, depth: 0.01, tilt: elbowTilt },
      { angle: -1.03, y: -length * 0.6, height: length * 0.22, width: 0.36, depth: 0.012, tilt: -5.3 },
      { angle: 2.48, y: -length * 0.42, height: length * 0.24, width: 0.41, depth: 0.01, tilt: -3.6 },
      // A compressed sleeve catches at the elbow and gathers above its cuff.
      // The second, shorter furrow ends before it reaches the outer seam.
      {
        angle: 0.22,
        y: -length * 0.73,
        height: length * 0.23,
        width: 0.41,
        depth: 0.016,
        tilt: Math.sign(elbowTilt) * 17,
      },
      {
        angle: -0.39,
        y: -length * 0.83,
        height: length * 0.145,
        width: 0.36,
        depth: -0.01,
        tilt: Math.sign(elbowTilt) * 12.5,
      },
      {
        angle: 0.76,
        y: -length * 0.2,
        height: length * 0.19,
        width: 0.37,
        depth: 0.012,
        tilt: -Math.sign(elbowTilt) * 15,
      },
    ],
    36,
  );
}
// Five points across each strip retain the ridge of the folded bias-cut cloth
// as the free end twists. All dimensions are local metres.
export function foldedRibbon(
  rows: readonly (readonly [x: number, y: number, z: number, halfWidth: number, twist: number])[],
) {
  const vertices: number[] = [],
    uv: number[] = [],
    indices: number[] = [];
  for (let row = 0; row < rows.length; row++) {
    const [x, y, z, width, twist] = rows[row];
    for (let col = 0; col < 5; col++) {
      const t = col / 2 - 1;
      vertices.push(
        x + t * width,
        y + t * width * 0.16,
        z + width * (t * twist + 0.28 * Math.cos((t + 0.16) * Math.PI)),
      );
      uv.push(t * width, y);
      const k = vertices.length / 3 - 1;
      if (row && col) indices.push(k - 6, k - 5, k, k - 6, k, k - 1);
    }
  }
  return clothGeometry(vertices, uv, indices);
}
