import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

// The caller supplies a completed architectural assembly, before it enters the
// renderer. Doors, lights, foliage, walkable surfaces and moving rigs stay live.
export function batchArchitecture(root: THREE.Object3D, keep: readonly THREE.Object3D[] = []) {
  root.updateWorldMatrix(true, true);
  const toLocal = root.matrixWorld.clone().invert();
  const buckets = new Map<string, THREE.Mesh<THREE.BufferGeometry, THREE.Material>[]>();
  const excluded = new Set(keep);
  function collect(node: THREE.Object3D) {
    if (excluded.has(node)) return;
    for (const child of node.children) collect(child);
    if (!(node instanceof THREE.Mesh) || node instanceof THREE.InstancedMesh) return;
    if (node === root || node.children.length || Array.isArray(node.material) || node.material.transparent) return;
    const mesh = node as THREE.Mesh<THREE.BufferGeometry, THREE.Material>;
    const key = [
      mesh.material.uuid,
      mesh.castShadow,
      mesh.receiveShadow,
      Object.keys(mesh.geometry.attributes).sort().join("/")
    ].join(":");
    const bucket = buckets.get(key);
    if (bucket) bucket.push(mesh);
    else buckets.set(key, [mesh]);
  }
  collect(root);
  for (const meshes of buckets.values()) {
    if (meshes.length < 3) continue;
    const pieces = meshes.map((mesh) => {
      const g = mesh.geometry.index ? mesh.geometry.toNonIndexed() : mesh.geometry.clone();
      return g.applyMatrix4(new THREE.Matrix4().multiplyMatrices(toLocal, mesh.matrixWorld));
    });
    const merged = mergeGeometries(pieces);
    for (const piece of pieces) piece.dispose();
    if (!merged) continue;
    const first = meshes[0];
    const batch = new THREE.Mesh(merged, first.material);
    batch.castShadow = first.castShadow;
    batch.receiveShadow = first.receiveShadow;
    for (const mesh of meshes) mesh.removeFromParent();
    root.add(batch);
  }
}

// Each part is a joint or independently moving prop. Its rigid children may
// share a draw, but never cross another joint or leave their local frame.
export function batchRigidParts(...parts: THREE.Object3D[]) {
  for (const part of parts) {
    if (part.children.length) batchArchitecture(part, parts.filter(other => other !== part));
  }
}
