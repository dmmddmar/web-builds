import { t } from './data.js';
import { UPGRADES } from './upgrades.js';

const FIRST_UPGRADE = UPGRADES.find(u => u.id === 'bed_1');

const MAIN = ['tut_cook', 'tut_serve', 'tut_upgrade'];
const ALL = [...MAIN, 'hint_stalls_busy', 'hint_storage_full'];

export class Tutorial {
  constructor(game, saved) {
    this.g = game;
    this.state = saved || { done: {} };
    if (this.state.done.first_upgrade) MAIN.forEach(n => this.state.done[n] = true);
    this.waiters = [];
    this.running = null;
    this.gate = null;
    this.tok = null;
  }

  names() { return ALL; }
  isDone(n) { return !!this.state.done[n]; }
  mainDone() { return MAIN.every(n => this.state.done[n]); }

  wait(cond) {
    const tok = this.tok;
    return new Promise(res => this.waiters.push({ cond, res, tok }));
  }
  sleep(sec) { const end = performance.now() + sec * 1000; return this.wait(() => performance.now() >= end); }

  tick() {
    for (let i = this.waiters.length - 1; i >= 0; i--) {
      const w = this.waiters[i];
      if (w.tok !== this.tok || w.tok?.dead) { this.waiters.splice(i, 1); continue; }
      let ok = false;
      try { ok = w.cond(); } catch (e) { ok = false; }
      if (ok) { this.waiters.splice(i, 1); w.res(); }
    }
  }

  allowDom(target) {
    if (!this.gate) return true;
    if (target.closest('#btnDev') || target.closest('.devdim') || target.closest('.m-ok') || target.closest('#ad') || target.closest('.mentor .m-box')) return true;
    const list = this.gate.dom || [];
    return list.some(sel => target.closest(sel));
  }

  allowPick(pick) {
    if (!this.gate) return true;
    if (!this.gate.pick) return false;
    return this.gate.pick(pick);
  }

  allowPan() { return !this.gate; }

  setGate(g) { this.gate = g; }
  point(target) { this.g.ui.setPointer(target); }

  end(name) {
    this.state.done[name] = true;
    this.cleanup();
    this.running = null;
    this.g.save();
  }

  cleanup() {
    this.gate = null;
    document.querySelector('#tabbar').classList.remove('hidden');
    this.point(null);
    this.g.ui.clearPlaque();
    document.querySelectorAll('#tut .mentor').forEach(e => e.remove());
    document.querySelector('#coinbar').classList.remove('hl');
    document.querySelectorAll('#tabbar .tab').forEach(e => e.classList.remove('glow'));
  }

  async runMain() {
    for (const n of MAIN) {
      if (this.isDone(n)) continue;
      const ok = await this.start(n);
      if (!ok) return;
    }
  }

  async start(name, force = false) {
    if (this.tok) this.tok.dead = true;
    this.cleanup();
    const tok = { dead: false };
    this.tok = tok;
    this.running = name;
    if (force) delete this.state.done[name];
    try {
      await this['sc_' + name](tok);
    } catch (e) { console.error(e); }
    if (tok.dead) return false;
    this.end(name);
    this.tok = null;
    if (force && MAIN.includes(name)) return true;
    return true;
  }

  skipAll() {
    MAIN.forEach(n => this.state.done[n] = true);
    if (this.tok) this.tok.dead = true;
    this.tok = null;
    this.cleanup();
    this.running = null;
    this.g.save();
  }

  skipCurrent() {
    if (!this.running) return;
    const n = this.running;
    if (this.tok) this.tok.dead = true;
    this.tok = null;
    this.state.done[n] = true;
    this.cleanup();
    this.running = null;
    this.g.save();
    if (MAIN.includes(n)) this.runMain();
  }

  reset() {
    if (this.tok) this.tok.dead = true;
    this.tok = null;
    this.cleanup();
    this.state = { done: {} };
    this.running = null;
    this.g.save();
  }

  async say(text, opts = {}) {
    const prev = this.gate;
    this.setGate({ dom: [] });
    await this.g.ui.mentor(text, opts);
    this.setGate(prev);
  }

  async tab(name, tok) {
    const sel = `#tabbar [data-tab="${name}"]`;
    this.point(sel);
    document.querySelector(sel).classList.add('glow');
    this.setGate({ dom: [sel] });
    if (name === 'upgrades') await this.wait(() => this.g.ui.upgOpen);
    else await this.wait(() => this.g.zone === name && !this.g.world.cam.tween);
    document.querySelector(sel).classList.remove('glow');
    this.point(null);
  }

  async buyIn(id, zone, tok) {
    const ui = this.g.ui;
    if (ui.upgTab !== zone) { ui.upgTab = zone; ui.renderUpgrades(true); }
    const sel = `.upg .pbtn[data-id="${id}"]`;
    this.point(sel);
    this.setGate({ dom: [sel] });
    await this.wait(() => this.g.sim.s.bought[id]);
    this.point(null);
    this.setGate({ dom: [] });
    await this.sleep(0.35);
  }

  async closeUpg(tok) {
    if (!this.g.ui.upgOpen) return;
    this.point('.upg-close');
    this.setGate({ dom: ['.upg-close'] });
    await this.wait(() => !this.g.ui.upgOpen);
    this.point(null);
  }

  async harvestReady(tok, until) {
    const g = this.g, sim = g.sim;
    while (!tok.dead && !until()) {
      const i = sim.s.stoves.findIndex(s => s.ready);
      if (i < 0) {
        this.point(null);
        this.setGate({ pick: () => false });
        await this.wait(() => sim.readyCount() > 0 || until());
        continue;
      }
      this.point(() => { const p = g.world.stoveScreen(i); return { x: p.x, y: p.y + 30 }; });
      this.setGate({ pick: p => p && p.type === 'stove' && p.i === i });
      await this.wait(() => !sim.s.stoves[i].ready || until());
    }
    this.point(null);
  }

  async sellAll(tok) {
    const g = this.g, sim = g.sim, ui = g.ui;
    let waiting = false;
    while (!tok.dead && sim.s.storage.length > 0) {
      if (sim.freeSeats() > 0) {
        if (waiting) { ui.plaque(t('tut.serve')); waiting = false; }
        this.point(() => { const p = g.world.counterScreen(); return { x: p.x, y: p.y + 40 }; });
        this.setGate({ pick: p => p && p.type === 'counter' });
        const n = sim.s.storage.length;
        await this.wait(() => sim.s.storage.length !== n || sim.freeSeats() === 0);
      } else {
        if (!waiting) { ui.plaque(t('tut.sellingTakesTime')); waiting = true; }
        this.point(null);
        this.setGate({ pick: () => false });
        await this.wait(() => sim.freeSeats() > 0);
      }
    }
    ui.clearPlaque();
    this.point(null);
  }

  async sc_tut_cook(tok) {
    const g = this.g, sim = g.sim;
    if (g.zone !== 'kitchen') g.setZone('kitchen', true);
    if (!sim.s.bought.crop_d1) sim.buy('crop_d1', true);
    sim.fillQueue();
    sim.plantAllNow();
    sim.ripenAll();
    g.ui.plaque(t('tut.cook'));
    await this.harvestReady(tok, () => sim.readyCount() === 0);
    g.ui.clearPlaque();
  }

  async sc_tut_serve(tok) {
    const g = this.g;
    if (g.zone !== 'hall') {
      g.ui.plaque(t('tut.goHall'));
      await this.tab('hall', tok);
      if (tok.dead) return;
    }
    g.ui.plaque(t('tut.serve'));
    await this.sellAll(tok);
  }

  async sc_tut_upgrade(tok) {
    const g = this.g, sim = g.sim;
    if (sim.s.bought.bed_1) return;
    this.setGate({ pick: () => false });
    await this.wait(() => sim.s.coins >= FIRST_UPGRADE.price);
    if (tok.dead) return;
    g.ui.plaque(t('tut.upgrade'));
    if (!g.ui.upgOpen) await this.tab('upgrades', tok);
    if (tok.dead) return;
    g.ui.clearPlaque();
    await this.buyIn('bed_1', 'kitchen', tok);
    if (tok.dead) return;
    await this.closeUpg(tok);
  }

  async sc_hint_stalls_busy(tok) {
    await this.say(t('hint.stallsBusy'), { top: '34%' });
  }

  async sc_hint_storage_full(tok) {
    const g = this.g;
    if (g.zone === 'kitchen') document.querySelector('#tabbar [data-tab="hall"]').classList.add('glow');
    await this.say(t('hint.storageFull'), { top: '34%' });
  }
}
