import * as THREE from "three";
import { getSurfaceFinish } from "../surfaceFinish";

export function createCafeParasol(color: number) {
  const positions: number[] = [];
  const colors: number[] = [];
  const uvs: number[] = [];
  const triangles: number[] = [];
  const canvas = new THREE.Color(color);
  const unbleached = new THREE.Color(0xd5c29a);
  const panels = 8;
  const divisions = 6;
  for (let panel = 0; panel < panels; panel++) {
    const start = positions.length / 3;
    for (const [row, radius] of [0.012, 0.34, 0.76, 1.23, 1.235].entries()) {
      for (let col = 0; col <= divisions; col++) {
        const t = col / divisions;
        const a = ((panel + t) / panels) * Math.PI * 2;
        const sag = Math.sin(Math.PI * t);
        const y = 0.20 - 0.30 * radius ** 1.5 - sag * radius * 0.042;
        positions.push(radius * Math.cos(a), y - (row === 4 ? 0.065 + 0.055 * sag : 0), radius * Math.sin(a));
        const dye = panel % 2 === 0 ? canvas : unbleached;
        const shade = 1 - 0.10 * sag - (row === 4 ? 0.13 : 0);
        colors.push(dye.r * shade, dye.g * shade, dye.b * shade);
        uvs.push(t, radius);
        if (row > 0 && col > 0) {
          const d = start + row * (divisions + 1) + col;
          const a0 = d - divisions - 2;
          triangles.push(a0, a0 + 1, d, a0, d, d - 1);
        }
      }
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
  geometry.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setIndex(triangles);
  geometry.computeVertexNormals();
  const cloth = new THREE.MeshStandardMaterial({
    vertexColors: true, map: getSurfaceFinish("linen"), roughness: 0.93, side: THREE.DoubleSide
  });
  const canopy = new THREE.Mesh(geometry, cloth);
  const ribMaterial = new THREE.MeshStandardMaterial({ color: 0x775335, roughness: 0.72 });
  const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.033, 0.055, 0.14, 10), ribMaterial);
  hub.position.y = 0.19;
  canopy.add(hub);
  for (let i = 0; i < panels; i++) {
    const a = (i / panels) * Math.PI * 2;
    const curve = new THREE.QuadraticBezierCurve3(
      new THREE.Vector3(0, 0.17, 0),
      new THREE.Vector3(0.66 * Math.cos(a), 0.13, 0.66 * Math.sin(a)),
      new THREE.Vector3(1.225 * Math.cos(a), -0.22, 1.225 * Math.sin(a))
    );
    canopy.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 6, 0.009, 5, false), ribMaterial));
  }
  canopy.castShadow = canopy.receiveShadow = true;
  return canopy;
}

export function createShopEntrance(
  width: number, shop: number, plaster: THREE.Material, tile: THREE.Material,
  trim: THREE.Material, timber: THREE.Material, brass: THREE.Material
) {
  const entry = new THREE.Group();
  const recess = new THREE.MeshStandardMaterial({ color: 0x514439, roughness: 0.9 });
  const ceramic = new THREE.MeshStandardMaterial({
    color: [0xcbc0a0, 0xa97246, 0x617d78, 0x9cb6a5][shop], roughness: 0.36
  });
  function board(w: number, h: number, d: number, x: number, y: number, z: number, mat: THREE.Material, group = entry) {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    mesh.position.set(x, y, z);
    mesh.castShadow = mesh.receiveShadow = true;
    group.add(mesh);
    return mesh;
  }

  const opening = 3.12;
  const wing = (width - opening) / 2;
  for (const side of [-1, 1]) {
    const x = side * (opening / 2 + wing / 2);
    board(wing, 2.7, 0.24, x, 1.35, -0.03, plaster);
    const wainscot = new THREE.Mesh(new THREE.PlaneGeometry(wing, 0.95), tile);
    wainscot.rotation.y = Math.PI;
    wainscot.position.set(x, 0.65, -0.158);
    entry.add(wainscot);
    board(wing, 0.07, 0.08, x, 1.16, -0.16, trim);
    board(0.10, 2.24, 0.16, side * (opening / 2 - 0.02), 1.32, -0.14, trim);
  }
  board(opening, 0.37, 0.24, 0, 2.62, -0.03, plaster);
  board(opening + 0.08, 0.09, 0.2, 0, 2.43, -0.14, trim);
  const floor = board(width, 0.20, 3.24, 0, 0.10, 1.50, recess);
  const planks = 3.24 / 17;
  for (let i = 0; i < 17; i++) {
    board(width - 0.10, 0.018, planks - 0.004, 0, 0.201, -0.12 + (i + 0.5) * planks, i % 6 === 1 ? trim : recess);
  }
  board(width, 2.68, 0.18, 0, 1.34, 3.0, plaster);
  for (const side of [-1, 1]) {
    board(0.18, 2.71, 3.0, side * (width / 2 - 0.09), 1.35, 1.5, plaster);
  }

  // Folding leaves meet at their hinge pins. An open centre reveals the
  // stock shelf behind the sill when the viewer moves past the door.
  const angle = [1.40, 1.28, 0.98, 1.19][shop];
  for (const side of [-1, 1]) {
    let hingeX = side * (opening / 2 - 0.06);
    let hingeZ = -0.15;
    for (let leafIndex = 0; leafIndex < 3; leafIndex++) {
      const dx = -side * Math.cos(angle) * 0.50;
      const dz = (leafIndex % 2 ? -1 : 1) * Math.sin(angle) * 0.50;
      const leaf = new THREE.Group();
      leaf.position.set(hingeX + dx / 2, 1.30, hingeZ + dz / 2);
      leaf.rotation.y = -Math.atan2(dz, dx);
      entry.add(leaf);
      board(0.50, 2.14, 0.045, 0, 0, 0, trim, leaf);
      const textureLeaf = side < 0 ? leafIndex : 5 - leafIndex;
      for (const [height, y, bottomV, topV] of [[0.63, -0.63, 0.04, 0.38], [1.03, 0.31, 0.42, 0.96]]) {
        const panel = board(0.42, height, 0.065, 0, y, 0, timber, leaf);
        const uv = panel.geometry.getAttribute("uv");
        for (let i = 0; i < uv.count; i++) {
          uv.setXY(i, (textureLeaf + uv.getX(i)) / 6, bottomV + uv.getY(i) * (topV - bottomV));
        }
      }
      for (const y of [-0.77, 0.63]) {
        const hinge = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.095, 8), brass);
        hinge.position.set(hingeX, 1.30 + y, hingeZ);
        entry.add(hinge);
      }
      hingeX += dx;
      hingeZ += dz;
    }
  }
  // Counters stand clear of the doors. A person approaching the threshold
  // sees the counter, the stock behind it, and the floor between them.
  const counterX = shop % 2 === 0 ? -0.62 : 0.68;
  board(1.87, 0.72, 0.55, counterX, 0.57, 1.20, trim);
  board(1.98, 0.08, 0.64, counterX, 0.97, 1.18, recess);
  for (let i = 0; i < 3; i++) board(0.52, 0.43, 0.045, counterX - 0.61 + i * 0.61, 0.57, 0.91, recess);
  const paper = new THREE.MeshStandardMaterial({ color: 0xd6c4a1, roughness: 0.94 });
  if (shop === 0) {
    // A folded paper prescription and a lidded porcelain jar sit on the worktop.
    const prescription = board(0.28, 0.014, 0.19, counterX + 0.36, 1.017, 1.07, paper);
    prescription.rotation.y = -0.17;
    const jar = new THREE.Mesh(new THREE.LatheGeometry([
      new THREE.Vector2(0.069, 0), new THREE.Vector2(0.094, 0.053),
      new THREE.Vector2(0.092, 0.15), new THREE.Vector2(0.063, 0.18),
      new THREE.Vector2(0.072, 0.20), new THREE.Vector2(0.023, 0.216)
    ], 14), ceramic);
    jar.position.set(counterX - 0.53, 1.01, 1.13);
    entry.add(jar);
  }
  const shelfX = shop % 2 === 0 ? -0.3 : 0.3;
  board(3.48, 1.81, 0.09, shelfX, 1.29, 2.81, recess);
  board(3.46, 0.21, 0.39, shelfX, 0.301, 2.64, trim);
  for (const sx of [-1.72, 1.72]) board(0.085, 1.85, 0.38, shelfX + sx, 1.30, 2.64, timber);

  if (shop === 0) {
    // An apothecary chest has individually labelled drawers and ring pulls.
    for (let row = 0; row < 5; row++) {
      for (let col = 0; col < 8; col++) {
        const x = shelfX - 1.48 + col * 0.422;
        const y = 0.60 + row * 0.35;
        board(0.397, 0.325, 0.33, x, y, 2.62, trim);
        board(0.103, 0.045, 0.008, x, y + 0.065, 2.45, paper);
        const pull = new THREE.Mesh(new THREE.TorusGeometry(0.023, 0.007, 4, 8), brass);
        pull.position.set(x, y - 0.025, 2.44);
        entry.add(pull);
      }
    }
  } else {
    const vessel = new THREE.LatheGeometry([
      new THREE.Vector2(0.10, 0), new THREE.Vector2(0.13, 0.032),
      new THREE.Vector2(0.122, 0.24), new THREE.Vector2(0.083, 0.28),
      new THREE.Vector2(0.088, 0.305)
    ], 12);
    for (let row = 0; row < 3; row++) {
      const y = 0.66 + row * 0.54;
      board(3.46, 0.055, 0.43, shelfX, y - 0.028, 2.58, timber);
      for (let col = 0; col < (shop === 2 ? 5 : 7); col++) {
        const x = shelfX - 1.36 + col * (shop === 2 ? 0.65 : 0.44);
        if ((col + row * 2) % 7 === 4) continue;
        if (shop === 2) {
          const parcel = board(0.52, 0.19 + row * 0.025, 0.32, x, y + 0.095 + row * 0.0125, 2.55, paper);
          parcel.rotation.y = 0.04 * ((col % 3) - 1);
          board(0.023, 0.2 + row * 0.025, 0.33, x + 0.045, parcel.position.y, 2.55, trim);
        } else {
          const jar = new THREE.Mesh(vessel, ceramic);
          jar.position.set(x, y, 2.55);
          const size = 0.88 + ((col + row) % 3) * 0.1;
          jar.scale.setScalar(size);
          entry.add(jar);
          board(0.105, 0.077, 0.009, x, y + 0.15 * size, 2.55 - 0.122 * size, paper);
          const lid = new THREE.Mesh(new THREE.CylinderGeometry(0.091, 0.094, 0.035, 12), shop === 3 ? brass : trim);
          lid.position.set(x, y + 0.32 * size, 2.55);
          entry.add(lid);
        }
      }
    }
  }
  return { entry, floor };
}

export function createShopFrontWall(
  width: number, height: number, windowXs: number[], windowY: number, windowScale: number,
  facade: THREE.Material, timber: THREE.Material
) {
  const room = new THREE.Group();
  const outline = new THREE.Shape();
  outline.moveTo(-width / 2, 2.8);
  outline.lineTo(width / 2, 2.8);
  outline.lineTo(width / 2, height);
  outline.lineTo(-width / 2, height);
  outline.closePath();
  for (const x of windowXs) {
    const hole = new THREE.Path();
    const radius = 0.58 * windowScale;
    hole.moveTo(x - radius, windowY - 0.96);
    hole.lineTo(x - radius, windowY + 0.85);
    hole.absellipse(x, windowY + 0.85, radius, 0.56, Math.PI, 0, true, 0);
    hole.lineTo(x + radius, windowY - 0.96);
    hole.closePath();
    outline.holes.push(hole);
  }
  const face = new THREE.Mesh(new THREE.ExtrudeGeometry(outline, { depth: 0.23, bevelEnabled: false, curveSegments: 12 }), facade);
  face.position.z = -3.10;
  face.castShadow = face.receiveShadow = true;
  room.add(face);
  function wall(w: number, h: number, d: number, x: number, y: number, z: number, mat = facade) {
    const wall = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    wall.position.set(x, y, z);
    wall.castShadow = wall.receiveShadow = true;
    room.add(wall);
  }
  const storey = height - 2.8;
  for (const side of [-1, 1]) wall(0.18, storey, 5.80, side * (width / 2 - 0.09), height - storey / 2, 0.03);
  wall(width, storey, 0.23, 0, height - storey / 2, 2.985);
  wall(width, 0.20, 6.03, 0, 2.88, 0, timber);
  return room;
}

// Clay pantiles run downslope, with a small shadow at each overlapping lip.
// One indexed surface per pitch preserves the fluted silhouette at the eaves.
export function createClayTilePitch(width: number, run: number, pitch: number, clay: THREE.Material) {
  const columns = Math.max(2, Math.round(width / 0.30));
  const laps = Math.max(2, Math.round(run / 0.39));
  const positions: number[] = [];
  const colors: number[] = [];
  const indices: number[] = [];
  const profile = [[0, 0.025], [0.13, 0.052], [0.29, 0.020], [0.63, 0], [1, 0.025]];
  const glaze = [0xc59677, 0xbb896c, 0xc29476, 0xad816b, 0xbb8d73, 0xbf977e].map(c => new THREE.Color(c));
  for (let row = 0; row < laps; row++) {
    for (let col = 0; col < columns; col++) {
      const base = positions.length / 3;
      const tint = glaze[(col * 17 + row * 7 + Math.floor(col / 3) * row) % glaze.length];
      for (const [length, lip, brightness] of [[0, 0.001, 0.90], [1, 0.014, 1.0], [1, 0.001, 0.71]]) {
        const z = (row + length) * run / laps;
        for (const [across, lift] of profile) {
          positions.push((col + across) * width / columns - width / 2, -z * Math.tan(pitch) + lift + lip, z);
          colors.push(tint.r * brightness, tint.g * brightness, tint.b * brightness);
        }
      }
      for (let strip = 0; strip < 2; strip++) {
        for (let k = 0; k < profile.length - 1; k++) {
          const i = base + strip * profile.length + k;
          const j = i + profile.length;
          indices.push(i, j, i + 1, i + 1, j, j + 1);
        }
      }
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  const slope = new THREE.Mesh(geometry, clay);
  slope.castShadow = slope.receiveShadow = true;
  return slope;
}

// An open airwell between the two roofed blocks lights the rear of the shop.
// A covered side passage continues from the main block to the service wing.
export function createShopRearWing(
  width: number, end: number, index: number, render: THREE.Material,
  wood: THREE.Material, roof: THREE.Material, ridge: THREE.Material, metal: THREE.Material
) {
  const yard = new THREE.Group();
  const yardStart = 3.1;
  const yardDepth = Math.min(3.50 + index % 2 * 0.24, (end - yardStart) * 0.4);
  const backStart = yardStart + yardDepth;
  const depth = end - backStart;
  const eaves = 3.32 + (index % 2) * 0.23;
  const pitch = 0.39;
  const crown = eaves + width / 2 * Math.tan(pitch);
  function block(w: number, h: number, d: number, x: number, y: number, z: number, mat: THREE.Material) {
    const piece = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    piece.position.set(x, y, z);
    piece.castShadow = piece.receiveShadow = true;
    yard.add(piece);
    return piece;
  }
  const paving = new THREE.MeshStandardMaterial({ color: 0xb0a594, map: getSurfaceFinish("limestone"), roughness: 0.94 });
  const middle = yardStart + yardDepth / 2;
  block(width - 0.12, 0.13, yardDepth, 0, 0.065, middle, paving);
  for (const side of [-1, 1]) {
    block(0.17, 2.77, yardDepth, side * (width / 2 - 0.085), 1.385, middle, render);
    block(0.21, 0.10, yardDepth, side * (width / 2 - 0.095), 2.8, middle, ridge);
    block(0.18, eaves, depth, side * (width / 2 - 0.09), eaves / 2, backStart + depth / 2, render);
    const slope = createClayTilePitch(depth + 0.27, width / 2, pitch, roof);
    slope.rotation.y = side * Math.PI / 2;
    slope.position.set(0, crown, backStart + depth / 2);
    yard.add(slope);
  }
  block(0.21, 0.19, depth + 0.33, 0, crown + 0.05, backStart + depth / 2, ridge);
  for (const z of [backStart, end - 0.18]) {
    const gable = new THREE.Shape();
    gable.moveTo(-width / 2, 0);
    gable.lineTo(width / 2, 0);
    gable.lineTo(width / 2, eaves);
    gable.lineTo(0, crown);
    gable.lineTo(-width / 2, eaves);
    gable.closePath();
    const mesh = new THREE.Mesh(new THREE.ExtrudeGeometry(gable, { depth: 0.18, bevelEnabled: false }), render);
    mesh.position.z = z;
    mesh.castShadow = mesh.receiveShadow = true;
    yard.add(mesh);
    const rear = z > backStart;
    const edge = rear ? end + 0.01 : backStart - 0.01;
    const outside = rear ? 1 : -1;
    block(0.92, 2.04, 0.06, -width * 0.28, 1.02, edge, wood);
    block(1.10, 0.095, 0.16, -width * 0.28, 2.07, edge, ridge);
    for (const x of [-0.1, width * 0.24]) {
      block(0.82, 1.05, 0.08, x, 1.63, edge, wood);
      for (let j = 0; j < 8; j++) {
        const louvre = block(0.67, 0.035, 0.12, x, 1.22 + 0.113 * j, edge + outside * 0.06, ridge);
        louvre.rotation.x = -outside * 0.47;
      }
      block(0.99, 0.075, 0.20, x, 1.09, edge, paving);
    }
  }
  const sideX = -width / 2 + 0.71;
  const cover = block(1.36, 0.09, yardDepth + 0.08, sideX, 2.68, middle, ridge);
  cover.rotation.z = -0.15;
  block(0.09, 2.55, 0.09, sideX + 0.61, 1.275, middle, wood);
  block(0.09, 0.11, yardDepth, sideX + 0.61, 2.54, middle, wood);
  // A shallow stone drain crosses the airwell under its open sky.
  block(width - 1.64, 0.02, 0.105, 0.62, 0.138, backStart - 0.46, metal);
  for (const x of [-width / 2 + 0.48, width / 2 - 0.48]) {
    const pot = new THREE.Mesh(new THREE.LatheGeometry([
      new THREE.Vector2(0.17, 0), new THREE.Vector2(0.30, 0.23),
      new THREE.Vector2(0.27, 0.52), new THREE.Vector2(0.19, 0.58),
      new THREE.Vector2(0.19, 0.61), new THREE.Vector2(0.16, 0.61),
      new THREE.Vector2(0.16, 0.54)
    ], 14), ridge);
    pot.position.set(x, 0.13, yardStart + 0.73);
    yard.add(pot);
  }
  return yard;
}
