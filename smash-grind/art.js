import * as THREE from 'three';
import { GLTFLoader } from './vendor/loaders/GLTFLoader.js';
import { RoundedBoxGeometry } from './vendor/RoundedBoxGeometry.js';
import { mergeGeometries } from './vendor/utils/BufferGeometryUtils.js';

export const PALETTE = [0xe8423f, 0x2f86ea, 0xf7c51e, 0x4cbf45, 0xa45ef0, 0xff8a1f];
export const CSS = PALETTE.map(c => '#' + c.toString(16).padStart(6, '0'));
export const BASE_PALETTE = [...PALETTE];

export function setPalette(list) {
  PALETTE.splice(0, PALETTE.length, ...list);
  CSS.splice(0, CSS.length, ...PALETTE.map(c => '#' + c.toString(16).padStart(6, '0')));
}

const hex = (c, k = 1) => {
  const col = new THREE.Color(c);
  col.r = Math.min(1, col.r * k);
  col.g = Math.min(1, col.g * k);
  col.b = Math.min(1, col.b * k);
  return '#' + col.getHexString();
};

export const std = (color, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.62, metalness: 0.04, ...extra });

let seed = 20261203;
const rnd = () => {
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};

function canvasTex(w, h, draw, repeat) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  if (repeat) {
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(repeat[0], repeat[1]);
  }
  return t;
}

export function makeEnvMap(renderer) {
  const env = new THREE.Scene();
  const geo = new THREE.SphereGeometry(10, 32, 16);
  const cols = [];
  const pos = geo.attributes.position;
  const top = new THREE.Color(0x9fd2ff);
  const mid = new THREE.Color(0xffffff);
  const bot = new THREE.Color(0xb9c3cc);
  for (let i = 0; i < pos.count; i++) {
    const y = pos.getY(i) / 10;
    const c = y > 0 ? mid.clone().lerp(top, y) : mid.clone().lerp(bot, Math.min(1, -y * 2.5));
    cols.push(c.r, c.g, c.b);
  }
  geo.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3));
  env.add(new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide })));
  const pm = new THREE.PMREMGenerator(renderer);
  const rt = pm.fromScene(env, 0.02);
  pm.dispose();
  return rt.texture;
}

function shadowAll(o, cast = true, receive = true) {
  o.traverse(m => {
    if (m.isMesh) {
      m.castShadow = cast;
      m.receiveShadow = receive;
    }
  });
  return o;
}

const MODEL_NAMES = ['figure-stand', 'crate-empty', 'color-bin', 'cannon', 'cannon-barrel', 'conveyor-box', 'conveyor-belt'];
const models = {};


export async function loadModels() {
  const loader = new GLTFLoader();
  await Promise.all(MODEL_NAMES.map(async name => {
    const gltf = await loader.loadAsync(`assets/tripo-${name}/${name}.glb`);
    let mesh = null;
    gltf.scene.traverse(o => {
      if (o.isMesh && !mesh) mesh = o;
    });
    mesh.updateWorldMatrix(true, false);
    const geometry = mesh.geometry.clone().applyMatrix4(mesh.matrixWorld).rotateY(-Math.PI / 2);
    geometry.computeBoundingBox();
    const material = new THREE.MeshStandardMaterial({ map: mesh.material.map, roughness: 0.55, metalness: 0 });
    models[name] = { geometry, material };
  }));
}

function remap(geo, fn) {
  const g = geo.clone();
  const p = g.attributes.position;
  const v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    fn(v.fromBufferAttribute(p, i));
    p.setXYZ(i, v.x, v.y, v.z);
  }
  g.computeVertexNormals();
  g.computeBoundingBox();
  g.computeBoundingSphere();
  return g;
}

function fitBox(geo, min, max) {
  const b = geo.boundingBox;
  const s = new THREE.Vector3().subVectors(max, min).divide(new THREE.Vector3().subVectors(b.max, b.min));
  return remap(geo, v => v.sub(b.min).multiply(s).add(min));
}

const triA = new THREE.Vector3();
const triB = new THREE.Vector3();
const triC = new THREE.Vector3();

function splitBy(geo, keep) {
  const src = geo.index ? geo.toNonIndexed() : geo;
  const names = Object.keys(src.attributes);
  const out = Object.fromEntries(names.map(n => [n, []]));
  const p = src.attributes.position;
  for (let t = 0; t < p.count; t += 3) {
    triA.fromBufferAttribute(p, t);
    triB.fromBufferAttribute(p, t + 1);
    triC.fromBufferAttribute(p, t + 2);
    const cy = (triA.y + triB.y + triC.y) / 3;
    const ny = new THREE.Vector3().crossVectors(triB.clone().sub(triA), triC.clone().sub(triA)).normalize().y;
    if (!keep(cy, ny)) continue;
    for (const n of names) {
      const a = src.attributes[n];
      for (let k = 0; k < 3; k++) for (let c = 0; c < a.itemSize; c++) out[n].push(a.array[(t + k) * a.itemSize + c]);
    }
  }
  const g = new THREE.BufferGeometry();
  for (const n of names) g.setAttribute(n, new THREE.Float32BufferAttribute(out[n], src.attributes[n].itemSize));
  g.computeBoundingBox();
  g.computeBoundingSphere();
  return g;
}

function meshOf(name, geo, mat) {
  const m = new THREE.Mesh(geo, mat || models[name].material);
  m.castShadow = m.receiveShadow = true;
  return m;
}

const STAND = { platformBottom: 0.133, ringTop: 0.053, columnSplit: 0.12 };

export function buildTowerStand(scene, platformR, ground) {
  const { geometry } = models['figure-stand'];
  const b = geometry.boundingBox;
  const k = ((platformR + 0.05) * 2) / (b.max.x - b.min.x);
  const top = b.max.y;
  const bottom = b.min.y;
  const ringY = ground + (STAND.ringTop - bottom) * k;
  const platY = (STAND.platformBottom - top) * k;
  const geo = remap(geometry, v => {
    let y;
    if (v.y >= STAND.platformBottom) y = (v.y - top) * k;
    else if (v.y <= STAND.ringTop) y = ground + (v.y - bottom) * k;
    else y = ringY + ((v.y - STAND.ringTop) / (STAND.platformBottom - STAND.ringTop)) * (platY - ringY);
    v.set(v.x * k, y, v.z * k);
  });
  const splitY = ringY + ((STAND.columnSplit - STAND.ringTop) / (STAND.platformBottom - STAND.ringTop)) * (platY - ringY);
  const turn = new THREE.Group();
  const isTop = (y, ny) => ny > 0.6 && y > -0.12;
  turn.add(meshOf('figure-stand', splitBy(geo, (y, ny) => y > splitY && !isTop(y, ny))));
  turn.add(meshOf('figure-stand', splitBy(geo, isTop), std(0xfff0dc, { roughness: 0.7 })));
  const base = new THREE.Group();
  base.add(meshOf('figure-stand', splitBy(geo, y => y <= splitY)));
  scene.add(turn);
  scene.add(base);
  return { turn, base };
}

const BELT_CUTS = [0, 0.25, 0.35, 0.7, 0.8, 1];
const BELT_STRETCH = [false, true, false, true, false];
const BELT_SCALE = 0.8;

function conveyorGeo(xa, xb, z, depth, top) {
  const src = models['conveyor-belt'].geometry;
  const b = src.boundingBox;
  const L = b.max.x - b.min.x;
  const k = (depth / (b.max.z - b.min.z)) * BELT_SCALE;
  const fixedLen = BELT_CUTS.slice(1).reduce((acc, c, i) => acc + (BELT_STRETCH[i] ? 0 : (c - BELT_CUTS[i]) * L * k), 0);
  const stretchModel = BELT_CUTS.slice(1).reduce((acc, c, i) => acc + (BELT_STRETCH[i] ? (c - BELT_CUTS[i]) * L : 0), 0);
  const s = Math.max(k, (xb - xa - fixedLen) / stretchModel);
  const starts = [xa];
  for (let i = 0; i < BELT_STRETCH.length; i++) starts.push(starts[i] + (BELT_CUTS[i + 1] - BELT_CUTS[i]) * L * (BELT_STRETCH[i] ? s : k));
  const cx = (xa + xb) / 2 - (starts[starts.length - 1] + xa) / 2;
  return remap(src, v => {
    const t = (v.x - b.min.x) / L;
    let i = 0;
    while (i < BELT_STRETCH.length - 1 && t > BELT_CUTS[i + 1]) i++;
    const x = starts[i] + (t - BELT_CUTS[i]) * L * (BELT_STRETCH[i] ? s : k) + cx;
    v.set(x, top + (v.y - b.max.y) * k, z + (v.z - (b.min.z + b.max.z) / 2) * k);
  });
}

export function buildConveyor({ x0, x1, z, top, depth, ground }) {
  const g = new THREE.Group();
  const geo = conveyorGeo(x0 - 0.35, x1 + 0.35, z, depth + 0.32, top);
  g.add(meshOf('conveyor-belt', geo));
  const len = x1 - x0 + 0.3;
  const tex = canvasTex(128, 64, (c, w, h) => {
    c.fillStyle = '#3f4248';
    c.fillRect(0, 0, w, h);
    c.fillStyle = '#34373c';
    for (let x = 0; x < w; x += 32) c.fillRect(x, 0, 12, h);
  }, [len / 0.7, 1]);
  const surface = new THREE.Mesh(new THREE.PlaneGeometry(len, depth * 0.78), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.8 }));
  surface.rotation.x = -Math.PI / 2;
  surface.position.set((x0 + x1) / 2, top + 0.006, z);
  surface.receiveShadow = true;
  g.add(surface);
  return { group: g, tex };
}

export const DISPENSER_DOOR = { bottom: -0.12, h: 0.31, d: 0.4, zc: -0.02 };
const DISPENSER_PLATE = { x: 0.08, y: 0.022, half: 0.25, aspect: 0.64 };

export function buildDispenser({ k, doorY }) {
  const g = new THREE.Group();
  const src = models['conveyor-box'].geometry;
  const b = src.boundingBox;
  const D = DISPENSER_DOOR;
  const geo = remap(src, v => v.set(v.x * k, doorY + (v.y - D.bottom) * k, (v.z - D.zc) * k));
  g.add(meshOf('conveyor-box', geo));
  const dims = {
    w: (b.max.x - b.min.x) * k,
    top: doorY + (b.max.y - D.bottom) * k,
    front: (b.max.z - D.zc) * k,
    plateX: DISPENSER_PLATE.x * k,
    plateY: doorY + (DISPENSER_PLATE.y - D.bottom) * k,
    plateHalf: DISPENSER_PLATE.half * k,
    plateAspect: DISPENSER_PLATE.aspect,
  };
  return { group: g, dims };
}

const BARREL = { sphereR: 0.386, sphereZ: -0.114, ringR: 0.35, ringZ: 0.5 };
const BASE = { cupTop: 0.175, cupZ: -0.11, sink: 0.82 };
export const CANNON_DIMS = { domeR: 0.82, pivotY: 0, ringR: 0, ringZ: 0, baseScale: 2.7 };

export const CANNON_TONE = { red: 0x34446b, yellow: 0x7d8fb3, pale: 0x3a3f4b, purple: 0x2b2f38, paleSat: 0.55 };

export const toneColors = { red: new THREE.Color(), yellow: new THREE.Color(), pale: new THREE.Color(), purple: new THREE.Color() };
export const setCannonTone = t => {
  for (const k of Object.keys(toneColors)) if (t[k] != null) toneColors[k].set(t[k]);
};
setCannonTone(CANNON_TONE);

function toneMaterial(src) {
  const m = src.clone();
  m.onBeforeCompile = sh => {
    for (const [k, c] of Object.entries(toneColors)) sh.uniforms['tone_' + k] = { value: c };
    sh.fragmentShader = sh.fragmentShader
      .replace('void main() {', 'uniform vec3 tone_red;\nuniform vec3 tone_yellow;\nuniform vec3 tone_pale;\nuniform vec3 tone_purple;\nvoid main() {')
      .replace('#include <map_fragment>', `#include <map_fragment>
      {
        vec3 c = diffuseColor.rgb;
        float mx = max(c.r, max(c.g, c.b));
        float mn = min(c.r, min(c.g, c.b));
        float d = mx - mn;
        float sat = mx > 0.0 ? d / mx : 0.0;
        float h = 0.0;
        if (d > 1e-4) {
          if (mx == c.r) h = mod((c.g - c.b) / d, 6.0);
          else if (mx == c.g) h = (c.b - c.r) / d + 2.0;
          else h = (c.r - c.g) / d + 4.0;
          h /= 6.0;
        }
        vec3 t = sat < ${CANNON_TONE.paleSat.toFixed(3)} ? tone_pale : (h < 0.05 || h > 0.9) ? tone_red : h < 0.25 ? tone_yellow : tone_purple;
        diffuseColor.rgb = t * clamp(0.45 + 0.65 * mx, 0.45, 1.1);
      }`);
  };
  m.customProgramCacheKey = () => 'cannon-tone';
  return m;
}

export function buildCannon() {
  const D = CANNON_DIMS;
  const root = new THREE.Group();
  const yaw = new THREE.Group();
  root.add(yaw);
  const baseGeo = models.cannon.geometry;
  const kb = D.baseScale;
  const bMin = baseGeo.boundingBox.min.y;
  yaw.add(meshOf('cannon', remap(baseGeo, v => v.set(v.x * kb, (v.y - bMin) * kb, v.z * kb)), toneMaterial(models.cannon.material)));
  const k = D.domeR / BARREL.sphereR;
  D.pivotY = (BASE.cupTop - bMin) * kb + D.domeR * BASE.sink;
  D.ringR = BARREL.ringR * k;
  D.ringZ = (BARREL.ringZ - BARREL.sphereZ) * k;
  const pivot = new THREE.Group();
  pivot.position.set(0, D.pivotY, BASE.cupZ * kb);
  yaw.add(pivot);
  const barrel = new THREE.Group();
  pivot.add(barrel);
  barrel.add(meshOf('cannon-barrel', remap(models['cannon-barrel'].geometry, v => v.set(v.x * k, v.y * k, (v.z - BARREL.sphereZ) * k)), toneMaterial(models['cannon-barrel'].material)));
  root.userData = { yaw, pivot, barrel, muzzleZ: D.ringZ };
  return root;
}

function fitContainer(name, w, h, d) {
  return fitBox(models[name].geometry, new THREE.Vector3(-w / 2 - 0.04, -h / 2, -d / 2 - 0.04), new THREE.Vector3(w / 2 + 0.04, h / 2 + 0.07, d / 2 + 0.04));
}

export function buildSortBox(w, h, d, model = 'color-bin') {
  const g = new THREE.Group();
  const shell = new THREE.Group();
  g.add(shell);
  const t = 0.14;
  const body = meshOf(model, fitContainer(model, w, h, d));
  shell.add(body);
  const walls = [body];
  const rims = [];
  const c = 0.17;
  const pileGeo = new THREE.BoxGeometry(c, c, c);
  const cells = [];
  const nx = Math.floor((w - 2 * t) / c);
  const nz = Math.floor((d - 2 * t) / c);
  for (let i = 0; i < nx; i++) {
    for (let k = 0; k < nz; k++) {
      const x = -((nx - 1) * c) / 2 + i * c;
      const z = -((nz - 1) * c) / 2 + k * c;
      const r = Math.hypot(x / (w / 2), z / (d / 2));
      const mound = Math.max(0, 1 - r * r) * 0.42;
      for (let layer = 0; layer < 2; layer++) {
        cells.push([x + (rnd() - 0.5) * 0.05, mound - layer * c * 0.8 + rnd() * 0.06, z + (rnd() - 0.5) * 0.05, rnd() * 3, rnd() * 3]);
      }
    }
  }
  const pile = new THREE.InstancedMesh(pileGeo, null, cells.length);
  const m4 = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const e = new THREE.Euler();
  const tint = new THREE.Color();
  pile.userData.tints = [];
  cells.forEach(([x, y, z, a, b], i) => {
    e.set(a, b, 0);
    q.setFromEuler(e);
    m4.compose(new THREE.Vector3(x, y, z), q, new THREE.Vector3(1, 1, 1));
    pile.setMatrixAt(i, m4);
    const k = 0.7 + rnd() * 0.6;
    pile.userData.tints.push(k);
    pile.setColorAt(i, tint.setRGB(k, k, k));
  });
  pile.castShadow = true;
  pile.receiveShadow = true;
  shell.add(pile);
  const trims = addDetails(shell, body, model, w, h, d);
  return { group: g, shell, walls, rims, pile, trims, w, h, d, t };
}

const DETAIL = {
  bin: { ribs: [0.22, 0.6], rib: 0.065, depth: 0.035, lift: -0.004, span: 0.84, rivet: 0.04, rivetInset: 0.13 },
};
const detailRay = new THREE.Raycaster();
const AXES = { x: new THREE.Vector3(1, 0, 0), y: new THREE.Vector3(0, 1, 0), z: new THREE.Vector3(0, 0, 1) };

function faceSurface(body, normal, along, at, y, reach) {
  const origin = along.clone().multiplyScalar(at).addScaledVector(normal, reach).setY(y);
  detailRay.set(origin, normal.clone().negate());
  const hit = detailRay.intersectObject(body, false)[0];
  return hit ? hit.point : null;
}

function faceFrame(body, normal, along, yA, yB, reach) {
  const a = faceSurface(body, normal, along, 0, yA, reach);
  const b = faceSurface(body, normal, along, 0, yB, reach);
  if (!a || !b) return null;
  const up = b.clone().sub(a).normalize();
  const out = new THREE.Vector3().crossVectors(along, up).normalize();
  if (out.dot(normal) < 0) out.negate();
  const q = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(along, up, out));
  return { a, b, up, out, q };
}

function addDetails(shell, body, model, w, h, d) {
  shell.updateMatrixWorld(true);
  const trims = [];
  const sides = [
    { n: AXES.z, t: AXES.x, size: w, reach: d },
    { n: AXES.z.clone().negate(), t: AXES.x.clone().negate(), size: w, reach: d },
    { n: AXES.x, t: AXES.z.clone().negate(), size: d, reach: w },
    { n: AXES.x.clone().negate(), t: AXES.z, size: d, reach: w },
  ];
  const parts = [];
  const add = (geo, pos, q) => {
    parts.push(geo.clone().applyMatrix4(new THREE.Matrix4().compose(pos, q, new THREE.Vector3(1, 1, 1))));
  };
  if (model === 'crate-empty') return trims;
  const B = DETAIL.bin;
  const rivetGeo = new THREE.SphereGeometry(B.rivet, 12, 8);
  for (const s of sides) {
    const ys = B.ribs.map(k => -h / 2 + k * h);
    for (const y of ys) {
      const f = faceFrame(body, s.n, s.t, y - 0.05, y + 0.05, s.reach);
      if (!f) continue;
      const c = f.a.clone().lerp(f.b, 0.5).addScaledVector(f.out, B.lift + B.depth / 2);
      const geo = new RoundedBoxGeometry(s.size * B.span, B.rib, B.depth, 2, B.rib * 0.45);
      add(geo, c, f.q);
      for (const sign of [1, -1]) {
        const along = sign * (s.size * B.span / 2 - B.rivetInset * s.size * 0.5);
        const p = faceSurface(body, s.n, s.t, along, y, s.reach);
        if (p) add(rivetGeo, p.addScaledVector(f.out, B.lift + B.depth), f.q);
      }
    }
  }
  if (parts.length) {
    const m = new THREE.Mesh(mergeGeometries(parts.map(g => (g.index ? g.toNonIndexed() : g))));
    m.castShadow = m.receiveShadow = true;
    shell.add(m);
    trims.push(m);
  }
  return trims;
}

export function boxMaterials(color) {
  const tint = new THREE.Color(color).multiplyScalar(1.15);
  return {
    wall: new THREE.MeshStandardMaterial({ map: models['color-bin'].material.map, color: tint, roughness: 0.45, metalness: 0 }),
    trim: std(new THREE.Color(color).multiplyScalar(0.82), { roughness: 0.45 }),
    pile: std(new THREE.Color(color).multiplyScalar(1.1), { roughness: 0.4 }),
  };
}

const RAINBOW = ['#ff4f4f', '#ff9b3d', '#ffd83a', '#5fd35a', '#4aa8ff', '#9a6bff'];

function rainbowMaterial(yMin, yMax) {
  const m = std(0xffffff, { roughness: 0.55 });
  const cols = RAINBOW.map(c => new THREE.Color(c));
  m.onBeforeCompile = sh => {
    sh.uniforms.uY = { value: new THREE.Vector2(yMin, yMax) };
    sh.uniforms.uBands = { value: cols };
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nvarying float vBandY;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvBandY = position.y;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>\nvarying float vBandY;\nuniform vec2 uY;\nuniform vec3 uBands[${cols.length}];`)
      .replace('#include <color_fragment>', `#include <color_fragment>\nint bandI = int(clamp(floor((uY.y - vBandY) / (uY.y - uY.x) * ${cols.length}.0), 0.0, ${cols.length - 1}.0));\nvec3 bandC = uBands[0];\nfor (int i = 0; i < ${cols.length}; i++) if (i == bandI) bandC = uBands[i];\ndiffuseColor.rgb *= bandC;`);
  };
  m.customProgramCacheKey = () => 'rainbow-bands';
  return m;
}

export function trayMaterials(yMin = -0.5, yMax = 0.5) {
  return { wall: rainbowMaterial(yMin, yMax), trim: std(0xfff6ea, { roughness: 0.5 }), locked: std(0x8f96a3, { roughness: 0.6, transparent: true, opacity: 0.8 }), lockedTrim: std(0x7a8190, { roughness: 0.6 }) };
}

export const crateSVG = (color, size = 30) => {
  const dark = hex(color, 0.65);
  const deep = hex(color, 0.45);
  return `<svg width="${size}" height="${size}" viewBox="0 0 32 32"><rect x="1.5" y="1.5" width="29" height="29" rx="4" fill="${color}" stroke="${deep}" stroke-width="2"/><rect x="5" y="5" width="22" height="22" rx="1.5" fill="none" stroke="${dark}" stroke-width="3"/><path d="M7 7 L25 25 M25 7 L7 25" stroke="${dark}" stroke-width="4.5" stroke-linecap="round"/><path d="M7 7 L25 25 M25 7 L7 25" stroke="${hex(color, 0.88)}" stroke-width="2" stroke-linecap="round"/></svg>`;
};

export const binSVG = (size = 30) =>
  `<svg width="${size}" height="${size}" viewBox="0 0 32 32"><path d="M2.8 12 L29.2 12 L27.9 26.6 Q27.7 28.4 25.9 28.4 L6.1 28.4 Q4.3 28.4 4.1 26.6 Z" fill="#f3f5f8" stroke="#7f8896" stroke-width="1.8" stroke-linejoin="round"/><path d="M4.9 13.4 L27.1 13.4 L26.9 15.6 L5.1 15.6 Z" fill="#dde1e7"/><path d="M8.6 15.6 L9 27 M23.4 15.6 L23 27" stroke="#cdd2da" stroke-width="2" stroke-linecap="round"/><rect x="10.6" y="18.4" width="10.8" height="6" rx="1.8" fill="#fbf1dc" stroke="#c9ab7c" stroke-width="1.1"/><rect x="1" y="7.6" width="30" height="5.4" rx="2.4" fill="#ffffff" stroke="#7f8896" stroke-width="1.8"/><rect x="4" y="9.2" width="24" height="2.2" rx="1.1" fill="#b4bcc8"/></svg>`;

export const SIGN = { w: 1.5, h: 0.95, d: 0.18, postW: 0.22, postD: 0.16, postH: 1.75, boardY: 1.12, face: { w: 1.22, h: 0.67 }, tex: { w: 256, h: 140 } };

export function buildSign() {
  const group = new THREE.Group();
  const wood = std(0xe39340, { roughness: 0.55 });
  const post = std(0xb06a2c, { roughness: 0.7 });
  const cream = std(0xfbf1dc, { roughness: 0.5 });
  const mesh = (geo, mat, x, y, z) => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    m.castShadow = true;
    m.receiveShadow = true;
    group.add(m);
    return m;
  };
  mesh(new RoundedBoxGeometry(SIGN.postW, SIGN.postH, SIGN.postD, 2, 0.05), post, 0, SIGN.postH / 2, -0.04);
  mesh(new RoundedBoxGeometry(SIGN.w, SIGN.h, SIGN.d, 3, 0.16), wood, 0, SIGN.boardY, 0.05);
  mesh(new RoundedBoxGeometry(SIGN.face.w, SIGN.face.h, 0.06, 2, 0.08), cream, 0, SIGN.boardY, 0.05 + SIGN.d / 2);
  const cv = document.createElement('canvas');
  cv.width = SIGN.tex.w;
  cv.height = SIGN.tex.h;
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  const face = new THREE.Mesh(new THREE.PlaneGeometry(SIGN.face.w, SIGN.face.h), new THREE.MeshBasicMaterial({ map: tex, transparent: true, toneMapped: false }));
  face.position.set(0, SIGN.boardY, 0.05 + SIGN.d / 2 + 0.035);
  group.add(face);
  return { group, canvas: cv, tex };
}

export function drawSignNumber(sign, n, color) {
  const g = sign.canvas.getContext('2d');
  g.clearRect(0, 0, SIGN.tex.w, SIGN.tex.h);
  g.font = '900 88px Nunito, "Arial Rounded MT Bold", sans-serif';
  g.textBaseline = 'middle';
  const text = String(n);
  const r = 30;
  const gap = 12;
  const tw = g.measureText(text).width;
  const x0 = (SIGN.tex.w - (2 * r + gap + tw)) / 2;
  const cy = SIGN.tex.h / 2;
  const bx = x0 + r;
  g.beginPath();
  g.arc(bx + 2, cy + 4, r, 0, Math.PI * 2);
  g.fillStyle = 'rgba(107,58,20,0.25)';
  g.fill();
  const ball = g.createRadialGradient(bx - r * 0.35, cy - r * 0.4, r * 0.1, bx, cy, r);
  ball.addColorStop(0, '#ffffff');
  ball.addColorStop(0.55, '#e9e9ee');
  ball.addColorStop(1, '#a9adb8');
  g.beginPath();
  g.arc(bx, cy, r, 0, Math.PI * 2);
  g.fillStyle = ball;
  g.fill();
  g.lineWidth = 4;
  g.strokeStyle = '#6b3a14';
  g.stroke();
  g.textAlign = 'left';
  g.fillStyle = color;
  g.fillText(text, x0 + 2 * r + gap, cy + 6);
  sign.tex.needsUpdate = true;
}

const FLASK_BOX = { r: 1.114, bottom: 0.5, top: 2.2, corner: 0.08, edge: 0.032, edgeOpacity: 0.9, glass: 0x86cbe6, edgeColor: 0xd9f5ff, neck: 0xd4f3fb, neckRim: 0xeefcff, shine: { x: 0.28, w: 0.13, from: 0.11, to: 0.49 } };
const FLASK_PROFILE = [[FLASK_BOX.r, FLASK_BOX.bottom], [FLASK_BOX.r, FLASK_BOX.top]];
export const FLASK_SHAPE = { top: FLASK_BOX.top, fillTop: 1.9, wall: 0.07, spout: FLASK_BOX.bottom, neck: { r: 0.2, below: 0.5, above: 0.07, rim: 0.016 }, lift: 1.0 };
export const NECK_BOTTOM = FLASK_BOX.bottom - FLASK_SHAPE.neck.below;

export function flaskRadius(y) {
  const p = FLASK_PROFILE;
  if (y <= p[0][1]) return p[0][0];
  for (let i = 1; i < p.length; i++) {
    if (y <= p[i][1]) {
      const u = (y - p[i - 1][1]) / (p[i][1] - p[i - 1][1]);
      return p[i - 1][0] + (p[i][0] - p[i - 1][0]) * u;
    }
  }
  return p[p.length - 1][0];
}

export function buildFlask({ sx, sz, necks = [0], neckZ = 0 }) {
  const group = new THREE.Group();
  const B = FLASK_BOX;
  const hw = B.r * sx;
  const hd = B.r * sz;
  const h = B.top - B.bottom;
  const walls = [
    new THREE.PlaneGeometry(hw * 2, hd * 2).rotateX(-Math.PI / 2).translate(0, B.bottom, 0),
    new THREE.PlaneGeometry(hw * 2, h).translate(0, B.bottom + h / 2, hd),
    new THREE.PlaneGeometry(hw * 2, h).rotateY(Math.PI).translate(0, B.bottom + h / 2, -hd),
    new THREE.PlaneGeometry(hd * 2, h).rotateY(Math.PI / 2).translate(hw, B.bottom + h / 2, 0),
    new THREE.PlaneGeometry(hd * 2, h).rotateY(-Math.PI / 2).translate(-hw, B.bottom + h / 2, 0),
  ];
  const glass = mergeGeometries(walls);
  const glassOpts = { color: B.glass, roughness: 0.04, metalness: 0.15, transparent: true, depthWrite: false, envMapIntensity: 1.6 };
  const back = new THREE.Mesh(glass, new THREE.MeshStandardMaterial({ ...glassOpts, opacity: 0.3, side: THREE.BackSide }));
  const front = new THREE.Mesh(glass, new THREE.MeshStandardMaterial({ ...glassOpts, opacity: 0.42, side: THREE.FrontSide }));
  back.renderOrder = 1;
  front.renderOrder = 3;
  group.add(back, front);
  const e = B.corner * (1 - Math.SQRT1_2);
  const ex = hw - e;
  const ez = hd - e;
  const y0 = B.bottom + e;
  const y1 = B.top - e;
  const parts = [];
  const rod = (len, rx, rz, x, y, z) => {
    const c = new THREE.CylinderGeometry(B.edge, B.edge, len, 8, 1, true);
    c.rotateX(rx).rotateZ(rz).translate(x, y, z);
    parts.push(c);
  };
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) rod(y1 - y0, 0, 0, sx * ex, (y0 + y1) / 2, sz * ez);
  for (const y of [y0, y1]) {
    for (const sz of [-1, 1]) rod(ex * 2, 0, Math.PI / 2, 0, y, sz * ez);
    for (const sx of [-1, 1]) rod(ez * 2, Math.PI / 2, 0, sx * ex, y, 0);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) parts.push(new THREE.SphereGeometry(B.edge, 8, 6).translate(sx * ex, y, sz * ez));
  }
  const edges = new THREE.Mesh(mergeGeometries(parts.map(g => g.toNonIndexed())), new THREE.MeshBasicMaterial({ color: B.edgeColor, transparent: true, opacity: B.edgeOpacity, depthWrite: false, toneMapped: false }));
  edges.renderOrder = 4;
  group.add(edges);
  const shineMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.75, depthWrite: false, toneMapped: false });
  const S = B.shine;
  const sTop = B.top - S.from * h;
  const sBot = B.top - S.to * h;
  const shine = new THREE.Mesh(new RoundedBoxGeometry(S.w, sTop - sBot, 0.01, 2, S.w / 2), shineMat);
  shine.position.set(-hw + S.x, (sTop + sBot) / 2, hd + 0.01);
  shine.renderOrder = 4;
  group.add(shine);
  const N = FLASK_SHAPE.neck;
  const neckMat = new THREE.MeshStandardMaterial({ color: B.neck, roughness: 0.05, metalness: 0.1, transparent: true, opacity: 0.45, depthWrite: false, side: THREE.DoubleSide, envMapIntensity: 1.4 });
  const rimMat = new THREE.MeshStandardMaterial({ color: B.neckRim, roughness: 0.2, metalness: 0.1, transparent: true, opacity: 0.9, depthWrite: false });
  const n0 = B.bottom - N.below;
  const n1 = B.bottom + N.above;
  for (const x of necks) {
    const tube = new THREE.Mesh(new THREE.CylinderGeometry(N.r, N.r, n1 - n0, 28, 1, true), neckMat);
    tube.position.set(x, (n0 + n1) / 2, neckZ);
    tube.renderOrder = 2;
    group.add(tube);
    for (const [y, k] of [[n0, 1.04], [n1, 1]]) {
      const rim = new THREE.Mesh(new THREE.TorusGeometry(N.r * k, N.rim * k, 8, 28), rimMat);
      rim.rotation.x = Math.PI / 2;
      rim.position.set(x, y, neckZ);
      rim.renderOrder = 3;
      group.add(rim);
    }
  }
  return { group, glass: [back, front] };
}
