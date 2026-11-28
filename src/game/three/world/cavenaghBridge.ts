import * as THREE from "three";
import { batchArchitecture } from "./batchArchitecture";
import { bridge, bridgeDeckHeight, portalHalfSpacing, quay, riverCenterZ } from "./riverfrontLayout";
import { getAshlarWallTexture, getWoodPlankTexture, repeatMasonry } from "./World3DTextures";

export function createCavenaghBridge() {
  const root = new THREE.Group();
  root.name = "Cavenagh Bridge";
  root.position.set(bridge.x, 0, riverCenterZ);
  const half = bridge.length / 2;
  const railX = bridge.width / 2 - 0.16;
  const portalX = portalHalfSpacing;
  const level = (z: number) => bridgeDeckHeight(z + riverCenterZ);
  const paint = (color: number, metalness = 0.35) =>
    new THREE.MeshStandardMaterial({ color, metalness, roughness: 0.62 });
  const iron = paint(0xdadcd0);
  const edges = paint(0x9baaa3);
  const underframe = paint(0x596869);
  const pins = paint(0x56605d);
  const stone = new THREE.MeshStandardMaterial({
    color: 0xaaa99e, roughness: 0.87, map: repeatMasonry(getAshlarWallTexture(), 2, 2)
  });
  const cube = new THREE.BoxGeometry();
  const axis = new THREE.Vector3(0, 1, 0);
  const direction = new THREE.Vector3();
  const box = (x: number, y: number, z: number, w: number, h: number, d: number, mat: THREE.Material) => {
    const mesh = new THREE.Mesh(cube, mat);
    mesh.position.set(x, y, z);
    mesh.scale.set(w, h, d);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    root.add(mesh);
    return mesh;
  };
  type Point = [number, number, number];
  function bar(a: Point, b: Point, width: number, thickness: number, mat: THREE.Material) {
    direction.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
    const beam = box((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2,
      width, direction.length(), thickness, mat);
    beam.quaternion.setFromUnitVectors(axis, direction.normalize());
  }
  const deckGeo = new THREE.PlaneGeometry(bridge.width, bridge.length, 1, 96);
  deckGeo.rotateX(-Math.PI / 2);
  const pos = deckGeo.getAttribute("position");
  for (let i = 0; i < pos.count; i++) pos.setY(i, level(pos.getZ(i)));
  deckGeo.computeVertexNormals();
  const deckMap = repeatMasonry(getWoodPlankTexture(), 45, 3);
  // In texture space the planks run along V. Rotate U onto the span
  // for transverse boards about 22 cm wide with staggered grain.
  deckMap.rotation = Math.PI / 2;
  const deck = new THREE.Mesh(deckGeo, new THREE.MeshStandardMaterial({
    color: 0xc2b6a1, map: deckMap, bumpMap: deckMap, bumpScale: 0.012, roughness: 0.91
  }));
  deck.name = "Bridge walking surface";
  deck.receiveShadow = true;
  deck.castShadow = true;
  root.add(deck);

  const bays = 48;
  for (let i = 0; i <= bays; i++) {
    const z = -half + i * bridge.length / bays;
    const h = level(z);
    for (const side of [-1, 1]) {
      const x = side * railX;
      box(x, h + 0.57, z, 0.085, 1.14, 0.105, iron);
      box(x, h + 0.08, z, 0.15, 0.16, 0.17, edges);
      if (i === bays) continue;
      const next = z + bridge.length / bays;
      const hn = level(next);
      for (const [dy, w, d, mat] of [
        [-0.28, 0.27, 0.53, underframe], [0.15, 0.07, 0.07, edges], [1.12, 0.125, 0.085, iron]
      ] as const) bar([x, h + dy, z], [x, hn + dy, next], w, d, mat);
      for (const [a, b] of [[0.19, 1.05], [1.05, 0.19]]) {
        bar([x, h + a, z], [x, hn + b, next], 0.037, 0.043, iron);
      }
    }
    if (i % 2 === 0) {
      box(0, h - 0.31, z, bridge.width, 0.4, 0.24, underframe);
      if (i < bays) {
        const next = z + 2 * bridge.length / bays;
        for (const x of [-2.30, 0, 2.30]) {
          bar([x, h - 0.21, z], [x, level(next) - 0.21, next], 0.12, 0.34, underframe);
        }
      }
    }
  }

  // Granite edge strips separate the old carriageway from the pedestrian margins.
  for (let i = 0; i < 48; i++) {
    const z = -half + i * bridge.length / 48, next = z + bridge.length / 48;
    for (const side of [-1, 1]) {
      const x = side * bridge.roadway / 2;
      bar([x, level(z) + 0.036, z], [x, level(next) + 0.036, next], 0.13, 0.085, edges);
    }
  }
  // Painted cast-iron portals stand above masonry abutments. Paired straight
  // eye bars run in a fan from each saddle to the floor-beam connection plates.
  const pinGeo = new THREE.CylinderGeometry(1, 1, 1, 12);
  function pin(x: number, y: number, z: number, radius: number, length: number) {
    const mesh = new THREE.Mesh(pinGeo, pins);
    mesh.rotation.z = Math.PI / 2;
    mesh.scale.set(radius, length, radius);
    mesh.position.set(x, y, z);
    root.add(mesh);
  }
  const finialGeo = new THREE.LatheGeometry([
    [0.2, 0], [0.22, 0.06], [0.13, 0.13], [0.11, 0.29], [0.16, 0.36], [0.08, 0.53], [0, 0.82]
  ].map(([r, y]) => new THREE.Vector2(r, y)), 10);
  for (const end of [-1, 1]) {
    const z = end * bridge.span / 2;
    const h = level(z);
    const top = h + 7.25;
    for (const side of [-1, 1]) {
      const x = side * portalX;
      const foundationBottom = quay.bedY;
      box(x, (h + foundationBottom) / 2, z, 1.52, h - foundationBottom, 2.14, stone);
      box(x, h - 0.12, z, 1.62, 0.25, 2.26, stone);
      box(x, h + 0.28, z, 0.87, 0.54, 1.09, edges);
      box(x, (h + top) / 2, z, 0.50, top - h, 0.63, iron);
      for (const face of [-1, 1]) {
        box(x, (h + top) / 2, z + face * 0.31, 0.70, top - h, 0.10, edges);
        for (let y = h + 0.74; y < top; y += 0.75) {
          pin(x + side * 0.275, y, z + face * 0.22, 0.04, 0.065);
        }
      }
      box(x, top - 0.14, z, 0.91, 0.27, 1.02, iron);
      const finial = new THREE.Mesh(finialGeo, iron);
      finial.position.set(x, top, z);
      root.add(finial);
      pin(x, top - 0.63, z, 0.24, 0.9);
      for (const reach of [-8.65, 7.62, 15.24, 22.86, 30.48]) {
        const anchorZ = z - end * reach;
        const anchorY = level(anchorZ) + 0.20;
        for (const leaf of [-1, 1]) {
          const stayX = x + leaf * 0.09;
          bar([stayX, top - 0.63, z], [stayX, anchorY, anchorZ], 0.073, 0.12, edges);
        }
        box(x, anchorY, anchorZ, 0.25, 0.41, 0.34, iron);
        pin(x, anchorY, anchorZ, 0.092, 0.35);
      }
    }
    // Open spandrels above the road carry the portal beam between columns.
    const outline = new THREE.Shape();
    outline.moveTo(-portalX, top - 0.40);
    outline.lineTo(portalX, top - 0.40);
    outline.lineTo(portalX, top - 2.62);
    outline.bezierCurveTo(portalX - 0.30, top - 1.07, 2.2, top - 0.76, 0, top - 0.76);
    outline.bezierCurveTo(-2.2, top - 0.76, -portalX + 0.30, top - 1.07, -portalX, top - 2.62);
    outline.closePath();
    for (const side of [-1, 1]) {
      const opening = new THREE.Path();
      opening.absellipse(side * (portalX - 0.50), top - 0.91, 0.21, 0.30, 0, Math.PI * 2, true, 0);
      outline.holes.push(opening);
    }
    const arch = new THREE.Mesh(new THREE.ExtrudeGeometry(outline, {
      depth: 0.38, bevelEnabled: true, bevelSegments: 1, bevelSize: 0.028, bevelThickness: 0.028, curveSegments: 14
    }), iron);
    arch.position.z = z - 0.19;
    arch.castShadow = true;
    root.add(arch);
    box(0, top - 0.38, z, portalX * 2 + 0.84, 0.14, 0.53, edges);
  }

  // Dressed wing walls rise under the two landward ramps to the abutments.
  for (const end of [-1, 1]) {
    const wall = new THREE.Shape();
    wall.moveTo(end * half, 1);
    for (let i = 0; i <= 10; i++) {
      const z = end * (half - i / 10 * (half - bridge.span / 2));
      wall.lineTo(z, Math.max(1.02, level(z) - 0.17));
    }
    wall.lineTo(end * bridge.span / 2, 1);
    wall.closePath();
    const profile = new THREE.ExtrudeGeometry(wall, { depth: 0.32, bevelEnabled: false });
    profile.rotateY(-Math.PI / 2);
    for (const side of [-1, 1]) {
      const mesh = new THREE.Mesh(profile, stone);
      mesh.position.x = side * (railX - 0.19) + 0.16;
      mesh.receiveShadow = mesh.castShadow = true;
      root.add(mesh);
    }
  }

  // The small police notice faces pedestrians arriving at either portal.
  const notice = typeof document !== "undefined" ? document.createElement("canvas") : null;
  const ink = notice?.getContext("2d");
  if (notice && ink) {
    notice.width = 384;
    notice.height = 480;
    ink.fillStyle = "#e7e1ca"; ink.fillRect(0, 0, 384, 480);
    ink.strokeStyle = "#383d38"; ink.lineWidth = 7; ink.strokeRect(10, 10, 364, 460);
    ink.fillStyle = "#303630"; ink.textAlign = "center";
    for (const [line, y, size] of [
      ["CAVENAGH", 76, 51], ["BRIDGE", 131, 51], ["POLICE NOTICE", 215, 38],
      ["NO VEHICLES", 285, 31], ["EXCEEDING", 326, 26], ["3 CWT.", 373, 35], ["BY ORDER", 436, 20]
    ] as const) { ink.font = 'bold ' + size + 'px Georgia, serif'; ink.fillText(line, 192, y); }
    const tex = new THREE.CanvasTexture(notice);
    tex.colorSpace = THREE.SRGBColorSpace;
    const enamel = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.62 });
    for (const end of [-1, 1]) {
      const z = end * bridge.span / 2, x = end * portalX;
      const y = level(z) + 1.53;
      box(x, y, z + end * 0.43, 0.62, 0.79, 0.065, pins);
      const panel = new THREE.Mesh(new THREE.PlaneGeometry(0.59, 0.75), enamel);
      panel.position.set(x, y, z + end * 0.468);
      panel.rotation.y = end === -1 ? Math.PI : 0;
      root.add(panel);
    }
  }

  batchArchitecture(root, [deck]);
  return { root, deck };
}
