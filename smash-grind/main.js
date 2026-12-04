import * as THREE from 'three';
import * as CANNON from 'cannon-es';
import { mergeGeometries } from './vendor/utils/BufferGeometryUtils.js';
import { createSorter, planBoxes } from './logic.js';
import { easyBlock, cylinder4, rocketTall } from './figures.js';
import {
  PALETTE, CSS, std, makeEnvMap, loadModels,
  buildConveyor, buildDispenser, DISPENSER_DOOR,
  buildCannon, CANNON_DIMS, buildSortBox, boxMaterials, trayMaterials, crateSVG, binSVG,
  buildSign, drawSignNumber, SIGN, setCannonTone,
} from './art.js';

const LEVELS = [
  { figure: easyBlock(), voxel: 0.65, ammo: 35, slots: 3, capacity: 50, trayCrates: 4, adCrates: 1, perCrate: 50 },
  { figure: cylinder4(), voxel: 0.75, ammo: 65, slots: 3, capacity: 50, trayCrates: 4, adCrates: 1, perCrate: 50 },
  { figure: rocketTall(), voxel: 0.5, ammo: 140, slots: 3, capacity: 50, trayCrates: 4, adCrates: 1, perCrate: 50 },
];
const G = -2.7;
const PLATFORM_R = 3.0;
let VOXEL = 0.5;
let BLAST_R = 2 * (VOXEL + 0.003) + 0.01;
const SMALL_ISLAND = 6;
const GROUP_FIXED = 2;
const GROUP_LOOSE = 4;
const GHOST_TIME = 0.2;
const REST_DROP = { speed: 0.6, time: 0.3 };
const MAX_SIDE_KICK = 0.9;
const EXTRA_FALL = new CANNON.Vec3(0, -0.5 * 9, 0);
const SHRED_Y = -0.9;
const GRAVITY = -14;
const BALL_R = 0.32;
let VOX_STEP = VOXEL + 0.003;
const TURN_SPEED = 0.35;
const TURN_MULTS = [1, 2, 3];
const BELT_TOP = G + 0.75;
const BOX = { w: 1.73, h: 1.17, d: 1.4, z: 5.2, gap: 0.26 };
const ROW_EDGE = 0.94;
const ROW_FLIP = -1;
const TRAY = { w: 1.43, h: 1.31, d: 1.43, gap: 0.32, z: 7.7, drop: 0.35 };
const TRAY_Y = G - TRAY.drop;
const FRAME_HALF = 3.7;
const CANNON_FIT = { domeW: 0.288, ringTop: 0.305, trayGap: 0.312 };
const IDLE_PITCH = 0.05;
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
const counterEl = $('counter') || app.appendChild(Object.assign(document.createElement('div'), { id: 'counter', innerHTML: '<div class="ico"></div><div class="cnt"></div>' }));
counterEl.querySelector('.ico').innerHTML = binSVG(100);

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
const trayMats = trayMaterials(-TRAY.h / 2, TRAY.h / 2 + 0.07);
const CRATE_PAINT = { empty: 0xf7f7f4, emptyTrim: 0xd6d9df, wallK: 1.08, trimK: 0.82, time: 0.35, pop: 0.12 };
const crateTarget = color => ({
  wall: color == null ? new THREE.Color(CRATE_PAINT.empty) : new THREE.Color(PALETTE[color]).multiplyScalar(CRATE_PAINT.wallK),
  trim: color == null ? new THREE.Color(CRATE_PAINT.emptyTrim) : new THREE.Color(PALETTE[color]).multiplyScalar(CRATE_PAINT.trimK),
});

function crateSkin(t) {
  t.skin ??= { wall: std(CRATE_PAINT.empty, { roughness: 0.55 }), trim: std(CRATE_PAINT.emptyTrim, { roughness: 0.5 }) };
  t.box.walls.forEach(w => (w.material = t.skin.wall));
  t.box.trims.forEach(x => (x.material = t.skin.trim));
}

function paintCrate(t, color) {
  if (t.paintColor === color) return;
  const first = t.paintColor === undefined;
  t.paintColor = color;
  const to = crateTarget(color);
  if (first) {
    t.skin.wall.color.copy(to.wall);
    t.skin.trim.color.copy(to.trim);
    return;
  }
  const from = { wall: t.skin.wall.color.clone(), trim: t.skin.trim.color.clone() };
  t.paintKey ??= {};
  tween(CRATE_PAINT.time, u => {
    const k = easeOut(u);
    t.skin.wall.color.copy(from.wall).lerp(to.wall, k);
    t.skin.trim.color.copy(from.trim).lerp(to.trim, k);
  }, () => {
    t.skin.wall.color.copy(to.wall);
    t.skin.trim.color.copy(to.trim);
  }, t.paintKey);
  if (color != null) pulse(t, CRATE_PAINT.pop);
}
let conveyor = null;
const { group: dispenser, dims: DISPENSER } = buildDispenser({ k: Math.max(BOX.h / DISPENSER_DOOR.h, BOX.d / DISPENSER_DOOR.d), doorY: BELT_TOP });
dispenser.position.z = BOX.z;
dispenser.scale.x = ROW_FLIP;
scene.add(dispenser);


const boxMats = PALETTE.map(c => boxMaterials(c));
const trayPileMat = std(0xffffff, { roughness: 0.45 });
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
let hitStop = 0;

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
  hitStop = 0.07;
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
const SIGN_FIT = { x: 0.15, width: 0.11, boardUp: 0.27 };
const sign = buildSign();
sign.pulse = 1;
sign.wobble = 0;
const signKey = {};
scene.add(sign.group);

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
let tray = [];
let openCrates = 0;
let trayShake = 0;
let beltRun = 0;
let snapNow = null;
let slotXs = [];
const boxesDone = { n: 0, total: 0 };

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
const OCTANTS = [[-1, -1, -1], [1, -1, 1], [-1, 1, 1], [1, 1, -1], [1, -1, -1], [-1, -1, 1], [-1, 1, -1], [1, 1, 1]];

const MAX_VOX = 1000;
const Y_AXIS = new THREE.Vector3(0, 1, 0);
const voxMat = std(0xffffff, { roughness: 0.42 });
const towerGroup = new THREE.Group();
scene.add(towerGroup);
const HIDDEN = new THREE.Matrix4().compose(new THREE.Vector3(0, -1000, 0), new THREE.Quaternion(), new THREE.Vector3(1e-3, 1e-3, 1e-3));
const makeInst = (parent, cap = MAX_VOX, geo = voxelGeo) => {
  const m = new THREE.InstancedMesh(geo, voxMat, cap);
  m.castShadow = m.receiveShadow = true;
  m.frustumCulled = false;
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
  const grounded = [];
  for (const [k, o] of fixed) if (o.cell.y === 0 && !seen.has(k)) flood(k, grounded);
  for (const k of fixed.keys()) {
    if (seen.has(k)) continue;
    const island = [];
    flood(k, island);
    if (island.length <= SMALL_ISLAND) island.forEach(o => {
      loosen(o);
      fixed.delete(cellKey(o.cell.x, o.cell.y, o.cell.z));
    });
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
  const step = BOX.w + BOX.gap;
  const total = n * step - BOX.gap + 0.35 + DISPENSER.w;
  const x0 = -total / 2 + BOX.w / 2;
  const xs = Array.from({ length: n }, (_, i) => x0 + i * step);
  const panelX = xs[n - 1] + BOX.w / 2 + 0.35 + DISPENSER.w / 2;
  return { xs, panelX };
}

const PLAQUE = { w: 300, h: 144, y: -0.05, lift: 0.075 };
const plaqueRay = new THREE.Raycaster();

function makePlaque(box, w, d) {
  const cv = document.createElement('canvas');
  cv.width = PLAQUE.w;
  cv.height = PLAQUE.h;
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = renderer.capabilities.getMaxAnisotropy();
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, (w * PLAQUE.h) / PLAQUE.w), new THREE.MeshBasicMaterial({ map: tex, transparent: true, toneMapped: false }));
  mesh.userData.plaque = true;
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

function drawPlaque(pl, count, cap, segs, bar = true) {
  const key = `${count}/${cap}|${bar ? segs.map(q => q.c + q.w.toFixed(3)).join(',') : '-'}|${document.fonts.check('900 72px Nunito')}`;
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
  g.fillText(`${count}/${cap}`, PLAQUE.w / 2, 53);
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

function drawAdPlaque(pl) {
  if (pl.key === 'ad') return;
  pl.key = 'ad';
  const g = pl.cv.getContext('2d');
  g.clearRect(0, 0, PLAQUE.w, PLAQUE.h);
  const pw = 200;
  const x0 = (PLAQUE.w - pw) / 2;
  roundRect(g, x0, 14, pw, 100, 30);
  g.fillStyle = 'rgba(0,0,0,0.25)';
  g.fill();
  roundRect(g, x0 + 2, 8, pw - 4, 98, 28);
  const grad = g.createLinearGradient(0, 8, 0, 106);
  grad.addColorStop(0, '#8ff06a');
  grad.addColorStop(1, '#3faa2a');
  g.fillStyle = grad;
  g.fill();
  g.lineWidth = 5;
  g.strokeStyle = '#2b7a1c';
  g.stroke();
  g.beginPath();
  g.arc(x0 + 58, 57, 30, 0, Math.PI * 2);
  g.fillStyle = '#ffffff';
  g.fill();
  g.beginPath();
  g.moveTo(x0 + 49, 41);
  g.lineTo(x0 + 75, 57);
  g.lineTo(x0 + 49, 73);
  g.closePath();
  g.fillStyle = '#3faa2a';
  g.fill();
  g.font = '900 54px Nunito, "Arial Rounded MT Bold", sans-serif';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillStyle = '#ffffff';
  g.lineWidth = 6;
  g.strokeStyle = '#2b7a1c';
  g.strokeText('AD', x0 + 138, 60);
  g.fillText('AD', x0 + 138, 60);
  pl.tex.needsUpdate = true;
}

function lockCrate(t) {
  t.box.walls.forEach(w => (w.material = trayMats.locked));
  t.box.trims.forEach(m => (m.material = trayMats.lockedTrim));
  t.box.pile.visible = false;
  drawAdPlaque(t.plaque);
}

function unlockCrate(t) {
  haptic(HAPTIC.crate);
  t.locked = false;
  crateSkin(t);
  t.paintColor = undefined;
  paintCrate(t, null);
  t.plaque.key = '';
  openCrates++;
  sorter.setCrates(openCrates);
  render(snapNow);
  pulse(t, 0.18);
}

function lockedCrateAt(x, y) {
  const r = canvas.getBoundingClientRect();
  ndc.set(((x - r.left) / r.width) * 2 - 1, -((y - r.top) / r.height) * 2 + 1);
  raycaster.setFromCamera(ndc, camera);
  const locked = tray.filter(t => t.locked);
  const hit = raycaster.intersectObjects(locked.map(t => t.box.group), true)[0];
  if (!hit) return null;
  return locked.find(t => { let o = hit.object; while (o && o !== t.box.group) o = o.parent; return !!o; });
}

const QUEUE = { w: 340, h: 204, lift: 0.015, inset: 0.9, scale: 1 };
const crateIcons = new Map();
let queuePanel = null;

function crateIcon(color) {
  if (!crateIcons.has(color)) {
    const img = new Image();
    img.onload = () => snapNow && drawQueue(snapNow.queue, true);
    img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(crateSVG(color, 100).replace('<svg ', '<svg xmlns="http://www.w3.org/2000/svg" '))}`;
    crateIcons.set(color, img);
  }
  return crateIcons.get(color);
}

function makeQueuePanel() {
  const cv = document.createElement('canvas');
  cv.width = QUEUE.w;
  cv.height = QUEUE.h;
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = renderer.capabilities.getMaxAnisotropy();
  const w = DISPENSER.plateHalf * 2;
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, w * DISPENSER.plateAspect), new THREE.MeshBasicMaterial({ map: tex, transparent: true, toneMapped: false }));
  mesh.position.set(DISPENSER.plateX, DISPENSER.plateY, DISPENSER.front + QUEUE.lift);
  mesh.scale.set(ROW_FLIP * QUEUE.scale, QUEUE.scale, 1);
  dispenser.add(mesh);
  return { mesh, cv, tex, key: '' };
}

function drawQueue(queue, force = false) {
  queuePanel ??= makeQueuePanel();
  const next = queue.slice(0, 2);
  const key = `${next.join(',')}|${queue.length > 0}`;
  if (!force && key === queuePanel.key) return;
  queuePanel.key = key;
  const g = queuePanel.cv.getContext('2d');
  const W = QUEUE.w;
  const H = QUEUE.h;
  g.clearRect(0, 0, W, H);
  g.save();
  g.translate(W / 2, H / 2);
  g.scale(QUEUE.inset, QUEUE.inset);
  g.translate(-W / 2, -H / 2);
  g.globalAlpha = queue.length ? 1 : 0.55;
  const cell = 140;
  const gap = 20;
  const total = next.length * cell + Math.max(0, next.length - 1) * gap;
  let x = (W - total) / 2;
  const y = (H - cell) / 2;
  const order = ROW_FLIP < 0 ? [...next].reverse() : next;
  for (const c of order) {
    roundRect(g, x, y, cell, cell, 24);
    g.fillStyle = '#ffffff';
    g.fill();
    g.lineWidth = 6;
    g.strokeStyle = '#a7afbb';
    g.stroke();
    const img = crateIcon(CSS[c]);
    if (img.complete && img.naturalWidth) g.drawImage(img, x + 14, y + 14, cell - 28, cell - 28);
    x += cell + gap;
  }
  g.restore();
  queuePanel.tex.needsUpdate = true;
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

function buildSlots(n) {
  for (const s of slots) scene.remove(s.box.group);
  slots = [];
  const layout = slotLayout(n);
  const xs = layout.xs.map(x => x * ROW_FLIP);
  const panelX = layout.panelX * ROW_FLIP;
  slotXs = xs;
  queueLayout = { x: panelX, w: DISPENSER.w };
  dispenser.position.x = panelX;
  if (conveyor) scene.remove(conveyor.group);
  conveyor = buildConveyor({ x0: layout.xs[0] - BOX.w / 2 - 0.45, x1: layout.panelX - DISPENSER.w / 2 + 0.5, z: BOX.z, top: BELT_TOP, depth: BOX.d + 0.2, ground: G });
  conveyor.group.scale.x = ROW_FLIP;
  scene.add(conveyor.group);
  xs.forEach((x, pos) => {
    const box = buildSortBox(BOX.w, BOX.h, BOX.d, 'color-bin');
    const plaque = makePlaque(box, BOX.w, BOX.d);
    box.group.position.set(x, BELT_TOP + BOX.h / 2, BOX.z);
    scene.add(box.group);
    slots.push({ box, plaque, x, pos, pulseKey: {}, slideKey: {}, color: -1, fill: 0, fillTarget: 0, count: 0, offX: 0, offY: 0, scale: 1, visible: false });
  });
}

function buildTray(n, open) {
  openCrates = open;
  for (const t of tray) {
    scene.remove(t.box.group);
  }
  tray = [];
  const step = TRAY.w + TRAY.gap;
  for (let i = 0; i < n; i++) {
    const box = buildSortBox(TRAY.w, TRAY.h, TRAY.d, 'crate-empty');
    box.pile.visible = false;
    box.pile.material = trayPileMat;
    const plaque = makePlaque(box, TRAY.w, TRAY.d);
    const x = (i - (n - 1) / 2) * step;
    box.group.position.set(x, TRAY_Y + TRAY.h / 2, TRAY.z);
    scene.add(box.group);
    const t = { box, plaque, x, scale: 1, locked: i >= open };
    crateSkin(t);
    if (t.locked) lockCrate(t);
    tray.push(t);
  }
}
let queueLayout = { x: 0, w: 2 };

function setSlot(s, b) {
  if (!b) {
    s.visible = false;
    s.color = -1;
    s.fillTarget = 0;
    return;
  }
  if (s.color !== b.color) {
    const m = boxMats[b.color];
    s.box.walls.forEach(w => (w.material = m.wall));
    s.box.trims.forEach(t => (t.material = m.trim));
    s.box.pile.material = m.pile;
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
  boxesDone.n = 0;
  boxesDone.total = boxes.length;
  renderCounter();
  sorter = createSorter({ boxes, slots: levelCfg.slots, capacity: levelCfg.capacity, crates: levelCfg.trayCrates - (levelCfg.adCrates || 0), perCrate: levelCfg.perCrate });
  buildSlots(levelCfg.slots);
  buildTray(levelCfg.trayCrates, levelCfg.trayCrates - (levelCfg.adCrates || 0));
  resize();
  pruneShadows();
  state = 'play';
  shots = 0;
  ammo = levelCfg.ammo;
  renderAmmo(false);
  $('overlay').classList.add('hidden');
  render(sorter.snap());
  slots.forEach(s => (s.fill = s.fillTarget));
}

function render(snap) {
  snapNow = snap;
  snap.active.forEach((b, i) => slots[i] && setSlot(slots[i], b));
  drawQueue(snap.queue);
  const per = levelCfg.perCrate;
  const tint = new THREE.Color();
  tray.forEach((t, i) => {
    if (t.locked) {
      drawAdPlaque(t.plaque);
      return;
    }
    const crate = snap.crates[i] || { color: null, count: 0 };
    paintCrate(t, crate.color);
    const n = crate.count;
    const pile = t.box.pile;
    pile.visible = n > 0;
    drawPlaque(t.plaque, n, per, [], false);
    if (!n) return;
    pile.position.y = -TRAY.h / 2 - 0.3 + (0.3 + (0.55 * n) / per) * (TRAY.h - 0.12);
    const tints = pile.userData.tints;
    for (let k = 0; k < pile.count; k++) pile.setColorAt(k, tint.set(PALETTE[crate.color]).multiplyScalar(tints[k]));
    pile.instanceColor.needsUpdate = true;
  });
}


function worldToApp(p) {
  const v = p.clone().project(camera);
  const c = canvas.getBoundingClientRect();
  const a = app.getBoundingClientRect();
  return { x: c.left - a.left + ((v.x + 1) / 2) * c.width, y: c.top - a.top + ((1 - v.y) / 2) * c.height };
}

const boxTop = s => new THREE.Vector3(s.x, BELT_TOP + BOX.h * 0.9, BOX.z);
const trayTop = i => {
  const t = tray[Math.min(tray.length - 1, i)];
  return new THREE.Vector3(t.x, TRAY_Y + TRAY.h * 0.9, TRAY.z);
};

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

function launchTo(src, target, lift = 0.8) {
  const { from, q, color } = src;
  const track = typeof target === 'function' ? target : null;
  const start = src.oct ?? Math.floor(Math.random() * OCTANTS.length);
  const pieces = src.piece != null ? [src.piece] : [...Array(SPLIT.pieces).keys()];
  for (const i of pieces) {
    const o = OCTANTS[(start + i) % OCTANTS.length];
    const offset = new THREE.Vector3(o[0], o[1], o[2]).multiplyScalar((VOXEL / 4) * (src.spread ?? 1)).applyQuaternion(q);
    const jitter = new THREE.Vector3((Math.random() - 0.5) * 0.4, 0, (Math.random() - 0.5) * 0.3);
    const leg = hop(from.clone().add(offset), (track ? track() : target).clone().add(jitter), POUR_TIME - i * SPLIT.stagger, lift);
    leg.p1.addScaledVector(offset, SPLIT.splay);
    if (track) Object.assign(leg, { track, jit: jitter });
    leg.s0 = SPLIT.scale;
    leg.s1 = SPLIT.end;
    flyVoxel(color, [leg], q);
  }
}

function pulse(s, amt = 0.1) {
  s.pulseKey ??= {};
  tween(0.22, u => (s.scale = 1 + Math.sin(u * Math.PI) * amt), () => (s.scale = 1), s.pulseKey);
}

const POUR_TIME = 0.5;
const TRAY_LIFT = 0.2;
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

const DONE_FLY = 0.55;
const SHIFT_TIME = 0.3;
const ENTER_TIME = 0.42;
const easeInOut = t => t * t * (3 - 2 * t);

function renderCounter() {
  counterEl.querySelector('.cnt').textContent = `${boxesDone.n}/${boxesDone.total}`;
}

function counterWorld(from) {
  const r = counterEl.querySelector('.ico').getBoundingClientRect();
  const c = canvas.getBoundingClientRect();
  ndc.set(((r.left + r.width / 2 - c.left) / c.width) * 2 - 1, -(((r.top + r.height / 2 - c.top) / c.height) * 2 - 1));
  raycaster.setFromCamera(ndc, camera);
  const d = raycaster.ray.origin.distanceTo(from) * 0.55;
  return raycaster.ray.origin.clone().addScaledVector(raycaster.ray.direction, d);
}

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
  const to = counterWorld(from);
  const p1 = from.clone().lerp(to, 0.35);
  p1.y = Math.max(from.y, to.y) + 1.5;
  const b = { p0: from, p1, p2: to };
  const q = new THREE.Vector3();
  const spin = (Math.random() < 0.5 ? -1 : 1) * 0.5;
  tween(DONE_FLY, u => {
    const pop = u < 0.18 ? Math.sin((u / 0.18) * Math.PI) * 0.12 : 0;
    const k = u < 0.18 ? 0 : easeInOut((u - 0.18) / 0.82);
    g.position.copy(bez(b, k, q));
    g.rotation.z = spin * k;
    g.scale.setScalar((1 + pop) * (1 - 0.72 * k));
  }, () => {
    scene.remove(g);
    boxesDone.n++;
    renderCounter();
    counterEl.classList.remove('bump');
    void counterEl.offsetWidth;
    counterEl.classList.add('bump');
  });
  for (const o of slots) {
    if (o !== s && o.pos > s.pos) {
      o.pos--;
      slideTo(o, slotXs[o.pos], SHIFT_TIME);
    }
  }
  s.pos = slots.length - 1;
}

function enterAnim(s, snap) {
  tweens = tweens.filter(tw => tw.key !== s && tw.key !== s.pulseKey && tw.key !== s.slideKey);
  s.offY = 0;
  s.offX = 0;
  s.scale = 1;
  render(snap);
  s.fill = 0;
  const x0 = queueLayout.x;
  const x1 = slotXs[s.pos];
  s.x = x0;
  beltRun = Math.max(beltRun, ENTER_TIME);
  tween(ENTER_TIME, u => (s.x = x0 + (x1 - x0) * easeOut(u)), () => (s.x = x1), s);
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
      case 'buffer':
        t = at(t, () => {
          render(ev.snap);
          pulse(tray[ev.crate], 0.1);
          if (ev.snap.crates.every(c => c.count > 0)) trayShake = 0.35;
        });
        break;
      case 'done':
        t = at(t, () => doneAnim(s)) + 0.12;
        break;
      case 'enter':
        t = at(t, () => enterAnim(s, ev.snap)) + ENTER_TIME;
        break;
      case 'empty':
        t = at(t, () => render(ev.snap));
        break;
      case 'drain':
        t = at(t, () => flyVoxel(ev.color, [{ ...hop(trayTop(ev.from), boxTop(s), DRAIN_TIME, 0.8), track: () => boxTop(s), jit: new THREE.Vector3() }]));
        landed = t + DRAIN_TIME;
        insertAt(landed, () => {
          render(ev.snap);
          pulse(s);
        });
        t += DRAIN_GAP;
        break;
      case 'lose':
        t = at(t, () => {
          render(ev.snap);
          trayShake = 0.35;
        }) + 0.6;
        t = at(t, () => {
          haptic(HAPTIC.lose);
          showOverlay('Out of space!', 'Storage is full', 'Retry', () => loadLevel(level));
        });
        break;
    }
  }
  at(Math.max(t, landed), checkWin);
}

function checkWin() {
  if (state !== 'play' || items.length > 0 || !sorter.isComplete()) return;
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
  const first = events[0];
  if (first?.t === 'fill') launchTo(src, () => boxTop(slots[first.slot]));
  else if (first?.t === 'buffer') launchTo(src, trayTop(first.crate), TRAY_LIFT);
  else if (first?.t === 'lose') launchTo(src, trayTop(openCrates >> 1), TRAY_LIFT);
  if (sorter.lost) state = 'lose';
  schedule(events, clock + POUR_TIME);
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
const ARC = { min: 1.0, step: 0.15, max: 8, clear: BALL_R + 0.25, peakAt: 0.25, nearTray: 2.6, nearBins: 0.6 };
const arcTmp = new THREE.Vector3();

function obstacleTop(x, z) {
  let top = -Infinity;
  if (Math.abs(z - TRAY.z) < TRAY.d / 2 + 0.1) top = TRAY_Y + TRAY.h;
  if (Math.abs(z - BOX.z) < BOX.d / 2 + 0.2) {
    top = Math.max(top, BELT_TOP + BOX.h);
    if (Math.abs(x - dispenser.position.x) < DISPENSER.w / 2 + 0.45) top = Math.max(top, DISPENSER.top);
  }
  return top;
}

function screenTop(x, y, z) {
  return arcTmp.set(x, y, z).project(camera).y;
}

function coversRow(q, bins) {
  const sy = arcTmp.copy(q).project(camera).y;
  const r = arcTmp.copy(q).setY(q.y + BALL_R).project(camera).y - sy;
  const low = sy - r;
  if (q.z < TRAY.z + TRAY.d / 2 + ARC.nearTray && low < screenTop(q.x, TRAY_Y + TRAY.h, TRAY.z - TRAY.d / 2)) return true;
  if (bins && q.z < BOX.z + BOX.d / 2 + ARC.nearBins) {
    const inDisp = Math.abs(q.x - dispenser.position.x) < DISPENSER.w / 2 + 0.45;
    const h = inDisp ? DISPENSER.top : BELT_TOP + BOX.h;
    if (low < screenTop(q.x, h, BOX.z - BOX.d / 2)) return true;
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
  haptic(HAPTIC.tap);
  aimAt(target, true);
  aim.pitch = aim.pitchT = IDLE_PITCH;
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
  const crate = lockedCrateAt(e.clientX, e.clientY);
  if (crate) {
    unlockCrate(crate);
    return;
  }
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
  const edge = new THREE.Vector3(FRAME_HALF, G + TRAY.h, TRAY.z + TRAY.d / 2);
  let fov = 28;
  for (let i = 0; i < 60; i++) {
    camera.fov = fov;
    camera.updateProjectionMatrix();
    if (edge.clone().project(camera).x < 0.97) break;
    fov *= 1.025;
  }
  const sy = p => ((1 - p.clone().project(camera).y) / 2) * h;
  const trayBottom = new THREE.Vector3(0, G, TRAY.z + TRAY.d / 2);
  const topY = Math.max(h * 0.04, 20, counterEl.offsetTop + counterEl.offsetHeight + 12 + h * 0.035);
  const bottomY = h - CANNON_FIT.trayGap * w;
  for (let i = 0; i < 60 && sy(trayBottom) - sy(TOWER_TOP) > bottomY - topY; i++) {
    fov *= 1.02;
    camera.fov = fov;
    camera.updateProjectionMatrix();
  }
  camera.setViewOffset(w, h, 0, sy(trayBottom) - bottomY, w, h);
  camera.updateProjectionMatrix();
  alignRowRight();
  placeCannon(w, h);
}

function alignRowRight() {
  const edge = new THREE.Vector3(dispenser.position.x + (ROW_FLIP * DISPENSER.w) / 2, BELT_TOP, dispenser.position.z + DISPENSER.front);
  const a = edge.clone().project(camera).x;
  const b = edge.clone().setX(edge.x + 1).project(camera).x;
  const dx = (ROW_FLIP * ROW_EDGE - a) / (b - a);
  if (Math.abs(dx) < 1e-3) return;
  slotXs = slotXs.map(x => x + dx);
  for (const s of slots) s.x += dx;
  dispenser.position.x += dx;
  queueLayout.x += dx;
  if (conveyor) conveyor.group.position.x += dx;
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
  let lo = TRAY.z + 0.5;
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
    sign.baseScale = scale;
    return px(new THREE.Vector3(x, G + SIGN.boardY * scale, sz)).y;
  };
  let near = z;
  let far = TRAY.z + TRAY.d;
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
  sign.group.scale.setScalar((sign.baseScale || 1) * sign.pulse);
  sign.group.rotation.z = sign.wobble;
  for (const s of slots) {
    const g = s.box.group;
    g.visible = s.visible && s.scale > 0.02;
    g.position.set(s.x + s.offX, BELT_TOP + BOX.h / 2 + s.offY, BOX.z);
    g.scale.setScalar(Math.max(0.001, s.scale));
    s.fill += (s.fillTarget - s.fill) * Math.min(1, dt * 9);
    const pile = s.box.pile;
    pile.visible = s.fill > 0.02;
    pile.position.y = -BOX.h / 2 - 0.3 + s.fill * (BOX.h - 0.12);
  }
  const shakeX = trayShake > 0 ? Math.sin(trayShake * 60) * 0.12 * (trayShake / 0.35) : 0;
  for (const t of tray) {
    const g = t.box.group;
    g.position.x = t.x + shakeX;
    g.scale.setScalar(Math.max(0.001, t.scale));
  }
}

let last = performance.now();
let timeScale = 1;
let manualClock = false;
function frame(t) {
  let dt = Math.max(0, Math.min(0.05, (t - last) / 1000)) * timeScale;
  last = t;
  if (hitStop > 0) {
    hitStop -= dt;
    dt *= 0.06;
  }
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
  if (!frozen) for (const o of [...loose]) if (o.stuck > 1 || o.body.position.y < SHRED_Y) shred(o);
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
    const k = f.ease ? Math.min(1, u) ** 1.6 : Math.min(1, u);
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
      if (f.next) flyers.push(f.next);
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

  trayShake = Math.max(0, trayShake - dt);
  if (beltRun > 0 && conveyor) {
    beltRun -= dt;
    conveyor.tex.offset.x += dt * 2.2;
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

loadLevel(0);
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
