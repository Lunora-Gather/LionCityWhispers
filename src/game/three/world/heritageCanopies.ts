import * as THREE from "three";

function seeded(seed: number) {
  return () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
}

function geometry(positions: number[], indices: number[], colors: number[], uv: number[] = []) {
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
  if (uv.length) geo.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

function addTint(colors: number[], color: THREE.Color, value: number) {
  colors.push(color.r * value, color.g * value, color.b * value);
}

// A branchlet fills each atlas cell from its woody base to its green terminal
// bud. The clear space between the alternate leaves carries through the mip chain.
function banyanShootAtlas() {
  if (typeof document === "undefined") return null;
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 1024;
  const ctx = canvas.getContext("2d");
  if (!ctx || typeof ctx.bezierCurveTo !== "function") return null;
  const rng = seeded(889125);
  const cell = canvas.width / 2;
  for (let n = 0; n < 3; n++) {
    ctx.save();
    ctx.translate((n % 2) * cell, Math.floor(n / 2) * cell);
    const curl = (n - 1.3) * 15;
    const spineX = (t: number) => 250 + curl * t + 13 * Math.sin(t * Math.PI);
    const spineY = (t: number) => 504 - 455 * t;
    ctx.strokeStyle = "#877c51";
    ctx.lineCap = "round";
    ctx.lineWidth = 4.0;
    ctx.beginPath();
    ctx.moveTo(spineX(0), spineY(0));
    ctx.quadraticCurveTo(277 + curl / 2, 282, spineX(1), spineY(1));
    ctx.stroke();
    for (let j = 0; j < 5; j++) {
      for (const side of [-1, 1]) {
        const t = 0.09 + j * 0.187 + rng() * 0.032 + (side === 1 ? 0.042 : 0);
        const xStart = spineX(t),
          yStart = spineY(t);
        const spread = (64 + 110 * Math.sin((0.13 + t * 0.82) * Math.PI)) * (0.89 + rng() * 0.22);
        const xEnd = xStart + side * spread;
        const yEnd = yStart - 19 - rng() * 37;
        ctx.strokeStyle = "#8b824f";
        ctx.lineWidth = 2.9 - t;
        ctx.beginPath();
        ctx.moveTo(xStart, yStart);
        ctx.quadraticCurveTo(xStart + side * spread * 0.46, yStart - 3, xEnd, yEnd);
        ctx.stroke();
        for (let k = 0; k < 3; k++) {
          const f = 0.13 + k * 0.38;
          const x = xStart + (xEnd - xStart) * f;
          const y = yStart + (yEnd - yStart) * f * f;
          const a =
            Math.atan2(yEnd - yStart, xEnd - xStart) +
            side * (k === 2 ? 0 : k % 2 ? 0.8 : -0.95) +
            (rng() - 0.5) * 0.33;
          const length = (69 + 26 * rng()) * (1 - 0.17 * t),
            w = length * (0.21 + 0.065 * rng());
          ctx.save();
          ctx.translate(x, y);
          ctx.rotate(a);
          const light = 30 + rng() * 13 + j * 0.9;
          const hue = 78 + rng() * 31;
          const bend = (rng() - 0.5) * w * 0.65;
          const leafColor = ctx.createLinearGradient(0, -w, 0, w);
          leafColor.addColorStop(0, "hsl(" + hue + ", 29%, " + (light - 4) + "%)");
          leafColor.addColorStop(0.49, "hsl(" + hue + ", 33%, " + (light + 8) + "%)");
          leafColor.addColorStop(0.53, "hsl(" + hue + ", 31%, " + light + "%)");
          leafColor.addColorStop(1, "hsl(" + hue + ", 32%, " + (light - 6) + "%)");
          ctx.fillStyle = leafColor;
          ctx.beginPath();
          ctx.moveTo(0, 0);
          ctx.bezierCurveTo(
            length * 0.2,
            -w * 0.68,
            length * 0.48,
            -w * 1.32,
            length * 0.79,
            bend - w * 0.36,
          );
          ctx.quadraticCurveTo(length * 0.92, bend - w * 0.08, length, bend);
          ctx.bezierCurveTo(length * 0.7, bend + w * 0.17, length * 0.56, w * 1.55, length * 0.22, w * 0.72);
          ctx.quadraticCurveTo(length * 0.08, w * 0.31, 0, 0);
          ctx.fill();
          ctx.strokeStyle = "rgba(207,212,143,0.63)";
          ctx.lineWidth = 1.0;
          ctx.beginPath();
          ctx.moveTo(0, 0);
          ctx.quadraticCurveTo(length * 0.68, bend * 0.33, length * 0.94, bend);
          ctx.stroke();
          ctx.strokeStyle = "rgba(188,201,141,0.38)";
          ctx.lineWidth = 0.68;
          for (let v = 1; v <= 5; v++) {
            const u = 0.13 + v * 0.113,
              cy = bend * u * u;
            for (const face of [-1, 1]) {
              ctx.beginPath();
              ctx.moveTo(length * u, cy);
              ctx.quadraticCurveTo(
                length * (u + 0.05),
                cy + face * w * 0.36,
                length * (u + 0.11),
                cy + face * w * 0.76 * Math.sin(Math.PI * u),
              );
              ctx.stroke();
            }
          }
          ctx.restore();
        }
      }
    }
    ctx.restore();
  }
  // A single leathery fig leaf occupies the last cell for the hanging shoots
  // on the canopy's edge. Its folded mesh has its own direction and petiole.
  ctx.save();
  ctx.translate(cell, cell);
  const grad = ctx.createLinearGradient(75, 0, 443, 0);
  for (const [p, c] of [
    [0, "#526843"],
    [0.36, "#759254"],
    [0.5, "#a1b168"],
    [0.51, "#6c8650"],
    [0.84, "#597645"],
    [1, "#425937"],
  ] as const)
    grad.addColorStop(p, c);
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.moveTo(256, 502);
  ctx.bezierCurveTo(200, 463, 73, 380, 88, 244);
  ctx.bezierCurveTo(100, 140, 210, 84, 255, 8);
  ctx.bezierCurveTo(276, 58, 382, 101, 418, 202);
  ctx.bezierCurveTo(465, 357, 323, 459, 256, 502);
  ctx.fill();
  ctx.strokeStyle = "rgba(227,214,146,0.81)";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(256, 498);
  ctx.quadraticCurveTo(249, 243, 255, 21);
  ctx.stroke();
  for (let j = 0; j < 8; j++) {
    const at = 443 - j * 46,
      reach = 144 * Math.sin(((at - 8) / 494) * Math.PI);
    for (const side of [-1, 1]) {
      ctx.lineWidth = 1.7;
      ctx.strokeStyle = "rgba(211,213,153,0.63)";
      ctx.beginPath();
      ctx.moveTo(252, at);
      ctx.quadraticCurveTo(253 + side * reach * 0.64, at - 20, 253 + side * reach, at - 73);
      ctx.stroke();
      ctx.lineWidth = 0.8;
      ctx.strokeStyle = "rgba(200,206,148,0.37)";
      for (let k = 1; k < 5; k++) {
        const x = 252 + (side * reach * k) / 6,
          y = at - k * (k + 2) * 1.05;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.quadraticCurveTo(x + side * 2, y - 17, x + side * 11, y - 37);
        ctx.stroke();
      }
    }
  }
  ctx.restore();
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 4;
  return map;
}

function leafMaterial(map: THREE.Texture | null = null) {
  const mat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    map,
    side: THREE.DoubleSide,
    roughness: 0.74,
    alphaTest: map ? 0.32 : 0,
    alphaToCoverage: !!map,
  });
  // Diffuse back lighting of the pale abaxial surface, also visible when the
  // sun falls behind an overlapping spray. Use the same cutouts in shadow.
  mat.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace(
      "#include <color_fragment>",
      "#include <color_fragment>\nif (!gl_FrontFacing) diffuseColor.rgb = diffuseColor.rgb * vec3(1.12,1.14,0.95) + vec3(0.016,0.024,0.008);",
    );
  };
  return mat;
}

// At a distance only the bends are simplified. Every spray and leaflet keeps
// its position and tint, so the crown does not lose leaves when the level changes.
function foliageLevels(mesh: THREE.Mesh, lowIndices: number[], distance: number) {
  const fine = mesh.geometry;
  const coarse = new THREE.BufferGeometry();
  for (const attribute of Object.keys(fine.attributes))
    coarse.setAttribute(attribute, fine.attributes[attribute]);
  coarse.setIndex(lowIndices);
  const far = new THREE.Mesh(coarse, mesh.material);
  far.castShadow = mesh.castShadow;
  far.receiveShadow = mesh.receiveShadow;
  const lod = new THREE.LOD();
  lod.addLevel(mesh, 0);
  lod.addLevel(far, distance, 0.13);
  return lod;
}

function lowFold(indices: number[], start: number, rows: number[], columns: number[]) {
  for (let row = 1; row < rows.length; row++)
    for (let col = 1; col < columns.length; col++) {
      const a = start + rows[row - 1] * 3 + columns[col - 1],
        b = start + rows[row - 1] * 3 + columns[col];
      const c = start + rows[row] * 3 + columns[col - 1],
        d = start + rows[row] * 3 + columns[col];
      indices.push(a, b, c, b, d, c);
    }
}

export function createBanyanCrown(limbs: THREE.CatmullRomCurve3[]) {
  const stems = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 });
  const leaves = leafMaterial(banyanShootAtlas());
  const dispose = () => {
    leaves.map?.dispose();
    leaves.removeEventListener("dispose", dispose);
  };
  leaves.addEventListener("dispose", dispose);
  const rng = seeded(70829);
  // The ascending leaders fill the middle of the spreading scaffold limbs.
  const leaders = [...limbs];
  for (let i = 0; i < 4; i++) {
    const angle = i * 2.39;
    const x = Math.cos(angle),
      z = Math.sin(angle);
    leaders.push(
      new THREE.CatmullRomCurve3([
        new THREE.Vector3(x * 0.4, 4.21, z * 0.4),
        new THREE.Vector3(x * 0.57, 5.13, z * 0.76),
        new THREE.Vector3(x * 0.91, 6.18, z),
        new THREE.Vector3(x * 1.27, 7.06 + i * 0.09, z * 1.43),
      ]),
    );
  }

  return leaders.map((bough, index) => {
    const crown = new THREE.Group();
    const pivot = bough.getPoint(0.52);
    crown.position.copy(pivot);
    const woodPos: number[] = [],
      woodIx: number[] = [],
      woodColor: number[] = [];
    const leafPos: number[] = [],
      leafIx: number[] = [],
      leafColor: number[] = [],
      uv: number[] = [];
    const lowIx: number[] = [];
    const branchColor = new THREE.Color(0x807a66),
      leafTint = new THREE.Color();
    const v = new THREE.Vector3(),
      tangent = new THREE.Vector3();
    const lateral = new THREE.Vector3(),
      cross = new THREE.Vector3(),
      down = new THREE.Vector3(0, 1, 0);
    function limb(points: THREE.Vector3[], radius: number) {
      const start = woodPos.length / 3,
        sides = radius > 0.1 ? 7 : 4;
      for (let i = 0; i < points.length; i++) {
        const t = i / (points.length - 1),
          r = radius * (1 - 0.79 * t);
        tangent
          .subVectors(points[Math.min(i + 1, points.length - 1)], points[Math.max(0, i - 1)])
          .normalize();
        lateral.crossVectors(tangent, down).normalize();
        cross.crossVectors(tangent, lateral);
        for (let j = 0; j < sides; j++) {
          const angle = (j * 2 * Math.PI) / sides;
          v.copy(points[i])
            .sub(pivot)
            .addScaledVector(lateral, r * Math.cos(angle))
            .addScaledVector(cross, r * Math.sin(angle));
          woodPos.push(v.x, v.y, v.z);
          addTint(woodColor, branchColor, 0.74 + 0.24 * t);
          if (!i) continue;
          const a = start + (i - 1) * sides + j,
            b = start + (i - 1) * sides + ((j + 1) % sides);
          woodIx.push(a, b, a + sides, b, b + sides, a + sides);
        }
      }
    }
    if (index >= limbs.length) limb(bough.getPoints(7), 0.215);
    else {
      const end = bough.getPoint(1),
        forward = bough.getTangent(1);
      const elbow = end.clone().addScaledVector(forward, 0.37);
      const tip = end.clone().addScaledVector(forward, 0.75);
      tip.y += 0.25;
      limb([end, elbow, tip], 0.094);
    }

    function spray(base: THREE.Vector3, bearing: number, inclination: number, length: number) {
      const start = leafPos.length / 3,
        cell = Math.floor(rng() * 3);
      lowFold(lowIx, start, [0, 3], [0, 2]);
      const tint = 0.74 + rng() * 0.24;
      leafTint.setRGB(tint * (0.94 + rng() * 0.1), tint, tint * (0.87 + rng() * 0.09));
      tangent.set(Math.cos(bearing), inclination, Math.sin(bearing)).normalize();
      lateral.set(-Math.sin(bearing), 0, Math.cos(bearing));
      lateral.applyAxisAngle(tangent, (rng() - 0.5) * 1.95);
      const w = length * (0.31 + rng() * 0.15);
      const curl = (rng() - 0.37) * 0.2 * length;
      for (let i = 0; i <= 3; i++) {
        const t = i / 3;
        for (let j = 0; j < 3; j++) {
          const side = j - 1;
          v.copy(base)
            .sub(pivot)
            .addScaledVector(tangent, length * t)
            .addScaledVector(lateral, w * side * (0.58 + 0.42 * Math.sin(Math.PI * t * 0.8)));
          v.y += curl * t * t + Math.sin(t * Math.PI) * length * 0.07 - Math.abs(side) * w * 0.25;
          leafPos.push(v.x, v.y, v.z);
          const light = 0.84 + 0.15 * t + 0.026 * side;
          addTint(leafColor, leafTint, light);
          uv.push(((cell % 2) + 0.005 + j * 0.495) / 2, (1 - Math.floor(cell / 2) + 0.005 + t * 0.99) / 2);
          if (i && j) {
            const a = start + i * 3 + j,
              b = a - 1;
            leafIx.push(a - 4, a - 3, b, a - 3, a, b);
          }
        }
      }
    }

    function figLeaf(base: THREE.Vector3, bearing: number, rise: number, length: number, halfWidth: number) {
      const start = leafPos.length / 3;
      lowFold(lowIx, start, [0, 2, 4], [0, 2]);
      const twist = (rng() - 0.52) * 1.28;
      tangent.set(Math.cos(bearing), rise, Math.sin(bearing)).normalize();
      lateral.set(-Math.sin(bearing), 0, Math.cos(bearing)).applyAxisAngle(tangent, twist);
      const maturity = 0.83 + rng() * 0.32;
      leafTint.setRGB(maturity * (0.92 + rng() * 0.12), maturity, maturity * (0.82 + rng() * 0.17));
      for (let row = 0; row <= 4; row++) {
        const t = row / 4,
          widthFactor = [0.03, 0.8, 1, 0.72, 0.02][row];
        for (const side of [-1, 0, 1]) {
          v.copy(base)
            .sub(pivot)
            .addScaledVector(tangent, length * t)
            .addScaledVector(lateral, halfWidth * widthFactor * side);
          v.y +=
            length * (0.1 * Math.sin(Math.PI * t) - 0.18 * t * t) -
            Math.abs(side) * halfWidth * widthFactor * 0.19;
          leafPos.push(v.x, v.y, v.z);
          addTint(leafColor, leafTint, 0.95 + 0.06 * t + 0.02 * side);
          uv.push((1.5 + side * widthFactor * 0.355) / 2, (0.018 + t * 0.966) / 2);
          if (row && side > -1) {
            const a = start + row * 3 + side + 1;
            leafIx.push(a - 4, a - 3, a - 1, a - 3, a, a - 1);
          }
        }
      }
    }

    // Lateral limbs split into twigs; sprays attach along each twig with their
    // stems coincident with the wood. Offsets are stable across scene recreation.
    const upright = index >= limbs.length;
    for (let arm = 0; arm < 10; arm++) {
      const t = 0.17 + arm * 0.084 + rng() * 0.021;
      const origin = bough.getPoint(t);
      const heading = Math.atan2(origin.z, origin.x) + (arm % 2 ? 1 : -1) * (0.41 + rng() * 1.12);
      const reach = (upright ? 1.15 : 1.24) + rng() * 0.94;
      const lift = (upright ? 0.34 : 0.46) + rng() * 1.0;
      const elbow = origin
        .clone()
        .add(
          new THREE.Vector3(
            Math.cos(heading - 0.13) * reach * 0.5,
            lift * 0.69,
            Math.sin(heading - 0.13) * reach * 0.5,
          ),
        );
      const end = origin
        .clone()
        .add(new THREE.Vector3(Math.cos(heading) * reach, lift, Math.sin(heading) * reach));
      const branch = new THREE.QuadraticBezierCurve3(origin, elbow, end);
      limb(branch.getPoints(4), 0.077 + (1 - t) * 0.027);
      for (let fork = 0; fork < 6; fork++) {
        const from = branch.getPoint(0.23 + fork * 0.142);
        const a = heading + (fork % 2 ? 1 : -1) * (0.5 + rng() * 1.08);
        const l = 0.46 + rng() * 0.48,
          h = (rng() - 0.4) * 0.73;
        const tip = from.clone().add(new THREE.Vector3(l * Math.cos(a), h, l * Math.sin(a)));
        const mid = from.clone().lerp(tip, 0.55);
        mid.y += 0.11 + rng() * 0.09;
        const twig = new THREE.QuadraticBezierCurve3(from, mid, tip);
        limb(twig.getPoints(3), 0.026);
        for (let i = 0; i < 4; i++) {
          const spin = i === 3 ? (rng() - 0.5) * 0.5 : (i % 2 ? -1 : 1) * (0.53 + rng() * 0.84);
          spray(twig.getPoint(0.23 + i * 0.252), a + spin, -0.68 + rng() * 1.35, 0.59 + rng() * 0.39);
        }
        if (fork % 2 === 1) {
          const reach = 0.34 + rng() * 0.3,
            sag = (rng() * 0.71 + 0.12) * reach;
          const leaderEnd = tip
            .clone()
            .add(new THREE.Vector3(reach * Math.cos(a), -sag, reach * Math.sin(a)));
          const joint = tip.clone().lerp(leaderEnd, 0.48);
          joint.y += 0.1;
          const leader = new THREE.QuadraticBezierCurve3(tip, joint, leaderEnd);
          limb(leader.getPoints(3), 0.011);
          for (let l = 0; l < 8; l++) {
            const length = 0.116 + rng() * 0.078;
            figLeaf(
              leader.getPoint(0.1 + l * 0.124),
              a + (l % 2 ? 1 : -1) * (0.67 + rng() * 0.75),
              -0.65 + rng() * 0.88,
              length,
              length * (0.22 + rng() * 0.077),
            );
          }
        }
      }
    }
    const wood = new THREE.Mesh(geometry(woodPos, woodIx, woodColor), stems);
    const foliage = new THREE.Mesh(geometry(leafPos, leafIx, leafColor, uv), leaves);
    foliage.name = "Fig leaf sprays";
    wood.castShadow = foliage.castShadow = true;
    wood.receiveShadow = foliage.receiveShadow = true;
    crown.add(wood, foliageLevels(foliage, lowIx, 18));
    return crown;
  });
}

function palmBladeTexture() {
  if (typeof document === "undefined") return null;
  const canvas = document.createElement("canvas");
  canvas.width = 128;
  canvas.height = 384;
  const ctx = canvas.getContext("2d");
  if (!ctx || typeof ctx.bezierCurveTo !== "function") return null;
  const rng = seeded(1784);
  const color = ctx.createLinearGradient(0, 0, 128, 0);
  for (const [t, c] of [
    [0, "#a0ab87"],
    [0.1, "#d0d2b3"],
    [0.44, "#d2d4b5"],
    [0.49, "#edebca"],
    [0.52, "#c3c8a2"],
    [0.91, "#c4c7ab"],
    [1, "#a8af8f"],
  ] as const)
    color.addColorStop(t, c);
  ctx.fillStyle = color;
  ctx.fillRect(0, 0, 128, 384);
  for (let i = 0; i < 72; i++) {
    const x = rng() * 128;
    ctx.strokeStyle = i % 2 ? "rgba(246,242,201,0.30)" : "rgba(85,97,66,0.23)";
    ctx.lineWidth = 0.5 + 0.9 * rng();
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.bezierCurveTo(x + 2.6, 110, x - 1.1, 236, x + 0.8, 384);
    ctx.stroke();
  }
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 4;
  return map;
}

export function createCoconutCrown(seed: number, material: THREE.MeshStandardMaterial) {
  const rng = seeded(seed);
  const positions: number[] = [],
    indices: number[] = [],
    colors: number[] = [];
  const rachis = new THREE.Color(0x9a955b),
    tint = new THREE.Color(),
    v = new THREE.Vector3();
  const drift = rng() * Math.PI * 2;
  const lowIx: number[] = [],
    uv: number[] = [];
  for (let f = 0; f < 19; f++) {
    const age = f / 18;
    const angle = drift + f * 2.399963 + (rng() - 0.5) * 0.14;
    const length = 0.9 + Math.sin(Math.pow(age, 0.74) * 2.4) * 2.32 + rng() * 0.14;
    const lift = 1.96 * (1 - age) + 0.16,
      fall = 0.78 - age * 2.5;
    const bend = (rng() - 0.5) * 0.44;
    function along(t: number) {
      const r = length * t;
      return new THREE.Vector3(
        Math.cos(angle + bend * t) * r,
        0.46 - age * 0.47 + lift * 2.9 * t * (1 - t) + fall * t * t,
        Math.sin(angle + bend * t) * r,
      );
    }
    const spine = positions.length / 3;
    for (let j = 0; j <= 14; j++) {
      const t = j / 14,
        rad = (0.04 + 0.03 * age) * (1 - t) + 0.005;
      const pt = along(t);
      for (let k = 0; k < 4; k++) {
        const c = Math.cos((k * Math.PI) / 2),
          s = Math.sin((k * Math.PI) / 2);
        positions.push(
          pt.x - Math.sin(angle) * rad * c,
          pt.y + rad * s * 0.66,
          pt.z + Math.cos(angle) * rad * c,
        );
        addTint(colors, rachis, 0.75 + 0.18 * s);
        uv.push(0.4, 0.6);
        if (!j) continue;
        const a = spine + (j - 1) * 4 + k,
          b = spine + (j - 1) * 4 + ((k + 1) % 4);
        indices.push(a, a + 4, b, b, a + 4, b + 4);
        lowIx.push(a, a + 4, b, b, a + 4, b + 4);
      }
    }
    const pairs = Math.round(22 + length * 5.5);
    for (let p = 0; p < pairs; p++) {
      for (const side of [-1, 1]) {
        const t = 0.12 + (0.85 / pairs) * (p + (side === 1 ? 0.38 : 0) + 0.16 * rng());
        if (age > 0.82 && rng() < 0.045) continue;
        const leafLength =
          (0.23 + 0.69 * Math.sin(Math.pow(t, 0.76) * Math.PI)) *
          (0.6 + (0.4 * length) / 3.2) *
          (0.87 + rng() * 0.25);
        const bearing = angle + bend * t + side * (1.18 - 0.4 * t + (rng() - 0.5) * 0.21);
        const twist = (rng() - 0.38) * 0.85;
        const across = new THREE.Vector3(-Math.sin(bearing), 0, Math.cos(bearing));
        const from = along(t);
        const pale = age > 0.82 && rng() < 0.19;
        tint.setHSL(
          pale ? 0.155 : 0.216 + rng() * 0.057,
          pale ? 0.3 : 0.38 + rng() * 0.12,
          pale ? 0.32 : 0.235 + rng() * 0.128 + (1 - age) * 0.055,
          THREE.SRGBColorSpace,
        );
        const halfWidth = 0.019 + rng() * 0.012,
          droop = 0.15 + age * 0.42 + rng() * 0.24;
        const start = positions.length / 3;
        lowFold(lowIx, start, [0, 3, 6], [0, 2]);
        for (let i = 0; i <= 6; i++) {
          const k = i / 6,
            width = halfWidth * (0.035 + 0.965 * Math.pow(Math.sin(Math.PI * (0.12 + k * 0.88)), 0.76));
          const height = leafLength * (Math.sin(Math.PI * k) * 0.2 + k * (0.26 - 0.2 * age) - droop * k * k);
          for (const edge of [-1, 0, 1]) {
            v.copy(from);
            v.x += Math.cos(bearing) * leafLength * k;
            v.z += Math.sin(bearing) * leafLength * k;
            v.addScaledVector(across, edge * width);
            v.y += height + Math.abs(edge) * width * 0.35 + edge * width * (0.34 + twist * k);
            positions.push(v.x, v.y, v.z);
            uv.push((edge + 1) / 2, k);
            addTint(colors, tint, (edge === 0 ? 1.24 : edge === 1 ? 1.04 : 0.81) * (1 - 0.15 * k));
            if (i && edge > -1) {
              const a = start + i * 3 + edge + 1;
              indices.push(a - 4, a - 3, a - 1, a - 3, a, a - 1);
            }
          }
        }
      }
    }
  }
  // Two unopened, still-folded leaves stand above the outward arching crown.
  for (let i = 0; i < 2; i++) {
    const angle = drift + 1.5 * i,
      start = positions.length / 3;
    const pale = new THREE.Color(i === 0 ? 0xa6aa6d : 0x999e58);
    for (let j = 0; j <= 4; j++) {
      const t = j / 4,
        l = (0.06 + 0.3 * t) * t,
        r = (0.055 + 0.04 * Math.sin(t * Math.PI)) * (1 - t);
      for (let k = 0; k < 4; k++) {
        const a = angle + (k * Math.PI) / 2 + t * 0.9;
        positions.push(
          Math.cos(angle) * l + Math.cos(a) * r,
          0.15 + t * (1.88 - i * 0.44),
          Math.sin(angle) * l + Math.sin(a) * r,
        );
        addTint(colors, pale, 0.78 + 0.14 * k);
        uv.push(k / 4, t);
        if (j) {
          const a0 = start + (j - 1) * 4 + k,
            b = start + (j - 1) * 4 + ((k + 1) % 4);
          indices.push(a0, a0 + 4, b, b, a0 + 4, b + 4);
          lowIx.push(a0, a0 + 4, b, b, a0 + 4, b + 4);
        }
      }
    }
  }
  const mesh = new THREE.Mesh(geometry(positions, indices, colors, uv), material);
  mesh.castShadow = mesh.receiveShadow = true;
  mesh.name = "Coconut palm fronds";
  return foliageLevels(mesh, lowIx, 17);
}

export function coconutLeafMaterial() {
  const material = leafMaterial(palmBladeTexture());
  material.alphaTest = 0;
  material.alphaToCoverage = false;
  const dispose = () => {
    material.map?.dispose();
    material.removeEventListener("dispose", dispose);
  };
  material.addEventListener("dispose", dispose);
  return material;
}
