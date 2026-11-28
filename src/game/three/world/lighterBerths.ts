import { quay } from "./riverfrontLayout";

export interface LighterBerth {
  name: string;
  length: number;
  beam: number;
  draft: number;
  freeboard: number;
  x: number;
  z: number;
  yaw: number;
  bank: "north" | "south";
  cargo: "sacks" | "chests" | "covered";
  bowPaint: number;
  canvas: number;
}

// The first hull follows the 50 ft × 18 ft 6 in Twaqo recorded by D. W. Waters (1946):
// https://snr.org.uk/chinese-junks-the-twaqo/ . The other two are design variations.
// Draft and freeboard are loading estimates. The waterline is local y=0.
export const lighterBerths: readonly LighterBerth[] = [
  { name: "North wharf rice lighter", length: 15.24, beam: 5.6388, draft: 1.16, freeboard: 0.69,
    x: -16.9, z: quay.northWater + 5.40, yaw: Math.PI / 2 - 0.025, bank: "north", cargo: "sacks", bowPaint: 0xa93b2c, canvas: 0xbba16f },
  { name: "North wharf tea lighter", length: 14.2, beam: 4.95, draft: 0.78, freeboard: 0.91,
    x: 17.1, z: quay.northWater + 3.75, yaw: -Math.PI / 2 - 0.018, bank: "north", cargo: "chests", bowPaint: 0x296454, canvas: 0x747e73 },
  { name: "South wharf freight lighter", length: 18.2, beam: 6.30, draft: 1.24, freeboard: 0.68,
    x: -17.8, z: quay.southWater - 4.55, yaw: -Math.PI / 2 + 0.033, bank: "south", cargo: "covered", bowPaint: 0x3d705d, canvas: 0xa18065 }
];

export function lighterWakeOrigin(berth: LighterBerth) {
  const downstreamEnd = Math.sign(Math.sin(berth.yaw)) * berth.length * 0.47;
  return { x: berth.x + Math.sin(berth.yaw) * downstreamEnd,
    z: berth.z + Math.cos(berth.yaw) * downstreamEnd };
}


// Leave room for the full yaw sweep, fenders, and the prop's own drift. A prop
// beside a lighter is pushed towards open water so it also clears the mooring lines.
export function openWaterZ(x: number, z: number, radius: number) {
  for (const berth of lighterBerths) {
    const alongX = Math.abs(Math.sin(berth.yaw)), alongZ = Math.abs(Math.cos(berth.yaw));
    const pad = radius + 0.42;
    const reachX = 0.5 * (berth.length * alongX + berth.beam * alongZ) + pad;
    const reachZ = 0.5 * (berth.beam * alongX + berth.length * alongZ) + pad;
    if (Math.abs(x - berth.x) < reachX && Math.abs(z - berth.z) < reachZ) {
      const outside = reachZ + Math.abs(z - berth.z) * 0.36;
      return berth.z + (berth.bank === "north" ? outside : -outside);
    }
  }
  return z;
}
