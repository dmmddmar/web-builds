import { Sim, newState, UP } from './sim.js';
import { World } from './scene.js';
import { UI, dishIcon } from './ui.js';
import { Tutorial } from './tutorial.js';
import { Audio } from './audio.js';
import { t, BALANCE as B, DISHES } from './data.js';

const SAVE_KEY = 'ttc_save_v1';
const SET_KEY = 'ttc_settings_v1';
const $ = s => document.querySelector(s);

const OLD_DISH_KEYS = { soup: 'd1', burger: 'd2', pasta: 'd3', steak: 'd4', cake: 'd5' };
const migrateDishKeys = raw => raw && raw.replace(/(?<![a-z])(soup|burger|pasta|steak|cake)(?![a-z])/g, k => OLD_DISH_KEYS[k]);

class Game {
  constructor() {
    const q = new URLSearchParams(location.search);
    if (q.has('reset')) {
      localStorage.removeItem(SAVE_KEY);
      q.delete('reset');
      history.replaceState(null, '', location.pathname + (q.toString() ? '?' + q : ''));
    }
    this.settings = Object.assign({ sound: true, music: true, ambience: true, vibration: true, adsOff: false, adsStub: false, inters: false, fps: false, ambB: false, hideDev: false }, safeParse(localStorage.getItem(SET_KEY)));
    const saved = safeParse(migrateDishKeys(localStorage.getItem(SAVE_KEY)));
    const now = Date.now() / 1000;
    let state = saved?.sim;
    if (!state || state.v !== 1) state = newState(now);
    this.meta = Object.assign({ launches: 0, exit: 0 }, saved?.meta);
    this.meta.launches++;
    this.sim = new Sim(state);
    const away = now - state.now;
    if (away > 1) this.sim.catchUp(away);
    this.sim.s.now = Math.max(this.sim.s.now, now);
    this.audio = new Audio(this.settings);
    this.zone = 'kitchen';
    this.ui = new UI(this);
    this.tut = new Tutorial(this, saved?.tut);
    this.world = new World($('#gl'), this.sim, $('#labels'));
    this.sessionStart = performance.now();
    this.lastInter = -1e9;
    this.lastRewarded = -1e9;
    this.hintT = { stalls: 0, storage: 0 };
    this.saveT = 0;
    this.x2Labels = [];
    this.bindInput();
    this.bindGate();
    document.addEventListener('visibilitychange', () => { if (document.hidden) this.save(); });
    window.addEventListener('pagehide', () => this.save());
    this.last = performance.now();
    this.fpsAcc = [0, 0];
    requestAnimationFrame(t2 => this.frame(t2));
    this.boot();
  }

  async boot() {
    const bar = $('#loading .ld-bar i');
    const t0 = performance.now();
    try { await document.fonts.load('900 16px MPR'); } catch (e) { }
    await new Promise(r => {
      const step = () => {
        const k = Math.min(1, (performance.now() - t0) / 1100);
        bar.style.width = (k * 100) + '%';
        if (k >= 1) r(); else requestAnimationFrame(step);
      };
      step();
    });
    $('#loading').classList.add('hide');
    setTimeout(() => $('#loading').remove(), 500);
    this.tut.runMain();
  }

  save() {
    if (this.saveDisabled) return;
    this.meta.exit = Date.now();
    try { localStorage.setItem(SAVE_KEY, JSON.stringify({ sim: this.sim.s, tut: this.tut.state, meta: this.meta })); } catch (e) { }
  }
  saveSettings() { localStorage.setItem(SET_KEY, JSON.stringify(this.settings)); }

  resetProgress() {
    localStorage.removeItem(SAVE_KEY);
    this.saveDisabled = true;
    location.reload();
  }

  bindGate() {
    const app = $('#app');
    const guard = e => {
      if (!this.tut.gate) return;
      if (e.target.closest('#gl')) return;
      if (!this.tut.allowDom(e.target)) { e.stopPropagation(); e.preventDefault(); }
    };
    app.addEventListener('click', guard, true);
    app.addEventListener('pointerdown', e => { this.audio.unlock(); guard(e); }, true);
  }

  bindInput() {
    const cv = $('#gl');
    const ptrs = new Map();
    let drag = null, pinch = null;
    cv.addEventListener('pointerdown', e => {
      cv.setPointerCapture(e.pointerId);
      ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY, t: performance.now(), moved: false, hist: [[performance.now(), e.clientX, e.clientY]] });
      if (ptrs.size === 2) {
        const [a, b] = [...ptrs.values()];
        const d = Math.hypot(a.x - b.x, a.y - b.y);
        pinch = { d, d0: d, active: false };
      }
      this.world.cam.vx = this.world.cam.vz = 0;
    });
    cv.addEventListener('pointermove', e => {
      const p = ptrs.get(e.pointerId);
      if (!p) return;
      const dx = e.clientX - p.x, dy = e.clientY - p.y;
      p.x = e.clientX; p.y = e.clientY;
      p.hist.push([performance.now(), p.x, p.y]); if (p.hist.length > 6) p.hist.shift();
      if (ptrs.size >= 2 && pinch) {
        const [a, b] = [...ptrs.values()];
        const d = Math.hypot(a.x - b.x, a.y - b.y);
        if (!pinch.active && Math.abs(d - pinch.d0) > 14) { pinch.active = true; ptrs.forEach(q => q.moved = true); pinch.d = d; }
        if (pinch.active) { if (this.tut.allowPan()) this.world.zoomBy(d / pinch.d); pinch.d = d; return; }
      }
      if (!p.moved && Math.hypot(p.x - p.sx, p.y - p.sy) > 10) p.moved = true;
      if (p.moved && this.tut.allowPan()) this.world.pan(dx, dy);
    });
    const up = e => {
      const p = ptrs.get(e.pointerId);
      if (!p) return;
      ptrs.delete(e.pointerId);
      if (ptrs.size < 2) pinch = null;
      if (!p.moved && e.type === 'pointerup') {
        const r = cv.getBoundingClientRect();
        this.onWorldTap(e.clientX - r.left, e.clientY - r.top);
      } else if (p.moved && ptrs.size === 0 && this.tut.allowPan()) {
        const h = p.hist, a = h[0], b = h[h.length - 1], dt = (b[0] - a[0]) / 1000;
        if (dt > 0 && dt < 0.2) this.world.flick((b[1] - a[1]) / dt * 0.5, (b[2] - a[2]) / dt * 0.5);
      }
    };
    cv.addEventListener('pointerup', up);
    cv.addEventListener('pointercancel', up);
    cv.addEventListener('wheel', e => { e.preventDefault(); this.world.zoomBy(e.deltaY < 0 ? 1.06 : 0.94); }, { passive: false });
  }

  onWorldTap(x, y) {
    if (this.world.cam.tween) return;
    const pick = this.world.pick(x, y);
    if (!pick) return;
    if (!this.tut.allowPick(pick)) return;
    if (pick.type === 'stove') this.tapStove(pick.i);
    else if (pick.type === 'counter') this.tapCounter();
  }

  tapStove(i) {
    const st = this.sim.s.stoves[i];
    if (!st.ready) { this.world.stoveViews[i].bounce = 0.6; return; }
    const res = this.sim.tapArea(i);
    if (res[0].full) return;
    this.audio.vibrate(10);
  }

  tapCounter() {
    const r = this.sim.tapCounter();
    if (r.ok) { this.audio.play('stall_place', 0.8); this.audio.vibrate(10); }
    else if (r.empty) this.world.counter.scale.setScalar(0.97);
  }

  setZone(z, instant) {
    this.zone = z;
    this.world.setZone(z, instant);
  }

  onTab(tab) {
    this.audio.play('ui_click');
    if (tab === 'upgrades') { if (this.ui.upgOpen) this.closeUpgrades(); else this.ui.openUpgrades(); return; }
    if (this.ui.upgOpen) this.ui.closeUpgrades();
    if (tab === this.zone) { this.world.setZone(tab); return; }
    this.setZone(tab);
    this.audio.play('whoosh', 0.6);
    this.maybeInterstitial('zone_change', 350);
  }

  closeUpgrades() {
    this.audio.play('ui_click');
    this.ui.closeUpgrades();
    this.maybeInterstitial('upgrades_closed', 250);
  }

  canInterstitial() {
    const now = performance.now();
    if (!this.tut.mainDone() || this.tut.running) return false;
    if (this.settings.adsOff || !this.settings.inters) return false;
    if (now - this.sessionStart < 60000) return false;
    if (now - this.lastInter < 60000) return false;
    if (now - this.lastRewarded < 45000) return false;
    return true;
  }

  maybeInterstitial(place, delay) {
    if (!this.canInterstitial()) return;
    this.lastInter = performance.now();
    setTimeout(() => this.ui.interstitial(place), delay);
  }

  onAct(a) {
    this.audio.play('ui_click');
    if (a === 'shop') this.ui.shop();
    else if (a === 'settings') this.ui.settings();
    else if (a === 'dev') this.ui.dev();
    else if (a === 'boost') this.offer('boost_x2');
    else if (a === 'water') this.offer('water_beds');
  }

  async offer(place) {
    const sim = this.sim, s = sim.s;
    if (place === 'boost_x2') {
      if (sim.boosted()) return;
      if (!(await this.ui.rewardedAd(place))) return;
      s.boostUntil = s.now + B.boostTime;
      this.audio.play('boost_start', 0.8);
    } else if (place === 'water_beds') {
      if (s.waterAt > s.now || !sim.growingCount()) { this.audio.play('refuse'); return; }
      if (!(await this.ui.rewardedAd(place))) return;
      sim.water();
      s.waterAt = s.now + B.waterCooldown;
      this.audio.play('water_splash', 0.7);
    } else if (place === 'free_coins') {
      const n = this.freeCoinsAmount();
      if (!(await this.ui.rewardedAd(place))) return;
      this.grantCoins(n, 'ad');
    }
    this.save();
  }

  freeCoinsAmount() { return Math.max(B.freeCoinsMin, Math.round(this.sim.recentIncome(B.freeCoinsWindow))); }

  grantCoins(n, src) {
    this.sim.s.coins += n;
    const to = this.ui.coinIconPos();
    const app = $('#app').getBoundingClientRect();
    for (let i = 0; i < 10; i++) this.ui.fly('assets/ui/coin_shop.png', { x: app.width / 2, y: app.height / 2 }, to, { size: 34, delay: i * 0.04, dur: 0.55, onDone: () => this.ui.pulseCoin() });
    this.audio.play('coin_rain', 0.7);
    this.save();
  }

  onBuy(id, btn) {
    const u = UP[id];
    const st = btn.dataset.state;
    if (st === 'locked') { this.audio.play('refuse'); return; }
    if (st === 'poor' || this.sim.s.coins < u.price) {
      this.audio.play('refuse');
      const missing = Math.ceil(u.price - this.sim.s.coins);
      this.ui.notEnough(missing, async () => {
        if (await this.ui.rewardedAd('shortfall')) this.grantCoins(missing, 'ad');
      }, () => this.ui.shop());
      return;
    }
    if (!this.sim.buy(id)) return;
    this.audio.play('ui_click');
    this.ui.buyAnim(btn);
    this.ui.hud();
    this.save();
  }

  devBuy(id) {
    this.sim.buy(id, true);
  }

  skipTime(sec) {
    this.sim.catchUp(sec);
    this.sim.s.now = Math.max(this.sim.s.now, Date.now() / 1000);
    this.ui.toast('+' + (sec >= 3600 ? sec / 3600 + ' h' : sec / 60 + ' min'));
  }

  quit() {
    this.save();
    const q = document.createElement('div');
    q.className = 'quit';
    q.textContent = 'Игра закрыта. Тапни, чтобы вернуться.';
    q.addEventListener('click', () => q.remove());
    $('#app').appendChild(q);
  }

  handleEvents() {
    const ev = this.sim.events;
    if (!ev.length) return;
    const inK = this.zone === 'kitchen' && !this.world.cam.tween;
    const inH = this.zone === 'hall' && !this.world.cam.tween;
    let soldFly = 0, drops = 0;
    for (const e of ev) {
      this.world.onEvent(e);
      if (e.type === 'tap') {
        if (e.source === 'player' || e.source === 'area') this.audio.play('tap_plant', 0.7, 1 + (5 - e.left) * 0.05);
        if (inK && e.n > 0 && drops < 8) {
          const p = this.world.stoveScreen(e.stove);
          const to = this.ui.storeIconPos();
          for (let k = 0; k < Math.min(e.n, 3); k++) {
            drops++;
            this.ui.fly(dishIcon(e.dish), { x: p.x, y: p.y - 10 }, to, { size: 40, delay: k * 0.07, dur: 0.5, onDone: () => { this.ui.pulseStore(); this.audio.play('fruit_pop', 0.4, 1.1, 0.06); } });
          }
          this.ui.float('+' + e.n, p.x + 26, p.y - 34, 'coin');
        }
      } else if (e.type === 'served') {
        if (inK) this.audio.play('harvest_pop', 0.6);
      } else if (e.type === 'storageFull') {
        if (e.source === 'player' || e.source === 'area') {
          const p = this.world.stoveScreen(e.stove);
          this.ui.float(t('float.storageFull'), p.x, p.y - 30, 'red');
          this.audio.play('refuse', 0.8, 1, 0.3);
          document.querySelector('#tabbar [data-tab="hall"]').classList.add('glow');
          clearTimeout(this.glowT);
          this.glowT = setTimeout(() => document.querySelector('#tabbar [data-tab="hall"]').classList.remove('glow'), 2500);
        }
      } else if (e.type === 'tablesFull') {
        const p = this.world.counterScreen();
        this.ui.float(t('float.countersFull'), p.x, p.y - 40, 'red');
        this.audio.play('refuse', 0.8, 1, 0.3);
      } else if (e.type === 'placed') {
        if (inH && e.source === 'auto') this.audio.play('stall_place', 0.5, 1.1, 0.08);
      } else if (e.type === 'sold') {
        if (inH && soldFly < 6) {
          soldFly++;
          const p = this.world.seatScreen(e.table, e.seat);
          this.ui.fly('assets/ui/coin_shop.png', p, this.ui.coinIconPos(), { size: 30, dur: 0.6, onDone: () => this.ui.pulseCoin() });
          this.ui.float('+' + e.coins, p.x, p.y - 20, 'coin');
          this.audio.play('coin_ding', 0.5, 1, 0.07);
        }
      } else if (e.type === 'plant') {
        if (inK) this.audio.play('seeder_landing', 0.25, 1.2, 0.2);
      }
    }
    ev.length = 0;
  }

  updateX2() {
    const on = this.sim.boosted() && this.zone === 'hall';
    const n = this.sim.s.tables.length;
    while (this.x2Labels.length < n) this.x2Labels.push(this.world.makeLabel('x2 out', '×2'));
    this.x2Labels.forEach((el, i) => {
      if (!on || !this.world.tableViews[i]) { el.style.display = 'none'; return; }
      const v = this.world.tableViews[i];
      this.world.placeLabel(el, v.group.position.x, 2.2, v.group.position.z, true);
    });
  }

  checkHints(dt) {
    const sim = this.sim, s = sim.s, h = this.hintT;
    if (!this.tut.mainDone() || this.tut.running || this.ui.upgOpen || document.querySelector('#layer .dim') || $('#ad').classList.contains('on')) return;
    h.stalls = this.zone === 'hall' && s.storage.length > 0 && sim.freeSeats() === 0 ? h.stalls + dt : 0;
    h.storage = sim.storageFull() ? h.storage + dt : 0;
    if (h.stalls > 4 && !this.tut.isDone('hint_stalls_busy')) this.tut.start('hint_stalls_busy');
    else if (h.storage > 45 && !this.tut.isDone('hint_storage_full')) this.tut.start('hint_storage_full');
  }

  frame(tms) {
    const dt = Math.min(0.1, (tms - this.last) / 1000);
    this.last = tms;
    const sim = this.sim;
    const target = Date.now() / 1000;
    let diff = target - sim.s.now;
    if (diff > 5) { sim.catchUp(diff); diff = 0; }
    while (diff > 0) { const d = Math.min(0.05, diff); sim.step(d); diff -= d; }
    this.handleEvents();
    this.world.update(dt);
    this.ui.hud();
    this.ui.updateFx(dt);
    this.updateX2();
    this.tut.tick();
    this.checkHints(dt);
    this.saveT += dt;
    if (this.saveT > 3 && !this.saveDisabled) { this.saveT = 0; this.save(); }
    if (this.settings.fps) {
      this.fpsAcc[0] += dt; this.fpsAcc[1]++;
      if (this.fpsAcc[0] > 0.5) { $('#fps').style.display = 'block'; $('#fps').textContent = Math.round(this.fpsAcc[1] / this.fpsAcc[0]) + ' fps · ' + this.world.renderer.info.render.calls + ' dc'; this.fpsAcc = [0, 0]; }
    } else $('#fps').style.display = 'none';
    requestAnimationFrame(t2 => this.frame(t2));
  }
}

function safeParse(s) { try { return s ? JSON.parse(s) : null; } catch (e) { return null; } }

window.game = new Game();
