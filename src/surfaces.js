import * as T from "three";

// Periodic value noise. All octaves wrap, including the finite differences at tile edges.
export function randomStream(seed) {
  return () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
}

export function noiseTile(size, seed, layers) {
  const random = randomStream(seed);
  const field = new Float32Array(size * size);
  const ease = (x) => x * x * (3 - 2 * x);
  for (const [nx, ny, amp] of layers) {
    const noise = Float32Array.from({ length: nx * ny }, () => random() - 0.5);
    for (let y = 0; y < size; y++) {
      const v = (y * ny) / size,
        j = Math.floor(v),
        t = ease(v - j),
        row = j * nx,
        next = ((j + 1) % ny) * nx;
      for (let x = 0; x < size; x++) {
        const u = (x * nx) / size,
          i = Math.floor(u),
          h = (i + 1) % nx,
          s = ease(u - i);
        const a = noise[row + i] * (1 - s) + noise[row + h] * s,
          b = noise[next + i] * (1 - s) + noise[next + h] * s;
        field[y * size + x] += amp * (a + (b - a) * t);
      }
    }
  }
  return field;
}

function tile(data, n, repeat = 1, srgb = false) {
  const t = new T.DataTexture(data, n, n);
  t.wrapS = t.wrapT = T.RepeatWrapping;
  t.repeat.setScalar(repeat);
  if (srgb) t.colorSpace = T.SRGBColorSpace;
  t.generateMipmaps = true;
  t.minFilter = T.LinearMipmapLinearFilter;
  t.magFilter = T.LinearFilter;
  t.anisotropy = 2;
  t.needsUpdate = true;
  return t;
}
const byte = (x) => Math.max(0, Math.min(255, Math.round(x)));
function normals(heights, n, strength, repeat = 1) {
  const pixels = new Uint8Array(n * n * 4);
  for (let j = 0; j < n; j++)
    for (let i = 0; i < n; i++) {
      const k = j * n + i;
      const dx = (heights[j * n + ((i + n - 1) % n)] - heights[j * n + ((i + 1) % n)]) * strength;
      const dy = (heights[(k + n * n - n) % (n * n)] - heights[(k + n) % (n * n)]) * strength;
      const d = 127 / Math.hypot(dx, dy, 1);
      pixels.set([byte(128 + d * dx), byte(128 + d * dy), byte(128 + d), 255], 4 * k);
    }
  return tile(pixels, n, repeat);
}
export function waterNormals() {
  return normals(
    noiseTile(256, 379, [
      [5, 9, 1],
      [12, 18, 0.48],
      [19, 46, 0.23],
      [42, 75, 0.094],
      [95, 134, 0.045],
    ]),
    256,
    1.7,
  );
}
export function cloudMap() {
  const n = 256;
  const f = noiseTile(n, 741, [
    [4, 6, 1],
    [8, 13, 0.53],
    [17, 25, 0.28],
    [32, 50, 0.15],
    [64, 110, 0.07],
  ]);
  const a = new Uint8Array(n * n * 4);
  for (let k = 0; k < f.length; k++) {
    const v = byte(124 + f[k] * 165);
    a.set([v, v, v, 255], k * 4);
  }
  return tile(a, n);
}

export function surface(kind) {
  const grass = kind === "grass",
    road = kind === "road";
  const n = 512,
    repeat = grass ? 55 : 1;
  const f = noiseTile(
    n,
    grass ? 987 : 97,
    grass
      ? [
          [4, 5, 1],
          [11, 10, 0.7],
          [27, 30, 0.46],
          [77, 85, 0.35],
          [195, 230, 0.3],
        ]
      : [
          [5, 4, 0.68],
          [23, 18, 0.48],
          [72, 75, 0.32],
          [196, 200, 0.48],
        ],
  );
  const color = new Uint8Array(f.length * 4),
    rough = new Uint8Array(color.length);
  const rng = randomStream(301);
  const base = grass ? [100, 123, 68] : road ? [65, 69, 75] : [167, 158, 146];
  for (let k = 0; k < f.length; k++) {
    const x = k % n,
      y = Math.floor(k / n);
    const grain = rng() - 0.5;
    const seam = !grass && !road && (y % 128 < 2 || x % 128 < 2);
    const wear = road ? Math.pow(Math.cos((x / n) * Math.PI * 4), 10) * 5 : 0;
    const v = f[k] * (grass ? 48 : 22) + grain * (grass ? 54 : road ? 41 : 14) - (seam ? 32 : 0) - wear;
    const warm = grass ? f[k] * 15 : 0;
    color.set([byte(base[0] + v + warm), byte(base[1] + v), byte(base[2] + v - warm), 255], k * 4);
    const r = byte((grass ? 228 : road ? 201 : 189) + v * 0.85 - 2 * wear);
    rough.set([r, r, r, 255], k * 4);
    f[k] = f[k] * 0.42 + grain * (grass ? 0.58 : road ? 0.33 : 0.13) - (seam ? 0.38 : 0);
  }
  return new T.MeshStandardMaterial({
    map: tile(color, n, repeat, true),
    roughnessMap: tile(rough, n, repeat),
    normalMap: normals(f, n, grass ? 0.76 : 0.55, repeat),
    roughness: 1,
    metalness: 0.012,
  });
}
