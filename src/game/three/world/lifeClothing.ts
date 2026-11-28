import * as THREE from "three";
import { garmentPanel, shadedCloth } from "./garment";

const tau = Math.PI * 2;
const vec = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
type Surface = (u: number, v: number) => THREE.Vector3;
type Material = THREE.MeshStandardMaterial;

// U follows the cutting line of the panel, V follows the grain. Garment UVs are
// in metres, so a cuff and the body they belong to show the same size threads.
function panel(surface: Surface, cols: number, rows: number, across: number, down: number) {
  const positions: number[] = [],
    uvs: number[] = [],
    indices: number[] = [];
  for (let row = 0; row <= rows; row++) {
    for (let col = 0; col <= cols; col++) {
      const u = col / cols,
        v = row / rows;
      const p = surface(u, v);
      positions.push(p.x, p.y, p.z);
      uvs.push(across * u, down * v);
      if (row < rows && col < cols) {
        const i = row * (cols + 1) + col;
        indices.push(i, i + 1, i + cols + 1, i + 1, i + cols + 2, i + cols + 1);
      }
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

// Shallow cloth troughs gather less indirect light. Derive their occlusion
// from the local inward curvature so it remains fixed to the fabric grain.
function drape(surface: Surface, cols: number, rows: number, across: number, down: number) {
  const geometry = panel(surface, cols, rows, across, down);
  const position = geometry.getAttribute("position");
  const colors: number[] = [];
  const stride = cols + 1;
  for (let i = 0; i < position.count; i++) {
    let light = 1;
    if (i >= stride && i < position.count - stride) {
      const x = position.getX(i),
        z = position.getZ(i);
      const dx = 0.5 * (position.getX(i - stride) + position.getX(i + stride)) - x;
      const dz = 0.5 * (position.getZ(i - stride) + position.getZ(i + stride)) - z;
      const concavity = (dx * x + dz * z) / Math.max(0.01, Math.hypot(x, z));
      light -= THREE.MathUtils.clamp(concavity * 25, 0, 0.18);
    }
    colors.push(light, light, light);
  }
  geometry.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
  return geometry;
}

function piece(parent: THREE.Object3D, geometry: THREE.BufferGeometry, mat: Material) {
  const mesh = new THREE.Mesh(geometry, mat);
  mesh.castShadow = mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}

function binding(parent: THREE.Object3D, path: THREE.Vector3[], radius: number, mat: Material) {
  const curve = new THREE.CatmullRomCurve3(path);
  return piece(parent, new THREE.TubeGeometry(curve, Math.max(path.length, 9), radius, 5, false), mat);
}

function sample(count: number, point: (t: number) => THREE.Vector3) {
  return Array.from({ length: count + 1 }, (_, i) => point(i / count));
}

function gaussian(x: number) {
  return Math.exp(-x * x);
}

// Cross sections use waist, rib cage and shoulder measurements. Between them
// each fold starts at a bearing point (armpit, belt or fastener) and tapers out.
function chest(angle: number, y: number, porter: boolean, side: number, skin = false) {
  const h = porter ? 0.8 : 0.67;
  const t = Math.max(0, Math.min(1, y / h + 0.5));
  const w = porter ? 0.232 : 0.212;
  const d = porter ? 0.156 : 0.143;
  const shoulder = gaussian((t - 0.82) / 0.21);
  const neck = THREE.MathUtils.smoothstep(t, 0.84, 1);
  const belly = gaussian((t - 0.44) / 0.23);
  const s = Math.sin(angle),
    c = Math.cos(angle);
  const flank = Math.abs(s);
  let ease = 0;
  if (!skin || porter) {
    const bias = side * s;
    // Two asymmetric drag lines below the armholes, plus fabric bloused over
    // the belt or lap. Their depth falls away before reaching the back seam.
    ease += (0.005 + 0.006 * flank) * gaussian((t - 0.59 - 0.19 * flank - 0.05 * bias) / 0.052);
    ease -= 0.006 * gaussian((t - 0.54 - 0.19 * flank - 0.05 * bias) / 0.046);
    // Bias pull from a raised arm crosses the chest obliquely, flattening
    // under the armpit and opening into a shallow double crease below it.
    const crossFront = THREE.MathUtils.smoothstep(c, -0.22, 0.72);
    const drag = t - (0.49 + 0.23 * bias + 0.09 * bias * bias);
    ease += crossFront * (0.013 * gaussian(drag / 0.046) - 0.009 * gaussian((drag - 0.055) / 0.041));
    ease += 0.014 * gaussian((t - 0.22 - 0.069 * s - 0.052 * c) / 0.043);
    ease -= 0.006 * gaussian((t - 0.17 - 0.069 * s - 0.052 * c) / 0.041);
    ease += 0.008 * Math.cos(6 * angle + 0.7 + t * 1.5) * gaussian((t - 0.13) / 0.2);
    ease += 0.008 * gaussian((c + 0.85) / 0.55) * Math.cos(4.2 * angle - 1.3 * t) * belly;
  }
  const rx = w * (0.94 - 0.12 * belly + 0.15 * shoulder - 0.59 * neck);
  const rz = d * (1 - 0.09 * belly + 0.14 * shoulder - 0.62 * neck);
  if (!porter)
    return vec(s * (rx + ease), y, c * (rz + ease) + 0.018 * Math.max(0, c) * gaussian((t - 0.65) / 0.22));
  const x = s * rx,
    z = c * rz;
  let radius = Math.hypot(x, z);
  // The broad upper deltoid runs inward to the clavicle and fades
  // around the front and rear heads instead of ending at the arm seam.
  radius += 0.058 * gaussian((y - 0.258) / 0.093) * Math.pow(Math.abs(s), 4);
  const inset = skin ? -0.01 + Math.min(0, ease) : 0.005 + ease;
  const shell = (radius + inset) / Math.hypot(x, z);
  return vec(x * shell, y, z * shell + 0.018 * Math.max(0, c) * gaussian((t - 0.65) / 0.22));
}

export function makeTeaShirt(
  elder: boolean,
  body: Material,
  trim: Material,
  fastening: Material,
  skin: Material,
  kerchief?: Material,
) {
  const hand = elder ? -1 : 1;
  const bottom = (a: number) => -0.326 + 0.02 * Math.cos(a) + 0.008 * Math.cos(3 * a - 0.6);
  const top = (a: number) => 0.335 - 0.007 * Math.cos(a);
  const cloth = (a: number, y: number) => chest(a, y, false, hand);
  const surface = (u: number, v: number) => {
    const a = (u - 0.5) * tau;
    return cloth(a, THREE.MathUtils.lerp(bottom(a), top(a), v));
  };
  const mesh = new THREE.Mesh(drape(surface, 48, 32, 1.1, 0.67), shadedCloth(body));
  mesh.castShadow = mesh.receiveShadow = true;

  // The opening exposes the base of the neck between the standing collar
  // and the shirt. Its inner edge stays under the turning neck.
  piece(mesh, panel((u,v) => {
    const a = (u - 0.5) * tau;
    const shoulder = cloth(a, top(a));
    shoulder.x *= .985;
    shoulder.z *= .985;
    shoulder.y -= .001;
    return shoulder.lerp(vec(.032*Math.sin(a), .353, .032*Math.cos(a)), v);
  }, 48, 3, .45, .04), skin);

  // A standing collar is cut away at the throat. The elder's open lapels fold
  // down into two separate points and leave a deeper neckline.
  const gap = elder ? 0.42 : 0.17;
  const collar = (u: number, v: number) => {
    const a = gap + (tau - 2 * gap) * u;
    const hem = cloth(a, top(a) - .005);
    const rimY = .32 + (elder ? .046 : .062) - .018 * Math.cos(a);
    return hem.lerp(vec(.070*Math.sin(a), rimY, .071*Math.cos(a)-.002), v);
  };
  piece(mesh, panel(collar, 26, 3, 0.43, 0.06), body);
  binding(
    mesh,
    sample(26, (u) => collar(u, 1)),
    0.0022,
    trim,
  );
  for (const sx of [-1, 1]) {
    const seam = (v: number) => {
      const a = sx * (1.58 + 0.14 * Math.sin(v * Math.PI));
      return cloth(a, THREE.MathUtils.lerp(bottom(a), 0.185, v));
    };
    binding(mesh, sample(11, seam), 0.002, trim);
    if (elder) {
      const lapel = (u: number, v: number) => {
        const a = sx * (0.12 + 0.78 * u);
        const y = THREE.MathUtils.lerp(0.24 + 0.071 * Math.abs(u - 0.53) * 2, top(a) - 0.005, v);
        const p = cloth(a, y);
        p.z += 0.006 + 0.006 * (1 - v);
        return p;
      };
      piece(mesh, panel(lapel, 7, 3, 0.12, 0.08), body);
      binding(
        mesh,
        sample(9, (u) => lapel(u, 0)),
        0.002,
        trim,
      );
    }
  }
  const placketAngle = (y: number) => (elder ? 0 : 0.52 * (1 - THREE.MathUtils.smoothstep(y, 0.17, 0.31)));
  const placket = (u: number, v: number) => {
    const y = THREE.MathUtils.lerp(-0.29, 0.315, v);
    const a = placketAngle(y) + (u - 0.5) * (elder ? 0.13 : 0.16);
    const p = cloth(a, y);
    p.z += 0.0037;
    return p;
  };
  piece(mesh, panel(placket, 3, 22, 0.026, 0.6), body);
  binding(
    mesh,
    sample(24, (v) => placket(0, v)),
    0.0022,
    trim,
  );
  for (const y of [-0.12, 0.016, 0.147, 0.262]) {
    const a = placketAngle(y),
      base = cloth(a, y);
    base.z += 0.006;
    if (elder) {
      const button = piece(mesh, new THREE.CylinderGeometry(0.0065, 0.0065, 0.003, 10), fastening);
      button.rotation.x = Math.PI / 2;
      button.position.copy(base);
      continue;
    }
    // Knotted fastenings laid on a curve, following the chest rather than
    // floating on a flat strip in front of it.
    const loop = sample(18, (t) => {
      const theta = t * tau;
      const p = cloth(a - 0.081 + 0.077 * Math.cos(theta), y + 0.0058 * Math.sin(theta));
      p.z += 0.007;
      return p;
    });
    binding(mesh, loop, 0.0027, fastening);
    const knot = piece(mesh, new THREE.SphereGeometry(0.0068, 9, 7), fastening);
    knot.position.copy(base);
    knot.scale.set(1.1, 0.8, 0.85);
  }
  if (elder) {
    const pocket = (u: number, v: number) => {
      const a = -0.71 + 0.54 * u;
      const y = 0.063 + 0.093 * v + 0.013 * Math.min(1, Math.abs(u - 0.46) * 3) * (1 - v);
      const p = cloth(a, y);
      p.z += 0.006 + 0.006 * Math.sin(Math.PI * u) * v;
      return p;
    };
    if (kerchief) {
      const silk = (u: number, v: number) => {
        const a = -0.65 + 0.38 * u;
        const tip = 0.016 + 0.024 * Math.max(0, 1 - Math.abs(u - 0.42) * 2.7);
        const p = cloth(a, 0.151 + tip * v);
        p.z += 0.006 + 0.002 * Math.cos(2 * Math.PI * u);
        return p;
      };
      piece(mesh, panel(silk, 8, 3, 0.069, 0.03), kerchief);
    }
    piece(mesh, panel(pocket, 9, 6, 0.108, 0.09), body);
    binding(
      mesh,
      sample(9, (u) => pocket(u, 1)),
      0.0028,
      trim,
    );
    binding(
      mesh,
      [
        ...sample(5, (v) => pocket(0, 1 - v)),
        ...sample(8, (u) => pocket(u, 0)),
        ...sample(5, (v) => pocket(1, v)),
      ],
      0.0018,
      trim,
    );
  }
  return mesh;
}

export function makeGuestSleeve(body: Material, side: number) {
  const rings = [
    { y: -0.143, rx: 0.057, rz: 0.054 },
    { y: -0.14, rx: 0.061, rz: 0.056 },
    { y: -0.129, rx: 0.064, rz: 0.058 },
    { y: -0.113, rx: 0.063, rz: 0.057 },
    { y: -0.11, rx: 0.057, rz: 0.054 },
    { y: -0.098, rx: 0.061, rz: 0.056 },
    { y: -0.067, rx: 0.064, rz: 0.058 },
    { y: -0.034, rx: 0.067, rz: 0.06 },
    { y: 0.012, rx: 0.068, rz: 0.061 },
    { y: 0.054, rx: 0.07, rz: 0.065 },
    { y: 0.09, rx: 0.066, rz: 0.06 },
    { y: 0.122, rx: 0.054, rz: 0.052 },
    { y: 0.149, rx: 0.039, rz: 0.04 },
    { y: 0.16, rx: 0.02, rz: 0.023 },
  ];
  const mesh = new THREE.Mesh(
    garmentPanel(
      rings,
      [
        { angle: 1.4 * side, y: -0.05, height: 0.09, width: 0.23, depth: -0.008, tilt: 3 },
        { angle: -0.4 * side, y: -0.085, height: 0.045, width: 0.46, depth: 0.007, tilt: -7 },
        { angle: 2.8, y: 0.03, height: 0.09, width: 0.32, depth: 0.006, tilt: 3 },
      ],
      24,
    ),
    shadedCloth(body),
  );
  mesh.castShadow = mesh.receiveShadow = true;
  return mesh;
}

export function addSeatedTrousers(parent: THREE.Group, x: number, body: Material, seam: Material) {
  // Continuous seat-to-cuff fabric covers the bent knee, with the warp
  // following the leg around the knee rather than restarting on a joint cap.
  const path = new THREE.CatmullRomCurve3([
    vec(x, 0.068, 0.31),
    vec(x, 0.12, 0.306),
    vec(x, 0.32, 0.295),
    vec(x, 0.433, 0.297),
    vec(x, 0.481, 0.259),
    vec(x, 0.484, 0.184),
    vec(x, 0.475, 0.074),
    vec(x, 0.463, -0.045),
  ]);
  const surface = (u: number, t: number) => {
    const p = path.getPoint(t),
      tangent = path.getTangent(t);
    const a = (u - 0.5) * tau,
      c = Math.cos(a),
      s = Math.sin(a);
    const width = 0.059 + 0.013 * Math.sin(Math.PI * t) + 0.022 * THREE.MathUtils.smoothstep(t, 0.5, 0.85);
    const knee = gaussian((t - 0.54) / 0.13);
    const hang = 0.004 * Math.cos(5 * a + 1.9 * t) * gaussian((t - 0.22) / 0.3);
    const crease =
      0.009 * gaussian((t - 0.35 - 0.11 * s) / 0.055) - 0.005 * gaussian((t - 0.31 - 0.1 * s) / 0.048);
    const breakAtShoe = 0.008 * gaussian((t - 0.075 - 0.031 * c) / 0.035);
    const r = width + hang + crease + breakAtShoe;
    p.x += s * r;
    const front = c * (0.94 * r + 0.01 * knee);
    p.y -= tangent.z * front;
    p.z += tangent.y * front;
    return p;
  };
  const leg = piece(parent, panel(surface, 24, 32, 0.45, 0.78), body);
  leg.name = x < 0 ? "Left seated trouser leg" : "Right seated trouser leg";
  const out = x < 0 ? 0.248 : 0.752;
  binding(
    parent,
    sample(22, (v) => surface(out, v)),
    0.0022,
    seam,
  );
  binding(
    parent,
    sample(24, (u) => surface(u, 0.013)),
    0.0027,
    seam,
  );
}

// The deltoid and adjoining biceps touch over a patch. Across that patch
// both skins use the same deltoid normal field so their highlights continue
// through the junction. Outside it each keeps its own anatomical relief.
export function blendDeltoidNormals(geometry: THREE.BufferGeometry, toChest: THREE.Matrix4) {
  const p = new THREE.Vector3(),
    normal = new THREE.Vector3(),
    cap = new THREE.Vector3();
  const inverse = toChest.clone().invert();
  const positions = geometry.getAttribute("position"),
    normals = geometry.getAttribute("normal");
  for (let i = 0; i < positions.count; i++) {
    p.fromBufferAttribute(positions, i).applyMatrix4(toChest);
    const weight =
      THREE.MathUtils.smoothstep(Math.abs(p.x), 0.145, 0.19) *
      THREE.MathUtils.smoothstep(p.y, 0.115, 0.175) *
      (1 - THREE.MathUtils.smoothstep(p.y, 0.33, 0.375));
    if (!weight) continue;
    const side = Math.sign(p.x);
    cap
      .set((p.x - side * 0.207) / 0.091 ** 2, (p.y - 0.221) / 0.146 ** 2, (p.z - 0.009) / 0.108 ** 2)
      .normalize()
      .transformDirection(inverse);
    normal.fromBufferAttribute(normals, i).lerp(cap, weight).normalize();
    normals.setXYZ(i, normal.x, normal.y, normal.z);
  }
}

export function addPorterVest(
  parent: THREE.Group,
  carrier: boolean,
  skin: Material,
  body: Material,
  facing: Material,
) {
  const side = carrier ? 1 : -1;
  const bottom = (a: number) => -0.316 + 0.011 * Math.cos(2 * a + 0.35);
  const point = (a: number, y: number) => chest(a, y, true, side);
  const bareSkin = (u: number, v: number) => {
    const a = (u - 0.5) * tau,
      y = THREE.MathUtils.lerp(0.025, 0.434, v);
    const p = chest(a, y, true, side, true);
    const headY = y - (carrier ? 0.55 : 0.56);
    const throat = THREE.MathUtils.smoothstep(headY, -0.181, -0.136);
    const radius = 0.052 - 0.006 * THREE.MathUtils.smoothstep(headY, -0.136, -0.119);
    p.x = THREE.MathUtils.lerp(p.x, radius * Math.sin(a), throat);
    p.z = THREE.MathUtils.lerp(p.z, radius * Math.cos(a), throat);
    return p;
  };
  const chestSkin = piece(parent, panel(bareSkin, 56, 32, 1.1, 0.41), skin);
  blendDeltoidNormals(chestSkin.geometry, new THREE.Matrix4());
  // Continue the neck's radial normals across the moving join above the clavicles.
  const pos = chestSkin.geometry.getAttribute("position");
  const normals = chestSkin.geometry.getAttribute("normal");
  const n = new THREE.Vector3(), radial = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    const headY = pos.getY(i) - (carrier ? 0.55 : 0.56);
    if (headY <= -0.174) continue;
    radial.set(pos.getX(i), 0, pos.getZ(i)).normalize();
    n.fromBufferAttribute(normals,i).lerp(radial, THREE.MathUtils.smoothstep(headY, -.174, -.14)).normalize();
    normals.setXYZ(i, n.x, n.y, n.z);
  }

  // Front and back share the side seam up to the armpit. Above it both
  // cut edges turn in toward the neck and meet a continuous shoulder strap.
  const strapInside = 0.51,
    underarm = 0.66;
  const cutAngle = (v: number) =>
    Math.PI / 2 -
    0.55 * Math.sin(Math.PI * 0.5 * Math.sqrt(THREE.MathUtils.clamp((v - underarm) / (1 - underarm), 0, 1)));
  const shoulderHeight = (q: number, back: boolean) => {
    const neckline = THREE.MathUtils.smoothstep(q, 0, strapInside);
    const armhole = THREE.MathUtils.smoothstep(q, strapInside, 1);
    return (back ? 0.293 : 0.205) + (back ? 0.052 : 0.132) * neckline - 0.06 * armhole;
  };
  const bodice = (q: number, v: number, back: boolean) => {
    const a = back ? Math.PI - q * cutAngle(v) : q * cutAngle(v);
    // The front and back join at the exact same height all the way to
    // the armpit, regardless of their different neckline depths.
    const cut = THREE.MathUtils.smoothstep(v, underarm, 1);
    const y = THREE.MathUtils.lerp(bottom(a), 0.29, v) + (shoulderHeight(Math.abs(q), back) - 0.29) * cut;
    return point(a, y);
  };
  const strap = (q: number, t: number, side: number) => {
    const a =
      side *
      THREE.MathUtils.lerp(q * cutAngle(1), Math.PI - q * cutAngle(1), THREE.MathUtils.smoothstep(t, 0, 1));
    const height = THREE.MathUtils.lerp(shoulderHeight(q, false), shoulderHeight(q, true), t);
    const peak = THREE.MathUtils.lerp(0.046, 0.059, (q - strapInside) / (1 - strapInside));
    return point(a, height + peak * Math.sin(t * Math.PI));
  };
  for (const back of [false, true]) {
    const bodySurface = (u: number, v: number) => bodice((back ? 1 - u : u) * 2 - 1, v, back);
    piece(parent, drape(bodySurface, 40, 35, 0.63, 0.72), shadedCloth(body));
    binding(
      parent,
      sample(26, (t) => bodice((2 * t - 1) * strapInside, 1, back)),
      0.0032,
      facing,
    );
    for (const lateral of [-1, 1]) {
      binding(
        parent,
        sample(18, (t) => bodice(lateral, THREE.MathUtils.lerp(underarm, 1, t), back)),
        0.0032,
        facing,
      );
    }
  }
  for (const lateral of [-1, 1]) {
    piece(
      parent,
      panel((u, v) => strap(THREE.MathUtils.lerp(strapInside, 1, u), v, lateral), 16, 24, 0.102, 0.2),
      body,
    );
    binding(
      parent,
      sample(24, (t) => strap(strapInside, t, lateral)),
      0.0032,
      facing,
    );
    binding(
      parent,
      sample(24, (t) => strap(1, t, lateral)),
      0.0032,
      facing,
    );
    binding(
      parent,
      sample(18, (t) => bodice(lateral, t * underarm, false)),
      0.0022,
      facing,
    );
  }
  const placket = (u: number, v: number) => {
    const a = -0.05 + 0.115 * u,
      y = THREE.MathUtils.lerp(-0.26, shoulderHeight(Math.abs(a / cutAngle(1)), false) - 0.005, v);
    const p = point(a, y);
    p.z += 0.0028;
    return p;
  };
  piece(parent, panel(placket, 3, 18, 0.028, 0.47), facing);
  for (const y of [-0.105, 0.014, 0.132]) {
    const front = point(0, y);
    front.z += 0.006;
    const toggle = piece(parent, new THREE.CapsuleGeometry(0.0045, 0.022, 3, 7), facing);
    toggle.position.copy(front);
    toggle.rotation.z = Math.PI / 2 - 0.07;
    const knot = piece(parent, new THREE.SphereGeometry(0.007, 8, 6), facing);
    knot.position.copy(front);
    knot.position.x += 0.012;
    knot.position.z += 0.002;
  }
}

export function addTuckedWaist(parent: THREE.Group, body: Material, facing: Material) {
  const waist = piece(
    parent,
    garmentPanel(
      [
        { y: -0.408, rx: 0.177, rz: 0.122 },
        { y: -0.389, rx: 0.193, rz: 0.139 },
        { y: -0.345, rx: 0.22, rz: 0.154 },
        { y: -0.33, rx: 0.222, rz: 0.158 },
        { y: -0.32, rx: 0.22, rz: 0.155 },
        { y: -0.304, rx: 0.225, rz: 0.162 },
        { y: -0.291, rx: 0.226, rz: 0.163 },
        { y: -0.284, rx: 0.224, rz: 0.162 },
        { y: -0.268, rx: 0.219, rz: 0.157 },
        { y: -0.257, rx: 0.217, rz: 0.153 },
      ],
      [{ angle: 1.45, y: -0.31, height: 0.065, width: 0.6, depth: 0.008, tilt: -4 }],
      32,
    ),
    shadedCloth(body),
  );
  const stitch = sample(36, (t) =>
    vec(0.226 * Math.sin(t * tau), -0.295 + 0.009 * Math.sin(t * tau + 0.45), 0.162 * Math.cos(t * tau)),
  );
  binding(waist, stitch, 0.0018, facing);
}

export function addRolledShorts(leg: THREE.Group, side: number, cloth: Material, facing: Material) {
  const mesh = piece(
    leg,
    garmentPanel(
      [
        { y: -0.351, rx: 0.074, rz: 0.073 },
        { y: -0.347, rx: 0.081, rz: 0.078 },
        { y: -0.333, rx: 0.087, rz: 0.08 },
        { y: -0.322, rx: 0.089, rz: 0.084 },
        { y: -0.306, rx: 0.086, rz: 0.082 },
        { y: -0.298, rx: 0.081, rz: 0.074 },
        { y: -0.268, rx: 0.091, rz: 0.087 },
        { y: -0.214, rx: 0.096, rz: 0.09 },
        { y: -0.148, rx: 0.1, rz: 0.098 },
        { y: -0.078, rx: 0.103, rz: 0.104 },
        { y: 0.018, rx: 0.105, rz: 0.103 },
        { y: 0.07, rx: 0.096, rz: 0.088 },
      ],
      [
        { angle: 0.68 * side, y: -0.16, height: 0.14, width: 0.22, depth: 0.011, tilt: 2.4 * side },
        { angle: -1.08 * side, y: -0.12, height: 0.13, width: 0.28, depth: -0.012, tilt: -2.8 * side },
        { angle: 2.35 * side, y: -0.19, height: 0.11, width: 0.26, depth: 0.008, tilt: 3.1 * side },
      ],
      28,
    ),
    shadedCloth(cloth),
  );
  binding(
    mesh,
    [vec(side * 0.084, -0.34, 0), vec(side * 0.089, -0.32, 0), vec(side * 0.083, -0.298, 0)],
    0.0023,
    facing,
  );
}

// A strip has two bound hems and a soft channel across its width. The path
// follows the shoulder or waistband, including the face-turn over its edge.
export function addWorkTowel(parent: THREE.Group, carrier: boolean, fabric: Material, stripe: Material) {
  const waistPath = new THREE.CatmullRomCurve3([
    vec(0.135, -0.47, 0.13),
    vec(0.146, -0.401, 0.14),
    vec(0.137, -0.33, 0.151),
    vec(0.136, -0.273, 0.132),
    vec(0.155, -0.27, 0.107),
    vec(0.171, -0.35, 0.126),
    vec(0.186, -0.45, 0.132),
    vec(0.175, -0.53, 0.141),
  ]);
  const shoulderTowel = (u: number, v: number) => {
    // Both hems sample the actual front and back panels. This lets the towel
    // follow the vest's bias creases and stay above its bound shoulder strap.
    const front = -0.59 + (u - 0.5) * 0.42;
    const back = -Math.PI - front;
    const relief = 0.0085 + 0.0017 * Math.sin(u * tau + 2.2 * v);
    const onVest = (a: number, y: number) => {
      const p = chest(a, y, true, 1);
      p.x += Math.sin(a) * relief;
      p.z += Math.cos(a) * relief;
      return p;
    };
    if (v <= 0.44) return onVest(front, THREE.MathUtils.lerp(-0.027 + 0.008 * u, 0.285, v / 0.44));
    if (v >= 0.73) return onVest(back, THREE.MathUtils.lerp(0.285, 0.14 + 0.008 * u, (v - 0.73) / 0.27));
    const across = (v - 0.44) / 0.29;
    const a = THREE.MathUtils.lerp(front, back, across);
    const x = THREE.MathUtils.lerp(onVest(front, 0.285).x, onVest(back, 0.285).x, across);
    // Follow the shoulder's upper contour at this width. Holding the cloth
    // width across the crest keeps the shoulder blade in contact behind it.
    let lo = 0.285,
      hi = 0.404;
    for (let i = 0; i < 10; i++) {
      const y = (lo + hi) * 0.5;
      if (onVest(a, y).x < x) lo = y;
      else hi = y;
    }
    const p = onVest(a, (lo + hi) * 0.5);
    p.y += 0.0025 * Math.sin(across * Math.PI);
    return p;
  };
  const tuckedTowel = (u: number, v: number) => {
    const center = waistPath.getPoint(v);
    const t = waistPath.getTangent(v);
    const across = vec(1, 0, 0).addScaledVector(t, -t.x).normalize();
    const out = across.clone().cross(t).normalize();
    const width = 0.057 * (1 - 0.22 * Math.sin(v * Math.PI));
    center.addScaledVector(across, (u - 0.5) * width);
    center.addScaledVector(out, 0.004 * Math.sin(u * tau + v * 4) + 0.003 * Math.cos(u * Math.PI * 3 - v));
    return center;
  };
  const surface = carrier ? shoulderTowel : tuckedTowel;
  piece(parent, panel(surface, 10, 48, 0.075, carrier ? 0.82 : 0.48), fabric);
  for (const end of [0.04, 0.071, 0.948]) {
    piece(
      parent,
      panel(
        (u, v) => {
          const p = surface(u, end + (v - 0.5) * 0.009);
          p.z += end > 0.9 && carrier ? -0.0015 : 0.0015;
          return p;
        },
        8,
        1,
        0.07,
        0.006,
      ),
      stripe,
    );
  }
}
