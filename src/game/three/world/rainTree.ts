import * as THREE from "three";
import { assetPath } from "../../../utils/assetPath";
import { getBanyanBarkTexture, repeatMasonry } from "./World3DTextures";

type Point = THREE.Vector3;
const tau = 2 * Math.PI;

function randomSource(seed: number) {
  return () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
}

// Four terminal sprays. Each leaf has opposite pinnae, and each pinna carries
// paired, asymmetrical leaflets. Keep the intervening sky in the alpha channel.
function rainTreeAtlas() {
  if (typeof document === "undefined") return null;
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 1024;
  const ctx = canvas.getContext("2d");
  if (!ctx || !ctx.bezierCurveTo || !ctx.rect) return null;
  const random = randomSource(721919);
  function stalk(ax: number, ay: number, bx: number, by: number, width: number, color: string) {
    ctx!.beginPath();
    ctx!.moveTo(ax, ay);
    ctx!.lineTo(bx, by);
    ctx!.lineWidth = width;
    ctx!.strokeStyle = color;
    ctx!.stroke();
  }
  function leaflet(x: number, y: number, angle: number, length: number, sunlight: number) {
    const halfWidth = length * (0.25 + 0.075 * random());
    const hue = 83 + random() * 20,
      lum = 35 + sunlight * 16 + random() * 10;
    ctx!.save();
    ctx!.translate(x, y);
    ctx!.rotate(angle);
    ctx!.beginPath();
    ctx!.moveTo(0, 0);
    ctx!.bezierCurveTo(
      length * 0.19,
      -halfWidth * 0.85,
      length * 0.81,
      -halfWidth * 1.46,
      length,
      -0.12 * halfWidth,
    );
    ctx!.bezierCurveTo(length * 0.91, halfWidth * 0.72, length * 0.43, halfWidth * 0.89, 0, 0);
    ctx!.fillStyle = "hsl(" + hue + ",34%," + lum + "%)";
    ctx!.fill();
    ctx!.beginPath();
    ctx!.moveTo(0, 0);
    ctx!.quadraticCurveTo(length * 0.57, -halfWidth * 0.32, length * 0.93, -halfWidth * 0.13);
    ctx!.strokeStyle = "hsla(66,34%,70%,0.48)";
    ctx!.lineWidth = 0.75;
    ctx!.stroke();
    ctx!.restore();
  }
  for (let variant = 0; variant < 4; variant++) {
    ctx.save();
    ctx.translate((variant % 2) * 512, Math.floor(variant / 2) * 512);
    ctx.beginPath();
    ctx.rect(0, 0, 512, 512);
    ctx.clip();
    ctx.lineCap = "round";
    const bend = (random() - 0.5) * 45;
    stalk(258, 508, 253 + bend, 60, 3.4, "#73694a");
    for (let level = 0; level < 4; level++)
      for (const side of [-1, 1]) {
        const f = 0.08 + level * 0.235 + (side === -1 ? 0 : 0.053);
        const x = 258 + (bend - 5) * f,
          y = 508 - f * 448;
        const length = (level === 3 ? 102 : 156) * (0.93 + 0.14 * random());
        const a = -Math.PI / 2 + side * (0.75 + random() * 0.33);
        const dx = Math.cos(a),
          dy = Math.sin(a);
        stalk(x, y, x + dx * length, y + dy * length, 2.5, "#8a894b");
        for (let pair = 0; pair < 4; pair++)
          for (const sign of [-1, 1]) {
            const along = length * (0.17 + pair * 0.22 + (sign < 0 ? 0 : 0.025));
            const px = x + along * dx,
              py = y + along * dy;
            const b = a + sign * (0.77 + 0.13 * pair);
            const ux = Math.cos(b),
              uy = Math.sin(b);
            const size = length * (0.27 + pair * 0.028);
            stalk(px, py, px + ux * size, py + uy * size, 1.2, "#9a9c60");
            for (let j = 0; j < 5; j++)
              for (const hand of [-1, 1]) {
                const t = (0.13 + j * 0.178) * size;
                leaflet(
                  px + ux * t,
                  py + uy * t,
                  b + hand * (0.71 + random() * 0.27),
                  (10.4 + j * 0.97) * (length / 145) * (0.9 + random() * 0.18),
                  side > 0 ? 0.7 : 0.35,
                );
              }
          }
      }
    ctx.restore();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

export function rainTreeMaterials(windTime: { value: number }) {
  const barkMap = repeatMasonry(getBanyanBarkTexture(), 1, 1);
  const wood = new THREE.MeshStandardMaterial({
    map: barkMap,
    color: 0xd5c7ad,
    bumpMap: barkMap,
    bumpScale: 0.028,
    roughness: 0.97,
  });
  // Locally resized diffuse and OpenGL normal scans of one square metre of
  // bark. Rob Tuytel, Bark Brown 02 (CC0), https://polyhaven.com/a/bark_brown_02
  if (typeof Image !== "undefined") {
    const loader = new THREE.TextureLoader();
    let disposed = false;
    const load = (kind: "color" | "normal") => {
      const texture = loader.load(assetPath(`/assets/materials/quay-bark-${kind}.webp`), (loaded) => {
        if (disposed) return;
        if (kind === "color") {
          wood.map = loaded;
          wood.color.setHex(0xf5f2e9);
        } else {
          wood.normalMap = loaded;
          wood.normalScale.set(0.72, 0.72);
          wood.bumpMap = null;
        }
        wood.needsUpdate = true;
      });
      texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
      texture.colorSpace = kind === "color" ? THREE.SRGBColorSpace : THREE.NoColorSpace;
      texture.anisotropy = 4;
      return texture;
    };
    const color = load("color"),
      normal = load("normal");
    const release = () => {
      disposed = true;
      color.dispose();
      normal.dispose();
      wood.removeEventListener("dispose", release);
    };
    wood.addEventListener("dispose", release);
  }
  const map = rainTreeAtlas();
  const leaves = new THREE.MeshStandardMaterial({
    color: map ? 0xe5ecd6 : 0x52734a,
    map,
    vertexColors: true,
    side: THREE.DoubleSide,
    alphaTest: 0.3,
    alphaToCoverage: true,
    roughness: 0.88,
    metalness: 0,
  });
  const depth = new THREE.MeshDepthMaterial({
    depthPacking: THREE.RGBADepthPacking,
    side: THREE.DoubleSide,
    map,
    alphaTest: leaves.alphaTest,
  });
  // Only the free tips flex. Branch junctions and their shadows stay registered.
  for (const mat of [leaves, depth]) {
    mat.onBeforeCompile = (shader) => {
      shader.uniforms.rainLeafTime = windTime;
      shader.vertexShader = "attribute float tipFlex;\nuniform float rainLeafTime;\n" + shader.vertexShader;
      shader.vertexShader = shader.vertexShader.replace(
        "#include <begin_vertex>",
        `
        #include <begin_vertex>
        vec3 rest = (modelMatrix * vec4(position, 1.0)).xyz;
        float gust = sin(rainLeafTime * 1.55 + rest.x * 0.77 + rest.z * 0.38);
        float flutter = sin(rainLeafTime * 3.1 - rest.y * 1.3 + rest.z * 1.2);
        transformed.x += tipFlex * (0.028 * gust + 0.010 * flutter);
        transformed.y += tipFlex * (0.011 * gust - 0.007 * flutter);
      `,
      );
    };
  }
  return { wood, leaves, depth };
}

function buffer() {
  return { xyz: [] as number[], uv: [] as number[], indices: [] as number[] };
}
type GeometryData = ReturnType<typeof buffer>;

function geometry(data: GeometryData) {
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(data.xyz, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(data.uv, 2));
  g.setIndex(data.indices);
  g.computeVertexNormals();
  g.computeBoundingSphere();
  return g;
}

export function createRainTree(
  height: number,
  seed: number,
  materials: ReturnType<typeof rainTreeMaterials>,
) {
  const random = randomSource(seed);
  const seamPairs: number[] = [];
  const distantLeafIndices: number[] = [],
    horizonLeafIndices: number[] = [],
    horizonWoodIndices: number[] = [];
  const wood = buffer(),
    foliage = buffer(),
    colors: number[] = [],
    flex: number[] = [];
  const Y = new THREE.Vector3(0, 1, 0),
    X = new THREE.Vector3(1, 0, 0);
  const v = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
  const rad = (a: number, reach: number, rise: number) => v(Math.cos(a) * reach, rise, Math.sin(a) * reach);

  // Rings share vertices along a fork. The wood widens at the collar and
  // tapers along the curved branch centreline; UV distance is in metres.
  function limb(points: Point[], radii: number[], sides: number) {
    const first = wood.xyz.length / 3,
      indexStart = wood.indices.length;
    let distance = 0;
    const phase = random() * tau,
      startV = random();
    const guide = new THREE.Vector3().subVectors(points[1], points[0]).normalize();
    const radial = (Math.abs(guide.y) > 0.88 ? X : Y).clone().cross(guide).normalize();
    for (let j = 0; j < points.length; j++) {
      const center = points[j],
        tangent = points[Math.min(points.length - 1, j + 1)]
          .clone()
          .sub(points[Math.max(0, j - 1)])
          .normalize();
      const rimY = new THREE.Vector3().crossVectors(tangent, radial).normalize();
      radial.crossVectors(rimY, tangent).normalize();
      if (j) distance += center.distanceTo(points[j - 1]);
      const ringStart = wood.xyz.length / 3;
      seamPairs.push(ringStart, ringStart + sides);
      for (let i = 0; i <= sides; i++) {
        const a = (tau * i) / sides;
        const buttress = sides >= 16 ? Math.exp(-distance * 1.4) * 0.26 * Math.cos(5 * a - phase) : 0;
        const r =
          radii[j] *
          (1 + buttress + 0.1 * Math.sin(3 * a + phase + distance * 0.15) + 0.045 * Math.cos(5 * a - phase));
        const p = center
          .clone()
          .addScaledVector(radial, r * Math.cos(a))
          .addScaledVector(rimY, r * Math.sin(a));
        wood.xyz.push(p.x, p.y, p.z);
        // Wrap whole repeats on the large limbs so furrows meet along the seam.
        const circumference = tau * radii[0];
        const repeats = circumference > 0.7 ? Math.round(circumference) : Math.max(0.12, circumference);
        wood.uv.push((i / sides) * repeats, startV + distance);
        if (j && i) {
          const d = first + j * (sides + 1) + i,
            a0 = d - sides - 2;
          wood.indices.push(a0, a0 + 1, d, a0, d, d - 1);
        }
      }
    }
    // A short taper closes exposed terminal cuts and remains inside the next
    // shoot wherever the branch continues.
    const last = points.length - 1,
      rim = first + last * (sides + 1);
    const tip = points[last]
      .clone()
      .sub(points[last - 1])
      .setLength(radii[last] * 0.85)
      .add(points[last]);
    const tipIndex = wood.xyz.length / 3;
    wood.xyz.push(tip.x, tip.y, tip.z);
    wood.uv.push(0.5, startV + distance + radii[last]);
    for (let i = 0; i < sides; i++) wood.indices.push(rim + i, rim + i + 1, tipIndex);
    if (radii[0] > 0.06) {
      for (let i = indexStart; i < wood.indices.length; i++) horizonWoodIndices.push(wood.indices[i]);
    }
  }

  function spray(origin: Point, yaw: number, pitch: number, length: number, exposure: number) {
    const first = foliage.xyz.length / 3;
    // The distant mesh uses the very same sprays, anchors and atlas cells.
    for (const [bottom, top] of [
      [0, 3],
      [3, 9],
    ]) {
      distantLeafIndices.push(
        first + bottom,
        first + top + 2,
        first + top,
        first + bottom,
        first + bottom + 2,
        first + top + 2,
      );
    }
    horizonLeafIndices.push(first, first + 11, first + 9, first, first + 2, first + 11);
    const width = length * (0.72 + random() * 0.12);
    const atlas = Math.floor(random() * 4),
      roll = (random() - 0.5) * 1.15;
    const side = v(-Math.sin(yaw) * Math.cos(roll), Math.sin(roll), Math.cos(yaw) * Math.cos(roll));
    const forward = rad(yaw, Math.cos(pitch), Math.sin(pitch));
    const tilt = (random() - 0.5) * 0.18;
    const shade = THREE.MathUtils.clamp(0.47 + exposure * 0.31 + random() * 0.2, 0.38, 1.03);
    for (let row = 0; row <= 3; row++) {
      const t = row / 3;
      for (let col = 0; col <= 2; col++) {
        const u = col / 2,
          edge = u - 0.5;
        const p = origin
          .clone()
          .addScaledVector(forward, length * t)
          .addScaledVector(side, width * edge);
        p.y +=
          length * (0.24 * Math.sin(Math.PI * t) - 0.11 * t * t - 0.19 * Math.abs(edge) + tilt * t * edge);
        foliage.xyz.push(p.x, p.y, p.z);
        foliage.uv.push(
          ((atlas % 2) + 0.005 + 0.99 * u) / 2,
          (1 - Math.floor(atlas / 2) + 0.005 + 0.99 * t) / 2,
        );
        const l = shade * (0.91 + 0.09 * t);
        colors.push(l * 0.97, l, l * (0.9 + 0.07 * t));
        flex.push(t * t);
        if (row && col) {
          const d = first + row * 3 + col;
          foliage.indices.push(d - 4, d, d - 1, d - 4, d - 3, d);
        }
      }
    }
  }

  const h = height,
    lean = rad(random() * tau, 0.052 * h, 0);
  const foot = v(0, 0.12, 0),
    shoulder = lean.clone().addScaledVector(Y, h * 0.38);
  const fork = shoulder.clone().add(rad(random() * tau, h * 0.059, h * 0.17));
  limb(
    [
      foot,
      v(0, 0.3, 0),
      lean.clone().multiplyScalar(0.12).addScaledVector(Y, 0.63),
      shoulder.clone().multiplyScalar(0.46),
      shoulder,
      shoulder.clone().lerp(fork, 0.51),
      fork,
    ],
    [h * 0.074, h * 0.055, h * 0.046, h * 0.04, h * 0.035, h * 0.03, h * 0.021],
    22,
  );
  const phase = random() * tau;
  for (let i = 0; i < 7; i++) {
    const bearing = phase + (i * tau) / 7 + (random() - 0.5) * 0.31;
    const root = rad(bearing, h * (0.1 + 0.045 * random()), 0.14);
    limb(
      [v(0, 0.63, 0), root.clone().multiplyScalar(0.48).addScaledVector(Y, 0.23), root],
      [h * 0.037, h * 0.021, 0.035],
      6,
    );
    const from = shoulder.clone().lerp(fork, (i % 3) * 0.4 + 0.12 * random());
    const radius = h * (0.42 + 0.18 * random());
    const elbow = from.clone().add(rad(bearing - 0.14, radius * 0.37, h * (0.12 + 0.05 * random())));
    const crook = elbow.clone().add(rad(bearing + 0.11, radius * 0.43, h * 0.09));
    const end = crook.clone().add(rad(bearing, radius * 0.23, h * (0.1 + 0.06 * random())));
    limb(
      [
        from,
        from
          .clone()
          .lerp(elbow, 0.21)
          .addScaledVector(Y, h * 0.012),
        elbow,
        crook,
        end,
      ],
      [h * 0.033, h * 0.027, h * 0.021, h * 0.014, 0.026],
      11,
    );
    for (let j = 0; j < 7; j++) {
      const lateral = j % 2 ? -1 : 1;
      const along = 0.08 + j * 0.15;
      const joint =
        along < 0.55
          ? elbow.clone().lerp(crook, along / 0.55)
          : crook.clone().lerp(end, (along - 0.55) / 0.45);
      const a = bearing + lateral * (0.44 + 0.54 * random());
      const span = h * (0.13 + 0.085 * random());
      const lift = h * (0.075 + 0.11 * random());
      const knuckle = joint.clone().add(rad(a + lateral * 0.17, span * 0.53, lift * 0.58));
      const tip = joint.clone().add(rad(a, span, lift));
      limb([joint, knuckle, tip], [0.071, 0.043, 0.015], 6);
      for (let k = 0; k < 5; k++) {
        const angle = a + (k % 2 ? -1 : 1) * (0.52 + random() * 0.76);
        const start = knuckle.clone().lerp(tip, k * 0.22);
        const terminal = start
          .clone()
          .add(rad(angle, h * (0.052 + random() * 0.066), h * (0.052 + random() * 0.056)));
        limb([start, terminal], [0.021, 0.007], 4);
        for (let l = 0; l < 4; l++) {
          const attach = start.clone().lerp(terminal, 0.32 + 0.21 * l);
          spray(
            attach,
            angle + (l % 2 ? -1 : 1) * (0.42 + random() * 0.7),
            -0.54 + random() * 1.2,
            h * (0.105 + random() * 0.054),
            (attach.y / h - 0.46) * 1.75,
          );
        }
      }
    }
  }
  const tree = new THREE.Group();
  tree.name = "Rain tree";
  const timber = geometry(wood);
  const normals = timber.getAttribute("normal");
  const a = new THREE.Vector3(),
    b = new THREE.Vector3();
  for (let i = 0; i < seamPairs.length; i += 2) {
    const first = seamPairs[i],
      last = seamPairs[i + 1];
    a.fromBufferAttribute(normals, first).add(b.fromBufferAttribute(normals, last)).normalize();
    normals.setXYZ(first, a.x, a.y, a.z);
    normals.setXYZ(last, a.x, a.y, a.z);
  }
  // Coarser levels share the same attributes, leaf silhouettes and attachment
  // points. In the overview the thinnest pieces of wood are subpixel.
  function withIndices(source: THREE.BufferGeometry, indices: number[]) {
    const variant = new THREE.BufferGeometry();
    for (const [name, attribute] of Object.entries(source.attributes)) variant.setAttribute(name, attribute);
    variant.setIndex(indices);
    variant.boundingSphere = source.boundingSphere;
    return variant;
  }
  function levels(
    material: THREE.Material,
    shapes: [THREE.BufferGeometry, number][],
    depth?: THREE.Material,
  ) {
    const lod = new THREE.LOD();
    for (const [shape, distance] of shapes) {
      const mesh = new THREE.Mesh(shape, material);
      mesh.castShadow = mesh.receiveShadow = true;
      if (depth) mesh.customDepthMaterial = depth;
      lod.addLevel(mesh, distance, 0.1);
    }
    return lod;
  }
  const crownGeometry = geometry(foliage);
  crownGeometry.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
  crownGeometry.setAttribute("tipFlex", new THREE.Float32BufferAttribute(flex, 1));
  const crown = levels(
    materials.leaves,
    [
      [crownGeometry, 0],
      [withIndices(crownGeometry, distantLeafIndices), 20],
      [withIndices(crownGeometry, horizonLeafIndices), 60],
    ],
    materials.depth,
  );
  crown.name = "Rain tree compound foliage";
  const limbs = levels(materials.wood, [
    [timber, 0],
    [withIndices(timber, horizonWoodIndices), 60],
  ]);
  tree.add(limbs, crown);
  return tree;
}
