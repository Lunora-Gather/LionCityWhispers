import * as THREE from "three";

type HandPose = "relaxed" | "resting" | "wrap" | "hook" | "pinch";
type Side = -1 | 1;
type Section = { point: THREE.Vector3; width: number; depth: number };
const tau = 2 * Math.PI;
const gauss = (value: number) => Math.exp(-value * value);
const v = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const linear = THREE.MathUtils.lerp;

// Little, ring, middle and index. The wrist-to-knuckle arch recedes towards the little finger.
const joints = [
  { x: -0.0296, y: -0.071, length: 0.061, width: 0.0072, spread: -0.12 },
  { x: -0.0107, y: -0.08, length: 0.074, width: 0.0084, spread: -0.055 },
  { x: 0.0091, y: -0.085, length: 0.081, width: 0.0089, spread: 0.005 },
  { x: 0.0289, y: -0.081, length: 0.074, width: 0.0085, spread: 0.089 },
];
const handMaterials = new WeakMap<THREE.MeshStandardMaterial, THREE.MeshStandardMaterial>();

let skinDetail: THREE.DataTexture | undefined;

// One relief atlas covers the back, palm, phalanges and nails. Its coordinates
// follow the skin, so a crease stays over its joint as the gripping arc changes.
function skinRelief() {
  if (skinDetail) return skinDetail;
  const size = 384,
    pixels = new Uint8Array(size * size * 4);
  for (let j = 0; j < size; j++) {
    const v = (j + 0.5) / size;
    for (let i = 0; i < size; i++) {
      const u = (i + 0.5) / size;
      const grain = Math.sin(i * 17.3 + j * 71.7) * 14372.47;
      const noise = grain - Math.floor(grain);
      let crease = 0,
        slope = 0;
      if (v >= 0.48 && v < 0.98) {
        const x = (u < 0.5 ? u : u - 0.5) * 4 - 1,
          t = (v - 0.48) / 0.5;
        const line = (y: number, spread: number, strength: number, extent: number) => {
          const d = t - y;
          crease += gauss(d / spread) * strength * extent;
          slope += gauss((d + 0.014) / (0.012 + spread)) * strength * 0.21 * extent;
        };
        const inside = Math.max(0, 1 - Math.abs(x) ** 4);
        if (u > 0.5) {
          // Transverse flexion furrows meet the arc around the thumb pad.
          line(0.74 - 0.12 * x - 0.11 * x * x, 0.009, 0.26, inside);
          line(0.56 + 0.15 * x + 0.06 * Math.cos(2.4 * x), 0.008, 0.22, inside);
          line(
            0.25 + 0.3 * x + 0.51 * x * x,
            0.01,
            0.24,
            inside * THREE.MathUtils.smoothstep(x, -0.04, 0.35),
          );
          line(0.16 + 0.024 * x + 0.026 * x * x, 0.009, 0.14, inside);
        } else {
          const k = Math.cos((x + 0.02) * 4 * Math.PI);
          const bumps = 0.36 + 0.64 * Math.max(0, k) ** 2;
          line(0.87 + 0.018 * k + 0.018 * x, 0.01, 0.17, inside * bumps);
          line(0.907 + 0.018 * k + 0.018 * x, 0.006, 0.11, inside * bumps);
          line(0.12 + 0.017 * x - 0.023 * x * x, 0.008, 0.095, inside);
        }
      } else if (v >= 0.04 && v < 0.43) {
        const t = (v - 0.04) / 0.39,
          a = u * tau;
        const d = Math.sin(a),
          active = d > 0 ? 0.6 + 0.34 * d : Math.max(0, -d);
        for (const knuckle of [0.37, 0.68]) {
          const y = knuckle + 0.016 * Math.cos(a * 2 + 0.6) + 0.005 * Math.sin(5 * a);
          crease += active * (0.18 * gauss((t - y) / 0.013) + 0.12 * gauss((t - y - 0.047) / 0.011));
          slope += active * 0.04 * gauss((t - y - 0.024) / 0.012);
        }
      }
      const fine = 0.009 * Math.sin(2 * Math.PI * (u * 83 + v * 91) + 0.9 * Math.sin(tau * v * 9));
      const value = THREE.MathUtils.clamp(0.965 - crease + slope + fine + 0.032 * (noise - 0.5), 0.62, 1);
      const q = (j * size + i) * 4;
      pixels[q] = Math.round(255 * value);
      pixels[q + 1] = Math.round(255 * (value - 0.057 * crease));
      pixels[q + 2] = Math.round(255 * (value - 0.046 * crease));
      pixels[q + 3] = 255;
    }
  }
  skinDetail = new THREE.DataTexture(pixels, size, size);
  skinDetail.colorSpace = THREE.LinearSRGBColorSpace;
  skinDetail.magFilter = THREE.LinearFilter;
  skinDetail.minFilter = THREE.LinearMipmapLinearFilter;
  skinDetail.generateMipmaps = true;
  skinDetail.needsUpdate = true;
  return skinDetail;
}

/** Wrist at the origin, fingers down (-Y), palm facing +Z. The right thumb is on +X.
 * Cylindrical grips lie along X. gripCenter and the optional elbow position use mesh-local metres.
 */
export function createHumanHand(
  skin: THREE.MeshStandardMaterial,
  side: Side,
  pose: HandPose,
  radius = 0.018,
  elbow?: THREE.Vector3,
) {
  const xyz: number[] = [],
    rgb: number[] = [],
    uv: number[] = [],
    indices: number[] = [];
  const seams: number[][] = [];
  const base = skin.color,
    warm = base.clone().lerp(new THREE.Color(0xb96f64), 0.2);
  const nail = base.clone().lerp(new THREE.Color(0xd89991), 0.56).lerp(new THREE.Color(0xeed3bd), 0.23);
  const nailEdge = nail.clone().lerp(new THREE.Color(0xe8d8be), 0.56);
  const color = new THREE.Color();
  const gripCenter = pose === "pinch" ? v(0, -0.132, 0.027) : v(0, -0.084, 0.014 + radius);
  const clampedGrip = pose === "wrap" || pose === "hook";
  const ringSteps = 16;

  function vertex(point: THREE.Vector3, tint: THREE.Color, u = 0.25, texV = 0.02) {
    uv.push(u, texV);
    const index = xyz.length / 3;
    xyz.push(point.x * side, point.y, point.z);
    rgb.push(tint.r, tint.g, tint.b);
    return index;
  }

  function tri(a: number, b: number, c: number) {
    if (side === 1) indices.push(a, b, c);
    else indices.push(a, c, b);
  }

  function bridge(a: number[], b: number[], loop = true) {
    for (let i = 0; i < (loop ? a.length : a.length - 1); i++) {
      const j = (i + 1) % a.length;
      tri(a[i], a[j], b[i]);
      tri(a[j], b[j], b[i]);
    }
  }

  // Build the dorsal and palmar skin as joined surfaces. Their last row splits
  // into the four finger rings; the V between two knuckles is a shared vertex.
  const split = ringSteps / 2;
  const cols = joints.length * split;
  const webs = [-0.0395, -0.0201, -0.0008, 0.019, 0.0388];
  const dorsal: number[][] = [],
    palmar: number[][] = [];
  const palmRows = [
    // y fraction, half-width, dorsal depth, palmar depth
    [-0.19, 0.0278, 0.0165, 0.017],
    [0, 0.029, 0.0175, 0.018],
    [0.09, 0.03, 0.017, 0.019],
    [0.22, 0.033, 0.0165, 0.0205],
    [0.39, 0.037, 0.016, 0.022],
    [0.55, 0.04, 0.0155, 0.0215],
    [0.69, 0.041, 0.015, 0.02],
    [0.81, 0.0415, 0.014, 0.0175],
    [0.91, 0.041, 0.0125, 0.0153],
    [0.965, 0.04, 0.011, 0.012],
    [1, 0.0395, 0.009, 0.009],
  ];
  for (let j = 0; j < palmRows.length; j++) {
    const [t, halfWidth, back, front] = palmRows[j];
    const last = j === palmRows.length - 1,
      splitWeight = THREE.MathUtils.smoothstep(t, 0.79, 1);
    const backRow: number[] = [],
      frontRow: number[] = [];
    for (let c = 0; c <= cols; c++) {
      const digit = Math.min(3, Math.floor(c / split)),
        f = (c - digit * split) / split;
      const phi = f * Math.PI;
      const across = linear(webs[digit], webs[digit + 1], (1 - Math.cos(phi)) * 0.5);
      const nx = across / (across < 0 ? -webs[0] : webs[4]);
      const x = nx * halfWidth + 0.0024 * gauss((t - 0.43) / 0.23);
      const naturalEnd = -0.084 + 0.014 * gauss((nx + 1) / 0.63) + 0.0027 * nx * nx;
      const webEnd = clampedGrip ? gripCenter.y : naturalEnd;
      const y = t * webEnd - splitWeight * 0.0028 * Math.sin(phi);
      const envelope = Math.pow(Math.max(0, 1 - nx * nx), 0.39);
      const tips = Math.max(0, Math.sin(phi));
      const crown = linear(envelope, tips, splitWeight);
      const palmZ = clampedGrip ? 0.005 * t : 0.0015 * t;
      const knuckle = 0.0033 * gauss((t - 0.78) / 0.18) * (0.16 + 0.84 * tips * tips);
      const tendon = 0.0017 * Math.pow(tips, 3) * gauss((t - 0.52) / 0.29);
      const thumbPad = 0.008 * gauss((nx - 0.59) / 0.31) * gauss((t - 0.42) / 0.27);
      const heel = 0.0045 * gauss((nx + 0.57) / 0.3) * gauss((t - 0.35) / 0.31);
      const hollow = 0.0038 * gauss(nx / 0.36) * gauss((t - 0.57) / 0.27);
      const backZ = palmZ - back * crown - (1 - splitWeight) * (knuckle + tendon) * envelope;
      const frontZ = palmZ + front * crown + (1 - splitWeight) * (thumbPad + heel - hollow) * envelope;
      const mark = Math.min(1, 0.35 * t * t + (0.35 * knuckle) / 0.0033);
      const texU = 0.25 + nx * 0.241,
        texV = 0.48 + 0.5 * THREE.MathUtils.clamp(t, 0, 1);
      backRow.push(vertex(v(x, y, backZ), color.copy(base).lerp(warm, mark), texU, texV));
      const join = c === 0 || c === cols || (last && c % split === 0);
      const frontIndex = vertex(
        v(x, y, join ? backZ : frontZ),
        color.copy(base).lerp(warm, 0.4 + 0.3 * t),
        texU + 0.5,
        texV,
      );
      frontRow.push(frontIndex);
      if (join) seams.push([backRow[c], frontIndex]);
    }
    if (j) {
      bridge(dorsal[j - 1], backRow, false);
      bridge(frontRow, palmar[j - 1], false);
    }
    dorsal.push(backRow);
    palmar.push(frontRow);
  }
  const wristRing = dorsal[0].concat(palmar[0].slice(1, -1).reverse());
  if (elbow) {
    // For a planted palm the bend is fixed. Continue the same skin rings
    // around the heel of the hand and up the forearm into the rolled sleeve.
    const rim = wristRing.map(i => v(xyz[3*i]*side, xyz[3*i+1], xyz[3*i+2]));
    const center = rim.reduce((sum, p) => sum.add(p), v(0,0,0)).divideScalar(rim.length);
    const up = v(0,1,0);
    // Build in the right-hand frame; vertex() mirrors the completed limb.
    const end = v(elbow.x * side, elbow.y, elbow.z);
    const axis = end.clone().sub(center).normalize();
    const path = new THREE.CubicBezierCurve3(center, center.clone().addScaledVector(up,.034),
      end.clone().addScaledVector(axis,-end.distanceTo(center)*.38), end);
    let prev = wristRing;
    for (const [t, width, depth] of [[.07,.029,.020],[.17,.030,.024],[.32,.033,.029],
      [.52,.038,.034],[.72,.043,.040],[.89,.042,.039],[1,.036,.033]]) {
      const turn = new THREE.Quaternion().setFromUnitVectors(up, path.getTangent(t));
      const mid = path.getPoint(t);
      const row = rim.map(p => vertex(v((p.x-center.x)*width/.0278, 0,
        (p.z-center.z)*depth/.017).applyQuaternion(turn).add(mid), base));
      bridge(row, prev);
      prev = row;
    }
  } else {
    const cap = vertex(v(0, 0.017, 0), base);
    for (let c = 0; c < cols; c++) {
      tri(cap, dorsal[0][c + 1], dorsal[0][c]);
      tri(cap, palmar[0][c], palmar[0][c + 1]);
    }
  }

  function digitTube(path: THREE.CatmullRomCurve3, width: number, thumb: boolean, firstRing?: number[]) {
    // Retain a flatter nail side and a thick distal pad. Each joint has a broad
    // knuckle on the outer bend and a shallow crease on the flexing side.
    const times = [
      0, 0.08, 0.18, 0.27, 0.34, 0.37, 0.405, 0.44, 0.5, 0.58, 0.64, 0.68, 0.715, 0.75, 0.8, 0.86, 0.91,
      0.945, 0.967, 0.985, 0.995,
    ];
    const across = v(1, 0, 0),
      axis = v(0, 0, 0),
      back = v(0, 0, 0),
      center = v(0, 0, 0);
    function section(t: number): Section {
      path.getPointAt(t, center);
      path.getTangentAt(t, axis);
      if (thumb) across.set(0.6, 0.44, -0.67);
      else across.set(1, 0, 0);
      across.addScaledVector(axis, -axis.dot(across)).normalize();
      back.crossVectors(across, axis).normalize();
      let r = width * (1 - 0.29 * t + 0.1 * gauss((t - 0.37) / 0.08) + 0.065 * gauss((t - 0.68) / 0.068));
      if (t > 0.91) r *= Math.sqrt(Math.max(0.005, 1 - ((t - 0.91) / 0.09) ** 2));
      return { point: center, width: r, depth: r * (0.94 + 0.15 * gauss((t - 0.85) / 0.16)) };
    }
    function pointAt(sec: Section, t: number, ang: number, lift = 0) {
      const u = -Math.cos(ang),
        w = Math.sin(ang);
      const joint = gauss((t - 0.38) / 0.075) + 0.63 * gauss((t - 0.68) / 0.05);
      const dorsal = w > 0;
      const delta = dorsal
        ? 0.0009 * joint * gauss(u / 0.66)
        : 0.0011 * (gauss((t - 0.405) / 0.027) + 0.74 * gauss((t - 0.715) / 0.025)) * w * w;
      return sec.point
        .clone()
        .addScaledVector(across, (sec.width + lift) * u)
        .addScaledVector(back, (sec.depth + lift) * w + delta);
    }
    let prev = firstRing?.map((idx, i) => {
      const copy = vertex(
        v(xyz[idx * 3] * side, xyz[idx * 3 + 1], xyz[idx * 3 + 2]),
        color.fromArray(rgb, idx * 3),
        i / ringSteps,
        0.04,
      );
      seams.push([idx, copy]);
      return copy;
    });
    if (prev) prev.push(prev[0]);
    for (const t of times) {
      if (t === 0 && firstRing) continue;
      const sec = section(t),
        row: number[] = [];
      for (let i = 0; i <= ringSteps; i++) {
        const ang = (tau * i) / ringSteps,
          w = Math.sin(ang);
        const joint = gauss((t - 0.39) / 0.06) + 0.72 * gauss((t - 0.7) / 0.052);
        const shade = Math.max(0, -w) * 0.28 + 0.24 * joint + 0.3 * t * t;
        row.push(
          vertex(
            pointAt(sec, t, ang),
            color.copy(base).lerp(warm, Math.min(1, shade)),
            i / ringSteps,
            0.04 + 0.39 * t,
          ),
        );
      }
      if (prev) bridge(prev, row, false);
      seams.push([row[0], row[ringSteps]]);
      prev = row;
    }
    const tip = vertex(path.getPointAt(1), warm);
    for (let i = 0; i < ringSteps; i++) tri(prev![i], prev![(i + 1) % ringSteps], tip);

    // A convex translucent-looking nail bed conforms to the distal phalanx.
    // Its rounded cuticle and narrow free edge are part of the same draw.
    let previous: number[] | undefined;
    for (let j = 0; j <= 8; j++) {
      const l = j / 8,
        row: number[] = [];
      for (let i = 0; i <= 10; i++) {
        const nx = i / 5 - 1;
        const t = linear(0.785 + 0.037 * nx * nx, 0.97 - 0.032 * nx * nx, l);
        const sec = section(t);
        const span = (0.72 + 0.07 * Math.sin(Math.PI * l)) * (thumb ? 1.04 : 1);
        const angle = Math.acos(-nx * span);
        const lift = 0.00026 + 0.00016 * (1 - nx * nx) * Math.sin(Math.PI * l);
        color.copy(nail).lerp(nailEdge, THREE.MathUtils.smoothstep(l, 0.83, 1) * 0.78);
        row.push(vertex(pointAt(sec, t, angle, lift), color));
      }
      if (previous) bridge(previous, row, false);
      previous = row;
    }
  }

  for (let i = 0; i < joints.length; i++) {
    const finger = joints[i],
      first = i * split,
      last = first + split;
    const backRing = dorsal[dorsal.length - 1].slice(first, last + 1);
    const frontRing = palmar[palmar.length - 1].slice(first + 1, last).reverse();
    const rootOffset = xyz[backRing[split / 2] * 3 + 1];
    const start = v(finger.x, rootOffset, clampedGrip ? 0.005 : 0.0015);
    let points: THREE.Vector3[];
    if (clampedGrip) {
      const outerRadius = radius + 0.79 * finger.width;
      const angle = Math.min(pose === "hook" ? 3.32 : 4.28, finger.length / outerRadius);
      points = [
        start,
        ...[0.15, 0.36, 0.51, 0.7, 0.84, 1].map((f) => {
          const a = angle * f;
          // Pad contact is centred on each phalanx rather than on the knuckles.
          const r = outerRadius + 0.0018 * (gauss((f - 0.36) / 0.075) + gauss((f - 0.7) / 0.075));
          return v(
            finger.x + finger.spread * 0.031 * f,
            gripCenter.y - r * Math.sin(a),
            gripCenter.z - r * Math.cos(a),
          );
        }),
      ];
    } else if (pose === "pinch") {
      const contact = gripCenter.z - radius - finger.width * 0.73;
      const support = i >= 2,
        y = gripCenter.y + (i - 2.4) * 0.005;
      points = [
        start,
        v(finger.x + 0.001, rootOffset - 0.022, 0.001),
        v(finger.x + 0.002, y + 0.014, contact - 0.009),
        v(finger.x + 0.002, y + 0.002, contact - 0.003),
        v(finger.x + 0.001, y - (support ? 0.01 : 0.002), contact),
      ];
      if (!support)
        for (let n = 2; n < points.length; n++) {
          points[n].y += 0.013 * (2 - i);
          points[n].z -= 0.0025 * (2 - i);
        }
    } else {
      const bend = 0.26 + (3 - i) * 0.13,
        length = finger.length;
      points = [start];
      for (const [f, curl] of [
        [0.4, 0.17],
        [0.35, 0.69],
        [0.25, 1.45],
      ]) {
        const end = points[points.length - 1].clone();
        end.x += length * f * finger.spread;
        end.y -= length * f * Math.cos(bend * curl);
        end.z += length * f * Math.sin(bend * curl);
        points.push(end);
      }
    }
    digitTube(new THREE.CatmullRomCurve3(points), finger.width, false, backRing.concat(frontRing));
  }

  // The thumb sprouts from the thenar eminence, crosses the hand obliquely
  // and approaches a gripped object from the opposite side to the four pads.
  let thumb: THREE.Vector3[];
  if (clampedGrip) {
    const r = radius + 0.007;
    thumb = [v(0.022, -0.03, 0.007), v(0.035, -0.036, 0.013), v(0.045, -0.047, 0.022)];
    for (const [a, x] of [
      [-0.87, 0.042],
      [-1.32, 0.035],
      [-1.87, 0.027],
      [-2.34, 0.016],
    ]) {
      thumb.push(v(x, gripCenter.y - r * Math.sin(a), gripCenter.z - r * Math.cos(a)));
    }
  } else if (pose === "pinch") {
    const front = gripCenter.z + radius + 0.007;
    thumb = [
      v(0.024, -0.034, 0.008),
      v(0.041, -0.051, 0.018),
      v(0.049, -0.074, front + 0.006),
      v(0.046, -0.098, front + 0.014),
      v(0.036, -0.116, front + 0.012),
      v(0.025, -0.129, front),
    ];
  } else if (pose === "resting") {
    // A supported thumb opens alongside the index finger instead of folding
    // under the weight-bearing palm.
    thumb = [
      v(.024,-.028,.006), v(.038,-.042,.013), v(.049,-.057,.016),
      v(.060,-.069,.018), v(.066,-.082,.019), v(.068,-.093,.020),
    ];
  } else {
    thumb = [
      v(0.024, -0.028, 0.006),
      v(0.035, -0.042, 0.012),
      v(0.0445, -0.059, 0.018),
      v(0.049, -0.075, 0.027),
      v(0.052, -0.088, 0.036),
      v(0.049, -0.102, 0.042),
    ];
  }
  digitTube(new THREE.CatmullRomCurve3(thumb), 0.0112, true);

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(xyz, 3));
  geometry.setAttribute("color", new THREE.Float32BufferAttribute(rgb, 3));
  geometry.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  const normals = geometry.getAttribute("normal");
  const n = v(0, 0, 0),
    m = v(0, 0, 0);
  for (const [a, b] of seams) {
    n.fromBufferAttribute(normals, a).add(m.fromBufferAttribute(normals, b)).normalize();
    normals.setXYZ(a, n.x, n.y, n.z);
    normals.setXYZ(b, n.x, n.y, n.z);
  }
  geometry.computeBoundingSphere();
  let material = handMaterials.get(skin);
  if (!material) {
    material = skin.clone();
    material.color.set(0xffffff);
    material.vertexColors = true;
    material.map = material.bumpMap = skinRelief();
    material.bumpScale = 0.00135;
    material.roughness = Math.max(0.68, skin.roughness);
    handMaterials.set(skin, material);
  }
  const hand = new THREE.Mesh(geometry, material);
  hand.name = (side === 1 ? "Right" : "Left") + " hand";
  hand.castShadow = hand.receiveShadow = true;
  hand.userData.gripCenter = gripCenter;
  hand.userData.wristRing = wristRing;
  return hand;
}
