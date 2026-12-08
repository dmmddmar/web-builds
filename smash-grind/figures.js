const R = 0;
const B = 1;
const Y = 2;
const O = 5;
const G = 3;
const P = 4;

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

const G_ = 3;

export function gift() {
  const out = [];
  const put = (x, y, z, color) => out.push({ x, y, z, color });
  for (let y = 0; y < 6; y++)
    for (let ix = 0; ix < 8; ix++)
      for (let iz = 0; iz < 8; iz++) {
        const x = ix - 3.5;
        const z = iz - 3.5;
        put(x, y, z, Math.abs(x) < 1 || Math.abs(z) < 1 ? Y : B);
      }
  for (const [x, y, z] of [[-0.5, 6, -0.5], [0.5, 6, -0.5], [-0.5, 6, 0.5], [0.5, 6, 0.5], [-1.5, 6, -0.5], [1.5, 6, 0.5], [-1.5, 7, -0.5], [1.5, 7, 0.5], [-2.5, 7, -0.5], [2.5, 7, 0.5]]) put(x, y, z, R);
  return balanceColors(out, 50);
}

export function mushroom() {
  const cells = new Map();
  const put = (x, y, z, color) => cells.set(`${x},${y},${z}`, { x, y, z, color });
  for (let x = -5; x <= 5; x++) for (let z = -5; z <= 5; z++) {
    if (x * x + z * z <= 14) put(x, 0, z, G_);
    if (x * x + z * z <= 5) for (let y = 1; y <= 5; y++) put(x, y, z, Y);
  }
  for (let x = -6; x <= 6; x++) for (let z = -6; z <= 6; z++) for (let y = 6; y <= 10; y++)
    if ((x / 5.6) ** 2 + (z / 5.6) ** 2 + ((y - 5.5) / 4.6) ** 2 <= 1) put(x, y, z, R);
  const has = (x, y, z) => cells.has(`${x},${y},${z}`);
  for (const v of cells.values()) {
    if (v.color !== R) continue;
    const surface = !has(v.x + 1, v.y, v.z) || !has(v.x - 1, v.y, v.z) || !has(v.x, v.y + 1, v.z) || !has(v.x, v.y, v.z + 1) || !has(v.x, v.y, v.z - 1);
    if (surface && (((v.x + 2 * v.z + 3 * v.y) % 6) + 6) % 6 === 0) v.color = Y;
  }
  return balanceColors([...cells.values()], 50);
}

export function easyBlock() {
  const k = 5;
  const inside = (x, y) => {
    const X = x / k;
    const Y = (y - k) / k;
    return (X * X + Y * Y - 1) ** 3 - X * X * Y ** 3 <= 0;
  };
  const out = [];
  for (let x = -7; x <= 7; x++)
    for (let y = 0; y <= 14; y++) {
      if (!inside(x, y)) continue;
      const rim = !inside(x + 1, y) || !inside(x - 1, y) || !inside(x, y + 1) || !inside(x, y - 1);
      for (let z = -1; z <= 1; z++) out.push({ x, y, z, color: rim ? P : R });
    }
  return balanceColors(out, 50);
}

export function cube2() {
  const out = [];
  for (let x = -3; x <= 3; x++) for (let y = 0; y < 7; y++) for (let z = -3; z <= 3; z++) out.push({ x, y, z, color: x < 0 || (x === 0 && z < 0) ? R : B });
  return balanceColors(out, 50);
}

export function cylinder4() {
  const out = [];
  const bands = [R, B, Y, G_];
  for (let y = 0; y < 12; y++) for (let x = -3; x <= 3; x++) for (let z = -3; z <= 3; z++) if (x * x + z * z <= 12.5) out.push({ x, y, z, color: bands[Math.floor(y / 3)] });
  return balanceColors(out, 50);
}

export function rocketTall() {
  const out = [];
  const put = (x, y, z, color) => out.push({ x, y, z, color });
  const disc = (y, r2, color, paint) => {
    for (let x = -5; x <= 5; x++) for (let z = -5; z <= 5; z++) if (x * x + z * z <= r2) put(x, y, z, paint?.(x, z, y) ?? color);
  };
  const body0 = 3;
  const rows = 12;
  const bands = [G, G, G, B, B, B, R, R, R, Y, Y, Y];
  const porthole = (x, z, y) => {
    const side = Math.abs(z) >= 3 ? x : Math.abs(x) >= 3 ? z : null;
    return side != null && side * side + (y - body0 - 5) ** 2 <= 3.5 ? P : null;
  };
  [8, 6, 5].forEach((r2, y) => disc(y, r2, P));
  for (let i = 0; i < rows; i++) disc(body0 + i, 15, bands[i], (x, z, y) => porthole(x, z, y));
  const top = body0 + rows;
  [12, 9, 6, 4, 2, 1, 0].forEach((r2, i) => disc(top + i, r2, i < 3 ? Y : R));
  for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
    for (let y = 0; y <= 8; y++) put(4 * dx, y, 4 * dz, G);
    for (let y = 0; y <= 5; y++) put(5 * dx, y, 5 * dz, G);
    for (let y = 0; y <= 2; y++) put(6 * dx, y, 6 * dz, G);
  }
  return balanceColors(out, 50);
}

export function duck() {
  const cells = new Map();
  const key = (x, y, z) => `${x},${y},${z}`;
  const put = (x, y, z, color) => cells.set(key(x, y, z), { x, y, z, color });
  const blob = (cx, cy, cz, rx, ry, rz, color) => {
    for (let x = Math.floor(cx - rx); x <= Math.ceil(cx + rx); x++)
      for (let y = Math.max(0, Math.floor(cy - ry)); y <= Math.ceil(cy + ry); y++)
        for (let z = Math.floor(cz - rz); z <= Math.ceil(cz + rz); z++)
          if (((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 + ((z - cz) / rz) ** 2 <= 1) put(x, y, z, color);
  };
  blob(0, 2.5, 0, 3.9, 2.6, 2.8, R);
  blob(-3.1, 4.0, 0, 1.6, 1.8, 1.4, R);
  blob(-3.8, 5.6, 0, 0.9, 1.1, 0.7, R);
  blob(1.3, 7.2, 0, 2.5, 2.5, 2.3, Y);
  for (const v of cells.values()) if (v.color === R && v.y <= 1) v.color = B;
  for (const s of [-1, 1]) {
    for (let x = -2; x <= 0; x++) for (let y = 2; y <= 4; y++) {
      const edge = [...cells.values()].filter(v => v.x === x && v.y === y && Math.sign(v.z) === s && v.color === R).sort((p, q) => Math.abs(q.z) - Math.abs(p.z))[0];
      if (edge) edge.color = G;
    }
  }
  for (let x = 4; x <= 5; x++) for (let y = 6; y <= 7; y++) for (let z = -1; z <= 1; z++) put(x, y, z, O);
  for (const [x, y] of [[1, 10], [0, 10], [0, 11], [-1, 11]]) put(x, y, 0, P);
  for (const s of [-1, 1]) {
    const eye = [...cells.values()].filter(v => v.y === 8 && v.x === 2 && Math.sign(v.z) === s).sort((p, q) => Math.abs(q.z) - Math.abs(p.z))[0];
    if (eye) eye.color = P;
  }
  return balanceColors([...cells.values()], 15);
}

export function importedFigure(level, unit = 50) {
  const [w, , d] = level.size;
  const out = [];
  for (let i = 0; i < level.data.length; i += 4) {
    const [x, y, z, color] = [...level.data.slice(i, i + 4)].map(ch => parseInt(ch, 36));
    out.push({ x: x - (w - 1) / 2, y, z: z - (d - 1) / 2, color });
  }
  return balanceColors(out, unit);
}

export function balanceColors(vox, unit) {
  const filled = new Set(vox.map(v => `${v.x},${v.y},${v.z}`));
  const inner = new Set(vox.filter(v => [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]].every(([a, b, c]) => filled.has(`${v.x + a},${v.y + b},${v.z + c}`))));
  const hidden = v => inner.has(v);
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
  for (let mask = 0; mask < 3 ** colors.length; mask++) {
    const t = new Map(colors.map((c, i) => [c, Math.max(0, count.get(c) - (count.get(c) % unit) + ((Math.floor(mask / 3 ** i) % 3) - 1) * unit)]));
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
