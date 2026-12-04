const R = 0;
const B = 1;
const Y = 2;

function ring(y, color, out, paint = {}) {
  for (let ix = 0; ix < 4; ix++) {
    for (let iz = 0; iz < 4; iz++) {
      const corner = (ix === 0 || ix === 3) && (iz === 0 || iz === 3);
      if (corner) continue;
      out.push({ x: ix - 1.5, y, z: iz - 1.5, color: paint[`${ix},${iz}`] ?? color });
    }
  }
}

function square(y, color, out) {
  for (let ix = 1; ix < 3; ix++) for (let iz = 1; iz < 3; iz++) out.push({ x: ix - 1.5, y, z: iz - 1.5, color });
}

export function rocket() {
  const v = [];
  for (const y of [0, 1]) {
    for (const iz of [1, 2]) {
      v.push({ x: 2.5, y, z: iz - 1.5, color: R }, { x: -2.5, y, z: iz - 1.5, color: R });
      v.push({ x: iz - 1.5, y, z: 2.5, color: R }, { x: iz - 1.5, y, z: -2.5, color: R });
    }
  }
  ring(0, B, v);
  ring(1, B, v);
  ring(2, Y, v);
  ring(3, R, v);
  ring(4, R, v, { '1,3': B, '2,3': B, '1,0': Y, '2,0': Y });
  ring(5, R, v, { '1,3': B, '2,3': B });
  ring(6, Y, v);
  ring(7, B, v);
  square(8, Y, v);
  square(9, R, v);
  return v;
}

export function upscale(vox, k) {
  const out = [];
  for (const v of vox) {
    for (let dx = 0; dx < k; dx++) {
      for (let dy = 0; dy < k; dy++) {
        for (let dz = 0; dz < k; dz++) {
          out.push({ x: v.x * k + dx - (k - 1) / 2, y: v.y * k + dy, z: v.z * k + dz - (k - 1) / 2, color: v.color });
        }
      }
    }
  }
  return out;
}

export function stripedCube(w = 6, d = 6, h = 5, colors = [R, B, Y]) {
  const out = [];
  const band = w / colors.length;
  for (let ix = 0; ix < w; ix++) {
    for (let iy = 0; iy < h; iy++) {
      for (let iz = 0; iz < d; iz++) {
        out.push({ x: ix - (w - 1) / 2, y: iy, z: iz - (d - 1) / 2, color: colors[Math.floor(ix / band)] });
      }
    }
  }
  return out;
}

export function rocketTall() {
  const out = [];
  const put = (x, y, z, color) => out.push({ x, y, z, color });
  const disc = (y, r2, color, paint) => {
    for (let x = -2; x <= 2; x++) for (let z = -2; z <= 2; z++) if (x * x + z * z <= r2) put(x, y, z, paint?.(x, z) ?? color);
  };
  for (const y of [0, 1]) disc(y, 2, B);
  const window = (x, z) => (Math.abs(x) <= 1 && Math.abs(z) === 2 ? B : null);
  const bands = [B, B, Y, R, R, R, R, Y, R, R];
  bands.forEach((c, i) => disc(i + 2, 6.5, c, i >= 4 && i <= 5 ? window : null));
  disc(12, 2, Y);
  disc(13, 1, R);
  put(0, 14, 0, R);
  for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
    for (let y = 0; y <= 4; y++) put(3 * dx, y, 3 * dz, Y);
    for (let y = 0; y <= 2; y++) put(4 * dx, y, 4 * dz, Y);
  }
  return balanceColors(out, 15);
}

function balanceColors(vox, unit) {
  const hidden = v => Math.abs(v.x) <= 1 && Math.abs(v.z) <= 1 && v.y >= 3 && v.y <= 10;
  while (vox.length % unit !== 0) {
    const i = vox.findIndex(hidden);
    if (i < 0) break;
    vox.splice(i, 1);
  }
  const count = new Map();
  for (const v of vox) count.set(v.color, (count.get(v.color) || 0) + 1);
  const colors = [...count.keys()];
  const spare = new Map(colors.map(c => [c, vox.filter(v => v.color === c && hidden(v)).length]));
  let target = null;
  let best = Infinity;
  for (let mask = 0; mask < 1 << colors.length; mask++) {
    const t = new Map(colors.map((c, i) => [c, count.get(c) - (count.get(c) % unit) + (mask >> i & 1 ? unit : 0)]));
    if ([...t.values()].reduce((a, n) => a + n, 0) !== vox.length) continue;
    const surplus = colors.map(c => count.get(c) - t.get(c));
    if (colors.some((c, i) => surplus[i] > spare.get(c))) continue;
    const moves = surplus.reduce((a, n) => a + Math.max(0, n), 0);
    if (moves < best) [best, target] = [moves, t];
  }
  if (!target) return vox;
  for (const v of vox) {
    if (!hidden(v) || count.get(v.color) <= target.get(v.color)) continue;
    const to = [...target].find(([c, n]) => count.get(c) < n)?.[0];
    if (to == null) break;
    count.set(v.color, count.get(v.color) - 1);
    count.set(to, count.get(to) + 1);
    v.color = to;
  }
  return vox;
}
