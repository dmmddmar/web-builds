import * as THREE from 'three';
import { DISHES } from './data.js';

const geoCache = new Map();
const matCache = new Map();

let toonRamp = null;
export function toonGradient() {
  if (!toonRamp) {
    toonRamp = new THREE.DataTexture(new Uint8Array([125, 125, 125, 255, 200, 200, 200, 255, 255, 255, 255, 255]), 3, 1, THREE.RGBAFormat);
    toonRamp.minFilter = toonRamp.magFilter = THREE.NearestFilter;
    toonRamp.generateMipmaps = false;
    toonRamp.needsUpdate = true;
  }
  return toonRamp;
}

export function toon(params) {
  return new THREE.MeshToonMaterial({ gradientMap: toonGradient(), ...params });
}

export function mat(color, opts = {}) {
  const key = color + JSON.stringify(opts);
  if (!matCache.has(key)) {
    matCache.set(key, toon({ color, transparent: !!opts.opacity, opacity: opts.opacity ?? 1, emissive: opts.emissive ?? 0x000000, emissiveIntensity: opts.ei ?? 1, side: opts.side ?? THREE.FrontSide }));
  }
  return matCache.get(key);
}

function geo(key, make) {
  if (!geoCache.has(key)) geoCache.set(key, make());
  return geoCache.get(key);
}

export function box(w, h, d, color, x = 0, y = 0, z = 0, opts = {}) {
  const g = geo(`b${w},${h},${d}`, () => new THREE.BoxGeometry(w, h, d));
  const m = new THREE.Mesh(g, mat(color, opts));
  m.position.set(x, y + h / 2, z);
  m.castShadow = opts.cast ?? true;
  m.receiveShadow = opts.receive ?? true;
  return m;
}

export function rbox(w, h, d, r, color, x = 0, y = 0, z = 0, opts = {}) {
  const g = geo(`rb${w},${h},${d},${r}`, () => roundedBox(w, h, d, r));
  const m = new THREE.Mesh(g, mat(color, opts));
  m.position.set(x, y + h / 2, z);
  m.castShadow = opts.cast ?? true;
  m.receiveShadow = opts.receive ?? true;
  return m;
}

export function rpanel(w, h, d, r, color, x = 0, y = 0, z = 0, opts = {}) {
  const g = geo(`rp${w},${h},${d},${r}`, () => {
    const s = new THREE.Shape();
    const x0 = -w / 2, y0 = -h / 2;
    s.moveTo(x0 + r, y0);
    s.lineTo(x0 + w - r, y0); s.quadraticCurveTo(x0 + w, y0, x0 + w, y0 + r);
    s.lineTo(x0 + w, y0 + h - r); s.quadraticCurveTo(x0 + w, y0 + h, x0 + w - r, y0 + h);
    s.lineTo(x0 + r, y0 + h); s.quadraticCurveTo(x0, y0 + h, x0, y0 + h - r);
    s.lineTo(x0, y0 + r); s.quadraticCurveTo(x0, y0, x0 + r, y0);
    const e = new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: false, curveSegments: 6 });
    e.translate(0, 0, -d / 2);
    return e;
  });
  const m = new THREE.Mesh(g, mat(color, opts));
  m.position.set(x, y + h / 2, z);
  m.castShadow = opts.cast ?? false;
  m.receiveShadow = opts.receive ?? true;
  return m;
}

export function scallop(r, d, color, x = 0, y = 0, z = 0) {
  const g = geo(`sc${r},${d}`, () => { const c = new THREE.CylinderGeometry(r, r, d, 16, 1, false, Math.PI / 2, Math.PI); c.rotateX(-Math.PI / 2); return c; });
  const m = new THREE.Mesh(g, mat(color));
  m.position.set(x, y, z);
  m.castShadow = true;
  return m;
}

function roundedBox(w, h, d, r) {
  const shape = new THREE.Shape();
  const x = -w / 2 + r, y = -d / 2 + r, ww = w - 2 * r, dd = d - 2 * r;
  shape.moveTo(x, y - r);
  shape.lineTo(x + ww, y - r);
  shape.quadraticCurveTo(x + ww + r, y - r, x + ww + r, y);
  shape.lineTo(x + ww + r, y + dd);
  shape.quadraticCurveTo(x + ww + r, y + dd + r, x + ww, y + dd + r);
  shape.lineTo(x, y + dd + r);
  shape.quadraticCurveTo(x - r, y + dd + r, x - r, y + dd);
  shape.lineTo(x - r, y);
  shape.quadraticCurveTo(x - r, y - r, x, y - r);
  const g = new THREE.ExtrudeGeometry(shape, { depth: h - 2 * Math.min(r, h / 2.2) * 0.5, bevelEnabled: true, bevelThickness: Math.min(r, h / 2.2) * 0.5, bevelSize: r * 0.4, bevelSegments: 2, curveSegments: 4 });
  g.rotateX(-Math.PI / 2);
  g.computeBoundingBox();
  const bb = g.boundingBox;
  g.translate(0, -(bb.max.y + bb.min.y) / 2, 0);
  return g;
}

export function cyl(rt, rb, h, color, x = 0, y = 0, z = 0, seg = 16, opts = {}) {
  const g = geo(`c${rt},${rb},${h},${seg}`, () => new THREE.CylinderGeometry(rt, rb, h, seg));
  const m = new THREE.Mesh(g, mat(color, opts));
  m.position.set(x, y + h / 2, z);
  m.castShadow = opts.cast ?? true;
  m.receiveShadow = opts.receive ?? true;
  return m;
}

export function sph(r, color, x = 0, y = 0, z = 0, opts = {}) {
  const g = geo(`s${r},${opts.seg ?? 12}`, () => new THREE.SphereGeometry(r, opts.seg ?? 12, Math.max(6, Math.round((opts.seg ?? 12) * 0.7))));
  const m = new THREE.Mesh(g, mat(color, opts));
  m.position.set(x, y, z);
  m.castShadow = opts.cast ?? true;
  m.receiveShadow = opts.receive ?? false;
  return m;
}

export function ico(r, color, x = 0, y = 0, z = 0, detail = 0) {
  const g = geo(`i${r},${detail}`, () => new THREE.IcosahedronGeometry(r, detail));
  const m = new THREE.Mesh(g, mat(color, { flat: true }));
  m.position.set(x, y, z);
  m.castShadow = true;
  return m;
}

export function torus(r, t, color, x = 0, y = 0, z = 0, opts = {}) {
  const g = geo(`t${r},${t}`, () => new THREE.TorusGeometry(r, t, 8, 20));
  const m = new THREE.Mesh(g, mat(color, opts));
  m.position.set(x, y, z);
  m.castShadow = true;
  return m;
}

export function group(...items) {
  const g = new THREE.Group();
  items.forEach(i => i && g.add(i));
  return g;
}

export const C = {
  grass: 0x8fd65e, grassDark: 0x74c44c, path: 0xf2d39a, wood: 0xd08a4e, woodDark: 0xa8653a, woodLight: 0xf0b276,
  steel: 0xeef3f8, steelDark: 0xa7b6c8, black: 0x4a5068, white: 0xffffff, cream: 0xfff1d8, red: 0xff5a4a, redDark: 0xd63a2c,
  skin: 0xffcfa6, skin2: 0xe8ad7d, skin3: 0xa8744c, yellow: 0xffd23f, blue: 0x45b0ff, green: 0x5fd068, leaf: 0x55c255, leafDark: 0x40a347,
  trunk: 0x9a6438, tile1: 0xfff3dc, tile2: 0xffc999, roof: 0x4a86d8, orange: 0xff9a3a, pink: 0xff9fc6,
};

const dishCache = {};
export function dishModel(dish) {
  if (!dishCache[dish]) dishCache[dish] = mergeStatic(noReceive(buildDish(dish)));
  return dishCache[dish].clone();
}

function leaf(x, y, z, r = 0.07, color = 0x3fae49) {
  const l = sph(r, color, x, y, z, { seg: 8, cast: false });
  l.scale.set(1.3, 0.35, 0.8);
  l.rotation.y = x * 7 + z * 5;
  return l;
}

function layers(w, d, list, y0) {
  const g = new THREE.Group();
  let y = y0;
  list.forEach(([h, c]) => { g.add(box(w, h, d, c, 0, y, 0)); y += h; });
  return { g, top: y };
}

const DISH_BUILDERS = {
  pizza(g) {
    g.add(cyl(0.52, 0.52, 0.06, 0xc98a4f, 0, 0, 0, 22));
    g.add(cyl(0.46, 0.46, 0.06, 0xf2c06a, 0, 0.06, 0, 22));
    const crust = torus(0.42, 0.065, 0xe8a24c, 0, 0.13, 0); crust.rotation.x = Math.PI / 2; g.add(crust);
    g.add(cyl(0.39, 0.39, 0.03, 0xe5492b, 0, 0.11, 0, 22, { cast: false }));
    [[0.16, 0.1], [-0.17, 0.12], [0.02, -0.2], [-0.08, -0.02], [0.2, -0.14]].forEach(([x, z]) => {
      const m = sph(0.085, 0xfff6e6, x, 0.15, z, { seg: 10, cast: false }); m.scale.y = 0.35; g.add(m);
    });
    g.add(leaf(0.05, 0.17, 0.18), leaf(-0.2, 0.17, -0.12), leaf(0.24, 0.17, 0.02));
  },
  spaghetti(g) {
    g.add(cyl(0.5, 0.36, 0.08, 0xffffff, 0, 0, 0, 20));
    for (let i = 0; i < 6; i++) {
      const t = torus(0.16 + (i % 3) * 0.05, 0.035, 0xf6d36b, Math.cos(i * 1.2) * 0.1, 0.13 + i * 0.03, Math.sin(i * 1.2) * 0.1);
      t.rotation.x = Math.PI / 2 + (i - 2.5) * 0.22; t.rotation.y = i * 0.8; g.add(t);
    }
    const sauce = sph(0.17, 0xd8402a, 0, 0.3, 0, { seg: 12 }); sauce.scale.y = 0.45; g.add(sauce);
    g.add(sph(0.085, 0x7a3a1e, 0.08, 0.37, 0.02, { seg: 10 }), sph(0.08, 0x7a3a1e, -0.09, 0.36, -0.05, { seg: 10 }));
    g.add(leaf(0.0, 0.43, 0.08));
  },
  lasagna(g) {
    g.add(cyl(0.48, 0.36, 0.06, 0xffffff, 0, 0, 0, 20));
    const L = layers(0.56, 0.44, [[0.07, 0xf3d27a], [0.06, 0xc8412b], [0.05, 0xfff1d0], [0.07, 0xf3d27a], [0.06, 0xc8412b], [0.05, 0xfff1d0]], 0.06);
    g.add(L.g);
    g.add(rbox(0.58, 0.06, 0.46, 0.03, 0xe8a040, 0, L.top, 0));
    [[-0.15, 0.1], [0.12, -0.08], [0.18, 0.12]].forEach(([x, z]) => g.add(sph(0.05, 0xc7742c, x, L.top + 0.06, z, { seg: 8, cast: false })));
    g.add(leaf(-0.05, L.top + 0.08, -0.05, 0.08));
  },
  risotto(g) {
    g.add(cyl(0.44, 0.28, 0.26, 0xffffff, 0, 0, 0, 20));
    g.add(cyl(0.4, 0.4, 0.04, 0xf3e3a8, 0, 0.23, 0, 20, { cast: false }));
    for (let i = 0; i < 14; i++) { const a = i * 2.39, r = 0.06 + (i % 5) * 0.06; g.add(sph(0.045, 0xfff4cc, Math.cos(a) * r, 0.285, Math.sin(a) * r, { seg: 6, cast: false })); }
    [[0.14, 0.08], [-0.13, -0.1], [0.02, -0.18]].forEach(([x, z]) => {
      const c = sph(0.07, 0x9b6a3c, x, 0.3, z, { seg: 10, cast: false }); c.scale.y = 0.5; g.add(c);
      g.add(cyl(0.025, 0.025, 0.05, 0xf0e0c0, x, 0.25, z, 6, { cast: false }));
    });
    g.add(leaf(-0.05, 0.32, 0.12, 0.06, 0x4caf50));
  },
  tiramisu(g) {
    g.add(cyl(0.46, 0.34, 0.05, 0xffffff, 0, 0, 0, 20));
    const L = layers(0.5, 0.42, [[0.08, 0xb07040], [0.07, 0xfff6e0], [0.08, 0xb07040], [0.07, 0xfff6e0]], 0.05);
    g.add(L.g);
    g.add(box(0.5, 0.025, 0.42, 0x6b3a22, 0, L.top, 0, { cast: false }));
    g.add(leaf(0.1, L.top + 0.05, 0.05, 0.07, 0x4fc46a), leaf(0.02, L.top + 0.05, 0.1, 0.06, 0x4fc46a));
  },
};

function buildDish(dish) {
  const g = new THREE.Group();
  const build = DISH_BUILDERS[DISHES[dish]?.key ?? dish];
  if (build) build(g);
  return g;
}

function noReceive(root) {
  root.traverse(o => { if (o.isMesh) o.receiveShadow = false; });
  return root;
}

function cookPot(g, color) {
  g.add(cyl(0.42, 0.38, 0.42, 0xb8c2cc, 0, 0, 0, 18));
  const rim = torus(0.42, 0.035, 0x8d98a3, 0, 0.42, 0); rim.rotation.x = Math.PI / 2; g.add(rim);
  g.add(box(0.14, 0.05, 0.08, 0x33302e, 0.5, 0.32, 0), box(0.14, 0.05, 0.08, 0x33302e, -0.5, 0.32, 0));
  return cyl(0.39, 0.39, 0.04, color, 0, 0.36, 0, 18, { cast: false });
}

function tray(g, color, w, d) {
  g.add(rbox(w, 0.2, d, 0.06, 0xe9eef3, 0, 0, 0));
  g.add(box(0.1, 0.04, 0.16, 0x9aa5b0, w / 2 + 0.03, 0.14, 0), box(0.1, 0.04, 0.16, 0x9aa5b0, -w / 2 - 0.03, 0.14, 0));
  return box(w - 0.12, 0.04, d - 0.12, color, 0, 0.15, 0, { cast: false });
}

const COOKWARE = {
  pizza(g) {
    g.add(cyl(0.48, 0.48, 0.04, 0x4a4f5c, 0, 0, 0, 22));
    const h = box(0.5, 0.03, 0.12, 0xc98a4f, 0.7, 0.01, 0); g.add(h);
    return cyl(0.42, 0.42, 0.04, 0xf2d08a, 0, 0.04, 0, 20, { cast: false });
  },
  spaghetti: g => cookPot(g, 0xf3d77c),
  lasagna: g => tray(g, 0xe0703a, 0.86, 0.64),
  risotto(g) {
    g.add(cyl(0.46, 0.4, 0.14, 0x3a3a3a, 0, 0, 0, 18));
    g.add(box(0.6, 0.05, 0.09, 0x2b2b2b, 0.72, 0.08, 0));
    return cyl(0.4, 0.4, 0.04, 0xf3e3a8, 0, 0.1, 0, 18, { cast: false });
  },
  tiramisu: g => tray(g, 0xfff1d8, 0.72, 0.56),
};

export function cookware(dish) {
  const g = new THREE.Group();
  const build = COOKWARE[DISHES[dish]?.key ?? dish] ?? COOKWARE.spaghetti;
  const content = build(g);
  content.userData.content = true;
  g.add(content);
  g.userData.content = content;
  noReceive(g);
  return g;
}

const LEAVES = [0x55c255, 0x6fd15a, 0x3fb36a, 0x8bd84f];
const BLOOMS = [0xff6f91, 0xffd23f, 0xff9a3a, 0xb388ff, 0xffffff, 0x5ec8ff];

export function tree(x, z, s = 1, color) {
  const g = new THREE.Group();
  const k = Math.abs(Math.round(x * 3 + z * 7));
  const c = color ?? LEAVES[k % LEAVES.length];
  g.add(cyl(0.16 * s, 0.24 * s, 1.3 * s, C.trunk, 0, 0, 0, 10));
  if (k % 3 === 0) {
    g.add(sph(1.05 * s, c, 0, 2.05 * s, 0, { seg: 16 }));
    g.add(sph(0.22 * s, BLOOMS[k % BLOOMS.length], 0.55 * s, 2.5 * s, 0.7 * s, { seg: 8, cast: false }));
    g.add(sph(0.2 * s, BLOOMS[(k + 2) % BLOOMS.length], -0.6 * s, 2.2 * s, 0.75 * s, { seg: 8, cast: false }));
  } else {
    g.add(sph(0.9 * s, c, 0, 1.85 * s, 0, { seg: 16 }));
    g.add(sph(0.68 * s, LEAVES[(k + 1) % LEAVES.length], 0.5 * s, 1.5 * s, 0.3 * s, { seg: 14 }));
    g.add(sph(0.62 * s, LEAVES[(k + 2) % LEAVES.length], -0.45 * s, 2.35 * s, -0.1 * s, { seg: 14 }));
  }
  g.position.set(x, 0, z);
  g.rotation.y = x * 3.1 + z;
  return g;
}

export function bush(x, z, s = 1) {
  const k = Math.abs(Math.round(x * 5 + z * 3));
  const g = group(sph(0.55 * s, LEAVES[k % 4], 0, 0.4 * s, 0, { seg: 14 }), sph(0.42 * s, LEAVES[(k + 1) % 4], 0.45 * s, 0.32 * s, 0.12 * s, { seg: 12 }), sph(0.38 * s, LEAVES[(k + 2) % 4], -0.42 * s, 0.3 * s, 0.05 * s, { seg: 12 }));
  for (let i = 0; i < 4; i++) {
    const a = i * 1.7 + k;
    g.add(sph(0.09 * s, BLOOMS[(k + i) % BLOOMS.length], Math.cos(a) * 0.45 * s, 0.55 * s + (i % 2) * 0.2 * s, Math.sin(a) * 0.3 * s + 0.25 * s, { seg: 8, cast: false }));
  }
  g.position.set(x, 0, z);
  return g;
}

export function flower(x, z, color, s = 1) {
  const g = group(cyl(0.025 * s, 0.025 * s, 0.4 * s, 0x3fa34d, 0, 0, 0, 5, { cast: false }), sph(0.11 * s, color, 0, 0.45 * s, 0, { seg: 8, cast: false }), sph(0.05 * s, 0xffe066, 0, 0.5 * s, 0.07 * s, { seg: 6, cast: false }));
  g.position.set(x, 0, z);
  return g;
}

export function flowerBed(x, z, w, d, seed = 1) {
  const g = new THREE.Group();
  g.add(rbox(w, 0.35, d, 0.16, 0xffffff, 0, 0, 0));
  g.add(rbox(w - 0.25, 0.08, d - 0.25, 0.1, 0x8a5a3a, 0, 0.3, 0, { cast: false }));
  const n = Math.max(3, Math.round(w * d * 3));
  for (let i = 0; i < n; i++) {
    const r = Math.sin(i * 12.9898 + seed * 78.233) * 43758.5453, f = r - Math.floor(r);
    const r2 = Math.sin(i * 39.346 + seed * 11.135) * 24634.6345, f2 = r2 - Math.floor(r2);
    g.add(flower((f - 0.5) * (w - 0.5), (f2 - 0.5) * (d - 0.5), BLOOMS[(i + seed) % BLOOMS.length], 0.9 + f * 0.4).translateY(0.3));
  }
  g.position.set(x, 0, z);
  return g;
}

export function fence(x0, z0, x1, z1, color = 0xffffff) {
  const g = new THREE.Group();
  const len = Math.hypot(x1 - x0, z1 - z0), n = Math.max(1, Math.round(len / 0.9));
  for (let i = 0; i <= n; i++) {
    const t = i / n, x = x0 + (x1 - x0) * t, z = z0 + (z1 - z0) * t;
    g.add(cyl(0.09, 0.09, 0.75, color, x, 0, z, 10), sph(0.11, color, x, 0.78, z, { seg: 10 }));
  }
  const rail = (y) => { const r = cyl(0.05, 0.05, len, color, 0, 0, 0, 8); r.position.set((x0 + x1) / 2, y, (z0 + z1) / 2); r.rotation.z = Math.PI / 2; r.rotation.y = -Math.atan2(z1 - z0, x1 - x0); return r; };
  g.add(rail(0.28), rail(0.56));
  return g;
}

export function lamp(x, z, color = 0xffffff) {
  const g = group(cyl(0.28, 0.32, 0.18, color, 0, 0, 0, 14), cyl(0.06, 0.07, 2.4, color, 0, 0.1, 0, 10), sph(0.3, 0xfff1b8, 0, 2.75, 0, { seg: 14, emissive: 0xffd76a, ei: 0.7, cast: false }), sph(0.14, 0xff6f61, 0, 3.08, 0, { seg: 12 }));
  g.position.set(x, 0, z);
  return g;
}

export function pot(x, z, s = 1, color = 0xff8a65) {
  const k = Math.abs(Math.round(x * 3 + z));
  const g = group(cyl(0.38 * s, 0.28 * s, 0.55 * s, color, 0, 0, 0, 16), cyl(0.42 * s, 0.42 * s, 0.1 * s, color, 0, 0.5 * s, 0, 16), sph(0.45 * s, LEAVES[k % 4], 0, 0.85 * s, 0, { seg: 14 }), sph(0.1 * s, BLOOMS[k % BLOOMS.length], 0.25 * s, 1.15 * s, 0.25 * s, { seg: 8, cast: false }), sph(0.09 * s, BLOOMS[(k + 3) % BLOOMS.length], -0.28 * s, 1.05 * s, 0.22 * s, { seg: 8, cast: false }));
  g.position.set(x, 0, z);
  return g;
}

export function rock(x, z, s = 1) {
  const m = sph(0.4 * s, 0xc9cfd8, x, 0.12 * s, z, { seg: 10 });
  m.scale.set(1.2, 0.55, 1);
  return m;
}

export function stepStone(x, z, s = 1) {
  const m = cyl(0.42 * s, 0.46 * s, 0.08, 0xeadfcf, x, 0, z, 16, { cast: false });
  m.receiveShadow = true;
  return m;
}

export function person(opts = {}) {
  const g = new THREE.Group();
  const shirt = opts.shirt ?? 0x4aa3df, pants = opts.pants ?? 0x3d4f73, skin = opts.skin ?? C.skin;
  const body = new THREE.Group();
  g.add(body);
  const legL = box(0.13, 0.42, 0.15, pants, -0.09, -0.42, 0); const legR = box(0.13, 0.42, 0.15, pants, 0.09, -0.42, 0);
  const lpL = new THREE.Group(); lpL.position.set(0, 0.45, 0); lpL.add(legL);
  const lpR = new THREE.Group(); lpR.position.set(0, 0.45, 0); lpR.add(legR);
  body.add(lpL, lpR);
  const torso = rbox(0.42, 0.46, 0.28, 0.1, shirt, 0, 0.43, 0); body.add(torso);
  if (opts.apron) body.add(box(0.36, 0.4, 0.02, opts.apron, 0, 0.42, 0.15, { cast: false }));
  const armL = box(0.1, 0.38, 0.12, shirt, 0, -0.36, 0); const armR = box(0.1, 0.38, 0.12, shirt, 0, -0.36, 0);
  armL.add(sph(0.065, skin, 0, -0.2, 0, { seg: 6 })); armR.add(sph(0.065, skin, 0, -0.2, 0, { seg: 6 }));
  const apL = new THREE.Group(); apL.position.set(-0.27, 0.86, 0); apL.add(armL);
  const apR = new THREE.Group(); apR.position.set(0.27, 0.86, 0); apR.add(armR);
  body.add(apL, apR);
  const head = sph(0.22, skin, 0, 1.12, 0, { seg: 12 }); body.add(head);
  head.add(sph(0.03, 0x2b2b2b, -0.08, 0.03, 0.2, { seg: 5, cast: false }));
  head.add(sph(0.03, 0x2b2b2b, 0.08, 0.03, 0.2, { seg: 5, cast: false }));
  const hat = opts.hat ?? 'none';
  if (hat === 'toque') {
    head.add(cyl(0.2, 0.2, 0.22, C.white, 0, 0.12, 0, 12));
    head.add(sph(0.24, C.white, 0, 0.4, 0, { seg: 10 }));
  } else if (hat === 'straw') {
    head.add(cyl(0.36, 0.36, 0.03, 0xe8c068, 0, 0.1, 0, 14));
    head.add(cyl(0.18, 0.21, 0.16, 0xe8c068, 0, 0.12, 0, 12));
    head.add(cyl(0.215, 0.215, 0.04, 0x8a5129, 0, 0.13, 0, 12));
  } else if (hat === 'cap') {
    const c = sph(0.235, opts.hatColor ?? C.red, 0, 0.06, -0.01, { seg: 10 }); c.scale.y = 0.75; head.add(c);
    head.add(box(0.26, 0.03, 0.2, opts.hatColor ?? C.red, 0, 0.08, 0.2));
  } else if (hat === 'hair') {
    const h = sph(0.235, opts.hatColor ?? 0x5a3a22, 0, 0.06, -0.03, { seg: 10 }); h.scale.set(1, 0.85, 1); head.add(h);
  } else if (hat === 'bun') {
    const h = sph(0.235, opts.hatColor ?? 0x9a9a9a, 0, 0.06, -0.03, { seg: 10 }); h.scale.set(1, 0.85, 1); head.add(h);
    head.add(sph(0.11, opts.hatColor ?? 0x9a9a9a, 0, 0.22, -0.12, { seg: 8 }));
  } else if (hat === 'bow') {
    const h = sph(0.235, 0x2b2b2b, 0, 0.06, -0.03, { seg: 10 }); h.scale.set(1, 0.85, 1); head.add(h);
  }
  if (opts.bowtie) body.add(box(0.14, 0.06, 0.03, opts.bowtie, 0, 0.82, 0.15, { cast: false }));
  mergeStatic(body, o => o === lpL || o === lpR || o === apL || o === apR);
  g.userData = { body, legL: lpL, legR: lpR, armL: apL, armR: apR, head, phase: Math.random() * 6 };
  g.scale.setScalar(opts.scale ?? 0.85);
  return g;
}

export function animatePerson(p, mode, t, speed = 1) {
  const u = p.userData;
  if (mode === 'walk') {
    const s = Math.sin(t * 10 * speed + u.phase);
    u.legL.rotation.x = s * 0.6; u.legR.rotation.x = -s * 0.6;
    u.armL.rotation.x = -s * 0.5; u.armR.rotation.x = s * 0.5;
    u.body.position.y = Math.abs(s) * 0.05;
    u.body.rotation.x = 0;
  } else if (mode === 'sit') {
    u.legL.rotation.x = -1.4; u.legR.rotation.x = -1.4;
    u.armL.rotation.x = -0.9 + Math.sin(t * 6 + u.phase) * 0.25; u.armR.rotation.x = -0.9 - Math.sin(t * 6 + u.phase) * 0.25;
    u.body.position.y = -0.3;
  } else if (mode === 'tap') {
    u.legL.rotation.x = 0; u.legR.rotation.x = 0;
    const s = Math.sin(t * 22);
    u.armL.rotation.x = -1.2 + s * 0.4; u.armR.rotation.x = -1.2 - s * 0.4;
    u.body.position.y = 0;
  } else if (mode === 'carry') {
    const s = Math.sin(t * 10 * speed + u.phase);
    u.legL.rotation.x = s * 0.6; u.legR.rotation.x = -s * 0.6;
    u.armL.rotation.x = -1.5; u.armR.rotation.x = -1.5;
    u.body.position.y = Math.abs(s) * 0.05;
  } else {
    u.legL.rotation.x = 0; u.legR.rotation.x = 0;
    u.armL.rotation.x = Math.sin(t * 1.5 + u.phase) * 0.05; u.armR.rotation.x = -Math.sin(t * 1.5 + u.phase) * 0.05;
    u.body.position.y = Math.sin(t * 2 + u.phase) * 0.01;
  }
}

export function canvasTex(w, h, draw, repeat) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const tx = new THREE.CanvasTexture(c);
  tx.colorSpace = THREE.SRGBColorSpace;
  if (repeat) { tx.wrapS = tx.wrapT = THREE.RepeatWrapping; tx.repeat.set(repeat[0], repeat[1]); }
  tx.anisotropy = 4;
  return tx;
}

const mergedMats = new Map();
function mergedMat(flat, emissive, ei) {
  const key = flat + emissive.getHexString() + ei;
  if (!mergedMats.has(key)) mergedMats.set(key, toon({ vertexColors: true, emissive: emissive.clone(), emissiveIntensity: ei }));
  return mergedMats.get(key);
}

export function mergeStatic(root, skip = () => false) {
  root.updateMatrixWorld(true);
  const inv = root.matrixWorld.clone().invert();
  const buckets = new Map();
  const visit = o => {
    if (o !== root && skip(o)) return;
    for (const c of [...o.children]) visit(c);
    const m = o.material;
    if (o.isMesh && m && m.isMeshToonMaterial && !m.map && !m.transparent && !m.vertexColors && o.visible) {
      const key = (m.flatShading ? 'f' : 's') + m.emissive.getHexString() + m.emissiveIntensity + (o.castShadow ? 'c' : 'n') + (o.receiveShadow ? 'r' : 'n');
      if (!buckets.has(key)) buckets.set(key, { flat: !!m.flatShading, emissive: m.emissive, ei: m.emissiveIntensity, cast: o.castShadow, recv: o.receiveShadow, parts: [] });
      buckets.get(key).parts.push(o);
    }
  };
  visit(root);
  const tmp = new THREE.Matrix4();
  for (const b of buckets.values()) {
    let total = 0;
    const geos = [];
    for (const o of b.parts) {
      const g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone();
      g.applyMatrix4(tmp.multiplyMatrices(inv, o.matrixWorld));
      geos.push([g, o.material.color]);
      total += g.attributes.position.count;
      o.parent.remove(o);
    }
    const pos = new Float32Array(total * 3), nor = new Float32Array(total * 3), col = new Float32Array(total * 3);
    let off = 0;
    for (const [g, c] of geos) {
      const n = g.attributes.position.count;
      pos.set(g.attributes.position.array, off * 3);
      nor.set(g.attributes.normal.array, off * 3);
      for (let i = 0; i < n; i++) { col[(off + i) * 3] = c.r; col[(off + i) * 3 + 1] = c.g; col[(off + i) * 3 + 2] = c.b; }
      off += n;
      g.dispose();
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
    geo.computeBoundingSphere();
    const mesh = new THREE.Mesh(geo, mergedMat(b.flat, b.emissive, b.ei));
    mesh.castShadow = b.cast; mesh.receiveShadow = b.recv;
    mesh.userData.merged = true;
    root.add(mesh);
  }
  return root;
}

export function disposeMerged(root) {
  root.traverse(o => { if (o.userData && o.userData.merged) o.geometry.dispose(); });
}
