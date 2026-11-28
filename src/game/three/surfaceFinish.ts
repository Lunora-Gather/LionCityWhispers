import * as THREE from "three";

type Finish = "limestone" | "limewash" | "brass" | "linen" | "ripples";
const finishes = new Map<Finish, THREE.CanvasTexture>();

// Colour and relief share a tile so tooling, salt stains and weave line up.
// These small immutable tiles belong to the game and survive scene changes.
export function getSurfaceFinish(kind: Finish) {
  const cached = finishes.get(kind);
  if (cached) return cached;
  if (typeof document === "undefined") return null;
  const size = 256;
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext("2d")!;
  if (!ctx?.createImageData) return null;
  const pixels = ctx.createImageData(size, size);
  let seed = 5479;
  function random() {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
    return seed / 4294967296;
  }
  const clouds = [4, 16, 64].map((n) => ({ n, data: Float32Array.from({ length: n * n }, random) }));
  function noise(layer: (typeof clouds)[number], x: number, y: number) {
    const step = size / layer.n;
    const gx = Math.floor(x / step),
      gy = Math.floor(y / step);
    const u = THREE.MathUtils.smoothstep(x / step - gx, 0, 1);
    const v = THREE.MathUtils.smoothstep(y / step - gy, 0, 1);
    const at = (dx: number, dy: number) =>
      layer.data[((gy + dy) % layer.n) * layer.n + ((gx + dx) % layer.n)];
    return (at(0, 0) * (1 - u) + at(1, 0) * u) * (1 - v) + (at(0, 1) * (1 - u) + at(1, 1) * u) * v;
  }
  const tau = Math.PI * 2;
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      const a = noise(clouds[0], x, y),
        b = noise(clouds[1], x, y),
        c = noise(clouds[2], x, y);
      const grain = (random() - 0.5) * 17;
      let r: number, g: number, blue: number;
      if (kind === "brass") {
        const patina = THREE.MathUtils.smoothstep(a * 0.37 + b * 0.4 + c * 0.23, 0.5, 0.7);
        const value = 210 + 24 * b + grain + 7 * Math.sin((tau * y) / 4 + 2 * c);
        r = value - 138 * patina;
        g = value - 71 * patina;
        blue = value - 88 * patina;
      } else if (kind === "linen") {
        const warp = Math.cos((tau * x) / 4),
          weft = Math.sin((tau * y) / 4);
        const value = 213 + 18 * a + 11 * warp + 10 * weft + 8 * warp * weft + grain;
        r = value;
        g = value - 3;
        blue = value - 9;
      } else if (kind === "ripples") {
        const wave = Math.sin((tau * (y * 9 + x * 2)) / size + 8 * a + 2 * b);
        const cross = Math.sin((tau * (y * 14 - x * 3)) / size - 5 * a + b);
        r = g = blue = 127 + 57 * wave + 33 * cross + 10 * c;
      } else {
        const pores = c > 0.69 ? (c - 0.69) * 110 : 0;
        const value = (kind === "limewash" ? 197 : 205) + 27 * a + 24 * b + grain - pores;
        r = value;
        g = value - (1 - a) * 6;
        blue = value - (1 - b) * 14;
      }
      const i = (y * size + x) * 4;
      pixels.data[i] = r;
      pixels.data[i + 1] = g;
      pixels.data[i + 2] = blue;
      pixels.data[i + 3] = 255;
    }
  ctx.putImageData(pixels, 0, 0);
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  // Neutral data maps are also used as bump or roughness, keep them linear.
  tex.colorSpace = THREE.NoColorSpace;
  if (kind === "ripples") tex.repeat.set(8, 3);
  finishes.set(kind, tex);
  return tex;
}
