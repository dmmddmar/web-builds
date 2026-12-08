import { BALANCE as B, DISHES, DISH_ORDER } from './data.js';
import { UPGRADES } from './upgrades.js';

export const UP = Object.fromEntries(UPGRADES.map(u => [u.id, u]));

export const STOVE_COLS = 3;
export const STOVE_DX = 3.0;
export const STOVE_DZ = 2.9;
export const STOVE_Z0 = 4.6;
export const STOVE_FRONT = 1.45;

export function stovePos(i) {
  const row = Math.floor(i / STOVE_COLS), col = i % STOVE_COLS;
  return { x: (col - 1) * STOVE_DX, z: STOVE_Z0 - row * STOVE_DZ, row, col };
}

export const HELPER_STATIONS = [{ x: -3.8, z: 8.6 }, { x: 3.8, z: 8.6 }];

export function newState(now) {
  const s = {
    v: 1,
    now,
    coins: B.startCoins,
    earned: 0,
    bought: {},
    unlocked: [],
    enabled: {},
    devOff: {},
    stoves: [],
    queue: [],
    plantT: 0,
    storage: [],
    tables: [],
    seq: 0,
    helpers: [],
    autoT: 0,
    boostUntil: 0,
    waterAt: 0,
    sales: [],
    seen: {},
    finale: false,
  };
  for (let i = 0; i < B.stoves; i++) s.stoves.push(emptyStove());
  syncTables(s);
  return s;
}

function emptyStove() {
  return { dish: null, cook: 0, ready: false, taps: 0, dropped: 0, yield: 0, totalTaps: 0 };
}

export function stats(s) {
  const st = {
    stoves: B.stoves, storage: B.storage, growth: 0, planting: 0, tables: B.tables, seats: B.seats,
    sellSpeed: 0, price: 0, taps: B.taps, tapArea: 1, drones: 0, droneSpeed: 1, droneTap: 1, droneRest: 1,
    crateUnload: false, autosell: false, autoSpeed: 0, yield: {},
  };
  for (const id in s.bought) {
    const u = UP[id];
    if (!u) continue;
    for (const [k, v, tag] of u.eff) {
      switch (k) {
        case 'beds': st.stoves += v; break;
        case 'storage': st.storage += v; break;
        case 'growth': st.growth += v; break;
        case 'planting': st.planting += v; break;
        case 'stalls': st.tables += v; break;
        case 'slots': st.seats += v; break;
        case 'sellSpeed': st.sellSpeed += v; break;
        case 'price': st.price += v; break;
        case 'taps': st.taps += v; break;
        case 'tapArea': st.tapArea = Math.max(st.tapArea, 2 * v + 1); break;
        case 'drones': st.drones += v; break;
        case 'droneSpeed': st.droneSpeed *= 1 + v / 100; break;
        case 'droneHarvestSpeed': st.droneTap *= 1 + v / 100; break;
        case 'droneRefuelSpeed': st.droneRest *= 1 + v / 100; break;
        case 'crateUnload': st.crateUnload = true; break;
        case 'autosell': st.autosell = true; break;
        case 'autosellSpeed': st.autoSpeed += v; break;
        case 'yield': st.yield[tag] = (st.yield[tag] || 0) + v; break;
      }
    }
  }
  st.taps = Math.max(1, st.taps);
  st.stoves = Math.min(B.maxStoves, st.stoves);
  return st;
}

export class Sim {
  constructor(state) {
    this.s = state;
    this.events = [];
    this.recalc();
  }

  recalc() {
    this.st = stats(this.s);
    const s = this.s;
    while (s.stoves.length < this.st.stoves) s.stoves.push(emptyStove());
    while (s.helpers.length < this.st.drones) {
      const p = HELPER_STATIONS[s.helpers.length % HELPER_STATIONS.length];
      s.helpers.push({ x: p.x, z: p.z, state: 'idle', target: -1, timer: 0, energy: B.helperWork, home: s.helpers.length });
    }
    syncTables(s, this.st);
    this.fillQueue();
  }

  emit(e) { this.events.push(e); }

  enabledDishes() {
    return DISH_ORDER.filter(d => this.s.enabled[d] && !this.s.devOff[d]);
  }

  randomDish() {
    const list = this.enabledDishes();
    if (!list.length) return null;
    return list[Math.floor(Math.random() * list.length)];
  }

  fillQueue() {
    const s = this.s;
    const list = this.enabledDishes();
    s.queue = s.queue.filter(d => list.includes(d));
    while (list.length && s.queue.length < B.queueLen) s.queue.push(this.randomDish());
  }

  growTime(d) { return DISHES[d].grow / (1 + this.st.growth / 100); }
  plantInterval() { return B.plantInterval / (1 + this.st.planting / 100); }
  dishPrice(d) { return Math.round(DISHES[d].price * (1 + this.st.price / 100)); }
  dishYield(d) { return DISHES[d].yield + (this.st.yield[d] || 0); }
  serveTime() { return B.serveTime / (1 + this.st.sellSpeed / 100); }
  autoInterval() { return B.autoInterval / (1 + this.st.autoSpeed / 100); }
  boosted() { return this.s.boostUntil > this.s.now; }
  storageRoom() { return this.st.storage - this.s.storage.length; }
  storageFull() { return this.storageRoom() <= 0; }

  plant(i, dish) {
    const st = this.s.stoves[i];
    st.dish = dish; st.cook = 0; st.ready = false;
    st.totalTaps = this.st.taps; st.taps = this.st.taps; st.dropped = 0; st.yield = this.dishYield(dish);
    this.emit({ type: 'plant', stove: i, dish });
  }

  step(dt) {
    const s = this.s;
    s.now += dt;
    const emptyIdx = s.stoves.findIndex(x => !x.dish);
    if (emptyIdx >= 0 && s.queue.length) {
      s.plantT += dt;
      const iv = this.plantInterval();
      while (s.plantT >= iv) {
        s.plantT -= iv;
        const idx = s.stoves.findIndex(x => !x.dish);
        if (idx < 0 || !s.queue.length) { s.plantT = 0; break; }
        const d = s.queue.shift();
        this.plant(idx, d);
        this.fillQueue();
      }
    } else s.plantT = Math.min(s.plantT, this.plantInterval());

    s.stoves.forEach((st, i) => {
      if (st.dish && !st.ready) {
        st.cook += dt;
        if (st.cook >= this.growTime(st.dish)) { st.ready = true; this.emit({ type: 'ready', stove: i }); }
      }
    });

    this.stepHelpers(dt);
    this.stepTables(dt);

    if (this.st.autosell) {
      s.autoT += dt;
      const iv = this.autoInterval();
      if (s.autoT >= iv) {
        s.autoT -= iv;
        const n = this.unload(9999, 'auto');
        if (n === 0) s.autoT = Math.min(s.autoT, iv * 0.5);
      }
    }
    const cut = s.now - 600;
    while (s.sales.length && s.sales[0][0] < cut) s.sales.shift();
  }

  tapStove(i, source = 'player') {
    const st = this.s.stoves[i];
    if (!st || !st.dish || !st.ready) return { ok: false };
    if (this.storageFull()) { this.emit({ type: 'storageFull', stove: i, source }); return { ok: false, full: true }; }
    st.taps -= 1;
    const done = st.totalTaps - st.taps;
    const target = Math.round(st.yield * done / st.totalTaps);
    let drop = target - st.dropped;
    st.dropped = target;
    const room = this.storageRoom();
    const put = Math.min(drop, room);
    for (let k = 0; k < put; k++) this.s.storage.push(st.dish);
    const dish = st.dish;
    this.emit({ type: 'tap', stove: i, dish, n: put, source, left: st.taps });
    if (st.taps <= 0) {
      Object.assign(st, emptyStove());
      this.emit({ type: 'served', stove: i, dish, source });
    }
    return { ok: true, n: put, dish };
  }

  tapArea(i) {
    const area = this.st.tapArea;
    const p0 = stovePos(i);
    const ready = this.s.stoves.map((x, k) => ({ k, x })).filter(o => o.x.ready && o.k !== i);
    ready.sort((a, b) => {
      const pa = stovePos(a.k), pb = stovePos(b.k);
      const da = Math.abs(pa.row - p0.row) * 1.01 + Math.abs(pa.col - p0.col);
      const db = Math.abs(pb.row - p0.row) * 1.01 + Math.abs(pb.col - p0.col);
      return da - db;
    });
    const res = [this.tapStove(i)];
    if (res[0].full) return res;
    for (let k = 0; k < area - 1 && k < ready.length; k++) res.push(this.tapStove(ready[k].k, 'area'));
    return res;
  }

  stepHelpers(dt) {
    const s = this.s, st = this.st;
    const speed = B.helperSpeed * st.droneSpeed;
    const tapIv = B.helperTapInterval / st.droneTap;
    const rest = B.helperRest / st.droneRest;
    s.helpers.forEach((h, hi) => {
      const home = HELPER_STATIONS[h.home % HELPER_STATIONS.length];
      let t = dt;
      let guard = 0;
      while (t > 0 && guard++ < 50) {
        if (h.state === 'rest') {
          h.timer -= t; t = 0;
          if (h.timer <= 0) { t = -h.timer; h.state = 'idle'; h.energy = B.helperWork; this.emit({ type: 'helperRested', helper: hi }); }
          continue;
        }
        if (h.state === 'idle') {
          const tgt = this.pickTarget(h, hi);
          if (tgt < 0) { h.energy = Math.min(B.helperWork, h.energy + t * 0.5); t = 0; continue; }
          h.target = tgt; h.state = 'walk';
          continue;
        }
        if (h.state === 'walk' || h.state === 'return') {
          let tx, tz;
          if (h.state === 'walk') {
            const stv = s.stoves[h.target];
            if (!stv || !stv.ready || this.storageFull()) { h.state = 'return'; h.target = -1; continue; }
            const p = stovePos(h.target); tx = p.x; tz = p.z + STOVE_FRONT;
          } else { tx = home.x; tz = home.z; }
          const dx = tx - h.x, dz = tz - h.z, d = Math.hypot(dx, dz);
          const can = speed * t;
          if (h.state === 'walk') h.energy -= t;
          if (d <= can) {
            h.x = tx; h.z = tz;
            const used = d / speed; t -= used;
            if (h.state === 'walk') { h.state = 'serve'; h.timer = tapIv; }
            else if (h.energy <= 0) { h.state = 'rest'; h.timer = rest; this.emit({ type: 'helperRest', helper: hi }); }
            else h.state = 'idle';
          } else {
            h.x += dx / d * can; h.z += dz / d * can; t = 0;
          }
          continue;
        }
        if (h.state === 'serve') {
          const stv = s.stoves[h.target];
          if (!stv || !stv.ready) { h.state = h.energy > 0 ? 'idle' : 'return'; if (h.state === 'idle') { const n = this.pickTarget(h, hi); if (n >= 0) { h.target = n; h.state = 'walk'; } else h.state = 'return'; } continue; }
          if (this.storageFull()) { h.state = 'return'; continue; }
          h.timer -= t; h.energy -= t;
          if (h.timer > 0) { t = 0; continue; }
          t = -h.timer; h.timer = tapIv;
          this.tapStove(h.target, 'helper' + hi);
          this.emit({ type: 'helperTap', helper: hi, stove: h.target });
          if (!s.stoves[h.target].ready) {
            if (h.energy <= 0) { h.state = 'return'; h.target = -1; }
            else {
              const n = this.pickTarget(h, hi);
              if (n >= 0) { h.target = n; h.state = 'walk'; } else { h.state = 'return'; h.target = -1; }
            }
          }
        }
      }
    });
  }

  pickTarget(h, hi) {
    if (this.storageFull()) return -1;
    const taken = new Set(this.s.helpers.filter((o, k) => k !== hi && (o.state === 'walk' || o.state === 'serve')).map(o => o.target));
    let best = -1, bd = 1e9;
    this.s.stoves.forEach((st, i) => {
      if (!st.ready || taken.has(i)) return;
      const p = stovePos(i);
      const d = Math.hypot(p.x - h.x, p.z + STOVE_FRONT - h.z);
      if (d < bd) { bd = d; best = i; }
    });
    return best;
  }

  stepTables(dt) {
    const s = this.s;
    const sv = this.serveTime();
    s.tables.forEach((tb, ti) => {
      const occ = tb.seats.filter(x => x).length;
      if (!occ) { tb.t = 0; return; }
      tb.t += dt;
      while (tb.t >= sv) {
        tb.t -= sv;
        let si = -1, best = Infinity;
        tb.seats.forEach((x, k) => { if (x && x.o < best) { best = x.o; si = k; } });
        if (si < 0) { tb.t = 0; break; }
        const d = tb.seats[si].dish;
        tb.seats[si] = null;
        const coins = this.dishPrice(d) * (this.boosted() ? 2 : 1);
        s.coins += coins; s.earned += coins;
        s.sales.push([s.now, coins]);
        this.emit({ type: 'sold', table: ti, seat: si, dish: d, coins });
        if (!tb.seats.some(x => x)) { tb.t = 0; break; }
      }
    });
  }

  freeSeats() {
    let n = 0;
    this.s.tables.forEach(tb => tb.seats.forEach(x => { if (!x) n++; }));
    return n;
  }

  unload(max, source = 'player') {
    const s = this.s;
    let n = 0;
    while (n < max && s.storage.length) {
      let bt = -1, bf = -1;
      s.tables.forEach((tb, ti) => {
        const f = tb.seats.filter(x => !x).length;
        if (f > bf) { bf = f; bt = ti; }
      });
      if (bt < 0 || bf <= 0) break;
      const tb = s.tables[bt];
      const si = tb.seats.findIndex(x => !x);
      const d = s.storage.shift();
      tb.seats[si] = { dish: d, o: ++s.seq };
      s.seen[d] = true;
      this.emit({ type: 'placed', table: bt, seat: si, dish: d, source, idx: n });
      n++;
    }
    return n;
  }

  tapCounter() {
    if (!this.s.storage.length) return { ok: false, empty: true };
    const n = this.unload(this.st.crateUnload ? 9999 : 1, 'player');
    if (!n) { this.emit({ type: 'tablesFull' }); return { ok: false, busy: true }; }
    return { ok: true, n };
  }

  canBuy(id) {
    const u = UP[id];
    if (!u || this.s.bought[id]) return false;
    return u.req.every(r => this.s.bought[r]);
  }

  buy(id, free = false) {
    const u = UP[id];
    if (!this.canBuy(id)) return false;
    if (!free && this.s.coins < u.price) return false;
    if (!free) this.s.coins -= u.price;
    this.s.bought[id] = true;
    for (const [k, v, tag] of u.eff) {
      if (k === 'unlock') {
        if (!this.s.unlocked.includes(tag)) this.s.unlocked.push(tag);
        this.s.enabled[tag] = true;
      }
      if (k === 'focus') {
        for (const d in this.s.enabled) this.s.enabled[d] = d === tag;
        this.s.queue = [];
      }
    }
    this.recalc();
    this.emit({ type: 'bought', id });
    return true;
  }

  unbuy(id) {
    delete this.s.bought[id];
    this.recalc();
  }

  water() {
    let n = 0;
    this.s.stoves.forEach((st, i) => {
      if (st.dish && !st.ready) { st.cook = this.growTime(st.dish); st.ready = true; n++; this.emit({ type: 'ready', stove: i, water: true }); }
    });
    return n;
  }

  ripenAll() { return this.water(); }

  plantAllNow() {
    const s = this.s;
    s.stoves.forEach((st, i) => {
      if (!st.dish && s.queue.length) { this.plant(i, s.queue.shift()); this.fillQueue(); }
    });
  }

  recentIncome(window) {
    const cut = this.s.now - window;
    return this.s.sales.reduce((a, [tt, c]) => a + (tt >= cut ? c : 0), 0);
  }

  allBought() { return UPGRADES.every(u => this.s.bought[u.id]); }

  readyCount() { return this.s.stoves.filter(x => x.ready).length; }
  growingCount() { return this.s.stoves.filter(x => x.dish && !x.ready).length; }
  affordableCount() { return UPGRADES.filter(u => this.canBuy(u.id) && this.s.coins >= u.price).length; }
  affordableIn(zone) { return UPGRADES.filter(u => u.zone === zone && this.canBuy(u.id) && this.s.coins >= u.price).length; }

  catchUp(seconds) {
    let left = Math.min(seconds, 24 * 3600);
    const step = left > 3600 ? 1 : 0.25;
    while (left > 0) { const d = Math.min(step, left); this.step(d); left -= d; }
    this.events.length = 0;
  }
}

export function syncTables(s, st) {
  const nT = st ? st.tables : B.tables, nS = st ? st.seats : B.seats;
  while (s.tables.length < nT) s.tables.push({ seats: [], t: 0 });
  s.tables.forEach(tb => { while (tb.seats.length < nS) tb.seats.push(null); });
}
