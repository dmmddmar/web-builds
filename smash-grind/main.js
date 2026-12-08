import * as THREE from 'three';
import * as CANNON from 'cannon-es';
import { mergeGeometries } from './vendor/utils/BufferGeometryUtils.js';
import { createSorter, planBoxes } from './logic.js?v=1796715191';
import { easyBlock, cylinder4, rocketTall, importedFigure } from './figures.js?v=1796715191';
import { IMPORTED_LEVELS } from './levels-data.js?v=1796715191';
import {
  PALETTE, BASE_PALETTE, setPalette, CSS, std, makeEnvMap, loadModels,
  buildConveyor,
  buildCannon, CANNON_DIMS, buildSortBox, boxMaterials,
  buildSign, drawSignNumber, SIGN, setCannonTone,
  buildFlask, flaskRadius, FLASK_SHAPE, NECK_BOTTOM,
} from './art.js?v=1796715191';

const FIGURE_FIT = { width: 7.2, height: 11, maxVoxel: 0.65, ammoPerVoxel: 0.19, voxelsPerStash: 8 };
const BUILTIN_LEVELS = [
  { name: 'heart', figure: easyBlock(), voxel: 0.65, ammo: 35, slots: 3, capacity: 50, stash: 100, stashAd: 50 },
  { name: 'cylinder', figure: cylinder4(), voxel: 0.75, ammo: 65, slots: 3, capacity: 50, stash: 100, stashAd: 50 },
  { name: 'rocket', figure: rocketTall(), voxel: 0.5, ammo: 140, slots: 3, capacity: 50, stash: 100, stashAd: 50 },
].map(l => ({ ...l, palette: BASE_PALETTE }));
const roundTo = (n, k) => Math.round(n / k) * k;
const LEVELS = [
  ...BUILTIN_LEVELS,
  ...IMPORTED_LEVELS.map(l => {
    const figure = importedFigure(l);
    const [w, h, d] = l.size;
    return {
      name: l.name,
      figure,
      palette: l.colors.map(c => parseInt(c, 16)),
      voxel: Math.min(FIGURE_FIT.maxVoxel, FIGURE_FIT.width / Math.max(w, d), FIGURE_FIT.height / h),
      ammo: roundTo(figure.length * FIGURE_FIT.ammoPerVoxel, 5),
      slots: 3,
      capacity: 50,
      stash: Math.max(100, roundTo(figure.length / FIGURE_FIT.voxelsPerStash, 25)),
      stashAd: 50,
    };
  }),
];
const G = -2.7;
const PLATFORM_R = 3.0;
let VOXEL = 0.5;
let BLAST_R = 2 * (VOXEL + 0.003) + 0.01;
const SMALL_ISLAND = 6;
const LONE_GROUP = 4;
const GROUP_FIXED = 2;
const GROUP_LOOSE = 4;
const GHOST_TIME = 0.2;
const REST_DROP = { speed: 0.6, time: 0.3 };
const MAX_SIDE_KICK = 0.9;
const EXTRA_FALL = new CANNON.Vec3(0, -0.5 * 9, 0);
const SHRED_Y = -0.15;
const SHRED_OUT = 0.2;
const FLASK_LIFT = 0.3;
const GRAVITY = -14;
const BALL_R = 0.32;
let VOX_STEP = VOXEL + 0.003;
const TURN_SPEED = 0.35;
const TURN_MULTS = [1, 2, 3];
const ROW_DROP = 2.3;
const BELT_TOP = G + 0.75 - ROW_DROP;
const BOX = { w: 1.73, h: 1.17, d: 1.4, z: 6.5, gap: 0.26 };
const SLOT_COUNT = 3;
const SLOT_STEP = BOX.w + BOX.gap;
const BACK = { z: BOX.z - BOX.d - 0.85, speed: 7, time: 0.45, exit: 14 };
const PREVIEW = { n: 2, scale: 0.8, gap: 0.22, shift: 0.45 };
const BELT_HALF = 14;
const NECK_SPREAD = 1;
const FLASK_FRONT = BOX.z + 1.17;
const FLASK = { x: 0, y: BELT_TOP + BOX.h + 0.08 - (FLASK_SHAPE.spout - FLASK_SHAPE.lift) * 1.45, z: FLASK_FRONT - 1.114 * 1.9 * 1.45, k: 1.45, sx: 1.75, sz: 1.9, maxCube: 0.42 };
const NECK_Z = (BOX.z - FLASK.z) / FLASK.k;
const FLASK_TOP = FLASK.y + FLASK_SHAPE.top * FLASK.k;
const FRAME_HALF = 3.7;
const CANNON_FIT = { domeW: 0.25, ringTop: 0.27, rowGap: 0.312 };
const IDLE_PITCH = 0.05;
const AIM_PITCH = { range: 0.38, low: 0 };
const RECOIL = { back: 0.24, over: 0.12, wind: 0.09, punch: 0.06, settle: 0.18, squash: 0.1 };
const RECOIL_TOTAL = RECOIL.wind + RECOIL.punch + RECOIL.settle;
const BALL_POP = { scale: 0.8, time: 0.1 };
const TRAIL = { every: 0.007, size: 0.75, life: 0.14, opacity: 0.6 };

const $ = id => document.getElementById(id);

const HAPTIC = { tap: 10, hit: 25, done: 35, crate: 20, ui: 8, lose: [60, 50, 60], win: [30, 40, 30, 40, 60], iosGap: 110 };
const canVibrate = typeof navigator.vibrate === 'function';

function iosTick() {
  const label = document.createElement('label');
  label.ariaHidden = 'true';
  label.style.display = 'none';
  const input = document.createElement('input');
  input.type = 'checkbox';
  input.setAttribute('switch', '');
  label.appendChild(input);
  document.head.appendChild(label);
  label.click();
  label.remove();
}

function haptic(pattern) {
  if (canVibrate) {
    try {
      navigator.vibrate(pattern);
    } catch {}
    return;
  }
  const ticks = Array.isArray(pattern) ? Math.ceil(pattern.length / 2) : 1;
  iosTick();
  for (let i = 1; i < ticks; i++) setTimeout(iosTick, i * HAPTIC.iosGap);
}
const app = $('app');
const labelsEl = $('labels');
let turnMult = 1;
const speedEl = $('speed');
speedEl?.addEventListener('pointerdown', e => {
  e.stopPropagation();
  haptic(HAPTIC.ui);
  turnMult = TURN_MULTS[(TURN_MULTS.indexOf(turnMult) + 1) % TURN_MULTS.length];
  speedEl.textContent = `x${turnMult}`;
});

const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
renderer.setClearColor(0x000000, 0);
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.NeutralToneMapping;
renderer.toneMappingExposure = 1.05;
$('stage').appendChild(renderer.domElement);
const canvas = renderer.domElement;

const scene = new THREE.Scene();
scene.environment = makeEnvMap(renderer);
scene.environmentIntensity = 0.55;
const camera = new THREE.PerspectiveCamera(45, 1, 0.1, 260);

scene.add(new THREE.HemisphereLight(0xd8efff, 0x5d8a3c, 0.9));
const sun = new THREE.DirectionalLight(0xfff1d6, 2.4);
sun.position.set(-6, 14, 10);
sun.castShadow = true;
sun.shadow.mapSize.set(1024, 1024);
sun.shadow.bias = -0.0004;
sun.shadow.normalBias = 0.02;
Object.assign(sun.shadow.camera, { left: -9, right: 9, top: 12, bottom: -10, near: 1, far: 50 });
scene.add(sun);

const world = new CANNON.World({ gravity: new CANNON.Vec3(0, GRAVITY, 0) });
world.allowSleep = true;
world.broadphase = new CANNON.SAPBroadphase(world);
world.solver.iterations = 10;
const physMat = new CANNON.Material('m');
world.addContactMaterial(new CANNON.ContactMaterial(physMat, physMat, { friction: 0.45, restitution: 0.08 }));
world.defaultContactMaterial.friction = 0.45;

await loadModels();
const cannon = buildCannon();
scene.add(cannon);
let conveyor = null;
let backConveyor = null;
let backRun = 0;


const boxMatCache = new Map();
let boxMats = [];
function useLevelPalette(list) {
  setPalette(list);
  boxMats = PALETTE.map(c => {
    if (!boxMatCache.has(c)) boxMatCache.set(c, boxMaterials(c));
    return boxMatCache.get(c);
  });
}
function chamferBox(size, bevel) {
  const h = size / 2;
  const i = h - bevel;
  const pos = [];
  const poly = pts => {
    const c = pts.reduce((a, p) => a.add(p), new THREE.Vector3()).divideScalar(pts.length);
    const n = c.clone().normalize();
    const u = pts[0].clone().sub(c).normalize();
    const w = n.clone().cross(u);
    pts.sort((a, b) => Math.atan2(a.clone().sub(c).dot(w), a.clone().sub(c).dot(u)) - Math.atan2(b.clone().sub(c).dot(w), b.clone().sub(c).dot(u)));
    for (let k = 1; k < pts.length - 1; k++) for (const p of [pts[0], pts[k], pts[k + 1]]) pos.push(p.x, p.y, p.z);
  };
  const v = (a, b, c) => new THREE.Vector3(a, b, c);
  const put = (axis, val, o1, o2) => {
    const r = [0, 0, 0];
    r[axis] = val;
    r[(axis + 1) % 3] = o1;
    r[(axis + 2) % 3] = o2;
    return v(...r);
  };
  const S = [-1, 1];
  for (let a = 0; a < 3; a++) for (const s of S) poly(S.flatMap(p => S.map(q => put(a, s * h, p * i, q * i))));
  for (let a = 0; a < 3; a++) {
    const b = (a + 1) % 3;
    const t = (a + 2) % 3;
    for (const sa of S) for (const sb of S) {
      const pts = [];
      for (const st of S) {
        for (const [ha, hb] of [[h, i], [i, h]]) {
          const r = [0, 0, 0];
          r[a] = sa * ha;
          r[b] = sb * hb;
          r[t] = st * i;
          pts.push(v(...r));
        }
      }
      poly(pts);
    }
  }
  for (const sx of S) for (const sy of S) for (const sz of S) poly([v(sx * h, sy * i, sz * i), v(sx * i, sy * h, sz * i), v(sx * i, sy * i, sz * h)]);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.computeVertexNormals();
  g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array((pos.length / 3) * 2), 2));
  return g;
}
const voxelGeo = chamferBox(VOXEL, VOXEL * 0.11);
const ballGeo = new THREE.SphereGeometry(0.32, 24, 16);
const ballMat = std(0xf4f4f4, { roughness: 0.3 });
const glowTex = (() => {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d');
  const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  gr.addColorStop(0, 'rgba(255,255,255,1)');
  gr.addColorStop(0.25, 'rgba(255,255,255,0.85)');
  gr.addColorStop(0.6, 'rgba(255,255,255,0.25)');
  gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr;
  g.fillRect(0, 0, 64, 64);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
})();
let glows = [];

function glow(pos, { color, size, life, v = null, grav = 0, grow = 0, additive = true, opacity = 1 }) {
  const mat = new THREE.SpriteMaterial({ map: glowTex, color, transparent: true, opacity, depthWrite: false, blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending });
  const sp = new THREE.Sprite(mat);
  sp.position.copy(pos);
  sp.scale.setScalar(size);
  scene.add(sp);
  glows.push({ sp, v: v ? v.clone() : null, grav, life, max: life, size, grow, opacity });
}

function updateGlows(dt) {
  for (const g of [...glows]) {
    g.life -= dt;
    if (g.life <= 0) {
      scene.remove(g.sp);
      glows.splice(glows.indexOf(g), 1);
      continue;
    }
    const k = g.life / g.max;
    if (g.v) {
      g.v.y += g.grav * dt;
      g.sp.position.addScaledVector(g.v, dt);
    }
    g.sp.scale.setScalar(g.size * (g.grow ? 1 + g.grow * (1 - k) : 0.35 + 0.65 * k));
    g.sp.material.opacity = g.opacity * Math.min(1, k * 1.5);
  }
}

function recoilPose(t) {
  const { back, over, wind, punch, settle, squash } = RECOIL;
  if (t < wind) {
    const e = easeInOut(t / wind);
    return { z: -back * e, sq: squash * e };
  }
  if (t < wind + punch) {
    const e = easeOut((t - wind) / punch);
    return { z: -back + (back + over) * e, sq: squash - squash * 2 * e };
  }
  if (t < RECOIL_TOTAL) {
    const e = easeOut((t - wind - punch) / settle);
    return { z: over * (1 - e), sq: -squash * (1 - e) };
  }
  return { z: 0, sq: 0 };
}

function muzzleBlast(start, dir) {
  const at = start.clone().addScaledVector(dir, 0.25);
  glow(at, { color: 0xffb830, size: 3.0, life: 0.17, grow: 0.35 });
  glow(at, { color: 0xffffff, size: 1.3, life: 0.08 });
  const side = new THREE.Vector3();
  for (let i = 0; i < 6; i++) {
    side.set(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).multiplyScalar(2.2);
    const v = dir.clone().multiplyScalar(5 + Math.random() * 5).add(side);
    glow(at, { color: 0xffd35a, size: 0.45 + Math.random() * 0.3, life: 0.1 + Math.random() * 0.08, v });
  }
}

const WAVE = { speed: 13, width: 0.8, scale: 0.4, push: 0.2, fade: 1.5, falloff: 2.2 };
let waves = [];
const waveDir = new THREE.Vector3();
const waveScale = new THREE.Vector3();
const waveQuat = new THREE.Quaternion();

function startWave(center) {
  towerGroup.updateMatrixWorld(true);
  waves.push({ c: towerGroup.worldToLocal(center.clone()), t: 0 });
}

function updateWaves(dt) {
  if (!waves.length) return;
  for (const w of waves) w.t += dt;
  const reach = 20 * VOX_STEP;
  waves = waves.filter(w => w.t * WAVE.speed < reach + WAVE.width * 3);
  for (const o of items) {
    if (!o.fixed || o.buried) continue;
    let a = 0;
    let push = 0;
    waveDir.set(0, 0, 0);
    for (const w of waves) {
      const d = o.local.distanceTo(w.c);
      const k = Math.exp(-(((d - w.t * WAVE.speed) / WAVE.width) ** 2)) * Math.exp(-d / WAVE.falloff) * Math.exp(-w.t / WAVE.fade);
      if (k < 0.01) continue;
      a += k;
      push += k;
      waveDir.add(tmpWave.copy(o.local).sub(w.c).normalize().multiplyScalar(k));
    }
    if (waveDir.lengthSq() > 0) waveDir.normalize();
    voxPos.copy(o.local).addScaledVector(waveDir, push * WAVE.push);
    waveScale.setScalar(1 + Math.min(1, a) * WAVE.scale);
    fixedInst.setMatrixAt(o.idx, voxMatrix.compose(voxPos, waveQuat, waveScale));
  }
  fixedInst.instanceMatrix.needsUpdate = true;
}
const tmpWave = new THREE.Vector3();

function impactFx(center) {
  startWave(center);
  haptic(HAPTIC.hit);
  kickFigure(center);
}

const FIG_SHAKE = { amp: 0.16, freq: 22, decay: 7, tilt: 0.025 };
const figShake = { t: 9, amp: 0, dir: new THREE.Vector3() };

function kickFigure(center) {
  const left = figShake.amp * Math.exp(-FIG_SHAKE.decay * figShake.t);
  figShake.dir.set(-center.x * 0.15, 0, -1).normalize();
  figShake.amp = Math.max(FIG_SHAKE.amp, left);
  figShake.t = 0;
}

function updateFigureShake(dt) {
  figShake.t += dt;
  const k = figShake.amp * Math.exp(-FIG_SHAKE.decay * figShake.t) * Math.sin(FIG_SHAKE.freq * figShake.t);
  towerGroup.position.copy(figShake.dir).multiplyScalar(k);
  towerGroup.rotation.x = figShake.dir.z * k * FIG_SHAKE.tilt * 10;
}

const crumbGeo = new THREE.BoxGeometry(0.09, 0.09, 0.09);
const CRUMBS_PER_VOXEL = 2;
const SWARM_CAP = 3000;
const swarmColor = new THREE.Color();

function makeSwarm(geo, roughness) {
  const m = new THREE.InstancedMesh(geo, std(0xffffff, { roughness }), SWARM_CAP);
  m.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(SWARM_CAP * 3), 3);
  m.count = 0;
  m.frustumCulled = false;
  scene.add(m);
  return m;
}

const crumbSwarm = makeSwarm(crumbGeo, 0.45);
const flySwarm = makeSwarm(voxelGeo, 0.42);
flySwarm.castShadow = true;
const flyObjs = new Set();

function drawSwarm(m, objs) {
  let n = 0;
  for (const o of objs) {
    if (!o.visible) continue;
    if (n >= SWARM_CAP) break;
    o.updateMatrix();
    m.setMatrixAt(n, o.matrix);
    m.setColorAt(n, swarmColor.set(PALETTE[o.userData.color]));
    n++;
  }
  m.count = n;
  m.instanceMatrix.needsUpdate = true;
  m.instanceColor.needsUpdate = true;
}

let items = [];
let loose = [];
let towerBody = null;
const fixedByKey = new Map();
let balls = [];
let particles = [];
let flyers = [];
let tweens = [];
let level = 0;
let levelCfg = LEVELS[0];
let sorter = null;
let state = 'play';
let lastShot = 0;
let shots = 0;
let ammo = 0;
const SIGN_FIT = { x: 0.15, width: 0.11, boardUp: 0.2, tilt: -0.1, turn: 0.12 };
const sign = buildSign();
sign.pulse = 1;
sign.wobble = 0;
const signKey = {};
scene.add(sign.group);

const tutorEl = $('tutor');
let tutorOn = false;
const tutorPoint = new THREE.Vector3();

function setTutor(on) {
  tutorOn = on;
  tutorEl.classList.toggle('hidden', !on);
}

function placeTutor() {
  if (!tutorOn) return;
  let y = 0;
  let n = 0;
  for (const o of items) if (o.fixed) {
    y += o.local.y;
    n++;
  }
  tutorPoint.set(0, n ? y / n : 0, 0);
  towerGroup.localToWorld(tutorPoint);
  const p = worldToApp(tutorPoint);
  tutorEl.style.transform = `translate(${p.x}px, ${p.y}px)`;
}

function renderAmmo(bump) {
  drawSignNumber(sign, ammo, ammo > 0 ? '#6b3a14' : '#e5482d');
  if (bump) tween(0.22, u => (sign.pulse = 1 + Math.sin(u * Math.PI) * 0.1), () => (sign.pulse = 1), signKey);
}

function shakeSign() {
  tween(0.4, u => (sign.wobble = Math.sin(u * Math.PI * 5) * 0.12 * (1 - u)), () => (sign.wobble = 0), signKey);
}

function checkOutOfBalls() {
  if (state !== 'play' || ammo > 0 || balls.length || pendingShots.length || loose.length || !items.some(o => o.fixed)) return;
  state = 'lose';
  haptic(HAPTIC.lose);
  setTimeout(() => state === 'lose' && showOverlay('Out of balls!', 'The figure is still standing', 'Retry', () => loadLevel(level), { label: `+${REVIVE_BALLS} balls`, fn: reviveBalls }), 500);
}
let agitation = 0;
let turnAngle = 0;
let turnTarget = 0;
let slots = [];
let beltRun = 0;
let snapNow = null;
let slotXs = [];

function tween(dur, fn, done, key) {
  if (key) tweens = tweens.filter(tw => tw.key !== key);
  tweens.push({ t: 0, dur, fn, done, key });
}
const easeOut = t => 1 - (1 - t) ** 3;
const easeIn = t => t * t * t;
const easeBack = t => 1 + 2.4 * (t - 1) ** 3 + 1.4 * (t - 1) ** 2;

const PIECE_OFFSETS = [[0, 0, 0]];
const LOOSE_PIECES = PIECE_OFFSETS.length;

function splitVoxelGeo() {
  const parts = PIECE_OFFSETS.map(d => voxelGeo.clone().scale(SPLIT.scale, SPLIT.scale, SPLIT.scale).translate((d[0] * VOXEL) / 4, (d[1] * VOXEL) / 4, (d[2] * VOXEL) / 4));
  return mergeGeometries(parts);
}

const SPLIT = { pieces: LOOSE_PIECES, scale: 0.94, end: 0.8, splay: 3, stagger: 0.025 };

const MAX_VOX = 1300;
const Y_AXIS = new THREE.Vector3(0, 1, 0);
const voxMat = std(0xffffff, { roughness: 0.42, transparent: true, opacity: 1, depthWrite: true });
const FIGURE_ORDER = 4.5;
const towerGroup = new THREE.Group();
scene.add(towerGroup);
const HIDDEN = new THREE.Matrix4().compose(new THREE.Vector3(0, -1000, 0), new THREE.Quaternion(), new THREE.Vector3(1e-3, 1e-3, 1e-3));
const makeInst = (parent, cap = MAX_VOX, geo = voxelGeo) => {
  const m = new THREE.InstancedMesh(geo, voxMat, cap);
  m.castShadow = m.receiveShadow = true;
  m.frustumCulled = false;
  m.renderOrder = FIGURE_ORDER;
  for (let i = 0; i < cap; i++) m.setMatrixAt(i, HIDDEN);
  parent.add(m);
  return m;
};
const blockGeo = splitVoxelGeo();
const fixedInst = makeInst(towerGroup, MAX_VOX, blockGeo);
const looseInst = makeInst(scene, MAX_VOX * LOOSE_PIECES);
const voxMatrix = new THREE.Matrix4();
const voxScale = new THREE.Vector3();
const voxPos = new THREE.Vector3();
const voxQuat = new THREE.Quaternion();
const voxColor = new THREE.Color();
const halfVox = new CANNON.Vec3(VOXEL / 2, VOXEL / 2, VOXEL / 2);
let voxNext = 0;
let looseNext = 0;

function posOf(o, out = new THREE.Vector3()) {
  if (o.fixed) return out.copy(o.local).applyAxisAngle(Y_AXIS, turnAngle);
  return out.set(o.body.position.x, o.body.position.y, o.body.position.z);
}

function makeItem(color, x, y, z, cell) {
  const idx = voxNext++;
  fixedInst.setColorAt(idx, voxColor.set(PALETTE[color]));
  const local = new THREE.Vector3(x, y, z);
  const shape = new CANNON.Box(halfVox);
  towerBody.addShape(shape, new CANNON.Vec3(x, y, z));
  const item = { idx, color, cell, local, shape, body: null, fixed: true, s: 1 };
  shape.voxel = item;
  fixedByKey.set(cellKey(cell.x, cell.y, cell.z), item);
  return item;
}

const cellKey = (x, y, z) => `${x},${y},${z}`;

const PIECE_JITTER = { kick: 0.25, drift: 0.35, spin: 10 };
const halfPiece = new CANNON.Vec3((VOXEL * SPLIT.scale) / 2, (VOXEL * SPLIT.scale) / 2, (VOXEL * SPLIT.scale) / 2);

function setVoxelSize(size) {
  const k = size / VOXEL;
  if (Math.abs(k - 1) < 1e-6) return;
  for (const g of [voxelGeo, blockGeo]) {
    g.scale(k, k, k);
    g.computeBoundingSphere();
  }
  halfVox.scale(k, halfVox);
  halfPiece.scale(k, halfPiece);
  VOXEL = size;
  VOX_STEP = VOXEL + 0.003;
  BLAST_R = 2 * VOX_STEP + 0.01;
}

function loosen(o, kick) {
  if (!o.fixed) {
    if (kick) o.body.applyImpulse(kick);
    o.body.wakeUp();
    return;
  }
  const p = posOf(o);
  o.fixed = false;
  fixedByKey.delete(cellKey(o.cell.x, o.cell.y, o.cell.z));
  towerBody.removeShape(o.shape);
  fixedInst.setMatrixAt(o.idx, HIDDEN);
  fixedInst.instanceMatrix.needsUpdate = true;
  items.splice(items.indexOf(o), 1);
  const tq = towerBody.quaternion;
  const q = new THREE.Quaternion(tq.x, tq.y, tq.z, tq.w);
  const rnd = a => (Math.random() - 0.5) * 2 * a;
  for (const d of PIECE_OFFSETS) {
    const off = new THREE.Vector3(d[0], d[1], d[2]).multiplyScalar(VOXEL / 4).applyQuaternion(q);
    const b = new CANNON.Body({ mass: 0.5, material: physMat, linearDamping: 0.04, angularDamping: 0.08 });
    b.addShape(new CANNON.Box(halfPiece));
    b.position.set(p.x + off.x, p.y + off.y, p.z + off.z);
    b.quaternion.copy(tq);
    b.allowSleep = true;
    b.sleepSpeedLimit = 0.25;
    b.sleepTimeLimit = 0.35;
    b.angularVelocity.set(rnd(PIECE_JITTER.spin), rnd(PIECE_JITTER.spin), rnd(PIECE_JITTER.spin));
    b.velocity.set(off.x * PIECE_JITTER.drift * 4 + rnd(PIECE_JITTER.drift), rnd(PIECE_JITTER.drift), off.z * PIECE_JITTER.drift * 4 + rnd(PIECE_JITTER.drift));
    b.collisionFilterGroup = GROUP_LOOSE;
    b.collisionFilterMask = GROUP_FIXED;
    const piece = { color: o.color, fixed: false, s: 1, body: b, lidx: looseNext++ };
    if (kick) {
      b.collisionFilterMask = ~(GROUP_FIXED | GROUP_LOOSE);
      piece.ghost = GHOST_TIME;
    }
    b.voxel = piece;
    looseInst.setColorAt(piece.lidx, voxColor.set(PALETTE[o.color]));
    world.addBody(b);
    items.push(piece);
    loose.push(piece);
    syncItem(piece);
    if (kick) {
      const f = 1 + rnd(PIECE_JITTER.kick);
      b.applyImpulse(new CANNON.Vec3(kick.x * f + rnd(PIECE_JITTER.kick), kick.y * f, kick.z * f + rnd(PIECE_JITTER.kick)));
    }
  }
  looseInst.count = looseNext;
  looseInst.instanceColor.needsUpdate = true;
}

const DIRS6 = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]];

function fixedMap() {
  const fixed = new Map();
  for (const o of items) if (o.fixed) fixed.set(cellKey(o.cell.x, o.cell.y, o.cell.z), o);
  return fixed;
}

function refreshShell(fixed = fixedMap()) {
  const inner = new Set();
  for (const [k, o] of fixed) if (DIRS6.every(([dx, dy, dz]) => fixed.has(cellKey(o.cell.x + dx, o.cell.y + dy, o.cell.z + dz)))) inner.add(k);
  for (const [k, o] of fixed) {
    const buried = inner.has(k) && DIRS6.every(([dx, dy, dz]) => inner.has(cellKey(o.cell.x + dx, o.cell.y + dy, o.cell.z + dz)));
    if (buried === o.buried) continue;
    o.buried = buried;
    fixedInst.setMatrixAt(o.idx, buried ? HIDDEN : voxMatrix.makeTranslation(o.local.x, o.local.y, o.local.z));
  }
  fixedInst.instanceMatrix.needsUpdate = true;
}

function dropIslands() {
  const fixed = fixedMap();
  const seen = new Set();
  const dirs = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]];
  const flood = (start, out) => {
    const stack = [start];
    seen.add(start);
    while (stack.length) {
      const k = stack.pop();
      const o = fixed.get(k);
      out.push(o);
      for (const [dx, dy, dz] of dirs) {
        const nk = cellKey(o.cell.x + dx, o.cell.y + dy, o.cell.z + dz);
        if (fixed.has(nk) && !seen.has(nk)) {
          seen.add(nk);
          stack.push(nk);
        }
      }
    }
  };
  const drop = group => group.forEach(o => {
    loosen(o);
    fixed.delete(cellKey(o.cell.x, o.cell.y, o.cell.z));
  });
  for (const [k, o] of [...fixed]) {
    if (o.cell.y !== 0 || seen.has(k)) continue;
    const group = [];
    flood(k, group);
    if (group.length <= LONE_GROUP) drop(group);
  }
  for (const k of fixed.keys()) {
    if (seen.has(k)) continue;
    const island = [];
    flood(k, island);
    if (island.length <= SMALL_ISLAND) drop(island);
  }
  refreshShell(fixed);
}

function explode(center) {
  const c = center;
  const cr = Math.hypot(c.x, c.z);
  const side = cr > 0.05 ? new THREE.Vector3(c.x / cr, 0, c.z / cr) : new THREE.Vector3(0, 0, 1);
  const p = new THREE.Vector3();
  for (const o of [...items]) {
    posOf(o, p);
    const d = p.clone().sub(c);
    const dist = d.length();
    if (dist > BLAST_R) continue;
    const pr = Math.hypot(p.x, p.z) || 1;
    const dir = new THREE.Vector3(
      d.x + side.x * 1.3 + (p.x / pr) * 0.5 + (Math.random() - 0.5) * 0.6,
      d.y * 0.6,
      d.z + side.z * 1.3 + (p.z / pr) * 0.5 + (Math.random() - 0.5) * 0.6,
    );
    dir.normalize();
    dir.z = Math.min(dir.z, 0.6);
    const k = 0.7 + (1 - dist / BLAST_R) * 0.8 + Math.random() * 0.3;
    let ix = dir.x * k;
    let iz = dir.z * k;
    const ih = Math.hypot(ix, iz);
    if (ih > MAX_SIDE_KICK) {
      ix *= MAX_SIDE_KICK / ih;
      iz *= MAX_SIDE_KICK / ih;
    }
    const wasFixed = o.fixed;
    loosen(o, new CANNON.Vec3(ix, Math.max(0, dir.y) * k * 0.5 + 0.45 + Math.random() * 0.3, iz));
    if (!wasFixed) {
      popVoxel(o);
      continue;
    }
    for (let i = 0; i < CRUMBS_PER_VOXEL; i++) {
      const m = new THREE.Object3D();
      m.userData.color = o.color;
      m.position.copy(p);
      m.position.x += (Math.random() - 0.5) * VOXEL * 0.6;
      m.position.y += (Math.random() - 0.5) * VOXEL * 0.6;
      m.position.z += (Math.random() - 0.5) * VOXEL * 0.6;
      const v = new THREE.Vector3(dir.x + (Math.random() - 0.5) * 1.6, Math.abs(dir.y) + 0.4 + Math.random() * 1.2, dir.z + (Math.random() - 0.5) * 1.6).normalize().multiplyScalar(2 + Math.random() * 2.5);
      particles.push({ mesh: m, v, life: 0.35 + Math.random() * 0.3, s0: 0.6 + Math.random() * 0.6 });
    }
  }
  impactFx(center);
  dropIslands();
  agitation = 3;
}

function popVoxel(o) {
  const key = (o.popKey ??= {});
  tween(0.22, u => (o.s = 1 + Math.sin(u * Math.PI) * 0.35), () => (o.s = 1), key);
}


function syncItem(o) {
  const bq = o.body.quaternion;
  voxQuat.set(bq.x, bq.y, bq.z, bq.w);
  voxScale.setScalar(o.s * SPLIT.scale);
  voxMatrix.compose(voxPos.copy(o.body.position), voxQuat, voxScale);
  looseInst.setMatrixAt(o.lidx, voxMatrix);
  looseInst.instanceMatrix.needsUpdate = true;
}

function setTurn(a) {
  turnAngle = a;
  towerGroup.rotation.y = a;
  if (towerBody) {
    towerBody.quaternion.setFromAxisAngle(new CANNON.Vec3(0, 1, 0), a);
    towerBody.aabbNeedsUpdate = true;
  }
}

function slotLayout(n) {
  return Array.from({ length: n }, (_, pos) => ((n - 1) / 2 - pos) * SLOT_STEP);
}

function previewX(i) {
  const w = BOX.w * PREVIEW.scale;
  return slotXs[slotXs.length - 1] - BOX.w / 2 - PREVIEW.gap - PREVIEW.shift - w / 2 - i * (w + PREVIEW.gap);
}

const PLAQUE = { w: 300, h: 144, y: -0.05, lift: 0.075 };
const plaqueRay = new THREE.Raycaster();

function makeFlatPlaque(w) {
  const cv = document.createElement('canvas');
  cv.width = PLAQUE.w;
  cv.height = PLAQUE.h;
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = renderer.capabilities.getMaxAnisotropy();
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, (w * PLAQUE.h) / PLAQUE.w), new THREE.MeshBasicMaterial({ map: tex, transparent: true, toneMapped: false, depthWrite: false }));
  mesh.userData.plaque = true;
  mesh.renderOrder = 5;
  return { mesh, cv, tex, key: '' };
}

function makePlaque(box, w, d) {
  const { mesh, cv, tex } = makeFlatPlaque(w);
  box.group.updateMatrixWorld(true);
  plaqueRay.set(new THREE.Vector3(0, PLAQUE.y, d), new THREE.Vector3(0, 0, -1));
  const hit = plaqueRay.intersectObjects(box.walls, false)[0];
  if (hit) {
    const n = hit.face.normal.clone().transformDirection(hit.object.matrixWorld);
    mesh.position.copy(hit.point).addScaledVector(n, PLAQUE.lift);
    mesh.lookAt(hit.point.clone().add(n));
  } else {
    mesh.position.set(0, PLAQUE.y, d / 2 + PLAQUE.lift);
  }
  box.group.add(mesh);
  return { mesh, cv, tex, key: '' };
}

function roundRect(g, x, y, w, h, r) {
  g.beginPath();
  g.roundRect(x, y, w, h, r);
}

function drawPlaque(pl, count, cap, segs, bar = true, text = `${count}/${cap}`) {
  const key = `${text}|${bar ? segs.map(q => q.c + q.w.toFixed(3)).join(',') : '-'}|${document.fonts.check('900 72px Nunito')}`;
  if (key === pl.key) return;
  pl.key = key;
  const g = pl.cv.getContext('2d');
  g.clearRect(0, 0, PLAQUE.w, PLAQUE.h);
  const pw = 224;
  const x0 = (PLAQUE.w - pw) / 2;
  g.save();
  if (!bar) g.translate(0, 21);
  roundRect(g, x0, 6, pw, 96, 28);
  g.fillStyle = 'rgba(0,0,0,0.25)';
  g.fill();
  roundRect(g, x0 + 2, 2, pw - 4, 94, 26);
  const grad = g.createLinearGradient(0, 0, 0, 98);
  grad.addColorStop(0, '#fffaf0');
  grad.addColorStop(1, '#f3e3c6');
  g.fillStyle = grad;
  g.fill();
  g.lineWidth = 4;
  g.strokeStyle = '#c9ab7c';
  g.stroke();
  g.font = '900 72px Nunito, "Arial Rounded MT Bold", sans-serif';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillStyle = '#3d2a1a';
  g.fillText(text, PLAQUE.w / 2, 53);
  g.restore();
  if (!bar) {
    pl.tex.needsUpdate = true;
    return;
  }
  roundRect(g, x0, 102, pw, 32, 16);
  g.fillStyle = '#3a2a22';
  g.fill();
  const ix = x0 + 5;
  const iw = pw - 10;
  let cx = ix;
  for (const q of segs) {
    const sw = iw * q.w;
    if (sw < 1) continue;
    roundRect(g, cx, 107, sw, 22, 11);
    const sg = g.createLinearGradient(0, 107, 0, 129);
    sg.addColorStop(0, '#ffffff');
    sg.addColorStop(0.1, '#ffffff');
    sg.addColorStop(0.45, q.c);
    sg.addColorStop(1, q.c);
    g.fillStyle = sg;
    g.fill();
    cx += sw;
  }
  pl.tex.needsUpdate = true;
}

const NECK_X = slotLayout(SLOT_COUNT).map(x => (x * NECK_SPREAD) / FLASK.k);
const flask = buildFlask({ sx: FLASK.sx, sz: FLASK.sz, necks: NECK_X, neckZ: NECK_Z });
flask.group.position.set(FLASK.x, FLASK.y, FLASK.z);
flask.group.scale.setScalar(FLASK.k);
scene.add(flask.group);
const STAND = { rail: 0.065, corner: 0.12, leg: 0.06, foot: 0.12, gap: 0.04, color: 0xc8d0dc };

function buildStand() {
  const hw = 1.114 * FLASK.sx * FLASK.k + STAND.gap + STAND.rail;
  const hd = 1.114 * FLASK.sz * FLASK.k + STAND.gap + STAND.rail;
  const y = FLASK.y + FLASK_SHAPE.spout * FLASK.k - STAND.rail * 0.4;
  const ground = G - ROW_DROP;
  const rc = STAND.corner;
  const pts = [];
  const corners = [[hw - rc, hd - rc, 0], [-(hw - rc), hd - rc, Math.PI / 2], [-(hw - rc), -(hd - rc), Math.PI], [hw - rc, -(hd - rc), Math.PI * 1.5]];
  for (const [cx, cz, a0] of corners) {
    for (let i = 0; i <= 8; i++) {
      const a = a0 + (i / 8) * (Math.PI / 2);
      pts.push(new THREE.Vector3(FLASK.x + cx + Math.cos(a) * rc, y, FLASK.z + cz + Math.sin(a) * rc));
    }
  }
  const dense = [];
  pts.forEach((p, i) => {
    const q = pts[(i + 1) % pts.length];
    const n = Math.max(1, Math.round(p.distanceTo(q) / 0.25));
    for (let k = 0; k < n; k++) dense.push(p.clone().lerp(q, k / n));
  });
  const parts = [new THREE.TubeGeometry(new THREE.CatmullRomCurve3(dense, true, 'centripetal'), dense.length * 2, STAND.rail, 10, true)];
  const legH = y - ground;
  for (const [cx, cz, a0] of corners) {
    const a = a0 + Math.PI / 4;
    const x = FLASK.x + cx + Math.cos(a) * rc;
    const z = FLASK.z + cz + Math.sin(a) * rc;
    parts.push(new THREE.CylinderGeometry(STAND.leg, STAND.leg, legH, 12).translate(x, ground + legH / 2, z));
    parts.push(new THREE.SphereGeometry(STAND.foot, 14, 8).scale(1, 0.55, 1).translate(x, ground + STAND.foot * 0.35, z));
  }
  const mesh = new THREE.Mesh(mergeGeometries(parts.map(g => { const n = g.index ? g.toNonIndexed() : g; for (const k of Object.keys(n.attributes)) if (k !== 'position' && k !== 'normal') n.deleteAttribute(k); return n; })), std(STAND.color, { roughness: 0.35, metalness: 0.45 }));
  mesh.receiveShadow = true;
  return mesh;
}
scene.add(buildStand());
const flaskPlaque = makeFlatPlaque(1.45);
flaskPlaque.mesh.position.set(0, FLASK_SHAPE.spout + 0.36, FLASK.sz * 1.114 + 0.03);
flask.group.add(flaskPlaque.mesh);
const stashMat = std(0xffffff, { roughness: 0.42 });
const STASH_MAX = 260;
const stashGeo = chamferBox(1, 0.12);
const stashInst = new THREE.InstancedMesh(stashGeo, stashMat, STASH_MAX);
stashInst.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(STASH_MAX * 3), 3);
stashInst.count = 0;
stashInst.frustumCulled = false;
stashInst.renderOrder = 2;
flask.group.add(stashInst);
const stash = { ids: [], incoming: [], cubes: new Map(), cells: [], size: 0.3, cap: 0, shown: 0, shake: 0, scale: 1, pulseKey: {} };
const MOUTH = new THREE.Vector3(0, FLASK_SHAPE.top + 0.35, 0);
const SPOUTS = NECK_X.map(x => new THREE.Vector3(x, NECK_BOTTOM - 0.05, NECK_Z));
const spoutOf = s => flaskWorld(SPOUTS[Math.min(s.pos, SPOUTS.length - 1)]);
const flaskWorld = v => flask.group.localToWorld(v.clone());

function flaskCells(s) {
  const cells = [];
  const yTop = FLASK_SHAPE.fillTop;
  for (let yb = FLASK_SHAPE.spout; yb + s <= yTop + 1e-6; yb += s) {
    const r = Math.min(flaskRadius(yb), flaskRadius(yb + s)) - FLASK_SHAPE.wall;
    const hw = FLASK.sx * r;
    const hd = FLASK.sz * r;
    const nx = Math.floor((2 * hw) / s);
    const nz = Math.floor((2 * hd) / s);
    const layer = [];
    for (let i = 0; i < nx; i++) {
      for (let k = 0; k < nz; k++) {
        const x = (i - (nx - 1) / 2) * s;
        const z = (k - (nz - 1) / 2) * s;
        if (((Math.abs(x) + s / 2) / hw) ** 2 + ((Math.abs(z) + s / 2) / hd) ** 2 > 1.04) continue;
        layer.push(new THREE.Vector3(x, yb + s / 2, z));
      }
    }
    layer.sort((p, q) => Math.abs(p.x) - Math.abs(q.x) || q.z - p.z);
    cells.push(...layer);
  }
  return cells;
}

function layoutStash(cap) {
  stash.cap = cap;
  for (let s = FLASK.maxCube; s > 0.08; s -= 0.005) {
    const cells = flaskCells(s);
    if (cells.length >= cap) {
      stash.cells = cells;
      stash.size = s;
      return;
    }
  }
}

function stashCell(i) {
  return stash.cells[Math.max(0, Math.min(stash.cells.length - 1, i))];
}

function stashTarget(id) {
  const i = stash.ids.indexOf(id);
  return flaskWorld(stashCell(i >= 0 ? i : stash.ids.length + Math.max(0, stash.incoming.indexOf(id))));
}

function resetStash(cap) {
  stash.ids = [];
  stash.incoming = [];
  stash.cubes.clear();
  stash.shake = 0;
  layoutStash(cap);
  stashInst.count = 0;
  renderFlaskPlaque();
}

const ENGRAVE = { font: '900 64px Nunito, "Arial Rounded MT Bold", sans-serif', fill: '#6aa9c4', dark: 'rgba(25, 75, 110, 0.45)', light: 'rgba(255, 255, 255, 0.85)', off: 2, panel: { w: 210, h: 92, r: 26, top: '#e3f6fc', bottom: '#c3e7f3', edge: '#f7fdff', shade: 'rgba(40, 100, 140, 0.22)' } };

function renderFlaskPlaque() {
  const text = `${Math.floor((stash.ids.length / stash.cap) * 100)}%`;
  const key = `${text}|${document.fonts.check(ENGRAVE.font)}`;
  if (key === flaskPlaque.key) return;
  flaskPlaque.key = key;
  const g = flaskPlaque.cv.getContext('2d');
  g.clearRect(0, 0, PLAQUE.w, PLAQUE.h);
  const P = ENGRAVE.panel;
  const px = (PLAQUE.w - P.w) / 2;
  const py = (PLAQUE.h - P.h) / 2;
  roundRect(g, px, py, P.w, P.h, P.r);
  const grad = g.createLinearGradient(0, py, 0, py + P.h);
  grad.addColorStop(0, P.top);
  grad.addColorStop(1, P.bottom);
  g.fillStyle = grad;
  g.fill();
  g.lineWidth = 3;
  g.strokeStyle = P.edge;
  g.stroke();
  roundRect(g, px + 4, py + 4, P.w - 8, P.h - 8, P.r - 4);
  g.lineWidth = 2;
  g.strokeStyle = P.shade;
  g.stroke();
  g.font = ENGRAVE.font;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  const x = PLAQUE.w / 2;
  const y = PLAQUE.h / 2 + 4;
  g.fillStyle = ENGRAVE.dark;
  g.fillText(text, x - ENGRAVE.off, y - ENGRAVE.off);
  g.fillStyle = ENGRAVE.light;
  g.fillText(text, x + ENGRAVE.off, y + ENGRAVE.off);
  g.fillStyle = ENGRAVE.fill;
  g.fillText(text, x, y);
  flaskPlaque.tex.needsUpdate = true;
}

function landStash(id, color) {
  if (!stash.incoming.includes(id)) return;
  stash.incoming = stash.incoming.filter(x => x !== id);
  stash.ids.push(id);
  const cell = stashCell(stash.ids.length - 1);
  stash.cubes.set(id, { color, pos: cell.clone(), pop: 1, rot: new THREE.Euler((Math.random() - 0.5) * 0.5, (Math.random() - 0.5) * 0.8, (Math.random() - 0.5) * 0.5) });
  renderFlaskPlaque();
  if (stash.ids.length >= stash.cap) stash.shake = 0.35;
}

function takeStash(id) {
  const cube = stash.cubes.get(id);
  stash.incoming = stash.incoming.filter(x => x !== id);
  stash.ids = stash.ids.filter(x => x !== id);
  stash.cubes.delete(id);
  renderFlaskPlaque();
  return cube ? flaskWorld(cube.pos) : flaskWorld(stashCell(0));
}

const stashM4 = new THREE.Matrix4();
const stashQ = new THREE.Quaternion();
const stashS = new THREE.Vector3();
function drawStash(dt) {
  const k = Math.min(1, dt * 12);
  let n = 0;
  stash.ids.forEach((id, i) => {
    const c = stash.cubes.get(id);
    c.pos.lerp(stashCell(i), k);
    c.pop = Math.max(0, c.pop - dt * 5);
    stashQ.setFromEuler(c.rot);
    stashS.setScalar(stash.size * 0.94 * (1 + Math.sin(c.pop * Math.PI) * 0.25));
    stashM4.compose(c.pos, stashQ, stashS);
    stashInst.setMatrixAt(n, stashM4);
    stashInst.setColorAt(n, swarmColor.set(PALETTE[c.color]));
    n++;
  });
  stashInst.count = n;
  stashInst.instanceMatrix.needsUpdate = true;
  stashInst.instanceColor.needsUpdate = true;
  stash.shake = Math.max(0, stash.shake - dt);
  const shakeX = stash.shake > 0 ? Math.sin(stash.shake * 60) * 0.1 * (stash.shake / 0.35) : 0;
  flask.group.position.x = FLASK.x + shakeX;
  flask.group.scale.setScalar(FLASK.k * stash.scale);
}

function expandStash() {
  layoutStash(stash.cap + levelCfg.stashAd);
  renderFlaskPlaque();
  pulse(stash, 0.08);
}

function snapshotPlaque(group) {
  group.traverse(o => {
    if (!o.userData.plaque) return;
    const src = o.material.map.image;
    const c = document.createElement('canvas');
    c.width = src.width;
    c.height = src.height;
    c.getContext('2d').drawImage(src, 0, 0);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    o.material = o.material.clone();
    o.material.map = t;
  });
}

function makeBox(scale) {
  const box = buildSortBox(BOX.w, BOX.h, BOX.d, 'color-bin');
  const plaque = makePlaque(box, BOX.w, BOX.d);
  box.group.scale.setScalar(scale);
  scene.add(box.group);
  return { box, plaque };
}

function paintBox(box, color) {
  const m = boxMats[color];
  box.walls.forEach(w => (w.material = m.wall));
  box.trims.forEach(t => (t.material = m.trim));
  box.pile.material = m.pile;
}

function buildSlots(n) {
  for (const s of slots) scene.remove(s.box.group);
  for (const v of previews) scene.remove(v.box.group);
  slots = [];
  slotXs = slotLayout(n);
  if (conveyor) scene.remove(conveyor.group);
  if (backConveyor) scene.remove(backConveyor.group);
  conveyor = buildConveyor({ x0: -BELT_HALF, x1: BELT_HALF, z: BOX.z, top: BELT_TOP, depth: BOX.d + 0.2, ground: G - ROW_DROP });
  backConveyor = buildConveyor({ x0: -BELT_HALF, x1: BELT_HALF, z: BACK.z, top: BELT_TOP, depth: BOX.d + 0.2, ground: G - ROW_DROP });
  scene.add(conveyor.group, backConveyor.group);
  slotXs.forEach((x, pos) => {
    const { box, plaque } = makeBox(1);
    box.group.position.set(x, BELT_TOP + BOX.h / 2, BOX.z);
    slots.push({ box, plaque, x, pos, pulseKey: {}, slideKey: {}, color: -1, fill: 0, fillTarget: 0, count: 0, offX: 0, offY: 0, scale: 1, visible: false });
  });
  previews = Array.from({ length: PREVIEW.n }, (_, i) => ({ ...makeBox(PREVIEW.scale), x: previewX(i), color: -1, visible: false, key: {} }));
  previewKey = null;
}

let previews = [];
let previewKey = null;

function setPreviews(queue, animate) {
  const key = queue.slice(0, PREVIEW.n).join(',');
  if (key === previewKey) return;
  const first = previewKey === null;
  previewKey = key;
  previews.forEach((v, i) => {
    const c = queue[i];
    v.visible = c !== undefined;
    if (!v.visible) return;
    if (v.color !== c) paintBox(v.box, c);
    v.color = c;
    v.box.pile.visible = false;
    drawPlaque(v.plaque, 0, levelCfg.capacity, [], false);
    tweens = tweens.filter(tw => tw.key !== v.key);
    const x1 = previewX(i);
    if (!animate || first) {
      v.x = x1;
      return;
    }
    const x0 = previewX(i + 1);
    v.x = x0;
    tween(ENTER_TIME, u => (v.x = x0 + (x1 - x0) * easeOut(u)), () => (v.x = x1), v.key);
  });
}

function setSlot(s, b) {
  if (!b) {
    s.visible = false;
    s.color = -1;
    s.fillTarget = 0;
    return;
  }
  if (s.color !== b.color) {
    paintBox(s.box, b.color);
    s.fill = b.count / levelCfg.capacity;
  }
  s.color = b.color;
  s.count = b.count;
  s.visible = true;
  const cap = levelCfg.capacity;
  s.fillTarget = b.count / cap;
  drawPlaque(s.plaque, b.count, cap, [], false);
}

const shadowCasters = new Set([fixedInst, looseInst, cannon, flySwarm]);

function pruneShadows() {
  scene.traverse(m => {
    if (!m.isMesh || !m.castShadow) return;
    let keep = false;
    for (let p = m; p; p = p.parent) if (shadowCasters.has(p)) keep = true;
    if (!keep) m.castShadow = false;
  });
}

function clearLevel() {
  waves = [];
  for (const o of loose) world.removeBody(o.body);
  if (towerBody) world.removeBody(towerBody);
  towerBody = null;
  loose = [];
  for (const o of balls) scene.remove(o.mesh);
  fixedByKey.clear();
  voxNext = 0;
  looseNext = 0;
  looseInst.count = 0;
  for (const m of [fixedInst, looseInst]) {
    for (let i = 0; i < m.instanceMatrix.count; i++) m.setMatrixAt(i, HIDDEN);
    m.instanceMatrix.needsUpdate = true;
  }
  for (const p of [...particles, ...flyers]) scene.remove(p.mesh);
  flyObjs.clear();
  for (const g of glows) scene.remove(g.sp);
  glows = [];
  items = [];
  balls = [];
  pendingShots = [];
  particles = [];
  flyers = [];
  tweens = [];
}

function loadLevel(n) {
  timeline = [];
  cursor = clock;
  clearLevel();
  level = Math.min(Math.max(0, n), LEVELS.length - 1);
  levelCfg = LEVELS[level];
  useLevelPalette(levelCfg.palette);
  setVoxelSize(levelCfg.voxel);
  turnTarget = 0;
  setTurn(0);
  towerBody = new CANNON.Body({ mass: 0, type: CANNON.Body.KINEMATIC, material: physMat });
  towerBody.collisionFilterGroup = GROUP_FIXED;
  towerBody.collisionFilterMask = GROUP_LOOSE;
  const vox = levelCfg.figure.slice().sort((p, q) => p.y - q.y);
  const step = VOXEL + 0.003;
  for (const v of vox) items.push(makeItem(v.color, v.x * step, VOXEL / 2 + v.y * step + 0.001, v.z * step, v));
  world.addBody(towerBody);
  fixedInst.count = voxNext;
  fixedInst.instanceColor.needsUpdate = true;
  refreshShell();
  fixedInst.boundingSphere = null;
  const boxes = planBoxes(vox.flatMap(v => Array(LOOSE_PIECES).fill(v.color)), levelCfg.capacity);
  sorter = createSorter({ boxes, slots: levelCfg.slots, capacity: levelCfg.capacity, stash: levelCfg.stash });
  buildSlots(levelCfg.slots);
  resetStash(levelCfg.stash);
  resize();
  pruneShadows();
  state = 'play';
  shots = 0;
  ammo = levelCfg.ammo;
  renderAmmo(false);
  setTutor(level === 0);
  $('overlay').classList.add('hidden');
  render(sorter.snap());
  slots.forEach(s => (s.fill = s.fillTarget));
}

function render(snap) {
  snapNow = snap;
  snap.active.forEach((b, i) => slots[i] && setSlot(slots[i], b));
  setPreviews(snap.queue, true);
}


function worldToApp(p) {
  const v = p.clone().project(camera);
  const c = canvas.getBoundingClientRect();
  const a = app.getBoundingClientRect();
  return { x: c.left - a.left + ((v.x + 1) / 2) * c.width, y: c.top - a.top + ((1 - v.y) / 2) * c.height };
}

const boxTop = s => new THREE.Vector3(s.x, BELT_TOP + BOX.h * 0.9, BOX.z);

function flyVoxel(color, legs, from = null) {
  const m = new THREE.Object3D();
  m.userData.color = color;
  m.scale.setScalar(0.75);
  if (from) m.quaternion.copy(from);
  m.visible = false;
  flyObjs.add(m);
  let next = null;
  for (let i = legs.length - 1; i >= 0; i--) next = { ...legs[i], mesh: m, t: 0, delay: legs[i].delay || 0, next };
  flyers.push(next);
}

function hop(from, to, dur = 0.38, lift = 0.9) {
  const p1 = from.clone().lerp(to, 0.5);
  p1.y = Math.max(from.y, to.y) + lift;
  return { p0: from.clone(), p1, p2: to.clone(), dur, spin: new THREE.Vector3(6 + Math.random() * 6, 6 + Math.random() * 6, 0) };
}

function slide(from, to, dur = 0.34) {
  return { p0: from.clone(), p1: from.clone().lerp(to, 0.5), p2: to.clone(), dur, spin: new THREE.Vector3(0, 0, 0), ease: true };
}

function pulse(s, amt = 0.1) {
  s.pulseKey ??= {};
  tween(0.22, u => (s.scale = 1 + Math.sin(u * Math.PI) * amt), () => (s.scale = 1), s.pulseKey);
}

const POUR_TIME = 0.5;
const FALL_TIME = 0.16;
const OUT_TIME = 0.26;
const SINK = { y: 0.12, fall: 0.3, fallPerUnit: 0.04, fallMax: 0.48, bounce: 0.16, hop: 0.2, slip: 0.18, margin: 0.3, pause: 0.14, suck: 0.32, pow: 2.4 };
const DRAIN_TIME = 0.22;
const DRAIN_GAP = 0.012;
let clock = 0;
let timeline = [];
let cursor = 0;

function insertAt(t, fn) {
  const i = timeline.findIndex(e => e.at > t);
  timeline.splice(i < 0 ? timeline.length : i, 0, { at: t, fn });
}

function at(t, fn) {
  cursor = Math.max(cursor, t);
  insertAt(cursor, fn);
  return cursor;
}

function runTimeline() {
  while (timeline.length && timeline[0].at <= clock) timeline.shift().fn();
}

const SHIFT_TIME = 0.3;
const ENTER_TIME = 0.42;
const easeInOut = t => t * t * (3 - 2 * t);


function slideTo(o, x, dur) {
  o.slideKey ??= {};
  const x0 = o.x;
  beltRun = Math.max(beltRun, dur);
  tween(dur, u => (o.x = x0 + (x - x0) * easeInOut(u)), () => (o.x = x), o.slideKey);
}

function doneAnim(s) {
  haptic(HAPTIC.done);
  tweens = tweens.filter(tw => tw.key !== s && tw.key !== s.pulseKey && tw.key !== s.slideKey);
  const g = s.box.group.clone();
  snapshotPlaque(g);
  scene.add(g);
  s.visible = false;
  s.box.group.visible = false;
  const from = g.position.clone();
  const z1 = BACK.z;
  tween(BACK.time, u => {
    const k = easeInOut(u);
    g.position.set(from.x, from.y, from.z + (z1 - from.z) * k);
  }, () => {
    g.position.set(from.x, from.y, z1);
    const x0 = from.x;
    const dur = (BACK.exit - x0) / BACK.speed;
    backRun = Math.max(backRun, dur);
    tween(dur, u => (g.position.x = x0 + (BACK.exit - x0) * u * u * (2 - u)), () => scene.remove(g));
  });
  const shift = slots.filter(o => o !== s && o.pos > s.pos);
  for (const o of shift) o.pos--;
  s.pos = slots.length - 1;
  insertAt(clock + BACK.time, () => shift.forEach(o => slideTo(o, slotXs[o.pos], SHIFT_TIME)));
}

function enterAnim(s, snap) {
  tweens = tweens.filter(tw => tw.key !== s && tw.key !== s.pulseKey && tw.key !== s.slideKey);
  s.offY = 0;
  s.offX = 0;
  s.scale = PREVIEW.scale;
  const x0 = previews[0]?.x ?? previewX(0);
  render(snap);
  s.fill = 0;
  const x1 = slotXs[s.pos];
  s.x = x0;
  beltRun = Math.max(beltRun, ENTER_TIME);
  tween(ENTER_TIME, u => {
    const k = easeOut(u);
    s.x = x0 + (x1 - x0) * k;
    s.scale = PREVIEW.scale + (1 - PREVIEW.scale) * k;
  }, () => {
    s.x = x1;
    s.scale = 1;
  }, s);
}

const stashScale = () => (stash.size * 0.94 * FLASK.k) / VOXEL;

function mouthIn() {
  return flaskWorld(MOUTH).add(new THREE.Vector3((Math.random() - 0.5) * 0.5, 0, (Math.random() - 0.5) * 0.2));
}

function intoFlask(src, dur = POUR_TIME) {
  const to = mouthIn();
  const leg = hop(src.from.clone(), to, dur, src.inFlask ? 0.15 : FLASK_LIFT);
  leg.s0 = src.inFlask ? stashScale() : SPLIT.scale;
  leg.s1 = stashScale();
  return { leg, to };
}

function outToBox(from, s, dur, v = 0) {
  const box = boxTop(s);
  const time = v > 0 ? Math.max(0.06, from.distanceTo(box) / v) : dur;
  const leg = { p0: from.clone(), p1: from.clone().lerp(box, 0.5), p2: box, dur: time, spin: new THREE.Vector3(6 + Math.random() * 6, 6 + Math.random() * 6, 0), track: () => boxTop(s), jit: new THREE.Vector3((Math.random() - 0.5) * 0.15, 0, 0) };
  leg.s0 = stashScale();
  leg.s1 = SPLIT.end;
  return leg;
}

function dropInto(src, target) {
  const p0 = src.from.clone();
  const p1 = new THREE.Vector3(target.x, Math.max(p0.y, target.y), target.z).lerp(p0, 0.35);
  const dur = Math.min(SINK.fallMax, SINK.fall + p0.distanceTo(target) * SINK.fallPerUnit);
  return { p0, p1, p2: target.clone(), dur, spin: new THREE.Vector3(6 + Math.random() * 6, 6 + Math.random() * 6, 0), s0: src.inFlask ? stashScale() : SPLIT.scale, s1: stashScale() };
}

function flyFirst(src, ev) {
  if (!ev) return clock;
  const q = src.q || new THREE.Quaternion();
  if (ev.t === 'fill') {
    const s = slots[ev.slot];
    const spout = spoutOf(s);
    const neck = SPOUTS[Math.min(s.pos, SPOUTS.length - 1)];
    const ix = FLASK.sx * 1.114 - SINK.margin;
    const iz = FLASK.sz * 1.114 - SINK.margin;
    const fromLocal = flask.group.worldToLocal(src.from.clone());
    const lx = THREE.MathUtils.clamp(fromLocal.x + (Math.random() - 0.5) * 1.2, -ix, ix);
    const land = flaskWorld(new THREE.Vector3(lx, stashCell(stash.ids.length).y, (Math.random() * 2 - 1) * iz));
    const fall = dropInto(src, land);
    const rest = land.clone().add(new THREE.Vector3((Math.random() - 0.5) * SINK.slip * 2, 0, (Math.random() - 0.5) * SINK.slip));
    const bounce = { ...hop(land, rest, SINK.bounce, SINK.hop), s0: stashScale(), s1: stashScale() };
    bounce.spin.copy(fall.spin).multiplyScalar(0.4);
    const inside = flaskWorld(new THREE.Vector3(neck.x, FLASK_SHAPE.spout + SINK.y, neck.z));
    const suck = { p0: rest.clone(), p1: inside, p2: spout.clone(), dur: SINK.suck, delay: SINK.pause, ease: true, pow: SINK.pow, spin: new THREE.Vector3(0, 14, 0), s0: stashScale(), s1: stashScale() * 0.85 };
    const out = outToBox(spout, s, OUT_TIME, (SINK.pow * 2 * inside.distanceTo(spout)) / SINK.suck);
    out.spin = suck.spin;
    out.s0 = suck.s1;
    flyVoxel(ev.color, [fall, bounce, suck, out], q);
    return clock + fall.dur + SINK.bounce + SINK.pause + SINK.suck + out.dur;
  }
  if (ev.t === 'stash') {
    stash.incoming.push(ev.id);
    const fall = { ...dropInto(src, stashTarget(ev.id)), track: () => stashTarget(ev.id), jit: new THREE.Vector3() };
    flyVoxel(ev.color, [fall], q);
    return clock + fall.dur;
  }
  if (ev.t === 'lose') {
    const { leg } = intoFlask(src);
    flyVoxel(ev.color, [leg], q);
    return clock + leg.dur;
  }
  return clock;
}

function purgeStash(ids) {
  const top = flaskWorld(MOUTH);
  ids.forEach((id, i) => {
    const color = stash.cubes.get(id)?.color;
    const from = takeStash(id);
    const to = top.clone().add(new THREE.Vector3((Math.random() - 0.5) * 3, 1.6 + Math.random() * 1.4, (Math.random() - 0.5) * 0.6));
    const leg = { ...hop(from, to, 0.5, 1.2), delay: i * 0.008, s0: stashScale(), s1: 0 };
    flyVoxel(color, [leg]);
  });
  if (ids.length) glow(top, { color: 0xffffff, size: 2.4, life: 0.35 });
  pulse(stash, 0.08);
}

function schedule(events, landAt) {
  let t = landAt;
  let landed = 0;
  for (const ev of events) {
    const s = slots[ev.slot];
    if (ev.t !== 'drain') t = Math.max(t, landed);
    switch (ev.t) {
      case 'fill':
        t = at(t, () => {
          render(ev.snap);
          pulse(s);
        });
        break;
      case 'stash':
        insertAt(t, () => landStash(ev.id, ev.color));
        break;
      case 'done':
        t = at(t, () => doneAnim(s)) + BACK.time + 0.05;
        break;
      case 'enter':
        t = at(t, () => enterAnim(s, ev.snap)) + ENTER_TIME;
        break;
      case 'empty':
        t = at(t, () => render(ev.snap));
        break;
      case 'drain':
        t = at(t, () => {
          const from = takeStash(ev.id);
          const spout = spoutOf(s);
          const fall = { ...slide(from, spout, FALL_TIME), s0: stashScale(), s1: stashScale() };
          const out = outToBox(spout, s, DRAIN_TIME, (1.6 * from.distanceTo(spout)) / FALL_TIME);
          out.spin = fall.spin;
          flyVoxel(ev.color, [fall, out]);
        });
        landed = t + FALL_TIME + DRAIN_TIME;
        insertAt(landed, () => {
          render(ev.snap);
          pulse(s);
        });
        t += DRAIN_GAP;
        break;
      case 'purge':
        t = at(t, () => purgeStash(ev.ids)) + 0.35;
        break;
      case 'lose':
        t = at(t, () => {
          render(ev.snap);
          stash.shake = 0.35;
        }) + 0.6;
        t = at(t, () => {
          haptic(HAPTIC.lose);
          showOverlay('Out of space!', 'The flask is full', 'Retry', () => loadLevel(level), { label: `+${levelCfg.stashAd} space`, fn: reviveStash });
        });
        break;
    }
  }
  at(Math.max(t, landed), checkWin);
}

function reviveStash() {
  if (!sorter.lost) return;
  $('overlay').classList.add('hidden');
  haptic(HAPTIC.crate);
  state = 'play';
  const rest = sorter.expand(levelCfg.stashAd);
  expandStash();
  const landAt = flyFirst({ color: rest[0]?.color, from: flaskWorld(MOUTH).add(new THREE.Vector3(0, 0.3, 0)), inFlask: true }, rest[0]);
  if (sorter.lost) state = 'lose';
  schedule(rest, Math.max(landAt, clock + 0.35));
}

function checkWin() {
  if (state !== 'play' || items.length > 0 || timeline.length > 0 || !sorter.isComplete()) return;
  state = 'win';
  haptic(HAPTIC.win);
  setTimeout(() => {
    if (state === 'win') showOverlay('Level Complete!', `Shots: ${shots}`, 'Next', () => loadLevel(level + 1));
  }, 400);
}

function showOverlay(title, text, btn, fn, ad = null) {
  $('ov-title').textContent = title;
  $('ov-text').textContent = text;
  const b = $('ov-btn');
  b.textContent = btn;
  b.onclick = fn;
  const a = $('ov-ad');
  a.classList.toggle('hidden', !ad);
  if (ad) {
    $('ov-ad-text').textContent = ad.label;
    a.onclick = ad.fn;
  }
  $('overlay').classList.remove('hidden');
}

const REVIVE_BALLS = 15;

function reviveBalls() {
  $('overlay').classList.add('hidden');
  ammo += REVIVE_BALLS;
  renderAmmo(true);
  haptic(HAPTIC.crate);
  state = 'play';
}

function shred(item) {
  world.removeBody(item.body);
  looseInst.setMatrixAt(item.lidx, HIDDEN);
  looseInst.instanceMatrix.needsUpdate = true;
  items.splice(items.indexOf(item), 1);
  loose.splice(loose.indexOf(item), 1);
  agitation = Math.max(agitation, 1.5);
  const bq = item.body.quaternion;
  const p = item.body.position;
  const src = { color: item.color, from: new THREE.Vector3(p.x, p.y, p.z), q: new THREE.Quaternion(bq.x, bq.y, bq.z, bq.w), spread: 0 };
  deliver({ ...src, piece: 0 });
}

function deliver(src) {
  if (sorter.lost) return;
  const events = sorter.push(src.color);
  const landAt = flyFirst(src, events[0]);
  if (sorter.lost) state = 'lose';
  schedule(events, landAt);
}

const raycaster = new THREE.Raycaster();
const ndc = new THREE.Vector2();
const aim = { yaw: Math.PI, pitch: IDLE_PITCH, yawT: Math.PI, pitchT: IDLE_PITCH };

function aimAt(target, instant) {
  const p = cannon.userData.pivot.getWorldPosition(new THREE.Vector3());
  const d = target.clone().sub(p);
  aim.yawT = Math.atan2(d.x, d.z);
  aim.pitchT = Math.atan2(d.y, Math.hypot(d.x, d.z)) + 0.12;
  if (instant) {
    aim.yaw = aim.yawT;
    aim.pitch = aim.pitchT;
    applyAim();
  }
}

function applyAim() {
  cannon.userData.yaw.rotation.y = aim.yaw;
  cannon.userData.pivot.rotation.x = -aim.pitch;
}

function muzzle() {
  cannon.updateMatrixWorld(true);
  return cannon.userData.pivot.localToWorld(new THREE.Vector3(0, 0, cannon.userData.muzzleZ));
}

function pickTarget(clientX, clientY) {
  const r = canvas.getBoundingClientRect();
  ndc.set(((clientX - r.left) / r.width) * 2 - 1, -((clientY - r.top) / r.height) * 2 + 1);
  raycaster.setFromCamera(ndc, camera);
  looseInst.boundingSphere = null;
  const hits = raycaster.intersectObjects([fixedInst, looseInst]);
  if (hits.length) return { point: hits[0].point.clone(), hit: true };
  const o = raycaster.ray.origin;
  const d = raycaster.ray.direction;
  const t = (0 - o.z) / (d.z || -1);
  return { point: o.clone().addScaledVector(d, Math.max(t, 2)), hit: false };
}

const ballLocal = new THREE.Vector3();
const ballBox = new THREE.Vector3();

function ballHit(p) {
  ballLocal.copy(p).applyAxisAngle(Y_AXIS, -turnAngle);
  const cx = Math.round((ballLocal.x / VOX_STEP) * 2) / 2;
  const cy = Math.round((ballLocal.y - VOXEL / 2) / VOX_STEP);
  const cz = Math.round((ballLocal.z / VOX_STEP) * 2) / 2;
  let best = null;
  let bestD = Infinity;
  for (let ix = -3; ix <= 3; ix++) {
    for (let iy = -2; iy <= 2; iy++) {
      for (let iz = -3; iz <= 3; iz++) {
        const o = fixedByKey.get(cellKey(cx + ix * 0.5, cy + iy, cz + iz * 0.5));
        if (!o) continue;
        const h = VOXEL / 2;
        ballBox.set(
          Math.max(o.local.x - h, Math.min(ballLocal.x, o.local.x + h)),
          Math.max(o.local.y - h, Math.min(ballLocal.y, o.local.y + h)),
          Math.max(o.local.z - h, Math.min(ballLocal.z, o.local.z + h)),
        );
        const d = ballBox.distanceToSquared(ballLocal);
        if (d < BALL_R * BALL_R && d < bestD) {
          bestD = d;
          best = o;
        }
      }
    }
  }
  if (best) return best;
  const reach = (BALL_R + VOXEL * 0.55) ** 2;
  for (const o of loose) {
    const q = o.body.position;
    if ((q.x - p.x) ** 2 + (q.y - p.y) ** 2 + (q.z - p.z) ** 2 < reach) return o;
  }
  return null;
}

const ballEase = t => 0.3 * t + 0.7 * (1 - (1 - t) * (1 - t));
const ARC = { min: 1.0, step: 0.15, max: 8, clear: BALL_R + 0.25, peakAt: 0.25, nearFlask: 1.2, nearBins: 0.6 };
const FLASK_HALF = { x: FLASK.sx * 1.06 * FLASK.k + 0.1, z: FLASK.sz * 1.06 * FLASK.k + 0.1 };
const arcTmp = new THREE.Vector3();

function obstacleTop(x, z) {
  let top = -Infinity;
  if (Math.abs(z - FLASK.z) < FLASK_HALF.z && Math.abs(x - FLASK.x) < FLASK_HALF.x) top = FLASK_TOP;
  if (Math.abs(z - BOX.z) < BOX.d / 2 + 0.2 || Math.abs(z - BACK.z) < BOX.d / 2 + 0.2) top = Math.max(top, BELT_TOP + BOX.h);
  return top;
}

function screenTop(x, y, z) {
  return arcTmp.set(x, y, z).project(camera).y;
}

function coversRow(q, bins) {
  const sy = arcTmp.copy(q).project(camera).y;
  const r = arcTmp.copy(q).setY(q.y + BALL_R).project(camera).y - sy;
  const low = sy - r;
  if (q.z < FLASK.z + FLASK_HALF.z + ARC.nearFlask && Math.abs(q.x - FLASK.x) < FLASK_HALF.x && low < screenTop(q.x, FLASK_TOP, FLASK.z - FLASK_HALF.z)) return true;
  if (bins && q.z < BOX.z + BOX.d / 2 + ARC.nearBins) {
    if (low < screenTop(q.x, BELT_TOP + BOX.h, BOX.z - BOX.d / 2)) return true;
  }
  return false;
}

function arcControl(p0, p2) {
  const base = p0.clone().lerp(p2, ARC.peakAt);
  const b = { p0, p1: base.clone(), p2 };
  const q = new THREE.Vector3();
  const fits = bins => {
    for (let lift = ARC.min; lift <= ARC.max; lift += ARC.step) {
      b.p1.y = base.y + lift;
      let ok = true;
      for (let i = 1; i < 40 && ok; i++) {
        bez(b, i / 40, q);
        if (q.y - ARC.clear < obstacleTop(q.x, q.z) || coversRow(q, bins)) ok = false;
      }
      if (ok) return true;
    }
    return false;
  };
  if (!fits(true) && !fits(false)) b.p1.y = base.y + ARC.min;
  return b.p1;
}
const bez = (b, u, out) => {
  const a = 1 - u;
  return out.set(0, 0, 0).addScaledVector(b.p0, a * a).addScaledVector(b.p1, 2 * a * u).addScaledVector(b.p2, u * u);
};

let pendingShots = [];

function fire(target) {
  if (state !== 'play') return;
  const now = performance.now();
  if (now - lastShot < 260) return;
  if (ammo <= 0) {
    shakeSign();
    return;
  }
  lastShot = now;
  ammo--;
  renderAmmo(true);
  setTutor(false);
  haptic(HAPTIC.tap);
  aimAt(target, true);
  const h = THREE.MathUtils.clamp((target.y - AIM_PITCH.low) / (TOWER_TOP.y - AIM_PITCH.low), 0, 1);
  aim.pitch = aim.pitchT = IDLE_PITCH + h * AIM_PITCH.range;
  applyAim();
  cannon.userData.recoilT = 0;
  pendingShots.push({ at: clock + RECOIL.wind, target: target.clone() });
}

function updatePendingShots() {
  for (const s of [...pendingShots]) {
    if (clock < s.at) continue;
    pendingShots.splice(pendingShots.indexOf(s), 1);
    if (state === 'play') launchBall(s.target);
  }
}

function launchBall(target) {
  const p0 = muzzle();
  const dist = p0.distanceTo(target);
  const p1 = arcControl(p0, target);
  const mesh = new THREE.Group();
  const core = new THREE.Mesh(ballGeo, ballMat);
  core.castShadow = true;
  mesh.add(core);
  mesh.position.copy(p0);
  scene.add(mesh);
  mesh.scale.setScalar(1 + BALL_POP.scale);
  balls.push({ mesh, core, p0, p1, p2: target.clone(), dur: 0.17 + dist * 0.007, t: 0, v: null, age: 0, life: 0, trail: 0, prev: p0.clone() });
  cannon.userData.kick = 1;
  shots++;
  muzzleBlast(p0, p1.clone().sub(p0).normalize());
}

function updateBalls(dt) {
  const p = new THREE.Vector3();
  for (const b of [...balls]) {
    const steps = Math.max(1, Math.ceil(dt / 0.006));
    let hit = null;
    for (let i = 0; i < steps && !hit; i++) {
      const h = dt / steps;
      b.life += h;
      if ((b.trail += h) >= TRAIL.every) {
        b.trail = 0;
        glow(b.mesh.position, { color: 0xffffff, size: TRAIL.size * b.mesh.scale.x, life: TRAIL.life, additive: false, opacity: TRAIL.opacity });
      }
      if (!b.v) {
        b.t = Math.min(1, b.t + h / b.dur);
        bez(b, ballEase(b.t), p);
        if (b.t >= 1) {
          const q = bez(b, ballEase(0.98), new THREE.Vector3());
          b.v = p.clone().sub(q).multiplyScalar(1 / (b.dur * 0.02));
        }
      } else {
        b.v.y += GRAVITY * h;
        p.copy(b.mesh.position).addScaledVector(b.v, h);
        b.age += h;
      }
      b.mesh.position.copy(p);
      hit = ballHit(p);
    }
    const pop = Math.max(0, 1 - b.life / BALL_POP.time);
    b.mesh.scale.setScalar(1 + BALL_POP.scale * pop * pop);
    const vel = b.mesh.position.clone().sub(b.prev);
    b.prev.copy(b.mesh.position);
    const sp = vel.length() / Math.max(dt, 1e-4);
    if (sp > 0.5) {
      b.core.lookAt(b.mesh.position.clone().add(vel));
      b.core.scale.set(1, 1, 1 + Math.min(0.2, sp * 0.008));
    }
    if (hit) {
      explode(posOf(hit));
      agitation = 3;
      scene.remove(b.mesh);
      balls.splice(balls.indexOf(b), 1);
      continue;
    }
    if (b.age > 1.2 || b.mesh.position.y < G) {
      scene.remove(b.mesh);
      balls.splice(balls.indexOf(b), 1);
    }
  }
}


canvas.addEventListener('pointerdown', e => {
  if (state !== 'play') return;
  fire(pickTarget(e.clientX, e.clientY).point);
});
addEventListener('keydown', e => {
  if (e.key === 'r') loadLevel(level);
  if (e.key === 'n') loadLevel(level + 1);
  if (e.key === 'p') loadLevel(level - 1);
});

const CAM_LOOK = new THREE.Vector3(0, -0.4, 2.0);
const CAM_DIR = new THREE.Vector3(0, 0.3, 1).normalize();
const CAM_DIST = 19;
const TOWER_TOP = new THREE.Vector3(0, Math.max(4.4, ...LEVELS.map(l => (Math.max(...l.figure.map(v => v.y)) + 1) * (l.voxel + 0.003) + 0.3)), 0);
function resize() {
  const w = app.clientWidth;
  const h = app.clientHeight;
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  camera.position.copy(CAM_LOOK).addScaledVector(CAM_DIR, CAM_DIST);
  camera.lookAt(CAM_LOOK);
  camera.clearViewOffset();
  camera.updateMatrixWorld();
  const edge = new THREE.Vector3(FRAME_HALF, BELT_TOP + BOX.h, BOX.z + BOX.d / 2);
  let fov = 28;
  for (let i = 0; i < 60; i++) {
    camera.fov = fov;
    camera.updateProjectionMatrix();
    if (edge.clone().project(camera).x < 0.97) break;
    fov *= 1.025;
  }
  const sy = p => ((1 - p.clone().project(camera).y) / 2) * h;
  const rowBottom = new THREE.Vector3(0, G - ROW_DROP, BOX.z + BOX.d / 2);
  const topY = Math.max(h * 0.06, 24);
  const bottomY = h - CANNON_FIT.rowGap * w;
  for (let i = 0; i < 60 && sy(rowBottom) - sy(TOWER_TOP) > bottomY - topY; i++) {
    fov *= 1.02;
    camera.fov = fov;
    camera.updateProjectionMatrix();
  }
  camera.setViewOffset(w, h, 0, sy(rowBottom) - bottomY, w, h);
  camera.updateProjectionMatrix();
  placeCannon(w, h);
}

function placeCannon(w, h) {
  const D = CANNON_DIMS;
  const { yaw, pivot } = cannon.userData;
  yaw.rotation.y = Math.PI;
  pivot.rotation.x = -IDLE_PITCH;
  pivot.position.z = 0;
  const right = new THREE.Vector3().setFromMatrixColumn(camera.matrixWorld, 0);
  const px = v => {
    const p = v.clone().project(camera);
    return { x: ((p.x + 1) / 2) * w, y: ((1 - p.y) / 2) * h };
  };
  const measure = (z, s) => {
    cannon.position.set(0, G, z);
    cannon.scale.setScalar(s);
    cannon.updateMatrixWorld(true);
    const c = pivot.getWorldPosition(new THREE.Vector3());
    const r = D.domeR * s;
    const dw = px(c.clone().addScaledVector(right, r)).x - px(c.clone().addScaledVector(right, -r)).x;
    const ring = pivot.localToWorld(new THREE.Vector3(0, D.ringR, D.ringZ));
    return { dw, ringFromBottom: h - px(ring).y };
  };
  const fitScale = z => {
    let s = 1;
    for (let i = 0; i < 6; i++) s *= (CANNON_FIT.domeW * w) / measure(z, s).dw;
    return s;
  };
  let lo = BOX.z + 0.5;
  let hi = camera.position.z - 2;
  for (let i = 0; i < 28; i++) {
    const mid = (lo + hi) / 2;
    if (measure(mid, fitScale(mid)).ringFromBottom > CANNON_FIT.ringTop * w) lo = mid;
    else hi = mid;
  }
  const z = (lo + hi) / 2;
  measure(z, fitScale(z));
  const placeSign = sz => {
    const x0 = px(new THREE.Vector3(0, G, sz)).x;
    const x1 = px(new THREE.Vector3(1, G, sz)).x;
    const scale = (SIGN_FIT.width * w) / ((x1 - x0) * SIGN.w);
    const x = (SIGN_FIT.x * w - x0) / (x1 - x0);
    sign.group.position.set(x, G, sz);
    sign.group.rotation.order = 'YXZ';
    sign.group.rotation.x = SIGN_FIT.tilt;
    sign.group.rotation.y = SIGN_FIT.turn;
    sign.baseScale = scale;
    return px(new THREE.Vector3(x, G + SIGN.boardY * scale, sz)).y;
  };
  let near = z;
  let far = BOX.z + BOX.d;
  for (let i = 0; i < 24; i++) {
    const mid = (near + far) / 2;
    if (placeSign(mid) > h - SIGN_FIT.boardUp * w) near = mid;
    else far = mid;
  }
  placeSign((near + far) / 2);
  yaw.rotation.y = aim.yaw;
  pivot.rotation.x = -aim.pitch;
}
new ResizeObserver(resize).observe(app);
resize();

const tmpV = new THREE.Vector3();
function placeOverlays(dt) {
  placeTutor();
  sign.group.scale.setScalar((sign.baseScale || 1) * sign.pulse);
  sign.group.rotation.z = sign.wobble;
  for (const v of previews) {
    v.box.group.visible = v.visible;
    v.box.group.position.set(v.x, BELT_TOP + (BOX.h * PREVIEW.scale) / 2, BOX.z);
  }
  for (const s of slots) {
    const g = s.box.group;
    g.visible = s.visible && s.scale > 0.02;
    g.position.set(s.x + s.offX, BELT_TOP + (BOX.h * s.scale) / 2 + s.offY, BOX.z);
    g.scale.setScalar(Math.max(0.001, s.scale));
    s.fill += (s.fillTarget - s.fill) * Math.min(1, dt * 9);
    const pile = s.box.pile;
    pile.visible = s.fill > 0.02;
    pile.position.y = -BOX.h / 2 - 0.3 + s.fill * (BOX.h - 0.12);
  }
  drawStash(dt);
}

let last = performance.now();
let timeScale = 1;
let manualClock = false;
function frame(t) {
  let dt = Math.max(0, Math.min(0.05, (t - last) / 1000)) * timeScale;
  last = t;
  clock += dt;
  runTimeline();

  if (state === 'play') turnTarget += dt * TURN_SPEED * turnMult;
  const dTurn = (turnTarget - turnAngle) * Math.min(1, dt * 14);
  if (Math.abs(dTurn) > 1e-5) {
    setTurn(turnAngle + dTurn);
  }

  if (agitation > 0) {
    agitation -= dt;
    for (const o of loose) if (o.body.sleepState === CANNON.Body.SLEEPING && o.body.position.y < -0.3) o.body.wakeUp();
  }
  const frozen = state === 'lose';
  if (!frozen) world.step(1 / 60, dt, 3);

  for (const o of loose) {
    syncItem(o);
    if (o.ghost > 0 && (o.ghost -= dt) <= 0) o.body.collisionFilterMask = GROUP_FIXED;
    if (!(o.ghost > 0)) o.body.applyForce(EXTRA_FALL);
    const p = o.body.position;
    const r = Math.hypot(p.x, p.z);
    const resting = Math.abs(o.body.velocity.y) < 0.6 && (p.y < VOXEL * 1.5 || o.body.velocity.length() < 0.6);
    if (!(o.ghost > 0) && p.y >= -0.45 && r <= PLATFORM_R + 0.15 && resting) {
      if (o.body.sleepState === CANNON.Body.SLEEPING) o.body.wakeUp();
      const a = r > 0.05 ? Math.atan2(p.z, p.x) : (o.slideA ??= Math.random() * Math.PI * 2);
      o.body.applyForce(new CANNON.Vec3(Math.cos(a) * 20, 0, Math.sin(a) * 20));
      const v = o.body.velocity;
      const vh = Math.hypot(v.x, v.z);
      if (vh > 1.6) {
        v.x *= 1.6 / vh;
        v.z *= 1.6 / vh;
      }
    }
    const slow = o.body.velocity.length() < REST_DROP.speed;
    o.rest = !frozen && !(o.ghost > 0) && slow && p.y > SHRED_Y ? (o.rest || 0) + dt : 0;
    if (o.rest > REST_DROP.time && o.body.collisionFilterMask !== 0) {
      o.body.collisionFilterMask = 0;
      o.body.wakeUp();
      o.body.velocity.y = Math.min(o.body.velocity.y, -1);
    }
    if (p.y < -0.45 || (r > PLATFORM_R + 0.15 && p.y < 1.0)) {
      if (o.body.sleepState === CANNON.Body.SLEEPING) o.body.wakeUp();
      if (p.y > -0.6 && r > PLATFORM_R - 0.3 && r < PLATFORM_R + 0.5) o.body.applyForce(new CANNON.Vec3((p.x / r) * 5, -6, (p.z / r) * 5));
      o.stuck = o.body.velocity.length() < 0.5 ? (o.stuck || 0) + dt : 0;
    }
  }
  if (!frozen) {
    for (const o of [...loose]) {
      if (state === 'lose') break;
      const q = o.body.position;
      if (o.stuck > 1 || q.y < SHRED_Y || Math.hypot(q.x, q.z) > PLATFORM_R + SHRED_OUT) shred(o);
    }
  }
  checkOutOfBalls();

  updatePendingShots();
  updateBalls(dt);
  updateWaves(dt);

  updateGlows(dt);
  for (const p of [...particles]) {
    p.life -= dt;
    p.v.y += GRAVITY * dt * (p.puff ? 0.2 : 1);
    p.mesh.position.addScaledVector(p.v, dt);
    p.mesh.rotation.x += dt * 8;
    p.mesh.rotation.y += dt * 6;
    p.mesh.scale.setScalar(Math.max(0.01, (p.s0 ?? 1) * (p.trail ? p.life * 5 : p.puff ? p.life * 4 : Math.min(1, p.life * 2.5))));
    if (p.life <= 0 || p.mesh.position.y < G) {
      scene.remove(p.mesh);
      particles.splice(particles.indexOf(p), 1);
    }
  }
  drawSwarm(crumbSwarm, particles.map(p => p.mesh));

  for (const f of [...flyers]) {
    f.t += dt;
    const u = (f.t - f.delay) / f.dur;
    if (u < 0) continue;
    f.mesh.visible = true;
    const k = f.ease ? Math.min(1, u) ** (f.pow ?? 1.6) : Math.min(1, u);
    const a = 1 - k;
    f.mesh.position.set(0, 0, 0)
      .addScaledVector(f.p0, a * a)
      .addScaledVector(f.p1, 2 * a * k)
      .addScaledVector(f.p2, k * k);
    if (f.track) f.p2.copy(f.track()).add(f.jit);
    if (f.s0 != null) f.mesh.scale.setScalar(f.s0 + ((f.s1 ?? 0.75) - f.s0) * k);
    f.mesh.rotation.x += f.spin.x * dt;
    f.mesh.rotation.y += f.spin.y * dt;
    if (u >= 1) {
      flyers.splice(flyers.indexOf(f), 1);
      if (f.next) {
        f.next.t = Math.max(0, f.t - f.delay - f.dur);
        flyers.push(f.next);
      }
      else flyObjs.delete(f.mesh);
    }
  }

  drawSwarm(flySwarm, flyObjs);

  for (const tw of [...tweens]) {
    tw.t += dt;
    const u = Math.min(1, tw.t / tw.dur);
    tw.fn(u);
    if (u >= 1) {
      tweens.splice(tweens.indexOf(tw), 1);
      tw.done?.();
    }
  }

  if (beltRun > 0 && conveyor) {
    beltRun -= dt;
    conveyor.tex.offset.x -= dt * 2.2;
  }
  if (backRun > 0 && backConveyor) {
    backRun -= dt;
    backConveyor.tex.offset.x -= dt * BACK.speed * 0.5;
  }

  if (!cannon.userData.kick) {
    if (performance.now() - lastShot > 1200) {
      aim.yawT = Math.PI;
      aim.pitchT = IDLE_PITCH;
    }
  }
  const dYaw = Math.atan2(Math.sin(aim.yawT - aim.yaw), Math.cos(aim.yawT - aim.yaw));
  aim.yaw += dYaw * Math.min(1, dt * 6);
  aim.pitch += (aim.pitchT - aim.pitch) * Math.min(1, dt * 6);
  applyAim();
  const kick = cannon.userData.kick || 0;
  cannon.userData.kick = Math.max(0, kick - dt * 5);
  if (cannon.userData.recoilT != null) {
    const t = (cannon.userData.recoilT += dt);
    const pose = recoilPose(t);
    const barrel = cannon.userData.barrel;
    barrel.position.z = pose.z;
    barrel.scale.set(1 + pose.sq * 0.8, 1 + pose.sq * 0.8, 1 - pose.sq);
    if (t > RECOIL_TOTAL) cannon.userData.recoilT = null;
  }

  placeOverlays(dt);
  updateFigureShake(dt);
  renderer.render(scene, camera);
  if (!manualClock) requestAnimationFrame(frame);
}

function toScreen(p) {
  const v = new THREE.Vector3(p.x, p.y, p.z).project(camera);
  const r = canvas.getBoundingClientRect();
  return { x: r.left + ((v.x + 1) / 2) * r.width, y: r.top + ((1 - v.y) / 2) * r.height };
}
window.smashGrind = {
  targets: () => items.map(o => ({ ...toScreen(posOf(o)), color: o.color })),
  state: () => state,
  clock: () => clock,
  load: n => loadLevel(n),
  programs: () => renderer.info.programs.map(pr => pr.id + '|' + pr.name + '|' + pr.cacheKey),
  sceneStats: () => { const out = {}; scene.traverseVisible(o => { if (!o.isMesh && !o.isSprite) return; const k = (o.isInstancedMesh ? 'inst:' : o.isSprite ? 'sprite:' : 'mesh:') + (o.geometry?.index ? o.geometry.index.count / 3 : (o.geometry?.attributes.position.count || 0) / 3 | 0); out[k] = (out[k] || 0) + 1; }); return out; },
  cannonTone: t => setCannonTone(t),
  ammo: n => {
    if (n != null) {
      ammo = n;
      renderAmmo(false);
    }
    return ammo;
  },
  snap: () => snapNow,
  stash: () => ({ shown: stash.ids.length, incoming: stash.incoming.length, cap: stash.cap, size: +stash.size.toFixed(3), cells: stash.cells.length, logic: sorter.snap().stash.length, lost: sorter.lost }),
  slots: () => slots,
  slowmo: k => (timeScale = k),
  manual: () => {
    manualClock = true;
  },
  step: ms => frame(last + ms),
  perf: () => ({ programs: renderer.info.programs?.length ?? 0, calls: renderer.info.render.calls, tris: renderer.info.render.triangles, flyers: flyers.length, particles: particles.length, glows: glows.length, loose: loose.length, timeline: timeline.length, tweens: tweens.length }),
  balls: () => balls.map(b => ({ s: toScreen(b.mesh.position), p: b.mesh.position.toArray().map(v => +v.toFixed(2)) })),
  blastFront: () => {
    const o = items.filter(i => i.fixed && Math.abs(posOf(i).y - 1.9) < 0.3).sort((p, q) => posOf(q).z - posOf(p).z)[0];
    if (o) explode(posOf(o));
  },
  items: () => items.map(o => ({ p: posOf(o).toArray().map(v => +v.toFixed(2)), v: o.body ? +o.body.velocity.length().toFixed(2) : 0, sleep: o.body ? o.body.sleepState : -1, stuck: +(o.stuck || 0).toFixed(2), fixed: o.fixed })),
};

loadLevel(Number(new URLSearchParams(location.search).get("level")) || 0);
{
  const warm = new THREE.Group();
  const ball = new THREE.Mesh(ballGeo, ballMat);
  ball.castShadow = true;
  warm.add(ball);
  warm.position.set(0, 1, 2);
  scene.add(warm);
  glow(TOWER_TOP, { color: 0xffffff, size: 0.01, life: 0.01 });
  glow(TOWER_TOP, { color: 0xffffff, size: 0.01, life: 0.01, additive: false });
  const warmInst = [crumbSwarm, flySwarm, looseInst];
  for (const m of warmInst) {
    m.count = 1;
    m.setMatrixAt(0, HIDDEN);
    m.setColorAt(0, swarmColor.set(0xffffff));
  }
  renderer.render(scene, camera);
  renderer.render(scene, camera);
  for (const m of warmInst) m.count = 0;
  scene.remove(warm);
}
document.fonts.load('900 72px Nunito').then(() => snapNow && render(snapNow));
pruneShadows();
requestAnimationFrame(frame);
