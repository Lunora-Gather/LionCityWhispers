// Scene coordinates and sizes are in metres.
export const bridge = { x: 2.1, span: 60.96, length: 79.25, width: 9.45, roadway: 7.62 } as const;
const northWater = -1;
const southWater = northWater + bridge.span;
const marketZ = southWater + 15.1;
export const quay = {
  centerX: -4, width: 104,
  northEdge: -31, northWater, southWater, southEdge: marketZ + 20,
  marketZ, stepsX: -20.4, bedY: -3, waterY: 0.2
} as const;
export const portalHalfSpacing = bridge.roadway / 2 + 0.17;
export const riverCenterZ = northWater + bridge.span / 2;
export const siteDepth = quay.southEdge - quay.northEdge;
export const siteCenterZ = (quay.southEdge + quay.northEdge) / 2;

export const walkLimits = {
  west: quay.centerX - quay.width / 2 + 1, east: quay.centerX + quay.width / 2 - 1,
  north: quay.northEdge + 1, south: quay.southEdge - 1,
  northLip: northWater - 0.1, southLip: southWater + 0.1,
  bridgeHalfWidth: bridge.width / 2 - 0.46
} as const;

// The first tread meets the quay flush. Leave room for the player's shoes at its sides and toe.
export const waterSteps = { x: quay.stepsX, start: quay.northWater, width: 3.2, count: 6,
  run: 0.38, rise: 0.20, top: 1, footMargin: 0.22 } as const;
export const stepsEnd = waterSteps.start + waterSteps.count * waterSteps.run;
export const stepsWalkEnd = stepsEnd - 0.16;
export function inStepColumn(x: number, margin = 0) {
  return Math.abs(x - waterSteps.x) <= waterSteps.width / 2 - margin;
}
export function treadIndex(x: number, z: number) {
  if (!inStepColumn(x) || z < waterSteps.start || z > stepsEnd) return -1;
  return Math.min(waterSteps.count - 1, Math.floor((z - waterSteps.start) / waterSteps.run));
}
export function treadHeight(i: number) {
  return waterSteps.top - i * waterSteps.rise;
}

// The deck meets the pavement at either end. A parabolic camber gives small
// craft headroom at mid-channel and keeps the walkable mesh and rig in step.
export function bridgeDeckHeight(z: number) {
  const t = (z - riverCenterZ) / (bridge.length / 2);
  return 1.025 + 3.45 * Math.max(0, 1 - t * t);
}

export function groundHeight(x: number, z: number) {
  const index = treadIndex(x, z);
  if (index >= 0) return treadHeight(index);
  return Math.abs(x - bridge.x) <= walkLimits.bridgeHalfWidth && Math.abs(z - riverCenterZ) <= bridge.length / 2
    ? bridgeDeckHeight(z) : 1;
}

export const visits = {
  curator: { x: -16, y: 1, z: -8.3 },
  boatman: { x: -7.5, y: 1, z: -3.3 },
  "badang-stone": { x: -7.5, y: 1, z: -7.1 },
  "rune-plaque": { x: 8.5, y: 1, z: -11.7 },
  "harbor-seal": { x: 33, y: 1, z: -6.2 },
  "spirit-chime": { x: -26, y: 1, z: southWater + 8 },
  museum: { x: -22.5, y: 1, z: -11 },
  merlion: { x: 16, y: 1, z: -10 },
  "hop-hing": { x: 6.2, y: 1.2, z: marketZ - 1.5 },
  "guan-huat": { x: -6.2, y: 1.2, z: marketZ - 1.5 }
} as const;
