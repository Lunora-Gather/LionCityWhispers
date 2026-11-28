import * as THREE from "three";
import { quay, visits } from "./riverfrontLayout";

const headElevation = 4.98;
const headScale = 1.12;
const crown = 0.84;

// Sections run from the chin towards the crown. Keeping width, depth and the
// centre line independent leaves room for the eye sockets and open jaws.
type Section = [height: number, halfWidth: number, halfDepth: number, centerZ: number];

function carvedVolume(sections: Section[], segments = 32) {
  const positions: number[] = [];
  const indices: number[] = [];
  const uv: number[] = [];
  for (const [row, [y, width, depth, center]] of sections.entries()) {
    for (let i = 0; i < segments; i++) {
      const angle = (i / segments) * Math.PI * 2;
      positions.push(width * Math.sin(angle), y, center + depth * Math.cos(angle));
      uv.push(i / segments, row / (sections.length - 1));
      if (row === 0) continue;
      const a = (row - 1) * segments + i;
      const b = (row - 1) * segments + ((i + 1) % segments);
      indices.push(a, b, a + segments, b, b + segments, a + segments);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

export function createMerlionHead(stone: THREE.MeshStandardMaterial, mane: THREE.MeshStandardMaterial) {
  const head = new THREE.Group();
  head.position.set(0, headElevation, 0.36);
  head.scale.setScalar(headScale);
  const shadowStone = new THREE.MeshStandardMaterial({ color: 0xbbb7aa, roughness: 0.86 });
  const deepCut = new THREE.MeshStandardMaterial({ color: 0x777568, roughness: 0.88 });
  const ivory = new THREE.MeshStandardMaterial({ color: 0xe8e5d9, roughness: 0.58 });
  const round = new THREE.SphereGeometry(1, 28, 18);
  function part(geo: THREE.BufferGeometry, mat: THREE.Material, x: number, y: number, z: number) {
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(x, y, z);
    mesh.castShadow = mesh.receiveShadow = true;
    head.add(mesh);
    return mesh;
  }
  function oval(mat: THREE.Material, x: number, y: number, z: number, w: number, h: number, d: number) {
    const mesh = part(round, mat, x, y, z);
    mesh.scale.set(w, h, d);
    return mesh;
  }

  part(
    carvedVolume([
      [-0.57, 0.02, 0.02, -0.14],
      [-0.46, 0.46, 0.38, -0.14],
      [-0.14, 0.65, 0.48, -0.1],
      [0.18, 0.7, 0.53, -0.06],
      [0.45, 0.65, 0.56, -0.07],
      [0.65, 0.54, 0.46, -0.12],
      [0.79, 0.32, 0.32, -0.16],
      [crown, 0.008, 0.008, -0.17]
    ]),
    stone,
    0,
    0,
    0
  );

  // A single swept, fluted lock is repeated around the neck in staggered rows.
  const lock = carvedVolume(
    [
      [-0.99, 0.14, 0.045, 0.28],
      [-0.84, 0.19, 0.095, 0.29],
      [-0.59, 0.23, 0.14, 0.27],
      [-0.31, 0.28, 0.17, 0.14],
      [-0.08, 0.27, 0.17, 0.04],
      [0.1, 0.19, 0.12, -0.02],
      [0.16, 0.01, 0.01, -0.03]
    ],
    16
  );
  const lockPositions = lock.getAttribute("position");
  const fluting: number[] = [];
  for (let i = 0; i < lockPositions.count; i++) {
    const angle = ((i % 16) * Math.PI) / 8;
    const crest = Math.max(0, Math.cos(angle * 4)) * Math.max(0, Math.cos(angle));
    const y = lockPositions.getY(i);
    const taper = Math.sin(Math.PI * THREE.MathUtils.clamp((y + 0.99) / 1.15, 0, 1));
    const groove = Math.max(0, Math.cos(4 * angle + 0.5 * y));
    lockPositions.setZ(i, lockPositions.getZ(i) + (crest * 0.045 - groove * 0.055) * taper);
    const shade = 0.94 - groove * taper * 0.42;
    fluting.push(shade, shade * 0.99, shade * 0.97);
  }
  lock.setAttribute("color", new THREE.Float32BufferAttribute(fluting, 3));
  lock.computeVertexNormals();
  const upperMane = stone.clone(),
    lowerMane = mane.clone();
  upperMane.vertexColors = lowerMane.vertexColors = true;
  for (let row = 0; row < 2; row++) {
    const n = row === 0 ? 12 : 15;
    for (let i = 0; i < n; i++) {
      const a = 0.98 + (i / (n - 1)) * (Math.PI * 2 - 1.96);
      const r = row === 0 ? 0.56 : 0.65;
      const h = row === 0 ? 0.03 : 0.47;
      const tuft = part(
        lock,
        row === 0 ? lowerMane : upperMane,
        Math.sin(a) * r,
        h + Math.cos(a) * 0.1,
        -0.09 + Math.cos(a) * r
      );
      tuft.rotation.order = "YXZ";
      tuft.rotation.set(-0.2, a, Math.sin(a) * (row === 0 ? 0.21 : 0.31), "YXZ");
      tuft.scale.y = (row === 0 ? 1.35 : 1.0) + 0.18 * Math.sin(a) ** 2;
    }
  }

  for (const side of [-1, 1]) {
    const crest = part(lock, upperMane, side * 0.32, 0.66, -0.05);
    crest.rotation.set(-0.84, side * 1.18, side * 0.49, "YXZ");
    crest.scale.set(0.85, 0.77, 1);
  }

  // Spiral relief on the cheek pieces follows the sweep of the mane. The
  // carver's groove remains visible when the fountain is seen in profile.
  for (const side of [-1, 1]) {
    const spiral: THREE.Vector3[] = [];
    for (let i = 0; i <= 30; i++) {
      const t = i / 30,
        a = -1.48 + t * 6.45,
        r = 0.29 * (1 - 0.86 * t);
      spiral.push(
        new THREE.Vector3(
          side * (0.75 + r * Math.cos(a) * 0.72),
          0.02 + r * Math.sin(a),
          0.4 - r * Math.cos(a) * 0.81
        )
      );
    }
    part(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(spiral), 36, 0.04, 8, false), mane, 0, 0, 0);
    const chin = part(lock, upperMane, side * 0.19, -0.42, 0.35);
    chin.scale.set(0.55, 0.42, 0.75);
    chin.rotation.set(0.13, side * 0.72, side * 0.12, "YXZ");
  }
  oval(deepCut, 0, -0.23, 0.57, 0.4, 0.27, 0.3);
  part(
    carvedVolume([
      [-0.61, 0.01, 0.01, 0.46],
      [-0.56, 0.25, 0.3, 0.47],
      [-0.46, 0.38, 0.48, 0.45],
      [-0.36, 0.34, 0.41, 0.51],
      [-0.32, 0.02, 0.02, 0.52]
    ]),
    stone,
    0,
    0,
    0
  );
  oval(shadowStone, 0, -0.355, 0.7, 0.22, 0.042, 0.18);

  const canine = new THREE.ConeGeometry(0.057, 0.18, 18);
  for (const side of [-1, 1]) {
    const ear = oval(stone, side * 0.59, 0.57, -0.19, 0.22, 0.25, 0.15);
    ear.rotation.z = -side * 0.4;
    oval(mane, side * 0.6, 0.59, -0.065, 0.13, 0.14, 0.035).rotation.z = ear.rotation.z;
    oval(stone, side * 0.43, 0.015, 0.28, 0.33, 0.31, 0.34);
    const socket = oval(shadowStone, side * 0.38, 0.256, 0.485, 0.24, 0.125, 0.088);
    socket.rotation.set(0, side * 0.5, side * 0.16);
    const lid = oval(mane, side * 0.39, 0.248, 0.55, 0.16, 0.077, 0.057);
    lid.rotation.copy(socket.rotation);
    oval(deepCut, side * 0.392, 0.254, 0.594, 0.057, 0.039, 0.018).rotation.y = side * 0.5;
    const brow = oval(stone, side * 0.355, 0.39, 0.43, 0.31, 0.11, 0.18);
    brow.rotation.set(0, side * 0.48, side * 0.22);
    const whiskerPad = oval(stone, side * 0.205, -0.018, 0.737, 0.251, 0.155, 0.30);
    whiskerPad.rotation.z = side * 0.14;
    for (let i = 0; i < 3; i++) {
      oval(mane, side * (0.2 + 0.065 * i), -0.04 - 0.026 * (i % 2), 1.038 - 0.016 * i, 0.016, 0.013, 0.012);
    }
    const tooth = part(canine, ivory, side * 0.28, -0.223, 0.84);
    tooth.rotation.z = Math.PI - side * 0.12;
  }
  oval(stone, 0, 0.2, 0.56, 0.23, 0.27, 0.34).rotation.x = -0.34;
  part(
    carvedVolume([
      [0.012, 0.02, 0.02, 0.96],
      [0.065, 0.16, 0.09, 0.94],
      [0.14, 0.24, 0.12, 0.91],
      [0.196, 0.21, 0.1, 0.89],
      [0.218, 0.025, 0.025, 0.86]
    ]),
    shadowStone,
    0,
    0,
    0
  );
  for (const side of [-1, 1]) {
    oval(deepCut, side * 0.138, 0.145, 1.005, 0.048, 0.024, 0.018).rotation.z = side * 0.3;
  }
  return head;
}

let mosaicTile: THREE.CanvasTexture | undefined;
export function waveMosaicTexture() {
  if (mosaicTile) return mosaicTile;
  if (typeof document === "undefined") return null;
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 256;
  const ctx = canvas.getContext("2d");
  if (!ctx?.fillRect) return null;
  ctx.fillStyle = "#a9a6a1";
  ctx.fillRect(0,0,256,256);
  for (let y=0; y<16; y++) for (let x=0; x<16; x++) {
    const tint = 230 + Math.round(17 * Math.sin(13*x + 57*y));
    ctx.fillStyle = `rgb(${tint},${tint},${tint})`;
    ctx.fillRect(16*x+.6,16*y+.6,14.9,14.9);
  }
  const map = new THREE.CanvasTexture(canvas);
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.anisotropy = 4;
  mosaicTile = map;
  return map;
}

// The relief rolls inward at the curl and overlaps the next wave in profile.
// Each colour band is part of the tessellated surface, avoiding coplanar strips.
export function createWaveSeat() {
  const positions: number[] = [], colors: number[] = [], indices: number[] = [], uv: number[] = [];
  const deep = new THREE.Color(0x235b98), middle = new THREE.Color(0x43a6bc);
  const foam = new THREE.Color(0xe3e4db), color = new THREE.Color();
  const columns = 128, rows = 28;
  for (let row = 0; row <= rows; row++) {
    const t = row / rows;
    for (let col = 0; col <= columns; col++) {
      const a = 2 * Math.PI * col / columns;
      const roll = 3 * a - 2.3 * t + .28 * Math.sin(2 * a);
      const crest = (1 + Math.cos(roll)) / 2;
      const height = t * (.47 + .23 * crest + .055 * Math.sin(2*a));
      const band = 7 * t - .8 * Math.sin(roll + .3) - .20 * Math.sin(6 * a - 3 * t);
      const ripple = .016 * Math.sin(Math.PI * band) * Math.sin(t * Math.PI);
      const radius = 2.07 - .29 * t + .055 * t * crest + ripple - .56 * t ** 7;
      positions.push(radius * Math.sin(a), height, 1.20 * radius * Math.cos(a) - .07);
      const chalk = THREE.MathUtils.smoothstep(Math.cos(Math.PI * band), .66, 1) * .62 + .75 * t ** 7;
      color.copy(deep).lerp(middle, .22 + .55 * t + .09 * Math.sin(roll)).lerp(foam, Math.min(1, chalk));
      colors.push(color.r,color.g,color.b); uv.push(6*col/columns,t);
      if (row && col) {
        const d = row * (columns + 1) + col, b = d - columns - 1;
        indices.push(b - 1, b, d - 1, b, d, d - 1);
      }
    }
  }
  // Close the annulus around the tail; its upper edge stays visible behind the body.
  const center = positions.length / 3;
  positions.push(0,.58,-.07); colors.push(foam.r,foam.g,foam.b); uv.push(.5,.5);
  for (let col=0; col<columns; col++) indices.push(rows*(columns+1)+col, rows*(columns+1)+col+1, center);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
  geo.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  geo.setIndex(indices); geo.computeVertexNormals();
  return geo;
}

export function createTailScroll() {
  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0,2.48,-.25), new THREE.Vector3(0,1.64,-.52),
    new THREE.Vector3(0,.98,-.16), new THREE.Vector3(0,.79,.49),
    new THREE.Vector3(0,1.15,.96), new THREE.Vector3(0,1.68,.93),
    new THREE.Vector3(0,2.02,.63), new THREE.Vector3(0,1.96,.32),
    new THREE.Vector3(0,1.70,.25)
  ]);
  const pos: number[] = [], uv: number[] = [], ix: number[] = [];
  const n = 30, l = 66;
  for (let j=0; j<=l; j++) {
    const t=j/l, p=curve.getPointAt(t), dir=curve.getTangentAt(t);
    const r=.065+.30*(1-t)**.72;
    for (let i=0; i<=n; i++) {
      const a=i*2*Math.PI/n;
      const flute=.012*Math.sin(t*36 - 4*a)*Math.sin(Math.PI*t);
      const b=(r+flute)*Math.sin(a);
      pos.push((r+flute)*1.31*Math.cos(a),p.y-dir.z*b,p.z+dir.y*b); uv.push(i/n,t);
      if(i && j) {const d=j*(n+1)+i, b=d-n-1;ix.push(b-1,d-1,b,b,d-1,d);}
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position",new THREE.Float32BufferAttribute(pos,3));
  geo.setAttribute("uv",new THREE.Float32BufferAttribute(uv,2));
  geo.setIndex(ix); geo.computeVertexNormals();
  return geo;
}

// Lay each scale on the loft itself so the lips follow the curve from belly
// to flank. All rows share one mesh, including the bevel and the shaded cut.
export function createMerlionScales(body: THREE.BufferGeometry, around: number, along: number) {
  const skin = body.getAttribute("position");
  const normals = body.getAttribute("normal");
  const positions: number[] = [];
  const colors: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  const columns = 18;
  const across = 10;
  const rings = [0, 0.24, 0.50, 0.73, 0.90, 0.96, 1];
  const point = new THREE.Vector3();
  const normal = new THREE.Vector3();
  const sample = new THREE.Vector3();
  for (let row = 0; row < 9; row++) {
    const top = 0.80 - row * 0.084;
    for (let column = 0; column < columns; column++) {
      const start = positions.length / 3;
      const center = (column + (row % 2) / 2) / columns;
      for (const [ring, t] of rings.entries()) {
        for (let k = 0; k <= across; k++) {
          const s = (2 * k) / across - 1;
          const u = THREE.MathUtils.euclideanModulo(center + (s * 0.506) / columns, 1);
          const v = top - 0.127 * t * (1 - 0.40 * s * s);
          const gu = u * around;
          const gv = v * along;
          const stride = around + 1;
          const cell = Math.floor(gv) * stride + Math.floor(gu);
          const du = gu % 1;
          const dv = gv % 1;
          point.set(0, 0, 0);
          normal.set(0, 0, 0);
          for (let corner = 0; corner < 4; corner++) {
            const dx = corner % 2;
            const dy = Math.floor(corner / 2);
            const weight = (dx ? du : 1 - du) * (dy ? dv : 1 - dv);
            const index = cell + dx + stride * dy;
            point.addScaledVector(sample.fromBufferAttribute(skin, index), weight);
            normal.addScaledVector(sample.fromBufferAttribute(normals, index), weight);
          }
          const arch = 1 - s * s;
          const flutes = Math.cos(s * Math.PI * 3.2) * arch * Math.sin(t * Math.PI);
          const rise = 0.008 + 0.029 * arch + 0.006 * flutes;
          const bevel = t < 0.96 ? Math.sin(t * 1.64) : (1 - t) / 0.04;
          point.addScaledVector(normal.normalize(), rise * bevel + 0.0015);
          positions.push(point.x, point.y, point.z);
          const tone = t === 1 ? 0.68 : 0.91 + arch * 0.055 + flutes * 0.025;
          colors.push(tone, tone * 0.99, tone * 0.97);
          uvs.push(center + (s * 0.506) / columns, v);
          if (ring > 0 && k > 0) {
            const d = start + ring * (across + 1) + k;
            const a = d - across - 2;
            indices.push(a, a + 1, d - 1, a + 1, d, d - 1);
          }
        }
      }
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
  geometry.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

// The Singapore Tourism Board gives 8.6 metres for the statue. The wave mosaic
// starts at local Y=0. The support paving and fountain spray are separate objects.
export const merlionMount = 0.16;
export const merlionScale = 8.6 / (headElevation + crown * headScale);
export const fountainImpactZ = (quay.northWater + 14 - visits.merlion.z) / merlionScale;
const riverLevel = (quay.waterY - visits.merlion.y - merlionMount) / merlionScale;
export function fountainHeight(t: number) {
  return 4.73 + 0.48 * t - (5.21 - riverLevel) * t * t;
}
export function fountainDepth(t: number) {
  return 1.28 + (fountainImpactZ - 1.28) * t;
}

export function createFountainStream() {
  const points = Array.from({ length: 25 }, (_, i) => {
    const t = i / 24;
    return new THREE.Vector3(0, fountainHeight(t), fountainDepth(t));
  });
  const geometry = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points), 64, 0.058, 12, false);
  const material = new THREE.ShaderMaterial({
    uniforms: { time: { value: 0 } },
    transparent: true,
    depthWrite: false,
    vertexShader: `
      uniform float time;
      varying vec2 streamUv;
      varying vec3 viewNormal;
      varying vec3 viewDirection;
      void main() {
        streamUv = uv;
        float angle = uv.y * 6.283185;
        float ripple = sin(3.0 * angle + 33.0 * uv.x - 7.0 * time)
                     + 0.5 * cos(5.0 * angle - 21.0 * uv.x + 5.0 * time);
        vec3 p = position + normal * (0.004 + 0.018 * uv.x) * ripple;
        vec4 view = modelViewMatrix * vec4(p, 1.0);
        viewNormal = normalMatrix * normal;
        viewDirection = -view.xyz;
        gl_Position = projectionMatrix * view;
      }`,
    fragmentShader: `
      uniform float time;
      varying vec2 streamUv;
      varying vec3 viewNormal;
      varying vec3 viewDirection;
      void main() {
        float edge = 1.0 - abs(dot(normalize(viewNormal), normalize(viewDirection)));
        float flow = streamUv.x * 32.0 - time * 7.0;
        float angle = streamUv.y * 6.283185;
        float streak = sin(4.0 * angle + 0.9 * sin(flow) + 0.45 * cos(flow * 2.3 + angle));
        float sheen = smoothstep(0.25, 0.99, streak);
        float air = smoothstep(0.4, 1.0, streamUv.x) * sin(flow * 2.7 + 7.0 * angle);
        vec3 water = mix(vec3(0.24, 0.44, 0.46), vec3(0.86, 0.91, 0.85), sheen);
        gl_FragColor = vec4(water, clamp(0.035 + 0.32 * edge + 0.38 * sheen + 0.14 * air, 0.02, 0.82));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  });
  return new THREE.Mesh(geometry, material);
}
