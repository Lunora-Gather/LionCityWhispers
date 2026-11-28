import * as THREE from "three";
import type { LighterBerth } from "./lighterBerths";
import type { HydrodynamicRiverSystem } from "./World3DHydrodynamics";

export function floatLighter(boat: THREE.Object3D, berth: LighterBerth, water: HydrodynamicRiverSystem,
  time: number, delta: number, scratch: THREE.Vector3) {
  const phase = berth.x * 0.32;
  const x = berth.x + Math.sin(time * 0.35 + phase) * 0.067;
  const z = berth.z + Math.cos(time * 0.27 + phase) * 0.031;
  const yaw = berth.yaw + Math.sin(time * 0.30 + phase) * 0.008;
  const sinYaw = Math.sin(yaw), cosYaw = Math.cos(yaw);
  const l = 0.39 * berth.length, w = 0.39 * berth.beam;
  water.computeDisplacement(x + l * sinYaw, z + l * cosYaw, time, scratch);
  const bow = scratch.y;
  water.computeDisplacement(x - l * sinYaw, z - l * cosYaw, time, scratch);
  const stern = scratch.y;
  water.computeDisplacement(x + w * cosYaw, z - w * sinYaw, time, scratch);
  const starboard = scratch.y;
  water.computeDisplacement(x - w * cosYaw, z + w * sinYaw, time, scratch);
  const port = scratch.y;
  const damp = 1 - Math.exp(-3.0 * delta);
  const waterline = water.baseElevation + (bow + stern + port + starboard) / 4;
  boat.position.set(x, THREE.MathUtils.lerp(boat.position.y, waterline, damp), z);
  boat.rotation.set(
    THREE.MathUtils.lerp(boat.rotation.x, -Math.atan2(bow - stern, 2 * l), damp), yaw,
    THREE.MathUtils.lerp(boat.rotation.z, Math.atan2(starboard - port, 2 * w), damp), "YXZ"
  );
}
