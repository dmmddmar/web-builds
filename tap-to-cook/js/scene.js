import * as THREE from 'three';
import { toon, box, rbox, rpanel, scallop, cyl, sph, torus, group, mat, C, dishModel, cookware, tree, bush, flowerBed, fence, lamp, pot, rock, stepStone, person, animatePerson, canvasTex, mergeStatic, disposeMerged } from './models.js';
import { stovePos, HELPER_STATIONS } from './sim.js';
import { DISHES, DISH_ORDER } from './data.js';
import { NavGrid } from './nav.js';

export const HALL_Z = -24;
const ZONES = {
  kitchen: { x: 0, z: -0.4, w: 11.4, bx: 2.6, bzMin: -2.5, bzMax: 2.5 },
  hall: { x: 0, z: HALL_Z - 4.9, w: 11.4, bx: 2.6, bzMin: -5, bzMax: 0.8 },
};
const TABLE_POS = [[-2.75, -12.2], [2.75, -12.2], [-2.75, -8.6], [2.75, -8.6], [-2.75, -5.0], [2.75, -5.0], [0, -1.4]];
const SS = 1.3;
const HS = 1.25;
const COUNTER_POS = { x: 0, z: HALL_Z + 2.7 };
const CHEF_POS = { x: 0, z: 7.55 };
const SEG_ON = 0x5fe04a, SEG_OFF = 0x3b4258, BAR_W = 1.4, BAR_H = 0.26;
const pillGeo = (w, h) => {
  const r = h / 2, sh = new THREE.Shape();
  sh.moveTo(-w / 2 + r, -r); sh.lineTo(w / 2 - r, -r); sh.absarc(w / 2 - r, 0, r, -Math.PI / 2, Math.PI / 2);
  sh.lineTo(-w / 2 + r, r); sh.absarc(-w / 2 + r, 0, r, Math.PI / 2, Math.PI * 1.5);
  return new THREE.ShapeGeometry(sh, 6);
};
const wrapAngle = a => Math.atan2(Math.sin(a), Math.cos(a));
const GUEST_SHIRTS = [0xe0453a, 0x4aa3df, 0x5cb85c, 0xf7c843, 0x9b59b6, 0xf08a2c, 0x2c3e50, 0xe86fa0, 0x16a085];
const GUEST_HATS = ['straw', 'cap', 'hair', 'hair', 'bun', 'none', 'cap'];
const SKINS = [C.skin, C.skin2, C.skin3, 0xf5d0b0];

export class World {
  constructor(canvas, sim, labelLayer) {
    this.sim = sim;
    this.labels = labelLayer;
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x9fd77a);
    this.camera = new THREE.PerspectiveCamera(30, 1, 0.5, 300);
    this.zone = 'kitchen';
    this.cam = { x: ZONES.kitchen.x, z: ZONES.kitchen.z, zoom: 1, vx: 0, vz: 0, tween: null };
    this.time = 0;
    this.stoveViews = [];
    this.tableViews = [];
    this.helperViews = [];
    this.guests = [];
    this.flying = [];
    this.flightSeats = new Map();
    this.labelEls = [];
    this.setupLights();
    this.buildGround();
    this.buildKitchen();
    this.buildHall();
    this.resize();
    window.addEventListener('resize', () => this.resize());
  }

  setupLights() {
    const hemi = new THREE.HemisphereLight(0xeaf6ff, 0xa8926a, 1.55);
    this.scene.add(hemi);
    const sun = new THREE.DirectionalLight(0xfff4e0, 2.1);
    sun.position.set(-9, 18, 8);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    const sc = sun.shadow.camera;
    sc.left = -16; sc.right = 16; sc.top = 16; sc.bottom = -16; sc.near = 1; sc.far = 60;
    sun.shadow.bias = -0.0008;
    sun.shadow.normalBias = 0.05;
    this.sun = sun;
    this.scene.add(sun, sun.target);
  }

  buildGround() {
    const grassTex = canvasTex(256, 256, (g, w, h) => {
      g.fillStyle = '#8fd65e'; g.fillRect(0, 0, w, h);
      for (let i = 0; i < 260; i++) {
        g.fillStyle = i % 2 ? 'rgba(118,196,76,0.55)' : 'rgba(176,232,120,0.55)';
        const x = Math.random() * w, y = Math.random() * h;
        g.fillRect(x, y, 3, 7);
      }
    }, [40, 40]);
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(220, 220), toon({ map: grassTex }));
    ground.rotation.x = -Math.PI / 2;
    ground.position.set(0, 0, -20);
    ground.receiveShadow = true;
    this.scene.add(ground);
    const shadowTex = canvasTex(128, 128, (g, w, h) => {
      const gr = g.createRadialGradient(w / 2, h / 2, 4, w / 2, h / 2, w / 2);
      gr.addColorStop(0, 'rgba(20,40,20,0.55)'); gr.addColorStop(1, 'rgba(20,40,20,0)');
      g.fillStyle = gr; g.fillRect(0, 0, w, h);
    });
    this.clouds = [];
    for (let i = 0; i < 5; i++) {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(14, 9), new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, opacity: 0.22, depthWrite: false }));
      m.rotation.x = -Math.PI / 2;
      m.position.set(-30 + i * 14, 0.05, -50 + i * 13);
      m.renderOrder = 2;
      this.clouds.push(m);
      this.scene.add(m);
    }
  }

  buildKitchen() {
    const k = new THREE.Group();
    this.kitchen = k;
    this.scene.add(k);
    const tile = canvasTex(128, 128, (g, w, h) => {
      g.fillStyle = '#fff8ec'; g.fillRect(0, 0, w, h);
      g.fillStyle = '#9ed6cf'; g.fillRect(0, 0, w / 2, h / 2); g.fillRect(w / 2, h / 2, w / 2, h / 2);
      g.strokeStyle = 'rgba(150,110,80,0.25)'; g.lineWidth = 3; g.strokeRect(0, 0, w, h);
      g.beginPath(); g.moveTo(w / 2, 0); g.lineTo(w / 2, h); g.moveTo(0, h / 2); g.lineTo(w, h / 2); g.stroke();
    }, [5, 9]);
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(10, 18), toon({ map: tile }));
    floor.rotation.x = -Math.PI / 2; floor.position.set(0, 0.1, -0.6); floor.receiveShadow = true;
    k.add(floor);
    k.add(rbox(10.7, 0.14, 18.7, 0.35, 0xffffff, 0, -0.1, -0.6, { cast: false }));
    const counterRow = (x0, z0, n, axis) => {
      for (let i = 0; i < n; i++) {
        const x = axis === 'x' ? x0 + i * 1.2 : x0, z = axis === 'z' ? z0 + i * 1.2 : z0;
        const c = group(rbox(1.14, 0.82, 0.98, 0.12, 0x8fd3f5, 0, 0, 0), rbox(1.22, 0.1, 1.08, 0.05, 0xffffff, 0, 0.8, 0), rbox(0.86, 0.5, 0.04, 0.03, 0x6fc0ee, 0, 0.16, axis === 'x' ? 0.5 : 0, { cast: false }));
        if (axis === 'z') c.children[2].position.set(x0 < 0 ? 0.51 : -0.51, 0.41, 0), c.children[2].rotation.y = Math.PI / 2;
        c.position.set(x, 0, z);
        k.add(c);
      }
    };
    counterRow(-5.6, -9.0, 15, 'z');
    counterRow(5.6, -9.0, 15, 'z');
    counterRow(-4.8, -9.8, 7, 'x');
    const deco = [
      [cyl(0.28, 0.24, 0.42, 0xb8c2cc), -5.9, -6.5], [cyl(0.22, 0.2, 0.3, 0xe0453a), -5.9, -3.9], [box(0.7, 0.06, 0.45, 0xd9a066), -5.9, -1.4],
      [cyl(0.3, 0.26, 0.5, 0xb8c2cc), 5.9, -5.3], [box(0.8, 0.25, 0.6, 0x8fc6e8), 5.9, -2.2], [cyl(0.18, 0.18, 0.5, 0x5cb85c), 5.9, 0.6],
      [cyl(0.25, 0.25, 0.35, 0xf7c843), 5.9, 3.0], [box(0.6, 0.35, 0.45, 0xf6ead2), -5.9, 2.2],
      [cyl(0.3, 0.25, 0.4, 0xb8c2cc), -2.6, -9.1], [box(0.9, 0.06, 0.5, 0xd9a066), 0.4, -9.1], [cyl(0.2, 0.2, 0.55, 0xe0453a), 2.1, -9.1],
    ];
    deco.forEach(([m, x, z]) => { m.position.x = Math.abs(x) > 5 ? Math.sign(x) * 5.6 : x; if (Math.abs(x) <= 5) z = -9.8; m.position.z = z; m.position.y += 0.9; k.add(m); });
    const fridge = group(rbox(1.5, 2.6, 1.1, 0.12, 0xe9eef2, 0, 0, 0), box(0.06, 0.9, 0.06, 0x8d98a3, 0.55, 1.2, 0.58), box(0.06, 0.6, 0.06, 0x8d98a3, 0.55, 0.3, 0.58));
    fridge.position.set(-5.6, 0, -11.6); k.add(fridge);
    const hood = group(rbox(5.6, 0.5, 1.2, 0.2, C.steel, 0, 2.6, 0), rbox(1.0, 1.4, 0.8, 0.2, C.steelDark, 0, 3.1, -0.1));
    hood.position.set(0.4, 0, -10.9); k.add(hood);
    k.add(rbox(9.75, 3.4, 0.5, 0.2, 0xffe3cc, -1.875, 0, -11.6), rbox(1.35, 3.4, 0.5, 0.2, 0xffe3cc, 6.075, 0, -11.6), rbox(2.4, 0.9, 0.5, 0.15, 0xffe3cc, 4.2, 2.5, -11.6));
    k.add(rbox(0.28, 2.65, 0.72, 0.1, 0xffffff, 3.0, 0, -11.6), rbox(0.28, 2.65, 0.72, 0.1, 0xffffff, 5.4, 0, -11.6), rbox(2.68, 0.3, 0.72, 0.1, 0xffffff, 4.2, 2.45, -11.6), rbox(2.0, 0.18, 0.45, 0.08, 0xff6f61, 4.2, 2.62, -11.2));
    const doorPath = new THREE.Mesh(new THREE.PlaneGeometry(2.3, 2.6), mat(C.path));
    doorPath.rotation.x = -Math.PI / 2; doorPath.position.set(4.2, 0.105, -10.55); doorPath.receiveShadow = true; k.add(doorPath);
    k.add(rpanel(1.5, 0.9, 0.04, 0.3, 0xff9a3a, 4.2, 0.0, -10.2));
    k.children[k.children.length - 1].rotation.x = -Math.PI / 2; k.children[k.children.length - 1].position.y = 0.13;
    for (let i = 0; i < 3; i++) k.add(rpanel(1.5, 1.2, 0.08, 0.28, 0xffffff, -4.5 + i * 3, 1.55, -11.31), rpanel(1.22, 0.92, 0.1, 0.2, 0x9fdcff, -4.5 + i * 3, 1.69, -11.28));
    this.buildRail(k);
    HELPER_STATIONS.forEach(p => {
      const pad = group(cyl(0.75, 0.75, 0.06, 0xd9d0c0, 0, 0, 0, 20), torus(0.55, 0.06, 0xe0453a, 0, 0.08, 0), box(0.5, 0.75, 0.45, 0x8a5129, 0.95, 0, -0.1), box(0.32, 0.4, 0.3, 0x3a3a3a, 0.95, 0.75, -0.1), cyl(0.06, 0.06, 0.1, C.white, 0.95, 0.75, 0.15));
      pad.children[1].rotation.x = Math.PI / 2;
      pad.position.set(p.x, 0, p.z);
      if (p.x > 0) pad.scale.x = -1;
      pad.visible = false;
      k.add(pad);
      (this.stationPads ||= []).push(pad);
    });
    [[-8.5, -12], [-9.5, -5], [-8.8, 2], [-9.2, 8], [8.8, -4], [9.4, 2.5], [8.6, 9], [-7.5, 11], [7.2, 12.5], [-11, -9], [11, -10], [12, 6], [-12, 5]].forEach(([x, z], i) => k.add(tree(x, z, 1 + (i % 3) * 0.15)));
    [[-7, 7], [7.3, 5.5], [-7.5, -2], [7.4, -7.8], [-7.2, 0.8]].forEach(([x, z], i) => k.add(bush(x, z, 1 + (i % 2) * 0.3)));
    const path = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 10), mat(C.path));
    path.rotation.x = -Math.PI / 2; path.position.set(0, 0.03, 13.5); path.receiveShadow = true; k.add(path);
    k.add(fence(-5.4, 9.2, -1.6, 9.2), fence(1.6, 9.2, 5.4, 9.2), fence(-6.4, 9.2, -6.4, -10.8), fence(6.4, 9.2, 6.4, -10.8));
    k.add(flowerBed(-3.5, 10.4, 3.2, 1.0, 1), flowerBed(3.5, 10.4, 3.2, 1.0, 2), flowerBed(-7.6, 4.5, 1.2, 4.0, 3), flowerBed(7.6, -1.5, 1.2, 4.0, 4));
    k.add(lamp(-7.4, -6.5), lamp(7.4, 3.4));
    k.add(pot(-7.4, 8.4, 1.1, 0xff8a65), pot(7.4, 8.6, 1.1, 0x5ec8ff), pot(-7.4, -9.8, 1.0, 0xffd23f), pot(7.4, -9.6, 1.0, 0xff6f91));
    [[-2.8, 12.6], [3.1, 13.4], [-8.6, 7.4], [8.9, 0.6], [-9.6, -3.2], [9.3, -8.4]].forEach(([x, z], i) => k.add(rock(x, z, 0.8 + (i % 3) * 0.3)));
    const prep = group(rbox(2.6, 0.78, 0.85, 0.16, 0xffd23f, 0, 0, 0), rbox(2.7, 0.09, 0.95, 0.06, 0xffffff, 0, 0.76, 0), rbox(0.8, 0.05, 0.5, 0.06, 0xd08a4e, 0.05, 0.85, 0.05, { cast: false }),
      sph(0.16, 0xff5a4a, -0.85, 1.0, -0.1, { seg: 10 }), sph(0.14, 0x5fd068, -0.55, 0.98, 0.15, { seg: 10 }), sph(0.15, 0xff9a3a, -0.95, 0.99, 0.2, { seg: 10 }),
      cyl(0.22, 0.2, 0.3, 0xeef3f8, 0.85, 0.85, -0.05, 14), cyl(0.12, 0.12, 0.22, 0xff6f91, 1.05, 0.85, 0.22, 12), sph(0.07, 0x5fd068, 0.12, 0.93, 0.05, { seg: 8 }), sph(0.06, 0xff5a4a, -0.05, 0.92, 0.12, { seg: 8 }));
    prep.position.set(CHEF_POS.x, 0, CHEF_POS.z - 0.85); k.add(prep);
    mergeStatic(k, o => this.stationPads.includes(o) || o === this.rail);
    this.chef = person({ shirt: 0xffffff, pants: 0x3a4466, hat: 'toque', apron: 0xffffff, bowtie: 0xff5a4a, scale: 1.9 });
    this.chef.position.set(CHEF_POS.x, 0, CHEF_POS.z);
    this.chefYaw = Math.PI;
    this.chef.rotation.y = Math.PI;
    this.chefThrow = 0;
    k.add(this.chef);
  }


  buildRail(k) {
    const r = new THREE.Group();
    r.add(box(0.12, 2.0, 0.12, C.steelDark, -1.7, 0, 0), box(0.12, 2.0, 0.12, C.steelDark, 1.7, 0, 0));
    const bar = cyl(0.05, 0.05, 3.6, C.steel, 0, 0, 0, 8); bar.rotation.z = Math.PI / 2; bar.position.set(0, 1.9, 0); r.add(bar);
    r.position.set(-2.4, 0.9, -10.3);
    r.scale.setScalar(1);
    k.add(r);
    this.rail = r;
    this.ticketTex = {};
    DISH_ORDER.forEach(d => {
      this.ticketTex[d] = canvasTex(96, 128, (g, w, h) => {
        g.fillStyle = '#fffdf6'; g.fillRect(0, 0, w, h);
        g.fillStyle = '#' + DISHES[d].color.toString(16).padStart(6, '0'); g.fillRect(0, 0, w, 26);
        g.beginPath(); g.arc(w / 2, 62, 22, 0, Math.PI * 2); g.fill();
        g.fillStyle = '#c9c0ae'; for (let i = 0; i < 3; i++) g.fillRect(14, 94 + i * 10, w - 28 - i * 14, 5);
        g.strokeStyle = '#d8cfbe'; g.lineWidth = 3; g.strokeRect(1, 1, w - 2, h - 2);
      });
    });
    this.tickets = [];
    for (let i = 0; i < 3; i++) {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(0.75, 1.0), new THREE.MeshLambertMaterial({ map: this.ticketTex.d1, side: THREE.DoubleSide }));
      m.position.set(-1.1 + i * 1.1, 1.3, 0.08);
      m.castShadow = true;
      r.add(m);
      this.tickets.push(m);
    }
  }


  buildHall() {
    const h = new THREE.Group();
    this.hall = h;
    this.scene.add(h);
    const deck = canvasTex(128, 128, (g, w, hh) => {
      g.fillStyle = '#d9a46a'; g.fillRect(0, 0, w, hh);
      for (let i = 0; i < 4; i++) {
        g.fillStyle = i % 2 ? '#d29a5e' : '#dfae76'; g.fillRect(0, i * 32, w, 30);
        g.fillStyle = 'rgba(120,70,30,0.35)'; g.fillRect(0, i * 32 + 30, w, 2);
        g.fillRect((i * 47) % w, i * 32, 2, 30);
      }
    }, [5, 7]);
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(15.4, 20.7), toon({ map: deck }));
    floor.rotation.x = -Math.PI / 2; floor.position.set(0, 0.08, HALL_Z - 5.1); floor.receiveShadow = true;
    h.add(floor);
    h.add(rbox(16.0, 0.12, 21.3, 0.4, 0xffffff, 0, -0.1, HALL_Z - 5.1, { cast: false }));
    for (let i = 0; i < 13; i++) {
      const side = i < 7 ? -1 : 1, z = HALL_Z - 12.5 + (i % 7) * 2.6;
      if (side > 0 && i === 13) continue;
      h.add(pot(side * 8.2, z, 1.05, [0xff8a65, 0x5ec8ff, 0xffd23f, 0xff6f91][i % 4]));
    }
    const fountain = group(cyl(1.05, 1.15, 0.5, 0xffffff, 0, 0, 0, 24), torus(1.05, 0.12, 0xffffff, 0, 0.5, 0), cyl(0.92, 0.92, 0.05, 0x5ec8ff, 0, 0.42, 0, 24), cyl(0.15, 0.2, 1.0, 0xffffff, 0, 0.4, 0, 14), cyl(0.48, 0.3, 0.18, 0xffffff, 0, 1.4, 0, 18), sph(0.22, 0x8fdcff, 0, 1.75, 0, { seg: 14 }));
    fountain.children[1].rotation.x = Math.PI / 2;
    fountain.position.set(-5.9, 0, HALL_Z + 1.6); h.add(fountain);
    const podium = group(rbox(0.75, 1.1, 0.55, 0.14, 0xff6f61, 0, 0, 0), rbox(0.85, 0.1, 0.65, 0.05, 0xffffff, 0, 1.08, 0));
    podium.position.set(5.6, 0, HALL_Z + 3.0); h.add(podium);
    const umbrella = (x, z, c) => {
      const u = group(cyl(0.06, 0.06, 2.4, 0xffffff, 0, 0, 0, 10), cyl(0.05, 1.3, 0.55, c, 0, 2.25, 0, 20), sph(0.1, 0xffffff, 0, 2.85, 0, { seg: 10 }));
      u.position.set(x, 0, z); h.add(u);
    };
    umbrella(6.6, HALL_Z + 0.2, 0xff5a4a); umbrella(-6.7, HALL_Z - 8.2, 0x45b0ff); umbrella(6.7, HALL_Z - 9.0, 0xffd23f);
    [[-10, HALL_Z - 14], [-4.5, HALL_Z - 19], [4.2, HALL_Z - 19.5], [9, HALL_Z - 14], [-10.5, HALL_Z - 6], [10.5, HALL_Z - 7], [-10, HALL_Z + 2], [10, HALL_Z + 3], [-12, HALL_Z - 20], [12, HALL_Z - 19], [1.6, HALL_Z - 21.5], [-7, HALL_Z - 19], [7, HALL_Z - 20.5]].forEach(([x, z], i) => h.add(tree(x, z, 1.1 + (i % 3) * 0.2, i % 3 === 0 ? 0x5fb84a : C.leaf)));
    const building = group(rbox(10, 3.6, 3, 0.3, 0xffe3cc, 0, 0, 0), rbox(10.5, 0.4, 3.5, 0.2, 0xffffff, 0, 3.6, 0), rbox(10.2, 0.4, 3.2, 0.2, 0xff6f61, 0, 4.0, 0));
    const front = 1.5;
    for (let i = 0; i < 10; i++) {
      const sx = -4.5 + i;
      const c = i % 2 ? 0xffffff : 0xff5a4a;
      const slope = new THREE.Group();
      slope.position.set(sx, 2.95, front + 1.0);
      slope.rotation.x = 0.55;
      slope.add(box(1.0, 0.08, 1.12, c, 0, 0, -0.56, { cast: false }));
      building.add(slope, box(1.0, 0.3, 0.08, c, sx, 2.65, front + 0.96, { cast: false }), scallop(0.5, 0.08, c, sx, 2.65, front + 0.96));
    }
    building.add(rpanel(2.4, 2.45, 0.12, 0.5, 0xffffff, 0, 0, front + 0.04), rpanel(2.0, 2.25, 0.16, 0.4, 0xc9824e, 0, 0, front + 0.08), sph(0.09, 0xffd23f, 0.65, 1.1, front + 0.18, { seg: 8, cast: false }));
    [-3.6, -1.9, 1.9, 3.6].forEach(wx => building.add(rpanel(1.35, 1.35, 0.1, 0.3, 0xffffff, wx, 0.8, front + 0.04), rpanel(1.1, 1.1, 0.14, 0.22, 0x9fdcff, wx, 0.92, front + 0.07), box(1.1, 0.08, 0.16, 0xffffff, wx, 1.43, front + 0.08, { cast: false })));
    [-4.6, 4.6].forEach(px => building.add(rbox(0.9, 0.45, 0.5, 0.15, 0xff8a65, px, 0, front + 0.45), sph(0.36, 0x55c255, px, 0.65, front + 0.45, { seg: 12 })));
    building.position.set(0, 0, HALL_Z - 16.9); h.add(building);
    h.add(flowerBed(-5.6, HALL_Z + 6.6, 3.6, 1.1, 5), flowerBed(7.2, HALL_Z + 6.6, 2.4, 1.1, 6));
    h.add(stepStone(4.05, HALL_Z + 7.75), stepStone(4.4, HALL_Z + 6.8), stepStone(4.0, HALL_Z + 5.85), stepStone(4.3, HALL_Z + 8.7), stepStone(3.95, HALL_Z + 9.65), stepStone(4.25, HALL_Z + 10.6), stepStone(4.0, HALL_Z + 11.55));
    h.add(lamp(-8.6, HALL_Z - 3.6), lamp(8.6, HALL_Z - 3.6));
    [[-3.7, HALL_Z + 7.5], [1.9, HALL_Z + 7.6], [-9.4, HALL_Z + 6.4], [9.6, HALL_Z + 6.2]].forEach(([x, z], i) => h.add(bush(x, z, 1 + (i % 2) * 0.25)));
    [[-11.5, HALL_Z - 2], [11.4, HALL_Z - 11], [-11.2, HALL_Z - 15]].forEach(([x, z], i) => h.add(rock(x, z, 1 + i * 0.2)));
    mergeStatic(h);
    this.buildCounter(h);
    this.nav = new NavGrid(-10.5, HALL_Z - 16.0, 10.5, HALL_Z + 8.0, 0.25);
    this.navKey = null;
  }

  buildCounter(h) {
    const c = new THREE.Group();
    c.add(rbox(3.2, 1.0, 1.2, 0.2, 0x8fd3f5, 0, 0, 0));
    c.add(rbox(3.4, 0.12, 1.35, 0.06, 0xffffff, 0, 0.98, 0));
    c.add(rbox(3.0, 0.6, 0.05, 0.04, 0x6fc0ee, 0, 0.2, 0.6, { cast: false }));
    c.add(box(0.08, 1.2, 0.08, C.steelDark, -1.5, 1.05, -0.4), box(0.08, 1.2, 0.08, C.steelDark, 1.5, 1.05, -0.4), box(3.2, 0.12, 0.4, C.steelDark, 0, 2.2, -0.3));
    for (let i = 0; i < 3; i++) c.add(box(0.5, 0.06, 0.25, 0xffb347, -1 + i, 2.12, -0.3, { emissive: 0xff7a1a, ei: 0.6, cast: false }));
    c.position.set(COUNTER_POS.x, 0, COUNTER_POS.z);
    c.scale.setScalar(HS);
    h.add(c);
    this.counter = c;
    this.counterStack = new THREE.Group();
    this.counterStack.position.set(0, 1.08, 0.1);
    c.add(this.counterStack);
    this.counterHit = new THREE.Mesh(new THREE.BoxGeometry(4.2, 2.6, 3.0), new THREE.MeshBasicMaterial({ visible: false }));
    this.counterHit.position.set(COUNTER_POS.x, 1.2, COUNTER_POS.z + 0.4);
    this.counterHit.userData = { pick: 'counter' };
    h.add(this.counterHit);
    this.counterLabel = this.makeLabel('pill tag', '0');
    this.autoLabel = this.makeLabel('autoring', '');
    this.waiter = person({ shirt: 0xffffff, pants: 0x2b2b2b, hat: 'bow', bowtie: 0xc0392b, apron: 0x2b2b2b, scale: 1.15 });
    this.waiter.position.set(COUNTER_POS.x + 2.7, 0, COUNTER_POS.z + 0.4);
    this.waiter.rotation.y = -0.5;
    this.waiter.visible = false;
    h.add(this.waiter);
    this.waiter2 = person({ shirt: 0xffffff, pants: 0x2b2b2b, hat: 'hair', hatColor: 0x7a4a22, bowtie: 0xc0392b, apron: 0x2b2b2b, scale: 1.15 });
    this.waiter2.position.set(COUNTER_POS.x - 2.7, 0, COUNTER_POS.z + 0.4);
    this.waiter2.rotation.y = 0.5;
    this.waiter2.visible = false;
    h.add(this.waiter2);
  }

  makeLabel(cls, text) {
    const el = document.createElement('div');
    el.className = 'wl ' + cls;
    el.innerHTML = text;
    this.labels.appendChild(el);
    return el;
  }

  placeLabel(el, x, y, z, show = true) {
    if (!show) { if (el.style.display !== 'none') el.style.display = 'none'; return; }
    const p = this.toScreen(x, y, z);
    if (el.style.display === 'none') el.style.display = '';
    el.style.transform = `translate(${p.x.toFixed(1)}px, ${p.y.toFixed(1)}px) translate(-50%, -50%)`;
  }

  toScreen(x, y, z) {
    const v = new THREE.Vector3(x, y, z).project(this.camera);
    return { x: (v.x + 1) / 2 * this.w, y: (1 - v.y) / 2 * this.h };
  }

  stoveScreen(i) { const p = stovePos(i); return this.toScreen(p.x, 1.8, p.z); }
  seatWorld(ti, si) {
    const tv = this.tableViews[ti];
    if (!tv) return { x: 0, y: 1, z: HALL_Z };
    const sp = tv.seatPos[si] || { x: 0, z: 0 };
    return { x: tv.group.position.x + sp.px, y: 0.95, z: tv.group.position.z + sp.pz };
  }
  seatScreen(ti, si) { const w = this.seatWorld(ti, si); return this.toScreen(w.x, w.y + 0.4, w.z); }
  counterScreen() { return this.toScreen(COUNTER_POS.x, 1.6, COUNTER_POS.z); }
  tableScreen(ti) { const p = TABLE_POS[ti]; return this.toScreen(p[0], 1.6, HALL_Z + p[1]); }

  resize() {
    const el = this.renderer.domElement.parentElement;
    this.w = el.clientWidth; this.h = el.clientHeight;
    this.renderer.setSize(this.w, this.h, false);
    this.camera.aspect = this.w / this.h;
    this.camera.updateProjectionMatrix();
  }

  setZone(zone, instant = false) {
    this.zone = zone;
    const z = ZONES[zone];
    if (instant) { this.cam.x = z.x; this.cam.z = z.z; this.cam.tween = null; return; }
    this.cam.tween = { fx: this.cam.x, fz: this.cam.z, tx: z.x, tz: z.z, t: 0, d: 0.85 };
    this.cam.vx = this.cam.vz = 0;
  }

  pan(dxPx, dyPx) {
    if (this.cam.tween) return;
    const wpp = this.worldPerPixel();
    this.cam.z -= dyPx * wpp * 1.3;
    this.clampCam();
  }

  flick(vxPx, vyPx) {
    const wpp = this.worldPerPixel();
    this.cam.vx = 0; this.cam.vz = -vyPx * wpp * 1.3;
  }

  zoomBy(f) {
    this.cam.zoom = Math.max(0.72, Math.min(1.4, this.cam.zoom / f));
  }

  worldPerPixel() {
    const dist = this.camDist();
    return 2 * dist * Math.tan(THREE.MathUtils.degToRad(this.camera.fov / 2)) / this.h;
  }

  clampCam() {
    const z = ZONES[this.zone];
    this.cam.x = 0;
    this.cam.z = Math.max(z.z + z.bzMin, Math.min(z.z + z.bzMax, this.cam.z));
  }

  camDist() {
    const z = ZONES[this.zone];
    const aspect = Math.min(this.camera.aspect, 0.62);
    const half = THREE.MathUtils.degToRad(this.camera.fov / 2);
    return z.w / (2 * Math.tan(half) * aspect) * this.cam.zoom;
  }

  updateCamera(dt) {
    const c = this.cam;
    if (c.tween) {
      c.tween.t += dt;
      const k = Math.min(1, c.tween.t / c.tween.d), e = k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2;
      c.x = c.tween.fx + (c.tween.tx - c.tween.fx) * e;
      c.z = c.tween.fz + (c.tween.tz - c.tween.fz) * e;
      if (k >= 1) c.tween = null;
    } else if (Math.abs(c.vx) + Math.abs(c.vz) > 0.01) {
      c.x += c.vx * dt; c.z += c.vz * dt;
      c.vx *= Math.pow(0.04, dt); c.vz *= Math.pow(0.04, dt);
      this.clampCam();
    }
    const dist = this.camDist();
    const pitch = THREE.MathUtils.degToRad(48);
    this.camera.position.set(c.x, Math.sin(pitch) * dist, c.z + Math.cos(pitch) * dist);
    this.camera.lookAt(c.x, 0, c.z);
    this.sun.position.set(c.x - 9, 18, c.z + 8);
    this.sun.target.position.set(c.x, 0, c.z - 1);
    const inHall = c.z < HALL_Z / 2 + 6, inKitchen = c.z > HALL_Z / 2 - 6;
    this.kitchenOn = inKitchen || !!c.tween;
    this.hallOn = inHall || !!c.tween;
  }

  pick(px, py) {
    const ray = new THREE.Raycaster();
    ray.setFromCamera(new THREE.Vector2(px / this.w * 2 - 1, -(py / this.h) * 2 + 1), this.camera);
    const targets = [this.counterHit];
    this.stoveViews.forEach(v => targets.push(v.hit));
    const hit = ray.intersectObjects(targets, false)[0];
    if (!hit) {
      {
        const pl = new THREE.Plane(new THREE.Vector3(0, 1, 0), -1.1);
        const pt = new THREE.Vector3();
        if (ray.ray.intersectPlane(pl, pt) && pt.z > -11) {
          let best = -1, bd = 1.7 * SS;
          this.stoveViews.forEach((v, i) => { const p = stovePos(i); const d = Math.hypot(p.x - pt.x, (p.z - pt.z) * 0.9); if (d < bd) { bd = d; best = i; } });
          if (best >= 0) return { type: 'stove', i: best };
        }
      }
      return null;
    }
    return hit.object.userData.pick === 'counter' ? { type: 'counter' } : { type: 'stove', i: hit.object.userData.i };
  }

  makeStove(i) {
    const p = stovePos(i);
    const g = new THREE.Group();
    g.position.set(p.x, 0, p.z);
    const body = new THREE.Group();
    g.add(body);
    body.add(rbox(1.8, 0.84, 1.7, 0.08, 0xd7dce4, 0, 0, 0));
    body.add(rbox(1.68, 0.06, 1.58, 0.03, 0x4a5068, 0, 0.84, 0, { cast: false }));
    body.add(box(1.4, 0.42, 0.04, 0xff6f61, 0, 0.12, 0.86, { cast: false }));
    body.add(box(1.2, 0.22, 0.03, 0xffe3c2, 0, 0.22, 0.89, { cast: false }));
    for (let k = 0; k < 4; k++) body.add(cyl(0.07, 0.07, 0.07, 0xffd23f, -0.54 + k * 0.36, 0.62, 0.87, 8, { cast: false }));
    body.children.slice(-4).forEach(m => { m.rotation.x = Math.PI / 2; });
    const burner = torus(0.36, 0.06, 0x2f3447, 0, 0.9, 0); burner.rotation.x = Math.PI / 2; body.add(burner);
    const flames = new THREE.Group();
    for (let k = 0; k < 10; k++) {
      const a = k / 10 * Math.PI * 2;
      const f = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.13, 5), mat(0x4fb3ff, { emissive: 0x2a7fff, ei: 1 }));
      f.position.set(Math.cos(a) * 0.36, 0.955, Math.sin(a) * 0.36);
      flames.add(f);
    }
    for (let k = 0; k < 4; k++) {
      const a = k / 4 * Math.PI * 2 + Math.PI / 4;
      body.add(box(0.2, 0.13, 0.05, 0x2f3447, Math.cos(a) * 0.36, 0.9, Math.sin(a) * 0.36, { cast: false }));
      body.children[body.children.length - 1].rotation.y = -a;
    }
    flames.visible = false;
    body.add(flames);
    const hit = new THREE.Mesh(new THREE.BoxGeometry(1.86, 0.9, 1.76), new THREE.MeshBasicMaterial({ visible: false }));
    hit.position.set(0, 0.45, 0);
    hit.userData = { pick: 'stove', i };
    g.add(hit);
    const slot = new THREE.Group();
    slot.position.y = 0.88;
    body.add(slot);
    mergeStatic(body, o => o === flames || o === slot);
    const bar = new THREE.Group();
    bar.position.set(0, 0.901, 0.6);
    bar.rotation.x = -Math.PI / 2;
    body.add(bar);
    const steam = [];
    for (let k = 0; k < 4; k++) {
      const s = sph(0.12, 0xffffff, 0, 1.4, 0, { seg: 6, opacity: 0.6, cast: false });
      s.material = s.material.clone();
      s.userData.ph = k / 4;
      steam.push(s); g.add(s);
    }
    this.kitchen.add(g);
    const v = { group: g, body, slot, bar, segs: [], flames, hit, steam, dish: null, mode: 'empty', bounce: 0, appear: 1, segTotal: -1, segLeft: -1 };
    v.base = SS;
    g.scale.setScalar(0.01);
    return v;
  }

  buildBar(v, total) {
    v.bar.clear();
    v.segs = [];
    v.segTotal = total;
    v.segLeft = -1;
    const rim = new THREE.Mesh(pillGeo(BAR_W + 0.08, BAR_H + 0.08), mat(0xffffff));
    const well = new THREE.Mesh(pillGeo(BAR_W, BAR_H), mat(0x232838));
    well.position.z = 0.004;
    rim.receiveShadow = well.receiveShadow = true;
    v.bar.add(rim, well);
    const pad = 0.035, gap = 0.035, sw = (BAR_W - pad * 2 - gap * (total - 1)) / total, sh = BAR_H - pad * 2;
    for (let k = 0; k < total; k++) {
      const m = new THREE.Mesh(pillGeo(sw, sh), new THREE.MeshBasicMaterial({ color: SEG_OFF }));
      m.position.set(-BAR_W / 2 + pad + sw / 2 + k * (sw + gap), 0, 0.008);
      v.bar.add(m);
      v.segs.push(m);
    }
  }

  syncStoves() {
    const s = this.sim.s;
    while (this.stoveViews.length < s.stoves.length) this.stoveViews.push(this.makeStove(this.stoveViews.length));
    s.stoves.forEach((st, i) => {
      const v = this.stoveViews[i];
      const mode = !st.dish ? 'empty' : st.ready ? 'ready' : 'cook';
      if (mode !== v.mode || st.dish !== v.dish) {
        v.slot.clear();
        v.content = null;
        if (mode === 'cook') { const cw = cookware(st.dish); cw.position.y = 0.15; v.slot.add(cw); v.content = cw.userData.content; v.cw = cw; v.cwPop = 1; }
        if (mode === 'ready') { const dm = dishModel(st.dish); dm.scale.setScalar(1.25); dm.position.y = 0.16; v.slot.add(dm); v.dm = dm; v.pop = 1; }
        v.mode = mode; v.dish = st.dish;
        v.flames.visible = mode === 'cook';
      }
      const total = mode === 'ready' ? st.totalTaps : this.sim.st.taps;
      if (total !== v.segTotal) this.buildBar(v, total);
      const left = mode === 'ready' ? st.taps : 0;
      if (left !== v.segLeft) {
        v.segs.forEach((m, k) => { m.material.color.setHex(k < left ? SEG_ON : SEG_OFF); });
        v.segLeft = left;
      }
      if (v.cw) v.cw.visible = !this.flightSeats.has('st' + i);
      if (mode === 'cook' && v.content) {
        const k = Math.min(1, st.cook / this.sim.growTime(st.dish));
        v.content.scale.set(0.5 + k * 0.5, 1 + k * 2.5, 0.5 + k * 0.5);
        v.progress = k;
      }
    });
  }

  makeTable(ti, seats) {
    const [x, z] = TABLE_POS[ti];
    const g = new THREE.Group();
    g.position.set(x, 0, HALL_Z + z);
    const perSide = Math.ceil(seats / 2);
    const SP = 0.78;
    const L = perSide * SP + 0.35;
    const cloth = canvasTex(64, 64, (c, w, h) => {
      c.fillStyle = '#ffffff'; c.fillRect(0, 0, w, h);
      c.fillStyle = 'rgba(224,69,58,0.85)';
      for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) if ((i + j) % 2 === 0) c.fillRect(i * 16, j * 16, 16, 16);
    }, [Math.max(2, Math.round(L * 1.5)), 2]);
    const top = new THREE.Mesh(new THREE.BoxGeometry(L, 0.08, 1.6), toon({ map: cloth }));
    top.position.y = 0.78; top.castShadow = true; top.receiveShadow = true; g.add(top);
    [[-L / 2 + 0.15, -0.66], [-L / 2 + 0.15, 0.66], [L / 2 - 0.15, -0.66], [L / 2 - 0.15, 0.66]].forEach(([lx, lz]) => g.add(cyl(0.06, 0.07, 0.76, C.woodDark, lx, 0, lz, 10)));
    const seatPos = [];
    for (let k = 0; k < seats; k++) {
      const side = k % 2 === 0 ? -1 : 1, idx = Math.floor(k / 2);
      const zz = (idx - (perSide - 1) / 2) * SP;
      const chair = group(rbox(0.44, 0.46, 0.44, 0.12, C.wood, 0, 0, 0), rbox(0.44, 0.52, 0.1, 0.05, C.woodLight, 0, 0.42, side * 0.18), rbox(0.36, 0.06, 0.36, 0.08, [0xff6f61, 0x5ec8ff, 0xffd23f][ti % 3], 0, 0.46, 0, { cast: false }));
      chair.position.set(zz, 0, side * 1.08); chair.scale.setScalar(1.2);
      g.add(chair);
      const plate = cyl(0.25, 0.19, 0.03, C.white, zz, 0.82, side * 0.46, 14, { cast: false });
      g.add(plate);
      seatPos.push({ px: zz, pz: side * 0.46, cx: zz, cz: side * 1.2, side });
    }
    mergeStatic(g);
    const slots = seatPos.map(sp => { const s = new THREE.Group(); s.position.set(sp.px, 0.85, sp.pz); s.scale.setScalar(0.52); g.add(s); return s; });
    this.hall.add(g);
    return { group: g, seats, seatPos, slots, dish: seatPos.map(() => null), appear: 0, L };
  }

  syncTables() {
    const s = this.sim.s;
    s.tables.forEach((tb, ti) => {
      let v = this.tableViews[ti];
      if (!v || v.seats !== tb.seats.length) {
        const old = v;
        if (old) { this.hall.remove(old.group); disposeMerged(old.group); }
        v = this.makeTable(ti, tb.seats.length);
        if (old) v.appear = 1; else v.group.scale.setScalar(0.01);
        this.tableViews[ti] = v;
      }
      const sv = this.sim.serveTime();
      let first = -1, bo = Infinity;
      tb.seats.forEach((x, k) => { if (x && x.o < bo) { bo = x.o; first = k; } });
      tb.seats.forEach((seat, si) => {
        const key = ti + ':' + si;
        const flying = this.flightSeats.has(key);
        const want = seat && !flying ? seat.dish : null;
        if (want !== v.dish[si]) {
          v.slots[si].clear();
          if (want) v.slots[si].add(dishModel(want));
          v.dish[si] = want;
        }
        const sc = si === first ? 1 - 0.55 * Math.min(1, tb.t / sv) : 1;
        v.slots[si].scale.setScalar(0.52 * sc);
      });
    });
  }

  syncCounter() {
    const s = this.sim.s, st = this.sim.st;
    const n = s.storage.length;
    const counts = {};
    s.storage.forEach(d => counts[d] = (counts[d] || 0) + 1);
    const sig = st.autosell ? DISH_ORDER.filter(d => counts[d]).map(d => d + Math.min(4, Math.ceil(counts[d] / 4))).join() : (s.storage.slice(0, 6).join() + Math.min(6, n));
    if (sig !== this.counterSig) {
      this.counterSig = sig;
      this.counterStack.clear();
      if (st.autosell) {
        const ds = DISH_ORDER.filter(d => counts[d]);
        ds.forEach((d, k) => {
          const x = (k - (ds.length - 1) / 2) * 0.62;
          const m = Math.min(4, Math.ceil(counts[d] / 4));
          for (let j = 0; j < m; j++) { const dm = dishModel(d); dm.scale.setScalar(0.5); dm.position.set(x, j * 0.22, 0); this.counterStack.add(dm); }
        });
      } else {
        const m = Math.min(6, n);
        for (let j = 0; j < m; j++) {
          const dm = dishModel(s.storage[j]); dm.scale.setScalar(0.55);
          dm.position.set(((j % 3) - 1) * 0.75, Math.floor(j / 3) * 0.26, 0);
          this.counterStack.add(dm);
        }
      }
    }
    const showHall = this.hallOn;
    if (!this.dishPills) {
      this.dishPills = {};
      DISH_ORDER.forEach(d => { this.dishPills[d] = this.makeLabel('pill tag small', '0'); });
    }
    if (st.autosell) {
      const ds = DISH_ORDER.filter(d => counts[d]);
      this.placeLabel(this.counterLabel, 0, 0, 0, false);
      DISH_ORDER.forEach(d => {
        const k = ds.indexOf(d);
        const x = COUNTER_POS.x + (k - (ds.length - 1) / 2) * 0.62 * HS;
        if (this.dishPills[d].textContent !== String(counts[d] || 0)) this.dishPills[d].textContent = counts[d] || 0;
        this.placeLabel(this.dishPills[d], x, 0.62, COUNTER_POS.z + 0.82, showHall && k >= 0);
      });
    } else {
      DISH_ORDER.forEach(d => { this.placeLabel(this.dishPills[d], 0, 0, 0, false); });
      this.counterLabel.textContent = n;
      this.placeLabel(this.counterLabel, COUNTER_POS.x, 0.62, COUNTER_POS.z + 0.82, showHall);
    }
    this.waiter.visible = st.crateUnload;
    this.waiter2.visible = st.autosell;
    if (st.autosell) {
      const k = (s.autoT / this.sim.autoInterval());
      this.autoLabel.style.setProperty('--p', (k * 100).toFixed(1));
      this.placeLabel(this.autoLabel, COUNTER_POS.x + 2.7, 3.0, COUNTER_POS.z + 0.4, showHall);
    } else this.placeLabel(this.autoLabel, 0, 0, 0, false);
  }

  syncTickets() {
    const q = this.sim.s.queue;
    this.tickets.forEach((m, i) => {
      const d = q[i];
      m.visible = !!d;
      if (d && m.material.map !== this.ticketTex[d]) { m.material.map = this.ticketTex[d]; m.material.needsUpdate = true; }
      m.rotation.z = Math.sin(this.time * 2 + i) * 0.06;
    });
  }

  syncHelpers(dt) {
    const s = this.sim.s;
    while (this.helperViews.length < s.helpers.length) {
      const p = person({ shirt: 0xffffff, pants: 0x3a3a3a, hat: 'toque', apron: 0xe0453a, scale: 1.15 });
      this.kitchen.add(p);
      const cup = group(cyl(0.08, 0.07, 0.16, 0xffffff, 0, 0, 0, 8));
      cup.position.set(0, 1.05, 0.3); cup.visible = false; p.add(cup);
      this.helperViews.push({ mesh: p, cup, x: s.helpers[this.helperViews.length].x, z: s.helpers[this.helperViews.length].z });
      if (this.stationPads[this.helperViews.length - 1]) this.stationPads[this.helperViews.length - 1].visible = true;
    }
    s.helpers.forEach((h, i) => {
      const v = this.helperViews[i];
      const dx = h.x - v.x, dz = h.z - v.z;
      const moving = Math.hypot(dx, dz) > 0.001;
      if (moving) v.mesh.rotation.y = Math.atan2(dx, dz);
      v.x = h.x; v.z = h.z;
      v.mesh.position.set(h.x, 0, h.z);
      if (h.state === 'serve') { v.mesh.rotation.y = Math.PI; animatePerson(v.mesh, 'tap', this.time); }
      else if (h.state === 'walk' || h.state === 'return') animatePerson(v.mesh, 'walk', this.time, this.sim.st.droneSpeed * 0.7);
      else { animatePerson(v.mesh, 'idle', this.time); if (h.state === 'rest') v.mesh.rotation.y = 0; }
      v.cup.visible = h.state === 'rest';
    });
  }

  spawnGuest(x, z) {
    const g = person({ shirt: GUEST_SHIRTS[Math.floor(Math.random() * GUEST_SHIRTS.length)], pants: [0x3d4f73, 0x5a4636, 0x2b2b2b, 0x6b7f99][Math.floor(Math.random() * 4)], skin: SKINS[Math.floor(Math.random() * SKINS.length)], hat: GUEST_HATS[Math.floor(Math.random() * GUEST_HATS.length)], hatColor: [0xe0453a, 0x4aa3df, 0x5a3a22, 0x2b2b2b, 0xf7c843][Math.floor(Math.random() * 5)], scale: (0.8 + Math.random() * 0.1) * HS * 1.1 });
    g.position.set(x, 0, z);
    this.hall.add(g);
    const guest = { mesh: g, state: 'wander', tx: x, tz: z, wait: 0, seat: null, speed: 1.6 + Math.random() * 0.6 };
    this.pickWander(guest);
    this.guests.push(guest);
    return guest;
  }

  buildNav() {
    const n = this.nav, Z = HALL_Z;
    n.clear();
    n.blockRect(-5.4, Z - 20, 5.4, Z - 14.55);
    [-4.6, 4.6].forEach(x => n.blockCircle(x, Z - 14.95, 0.55));
    n.blockRect(COUNTER_POS.x - 2.25, COUNTER_POS.z - 0.95, COUNTER_POS.x + 2.25, COUNTER_POS.z + 0.95);
    [[COUNTER_POS.x + 2.7, COUNTER_POS.z + 0.4], [COUNTER_POS.x - 2.7, COUNTER_POS.z + 0.4]].forEach(([x, z]) => n.blockCircle(x, z, 0.4));
    n.blockCircle(-5.9, Z + 1.6, 1.35);
    n.blockRect(5.1, Z + 2.6, 6.1, Z + 3.5);
    [[6.6, Z + 0.2], [-6.7, Z - 8.2], [6.7, Z - 9.0], [-8.6, Z - 3.6], [8.6, Z - 3.6]].forEach(([x, z]) => n.blockCircle(x, z, 0.35));
    for (let i = 0; i < 13; i++) { const side = i < 7 ? -1 : 1, z = Z - 12.5 + (i % 7) * 2.6; n.blockCircle(side * 8.2, z, 0.6); }
    n.blockRect(-7.5, Z + 6.0, -3.7, Z + 7.2); n.blockRect(5.9, Z + 6.0, 8.5, Z + 7.2);
    [[-3.7, Z + 7.5], [1.9, Z + 7.6], [-9.4, Z + 6.4], [9.6, Z + 6.2]].forEach(([x, z]) => n.blockCircle(x, z, 0.75));
    n.blockRect(-10.5, Z + 8.0 - 0.3, 10.5, Z + 8.0);
    this.tableViews.forEach(v => {
      if (!v) return;
      const p = v.group.position;
      n.blockRect(p.x - v.L / 2 - 0.12, p.z - 1.36, p.x + v.L / 2 + 0.12, p.z + 1.36);
    });
  }

  ensureNav() {
    const key = this.tableViews.map(v => v ? v.seats : 0).join(',');
    if (key === this.navKey) return;
    this.navKey = key;
    this.buildNav();
    this.guests.forEach(g => {
      if (g.state === 'wander' || g.state === 'leave') this.routeTo(g, g.goalX ?? g.tx, g.goalZ ?? g.tz);
      else if (g.state === 'toSeat' && g.seat) this.routeToSeat(g);
      else if (g.state === 'idle' && !this.nav.isFree(g.mesh.position.x, g.mesh.position.z)) this.pickWander(g);
    });
  }

  routeTo(g, x, z) {
    g.goalX = x; g.goalZ = z;
    const m = g.mesh.position;
    g.path = this.nav.path(m.x, m.z, x, z);
    const last = g.path[g.path.length - 1] || { x, z };
    g.tx = last.x; g.tz = last.z;
  }

  routeToSeat(g) {
    const tv = this.tableViews[g.seat.t], sp = tv && tv.seatPos[g.seat.s];
    if (!sp) return;
    const cx = tv.group.position.x + sp.cx, cz = tv.group.position.z + sp.cz;
    const ap = this.nav.nearestFree(cx, tv.group.position.z + sp.side * 1.75);
    const m = g.mesh.position;
    g.path = [...this.nav.path(m.x, m.z, ap.x, ap.z), { x: cx, z: cz }];
    g.tx = cx; g.tz = cz;
  }

  pickWander(g) {
    const spots = [[-5.5, 1.5], [5.5, 1.0], [-3.5, 0.6], [3.6, 0.8], [-6.4, -6.8], [6.4, -6.8], [-1.6, 1.6], [1.8, 1.9], [0, -10.4], [0, -6.8], [-6.4, -10.4], [6.4, -10.4], [-4.5, -1.8], [4.5, -1.8], [-3, 5.2], [3, 5.4], [0, 6.2]];
    const [x, z] = spots[Math.floor(Math.random() * spots.length)];
    const p = this.nav.nearestFree(x + (Math.random() - 0.5) * 1.4, HALL_Z + z + (Math.random() - 0.5) * 1.2);
    g.state = 'wander';
    this.routeTo(g, p.x, p.z);
  }

  updateGuests(dt) {
    const s = this.sim.s;
    if (this.guestsInit) this.ensureNav();
    const want = Math.min(26, 6 + s.tables.length * 2 + Math.floor(this.sim.freeSeats() < 3 ? 2 : 0));
    let active = this.guests.filter(g => g.state !== 'leave').length;
    if (!this.guestsInit) {
      this.guestsInit = true;
      this.ensureNav();
      for (let i = 0; i < Math.min(want, 8); i++) { const g = this.spawnGuest(0, HALL_Z + 5); this.pickWander(g); g.mesh.position.set(g.tx, 0, g.tz); g.path = []; }
      active = this.guests.length;
    }
    this.spawnT = (this.spawnT || 0) - dt;
    if (active < want && this.spawnT <= 0) {
      this.spawnGuest(Math.random() < 0.5 ? -9.8 : 9.8, HALL_Z + 4.6 + Math.random() * 1.2);
      this.spawnT = 2.2;
    }
    const assigned = new Set(this.guests.filter(g => g.seat).map(g => g.seat.t + ':' + g.seat.s));
    s.tables.forEach((tb, ti) => tb.seats.forEach((seat, si) => {
      if (!seat || assigned.has(ti + ':' + si) || !this.tableViews[ti]) return;
      const sw = this.seatWorld(ti, si);
      let best = null, bd = 1e9;
      this.guests.forEach(g => { if (g.state === 'wander' || g.state === 'idle') { const d = Math.hypot(g.mesh.position.x - sw.x, g.mesh.position.z - sw.z); if (d < bd) { bd = d; best = g; } } });
      if (!best) best = this.spawnGuest(sw.x < 0 ? -9.8 : 9.8, HALL_Z + 5.0);
      const tv = this.tableViews[ti], sp = tv.seatPos[si];
      best.seat = { t: ti, s: si };
      best.state = 'toSeat';
      this.routeToSeat(best);
      best.face = sp.side < 0 ? 0 : Math.PI;
      assigned.add(ti + ':' + si);
    }));
    for (let i = this.guests.length - 1; i >= 0; i--) {
      const g = this.guests[i];
      const m = g.mesh;
      if (g.seat && g.state !== 'leave') {
        const seat = s.tables[g.seat.t]?.seats[g.seat.s];
        if (!seat) { g.seat = null; this.pickWander(g); }
      }
      if (g.state === 'sit') {
        animatePerson(m, 'sit', this.time);
        continue;
      }
      if (g.state === 'idle') {
        g.wait -= dt;
        animatePerson(m, 'idle', this.time);
        if (g.wait <= 0) this.pickWander(g);
        continue;
      }
      while (g.path && g.path.length > 1 && Math.hypot(g.path[0].x - m.position.x, g.path[0].z - m.position.z) < 0.05) g.path.shift();
      const wp = g.path && g.path.length ? g.path[0] : { x: g.tx, z: g.tz };
      const fd = Math.hypot(g.tx - m.position.x, g.tz - m.position.z);
      const dx = wp.x - m.position.x, dz = wp.z - m.position.z, d = Math.hypot(dx, dz);
      const sp = g.state === 'toSeat' ? 3.2 : g.state === 'leave' ? 2.2 : g.speed;
      if (fd < 0.08 || (d < 0.08 && (!g.path || g.path.length <= 1))) {
        g.path = [];
        if (g.state === 'toSeat') { g.state = 'sit'; m.rotation.y = g.face; m.position.set(g.tx, 0.32, g.tz); }
        else if (g.state === 'leave') { this.hall.remove(m); disposeMerged(m); this.guests.splice(i, 1); }
        else { g.state = 'idle'; g.wait = 1 + Math.random() * 4; }
        continue;
      }
      if (d < 1e-4) { if (g.path && g.path.length) g.path.shift(); continue; }
      const step = Math.min(d, sp * dt);
      m.position.x += dx / d * step; m.position.z += dz / d * step; m.position.y = 0;
      const ang = Math.atan2(dx, dz);
      let da = ang - m.rotation.y; while (da > Math.PI) da -= Math.PI * 2; while (da < -Math.PI) da += Math.PI * 2;
      m.rotation.y += da * Math.min(1, dt * 12);
      animatePerson(m, 'walk', this.time, sp / 2);
    }
  }

  guestLeave(ti, si) {
    const g = this.guests.find(x => x.seat && x.seat.t === ti && x.seat.s === si);
    if (!g) return;
    g.seat = null;
    g.mesh.position.y = 0;
    if (Math.random() < 0.6) { g.state = 'leave'; this.routeTo(g, Math.random() < 0.5 ? -9.8 : 9.8, HALL_Z + 5.2); }
    else this.pickWander(g);
  }

  flyDish(dish, from, to, delay, key, onDone) {
    const m = dishModel(dish);
    m.scale.setScalar(0.52);
    this.flyMesh(m, this.hall, from, to, delay, key, onDone, 0.45, 1.4);
  }

  flyMesh(m, parent, from, to, delay, key, onDone, dur, arc, spin) {
    m.visible = false;
    parent.add(m);
    if (key) this.flightSeats.set(key, (this.flightSeats.get(key) || 0) + 1);
    this.flying.push({ m, parent, from, to, t: -delay, d: dur, key, onDone, arc, spin });
  }

  updateFlying(dt) {
    for (let i = this.flying.length - 1; i >= 0; i--) {
      const f = this.flying[i];
      f.t += dt;
      if (f.t < 0) continue;
      f.m.visible = true;
      const k = Math.min(1, f.t / f.d);
      f.m.position.set(f.from.x + (f.to.x - f.from.x) * k, f.from.y + (f.to.y - f.from.y) * k + Math.sin(k * Math.PI) * f.arc, f.from.z + (f.to.z - f.from.z) * k);
      if (f.spin) { f.m.rotation.z = k * Math.PI * 2; f.m.scale.setScalar(1 - k * 0.5); }
      if (k >= 1) {
        f.parent.remove(f.m);
        this.flying.splice(i, 1);
        if (f.key) { const n = this.flightSeats.get(f.key) - 1; if (n <= 0) this.flightSeats.delete(f.key); else this.flightSeats.set(f.key, n); }
        f.onDone && f.onDone();
      }
    }
  }

  onEvent(e) {
    if (e.type === 'tap' || e.type === 'served') {
      const v = this.stoveViews[e.stove]; if (v) v.bounce = 1;
    }
    if (e.type === 'placed') {
      const from = { x: COUNTER_POS.x, y: 1.3, z: COUNTER_POS.z };
      const to = this.seatWorld(e.table, e.seat);
      this.flyDish(e.dish, from, { x: to.x, y: 0.88, z: to.z }, Math.min(1.2, e.idx * 0.05), e.table + ':' + e.seat);
    }
    if (e.type === 'sold') this.guestLeave(e.table, e.seat);
    if (e.type === 'plant' && this.kitchenOn && this.chef) {
      const p = stovePos(e.stove);
      const v = this.stoveViews[e.stove];
      if (v) v.landKey = 'st' + e.stove;
      this.chefYaw = Math.atan2(p.x - CHEF_POS.x, p.z - CHEF_POS.z);
      this.chefThrow = 1;
      const m = cookware(e.dish);
      m.scale.setScalar(SS * 0.9);
      this.flyMesh(m, this.kitchen, { x: CHEF_POS.x, y: 2.3, z: CHEF_POS.z - 0.6 }, { x: p.x, y: 1.25, z: p.z }, 0.12, 'st' + e.stove, () => { if (v) v.bounce = 0.8; }, 0.55, 2.4, false);
    }
  }

  update(dt) {
    this.time += dt;
    this.updateCamera(dt);
    this.syncStoves();
    this.syncTickets();
    this.syncHelpers(dt);
    this.syncTables();
    this.syncCounter();
    this.updateGuests(dt);
    this.updateFlying(dt);
    if (this.chef) {
      const u = this.chef.userData;
      if (this.chefThrow > 0) {
        this.chefThrow = Math.max(0, this.chefThrow - dt * 3.2);
        const k = 1 - this.chefThrow;
        const target = this.chefYaw;
        this.chef.rotation.y += wrapAngle(target - this.chef.rotation.y) * Math.min(1, dt * 16);
        const swing = k < 0.35 ? -2.8 * (k / 0.35) : -2.8 + (k - 0.35) / 0.65 * 2.4;
        u.armL.rotation.x = swing; u.armR.rotation.x = swing;
        u.body.position.y = Math.sin(k * Math.PI) * 0.08;
        u.body.rotation.x = k < 0.35 ? -0.12 : 0.1 * (1 - k);
      } else {
        this.chef.rotation.y += wrapAngle(Math.PI - this.chef.rotation.y) * Math.min(1, dt * 4);
        u.legL.rotation.x = 0; u.legR.rotation.x = 0;
        u.armL.rotation.x = -1.05 + Math.sin(this.time * 3) * 0.08;
        u.armR.rotation.x = -1.25 + Math.max(0, Math.sin(this.time * 13)) * 0.45;
        u.body.rotation.x = 0.12;
        u.body.position.y = Math.abs(Math.sin(this.time * 13)) * 0.015;
      }
    }
    this.stoveViews.forEach((v, i) => {
      v.appear = Math.min(1, (v.appearT = (v.appearT || 0) + dt * 2.5));
      const a = v.appear, ea = a < 1 ? 1 + Math.sin(a * Math.PI) * 0.25 - (1 - a) : 1;
      v.group.scale.setScalar(Math.max(0.01, ea) * SS);
      if (v.bounce > 0) { v.bounce = Math.max(0, v.bounce - dt * 5); const b = Math.sin(v.bounce * Math.PI) * 0.12; v.body.scale.set(1 + b, 1 - b, 1 + b); }
      else v.body.scale.set(1, 1, 1);
      if (v.mode === 'ready' && v.dm) {
        v.pop = Math.max(0, (v.pop || 0) - dt * 3);
        v.dm.position.y = 0.16 + Math.abs(Math.sin(this.time * 3 + i)) * 0.08;
        v.dm.scale.setScalar(1.25 * (1 + Math.sin(v.pop * Math.PI) * 0.3));
        v.dm.rotation.y += dt * 0.6;
      }
      if (v.flames.visible) v.flames.children.forEach((f, k) => { f.scale.y = 0.7 + Math.abs(Math.sin(this.time * 14 + k * 1.7)) * 0.6; });
      v.steam.forEach(s => {
        s.visible = v.mode === 'cook';
        if (!s.visible) return;
        const ph = (this.time * 0.6 + s.userData.ph) % 1;
        s.position.set(Math.sin(ph * 6 + i) * 0.15, 1.45 + ph * 1.3, Math.cos(ph * 5) * 0.1);
        s.scale.setScalar(0.6 + ph * 1.2);
        s.material.opacity = 0.55 * (1 - ph);
      });
    });
    this.tableViews.forEach(v => {
      if (v.appear < 1) { v.appear = Math.min(1, v.appear + dt * 2.5); const a = v.appear; v.group.scale.setScalar(Math.max(0.01, 1 + Math.sin(a * Math.PI) * 0.2 - (1 - a))); }
    });
    this.clouds.forEach(c => { c.position.x += dt * 1.2; if (c.position.x > 40) c.position.x = -40; });
    this.renderer.render(this.scene, this.camera);
  }
}
