import * as THREE from "three";

// One folded mesh for an entire spray, including woody stems and papery bracts.
export function createBougainvillea(seed: number) {
  const positions: number[] = [],
    colors: number[] = [];
  const material = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.87,
    side: THREE.DoubleSide
  });
  const palette = [0x294d38, 0x476944, 0x638450, 0x799058, 0xa22f55, 0xc54969, 0xda6b82, 0x735b40].map(
    (c) => new THREE.Color(c)
  );
  function random() {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  }
  function tri(a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3, tint: THREE.Color) {
    for (const v of [a, b, c]) {
      positions.push(v.x, v.y, v.z);
      colors.push(tint.r, tint.g, tint.b);
    }
  }
  function blade(
    base: THREE.Vector3,
    angle: number,
    rise: number,
    length: number,
    width: number,
    tint: THREE.Color
  ) {
    const tangent = new THREE.Vector3(Math.cos(angle), rise, Math.sin(angle)).normalize();
    const across = new THREE.Vector3(-Math.sin(angle), 0, Math.cos(angle)).multiplyScalar(width);
    const mid = base.clone().addScaledVector(tangent, length * 0.52);
    const tip = base.clone().addScaledVector(tangent, length);
    const left = mid.clone().add(across),
      right = mid.clone().sub(across);
    mid.y += width * 0.42;
    tri(base, mid, left, tint);
    tri(left, mid, tip, tint);
    tri(base, right, mid, tint);
    tri(mid, right, tip, tint);
  }
  for (let i = 0; i < 31; i++) {
    const angle = i * 2.39996;
    const spread = Math.sqrt((i + 0.5) / 31);
    const length = 0.14 + 0.76 * spread;
    const tip = new THREE.Vector3(
      Math.cos(angle) * length,
      0.39 * (1 - spread) + random() * 0.3,
      Math.sin(angle) * length
    );
    const root = new THREE.Vector3(tip.x * 0.13, -0.2, tip.z * 0.13);
    blade(root, angle, (tip.y - root.y) / length, root.distanceTo(tip), 0.015, palette[7]);
    for (let k = 0; k < 5; k++) {
      const leaf = root.clone().lerp(tip, 0.24 + k * 0.15);
      blade(
        leaf,
        angle + (k % 2 ? 1 : -1) * (0.65 + random() * 0.65),
        0.18 + random(),
        0.18 + random() * 0.11,
        0.065 + random() * 0.045,
        palette[Math.floor(random() * 4)]
      );
    }
    if (i % 3 !== 1)
      for (let j = 0; j < 3; j++) {
        blade(
          tip,
          angle + j * 2.09,
          0.65 + random() * 0.65,
          0.15 + random() * 0.06,
          0.065,
          palette[4 + Math.floor(random() * 3)]
        );
      }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
  geometry.computeVertexNormals();
  const mesh = new THREE.Mesh(geometry, material);
  mesh.castShadow = mesh.receiveShadow = true;
  return mesh;
}
