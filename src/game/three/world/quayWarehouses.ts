import * as THREE from "three";
import { batchArchitecture } from "./batchArchitecture";
import { createRainTree, type rainTreeMaterials } from "./rainTree";
import { quay } from "./riverfrontLayout";
import { getColonialStuccoTexture, getRoofTileTexture, getWoodPlankTexture, repeatMasonry } from "./World3DTextures";

// River trade godowns frame the working quay. Front gables face the landing,
// with high loading doors, shuttered loft vents and a covered handling apron.
export function createQuayWarehouses(treeMaterials: ReturnType<typeof rainTreeMaterials>) {
  const district = new THREE.Group();
  district.name = "River trade warehouses";
  const cube = new THREE.BoxGeometry();
  const paint = (color: number) => new THREE.MeshStandardMaterial({ color, roughness: 0.86 });
  const render = (c: number) => new THREE.MeshStandardMaterial({
    color: c, map: repeatMasonry(getColonialStuccoTexture(), 2, 2), roughness: 0.91
  });
  const plaster = [render(0xd1bb9d), render(0xc4bbaa), render(0xb3bfac)];
  const trim = paint(0xe1d7bf), stone = paint(0xaca79b), shadow = paint(0x282925);
  const metal = paint(0x48514b), wood = paint(0x624735);
  const doors = [0x526763, 0x594e3d, 0x51614e].map(color => new THREE.MeshStandardMaterial({
    color, map: repeatMasonry(getWoodPlankTexture(), 1, 1), roughness: 0.82
  }));
  const roofMat = new THREE.MeshStandardMaterial({
    color: 0xc39579, map: repeatMasonry(getRoofTileTexture(), 3, 4), roughness: 0.86
  });
  function block(parent: THREE.Group, mat: THREE.Material, x: number, y: number, z: number, w: number, h: number, d: number) {
    const mesh = new THREE.Mesh(cube, mat);
    mesh.scale.set(w, h, d); mesh.position.set(x, y, z);
    mesh.castShadow = mesh.receiveShadow = true;
    parent.add(mesh);
    return mesh;
  }
  function gableBay(g: THREE.Group, x: number, w: number, d: number, h: number, index: number) {
    const wall = plaster[index], door = doors[index];
    const hw = w / 2, rise = hw * 0.49;
    const shape = new THREE.Shape();
    shape.moveTo(-hw, h); shape.lineTo(hw, h); shape.lineTo(0, h + rise); shape.closePath();
    const gable = new THREE.ExtrudeGeometry(shape, { depth: 0.25, bevelEnabled: false });
    for (const z of [0, d - 0.25]) {
      const mesh = new THREE.Mesh(gable, wall);
      mesh.position.set(x, 0, z); mesh.castShadow = mesh.receiveShadow = true;
      g.add(mesh);
    }
    for (const side of [-1, 1]) {
      block(g, wall, x + side * (hw - 0.14), h / 2, d / 2, 0.28, h, d);
      const pierW = hw - 1.42;
      block(g, wall, x + side * (hw - pierW / 2), h / 2, 0.16, pierW, h, 0.32);
      block(g, trim, x + side * (hw - 0.24), h / 2, -0.02, 0.35, h + 0.1, 0.24);
      block(g, stone, x + side * (hw - pierW / 2), 0.36, -0.018, pierW, 0.72, 0.1);
      block(g, trim, x + side * 1.52, 1.52, -0.055, 0.20, 3.04, 0.19);
      const leaf = new THREE.Group();
      leaf.position.set(x + side * 1.41, 0.04, 0.15);
      leaf.rotation.y = -side * (index === 1 ? 0.08 : side === -1 ? 0.73 : 0.38);
      g.add(leaf);
      block(leaf, door, -side * 0.69, 1.45, 0, 1.38, 2.9, 0.085);
      for (const y of [0.38, 2.45]) block(leaf, metal, -side * 0.48, y, -0.07, 0.86, 0.052, 0.04);
      const slope = block(g, roofMat, x + side * (hw / 2 + 0.08), h + rise / 2 + 0.12, d / 2,
        Math.hypot(hw, rise) + 0.42, 0.14, d + 0.84);
      slope.rotation.z = -side * Math.atan(rise / hw);
      block(g, trim, x + side * hw, h + 0.03, d / 2, 0.17, 0.19, d + 0.82);
      const fascia = block(g, trim, slope.position.x, slope.position.y - 0.04, -0.43,
        Math.hypot(hw, rise) + 0.4, 0.21, 0.11);
      fascia.rotation.z = slope.rotation.z;
    }
    block(g, wall, x, h / 2, d, w, h, 0.26);
    block(g, wall, x, (3 + h) / 2, 0.14, 2.84, h - 3, 0.28);
    block(g, trim, x, 3.04, -0.055, 3.2, 0.19, 0.23);
    block(g, metal, x, h + 0.24, -0.02, 1.45, 0.83, 0.15);
    for (let j = 0; j < 7; j++) {
      const louvre = block(g, door, x, h - 0.11 + j * 0.11, -0.12, 1.30, 0.11, 0.08);
      louvre.rotation.x = -0.46;
    }
    block(g, shadow, x, 1.48, 2.12, 3.9, 2.96, 0.13);
    block(g, wood, x, 3.62, -0.57, 0.17, 0.25, 1.66);
  }

  for (const [x, front, bays, bayWidth, depth, height, palette, north] of [
    [-43.0, -10.6, 3, 6.35, 14.2, 4.40, 0, 1],
    [32.3, -21.2, 3, 6.30, 8.6, 4.05, 1, 1],
    [-42.6, quay.marketZ - 1.8, 3, 6.25, 14.5, 4.35, 1, 0],
    [31.8, quay.marketZ - 1.1, 4, 6.10, 15.8, 4.65, 2, 0]
  ]) {
    const g = new THREE.Group();
    g.position.set(x, 1.02, front); g.rotation.y = north ? Math.PI : 0;
    for (let i = 0; i < bays; i++) gableBay(g, (i - (bays - 1) / 2) * bayWidth, bayWidth, depth, height, palette);
    const width = bays * bayWidth;
    block(g, stone, 0, 0.08, -1.26, width + 0.30, 0.16, 2.54);
    const awning = block(g, roofMat, 0, 3.51, -1.21, width + 0.45, 0.095, 2.59);
    awning.rotation.x = -0.12;
    for (let i = 0; i <= bays; i++) {
      const px = (i - bays / 2) * bayWidth;
      block(g, wood, px, 1.73, -2.26, 0.145, 3.25, 0.145);
      block(g, stone, px, 0.34, -2.26, 0.25, 0.45, 0.25);
      const knee = block(g, wood, px, 3.20, -2.01, 0.11, 0.71, 0.12);
      knee.rotation.x = 0.65;
    }
    block(g, wood, 0, 3.25, -2.26, width + 0.4, 0.19, 0.14);
    batchArchitecture(g);
    district.add(g);
  }
  // Rain trees shade the cart yards. Open branching under the wide crowns
  // leaves the loading doors and towpath visible from a standing viewpoint.
  const soil = paint(0x695b48);
  let treeSeed = 305733;
  for (const [x, z, height] of [
    [-51, -5.4, 6.1], [-32.5, -6.7, 7.3], [25.7, -24, 7.2], [45, -6.1, 6.8],
    [-51, quay.southWater + 6.9, 6.8], [-34.5, quay.southWater + 6.3, 5.9],
    [20.2, quay.southWater + 6.4, 6.7], [44.8, quay.southWater + 6.9, 7.5]
  ]) {
    const tree = createRainTree(height, treeSeed++, treeMaterials);
    tree.position.set(x, 1, z);
    tree.userData.canopyDetail = true;
    block(tree, stone, 0, 0.064, 0, 2.74, 0.13, 2.6);
    block(tree, soil, 0, 0.136, 0, 2.48, 0.035, 2.36);
    district.add(tree);
  }
  return district;
}
