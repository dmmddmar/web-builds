import { t, fmt, DISHES, DISH_ORDER, BRANCHES, BALANCE as B, VERSION, BUILD } from './data.js';
import { UPGRADES } from './upgrades.js';
import { UP } from './sim.js';

const $ = (s, r = document) => r.querySelector(s);
const el = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html !== undefined) e.innerHTML = html; return e; };
const COIN = 'assets/ui/coin_shop.png';

export function dishIcon(d) { return `assets/icons/dish_${DISHES[d]?.key ?? d}.png`; }

export function iconHTML(u) {
  const [kind, a, b] = u.icon.split(':');
  if (kind === 'dish') return `<img src="${dishIcon(a)}">`;
  if (kind === 'focus') return `<img src="${dishIcon(a)}"><img class="crown" src="assets/ui/crown_gold.png">`;
  if (kind === 'yield') return `<img src="${dishIcon(a)}"><i class="up"></i>${b === '2' || b === '3' ? '<i class="up2"></i>' : ''}`;
  if (kind === 'ui') return `<img src="assets/ui/${a}.png">`;
  return `<img src="assets/icons/${a}.png">`;
}

function num(v) { return String(v).replace('.', ','); }

export function effText(u) {
  return u.eff.map(([k, v, tag]) => {
    const crop = DISHES[tag]?.name ?? '';
    if (k === 'tapArea') return t('effect.tapArea', { n: 2 * v + 1 });
    if (k === 'taps') return t('effect.taps', { n: -v });
    if (['droneSpeed', 'droneHarvestSpeed', 'droneRefuelSpeed', 'growth', 'planting', 'sellSpeed', 'price', 'autosellSpeed'].includes(k)) return (TT(k)).replace('{n}', num(v));
    return t('effect.' + k, { n: v, crop });
  }).join(', ');
}
function TT(k) { return t('effect.' + k, { crop: '' }); }

export class UI {
  constructor(game) {
    this.g = game;
    this.layer = $('#layer');
    this.fx = $('#fx');
    this.flies = [];
    this.coinShown = null;
    this.upgOpen = null;
    this.ptr = $('#pointer');
    this.ptrTarget = null;
    this.bindHud();
  }

  bindHud() {
    document.querySelectorAll('#tabbar .tab').forEach(b => b.addEventListener('click', () => this.g.onTab(b.dataset.tab)));
    $('#btnDev').addEventListener('click', () => { this.g.audio.play('ui_click'); if (!document.querySelector('.devdim')) this.dev(); });
    $('#hud').addEventListener('click', e => {
      const a = e.target.closest('[data-act]');
      if (a) this.g.onAct(a.dataset.act);
    });
  }

  hud() {
    const g = this.g, sim = g.sim, s = sim.s;
    const coins = Math.floor(s.coins);
    document.querySelectorAll('.cb-val').forEach(e => { if (e.dataset.v !== String(coins)) { e.dataset.v = coins; e.textContent = fmt(coins); } });
    const sb = $('#storebar');
    sb.querySelector('.sb-val').textContent = `${s.storage.length}/${sim.st.storage}`;
    sb.classList.toggle('full', sim.storageFull());
    const tabs = document.querySelectorAll('#tabbar .tab');
    tabs.forEach(tb => {
      const z = tb.dataset.tab;
      tb.classList.toggle('active', z === g.zone && !this.upgOpen);
      const n = z === 'kitchen' ? sim.readyCount() : z === 'hall' ? s.storage.length : sim.affordableCount();
      const bd = tb.querySelector('.badge');
      bd.textContent = n > 99 ? '99+' : n;
      bd.classList.toggle('on', n > 0);
    });
    $('#app').classList.toggle('boosted', sim.boosted());
    const tutDone = g.tut.isDone('first_upgrade');
    const bb = $('#btnBoost');
    bb.classList.toggle('on', tutDone);
    bb.classList.toggle('active', sim.boosted());
    bb.querySelector('small').textContent = sim.boosted() ? clock(s.boostUntil - s.now) : t('button.boost.duration');
    const wb = $('#btnWater');
    const cd = s.waterAt - s.now;
    wb.classList.toggle('on', tutDone && sim.growingCount() > 0);
    wb.classList.toggle('cool', cd > 0);
    wb.querySelector('.o-timer').textContent = cd > 0 ? clock(cd) : '';
    $('#btnDev').style.display = g.settings.hideDev ? 'none' : '';
    if (this.upgOpen) this.refreshUpgrades();
  }

  pulseIcon(sel) { const e = $(sel); if (!e) return; e.classList.remove('ipulse'); void e.offsetWidth; e.classList.add('ipulse'); }
  pulseStore() { this.pulseIcon('#storebar img'); }
  pulseCoin() { this.pulseIcon(this.upgOpen ? '.upg .coinbar .cb-coin' : '#coinbar .cb-coin'); }

  storeIconPos() { const r = $('#storebar img').getBoundingClientRect(); return this.rel(r.left + r.width / 2, r.top + r.height / 2); }
  coinIconPos() { const r = (this.upgOpen ? $('.upg .coinbar') : $('#coinbar')).getBoundingClientRect(); return this.rel(r.left + r.height * 0.5, r.top + r.height / 2); }
  rel(x, y) { const a = $('#app').getBoundingClientRect(); return { x: x - a.left, y: y - a.top }; }
  rectOf(e) { const r = e.getBoundingClientRect(); const a = $('#app').getBoundingClientRect(); return { x: r.left - a.left, y: r.top - a.top, w: r.width, h: r.height }; }

  fly(src, from, to, opts = {}) {
    const size = opts.size ?? 34;
    const d = el('div', 'fly');
    const im = el('img'); im.src = src; im.style.width = size + 'px'; im.style.height = size + 'px'; im.style.objectFit = 'contain';
    d.appendChild(im);
    this.fx.appendChild(d);
    const f = { d, from, to, t: -(opts.delay ?? 0), dur: opts.dur ?? 0.6, size, arc: opts.arc ?? -80, onDone: opts.onDone, pop: opts.pop ?? 0.18, sx: (Math.random() - 0.5) * 50, sy: -30 - Math.random() * 40 };
    d.style.opacity = 0;
    this.flies.push(f);
  }

  float(text, x, y, cls = '') {
    const d = el('div', 'float out ' + cls, text);
    d.style.left = x + 'px'; d.style.top = y + 'px';
    this.fx.appendChild(d);
    setTimeout(() => d.remove(), 1000);
  }

  updateFx(dt) {
    for (let i = this.flies.length - 1; i >= 0; i--) {
      const f = this.flies[i];
      f.t += dt;
      if (f.t < 0) continue;
      f.d.style.opacity = 1;
      let x, y, sc = 1;
      const pp = f.pop;
      if (f.t < pp) {
        const k = f.t / pp;
        x = f.from.x + f.sx * k; y = f.from.y + f.sy * Math.sin(k * Math.PI / 2);
        sc = 0.4 + k * 0.8;
      } else {
        const k = Math.min(1, (f.t - pp) / f.dur), e = k * k;
        const sx = f.from.x + f.sx, sy = f.from.y + f.sy;
        x = sx + (f.to.x - sx) * e; y = sy + (f.to.y - sy) * e + Math.sin(k * Math.PI) * f.arc * 0.4;
        sc = 1.2 - k * 0.45;
        if (k >= 1) { f.d.remove(); this.flies.splice(i, 1); f.onDone && f.onDone(); continue; }
      }
      f.d.style.transform = `translate(${x - f.size / 2}px, ${y - f.size / 2}px) scale(${sc})`;
    }
    this.updatePointer();
  }

  toast(text, ms = 1800) {
    const tt = $('#toast');
    tt.textContent = text; tt.classList.remove('on'); void tt.offsetWidth; tt.classList.add('on');
    clearTimeout(this.toastT);
    this.toastT = setTimeout(() => tt.classList.remove('on'), ms);
  }

  setPointer(target) {
    this.ptrTarget = target;
    this.ptr.style.display = target ? 'block' : 'none';
    this.updatePointer();
  }

  updatePointer() {
    const tg = this.ptrTarget;
    if (!tg) return;
    let p = null;
    if (typeof tg === 'function') p = tg();
    else if (typeof tg === 'string') { const e = $(tg); if (e && e.offsetParent !== null) { const r = this.rectOf(e); p = { x: r.x + r.w * 0.5, y: r.y + r.h * 0.55 }; } }
    if (!p) { this.ptr.style.visibility = 'hidden'; return; }
    this.ptr.style.visibility = 'visible';
    this.ptr.style.transform = `translate(${p.x}px, ${p.y}px)`;
    this.ptr.classList.toggle('flip', p.x > $('#app').clientWidth * 0.68);
  }

  clearLayer(cls) { this.layer.querySelectorAll(cls).forEach(e => e.remove()); }

  modal(inner, onClose, cls = '') {
    const dim = el('div', 'dim ' + cls);
    dim.appendChild(inner);
    if (onClose) {
      const x = el('button', 'mclose', '✕');
      x.addEventListener('click', () => { this.g.audio.play('ui_click'); dim.remove(); onClose(); });
      dim.appendChild(x);
    }
    this.layer.appendChild(dim);
    return dim;
  }

  openUpgrades(tab) {
    if (this.upgOpen) return;
    this.upgTab = tab || (this.g.zone === 'hall' ? 'hall' : 'kitchen');
    const p = el('div', 'upg');
    p.innerHTML = `
      <div class="upg-top"><div class="coinbar mini"><img class="cb-coin" src="assets/ui/coin_shop.png" alt=""><span class="cb-val">0</span><button class="cb-plus" data-act="shop" aria-label="+"></button></div></div>
      <div class="upg-tabs">
        <button class="upg-tab" data-z="kitchen"><img src="assets/icons/tab_kitchen.png">${t('tab.kitchen')}<i class="badge"></i></button>
        <button class="upg-tab" data-z="hall"><img src="assets/icons/tab_hall.png">${t('tab.hall')}<i class="badge"></i></button>
      </div>
      <div class="upg-list"></div>
      <div class="upg-bottom"><button class="upg-close" aria-label="${t('upgrades.close')}">✕</button></div>`;
    p.querySelectorAll('.upg-tab').forEach(b => b.addEventListener('click', () => { this.g.audio.play('ui_click'); this.upgTab = b.dataset.z; this.renderUpgrades(true); }));
    p.querySelector('.upg-close').addEventListener('click', () => this.g.closeUpgrades());
    p.querySelector('.cb-plus').addEventListener('click', () => this.g.onAct('shop'));
    p.querySelector('.upg-list').addEventListener('click', e => {
      const b = e.target.closest('.pbtn');
      if (b) this.g.onBuy(b.dataset.id, b);
    });
    this.layer.appendChild(p);
    this.upgOpen = p;
    this.sig = '';
    this.renderUpgrades(true);
    this.hud();
  }

  closeUpgrades() {
    const p = this.upgOpen;
    if (!p) return;
    this.upgOpen = null;
    p.classList.add('closing');
    setTimeout(() => p.remove(), 230);
  }

  branchCards(zone) {
    const sim = this.g.sim;
    const out = [];
    for (const br in BRANCHES) {
      if (BRANCHES[br].zone !== zone) continue;
      const list = UPGRADES.filter(u => u.branch === br);
      const bought = list.filter(u => sim.s.bought[u.id]).length;
      const avail = list.filter(u => sim.canBuy(u.id)).sort((a, b) => a.price - b.price);
      let u, state;
      if (avail.length) { u = avail[0]; state = sim.s.coins >= u.price ? 'ok' : 'poor'; }
      else {
        const rest = list.filter(x => !sim.s.bought[x.id]).sort((a, b) => a.price - b.price);
        if (rest.length) { u = rest[0]; state = 'locked'; }
        else { u = list[list.length - 1]; state = 'max'; }
      }
      out.push({ br, u, state, bought, total: list.length });
    }
    out.sort((a, b) => (a.state === 'max') - (b.state === 'max'));
    return out;
  }

  renderUpgrades(force) {
    const p = this.upgOpen;
    if (!p) return;
    const cards = this.branchCards(this.upgTab);
    const sig = this.upgTab + cards.map(c => c.u.id + c.state + c.bought).join();
    p.querySelectorAll('.upg-tab').forEach(b => {
      b.classList.toggle('active', b.dataset.z === this.upgTab);
      const n = this.g.sim.affordableIn(b.dataset.z);
      const bd = b.querySelector('.badge'); bd.textContent = n; bd.classList.toggle('on', n > 0);
    });
    if (!force && sig === this.sig) return;
    this.sig = sig;
    const list = p.querySelector('.upg-list');
    const st = list.scrollTop;
    list.innerHTML = cards.map(c => {
      const B = BRANCHES[c.br];
      const tile = B.tile.startsWith('tab_') ? `assets/ui/${B.tile}.png` : `assets/ui/${B.tile}.png`;
      let btn;
      if (c.state === 'max') btn = `<div class="medal"><img src="assets/ui/medal_max.png"><span>${t('upgrades.max')}</span></div>`;
      else if (c.state === 'locked') btn = `<button class="pbtn locked" data-id="${c.u.id}" data-state="locked" aria-label="${t('upgrades.locked')}"><img src="assets/ui/badge_lock.png" alt=""></button>`;
      else btn = `<button class="pbtn ${c.state === 'poor' ? 'gray' : ''}" data-id="${c.u.id}" data-state="${c.state}"><img src="${COIN}">${fmt(c.u.price)}</button>`;
      return `<div class="br" data-br="${c.br}">
        <div class="card ${c.state === 'max' ? 'maxed' : ''}" data-id="${c.u.id}"><div class="ic"><img src="${tile}" alt=""></div><div class="tx"><div class="tt">${B.title}</div><div class="ef">${B.desc}</div><div class="br-prog"><i style="width:${c.bought / c.total * 100}%"></i><span>${c.bought}/${c.total}</span></div></div>${btn}</div>
      </div>`;
    }).join('');
    list.scrollTop = st;
  }

  refreshUpgrades() { this.renderUpgrades(false); }

  buyAnim(btn) {
    const br = btn.closest('.br')?.dataset.br;
    this.g.audio.play('upgrade_fanfare', 0.5);
    this.renderUpgrades(true);
    const card = br && this.upgOpen?.querySelector(`.br[data-br="${br}"] .card`);
    if (card) card.classList.add('just');
  }

  newDish(d) {
    return new Promise(res => {
      const D = DISHES[d];
      const w = el('div', 'newdish');
      w.innerHTML = `<div class="nd-title">${t('newCrop.title')}</div>
        <div class="nd-art"><img class="rays" src="assets/ui/rays.png"><img class="dish" src="${dishIcon(d)}"></div>
        <div class="nd-name out">${D.title}</div><div class="nd-sell">${t('newCrop.sellsFor')}</div>
        <div class="nd-price out"><img src="${COIN}">${fmt(this.g.sim.dishPrice(d))}</div>
        <button class="btn nd-ok">${t('newCrop.great')}</button>`;
      w.querySelector('.nd-ok').addEventListener('click', () => { this.g.audio.play('ui_click'); w.remove(); res(); });
      this.layer.appendChild(w);
      this.g.audio.play('new_crop_jingle', 0.8);
    });
  }

  mentor(text, opts = {}) {
    return new Promise(res => {
      this.clearLayer('.mentor');
      const m = el('div', 'mentor');
      m.style.top = opts.top ?? '30%';
      m.innerHTML = `<div class="m-box"><div class="m-text">${text}</div>${opts.button === false ? '' : `<button class="btn m-ok">${t('tutorial.gotIt')}</button>`}</div>`;
      const ok = m.querySelector('.m-ok');
      if (ok) ok.addEventListener('click', () => { this.g.audio.play('ui_click'); m.remove(); res(); });
      $('#tut').appendChild(m);
      m.close = () => { m.remove(); res(); };
      if (opts.handle) opts.handle(m);
    });
  }

  plaque(text) {
    this.clearPlaque();
    const p = el('div', 'plaque', text);
    $('#tut').appendChild(p);
    this.plaqueEl = p;
    return p;
  }
  clearPlaque() { if (this.plaqueEl) { this.plaqueEl.remove(); this.plaqueEl = null; } }

  notEnough(missing, onGet, onShop) {
    const p = el('div', 'parch');
    p.style.width = '30rem';
    p.innerHTML = `<h2>${t('notEnough.title')}</h2><div style="text-align:center;font-size:1.35rem;margin-bottom:1.4rem">${t('notEnough.message', { n: missing })}</div>
      <div style="display:flex;gap:0.8rem;justify-content:center"><button class="btn blue ad ne-get"><img class="adi" src="assets/ui/ad_icon.png" alt="">${t('notEnough.get', { n: missing })}</button><button class="btn ne-shop">${t('notEnough.toShop')}</button></div>`;
    const dim = this.modal(p, () => { });
    p.querySelector('.ne-get').addEventListener('click', () => { dim.remove(); onGet(); });
    p.querySelector('.ne-shop').addEventListener('click', () => { dim.remove(); onShop(); });
  }

  shop() {
    const g = this.g, sim = g.sim;
    const p = el('div', 'parch panel-w');
    const render = () => {
      const s = sim.s;
      const free = g.freeCoinsAmount();
      const cd = s.waterAt - s.now;
      p.querySelector('.shop-body').innerHTML = `
        <div class="packs">
          <div class="pack ftile"><img class="pi" src="assets/ui/coins_stack.png"><div class="pn">${t('offer.freeCoins')}</div><div class="pd">${t('offer.freeCoins.desc', { n: free })}</div><button class="btn blue ad" data-o="free_coins"><img class="adi" src="assets/ui/ad_icon.png" alt="">За рекламу</button></div>
          <div class="pack ftile"><img class="pi" src="assets/ui/icon_speed_up.png"><div class="pn">${t('offer.boost')}</div><div class="pd">${t('offer.boost.desc')}</div><button class="btn blue ad" data-o="boost_x2">${sim.boosted() ? clock(s.boostUntil - s.now) : '<img class="adi" src="assets/ui/ad_icon.png" alt="">За рекламу'}</button></div>
          <div class="pack ftile"><img class="pi" src="assets/icons/pan_fire.png"><div class="pn">${t('offer.water')}</div><div class="pd">${t('offer.water.desc')}</div><button class="btn ad ${cd > 0 || !sim.growingCount() ? 'gray' : 'blue'}" data-o="water_beds">${cd > 0 ? clock(cd) : '<img class="adi" src="assets/ui/ad_icon.png" alt="">За рекламу'}</button></div>
        </div>`;
    };
    p.innerHTML = `<h2>${t('shop.title')}</h2><div class="shop-body"></div>`;
    render();
    const iv = setInterval(() => { if (!p.isConnected) clearInterval(iv); else render(); }, 1000);
    const dim = this.modal(p, () => clearInterval(iv));
    p.addEventListener('click', e => {
      const o = e.target.closest('[data-o]');
      if (o) { this.g.audio.play('ui_click'); g.offer(o.dataset.o).then(render); }
    });
    return dim;
  }

  settings() {
    const g = this.g, S = g.settings;
    const p = el('div', 'parch');
    p.style.width = '28rem';
    const render = () => {
      p.querySelector('.set-body').innerHTML = ['sound', 'music', 'ambience', 'vibration'].map(k =>
        `<div class="row"><div class="grow">${t('settings.' + k)}</div><button class="btn tog ${S[k] ? '' : 'gray'}" data-k="${k}">${S[k] ? t('settings.on') : t('settings.off')}</button></div>`).join('') +
        `<div class="row"><div class="grow">${t('settings.language')}</div><button class="btn blue tog" data-lang>${t('settings.languageName')}</button></div>
        <div class="set-btns"><button class="btn brown" data-r>${t('settings.restore')}</button><button class="btn brown" data-pv>${t('settings.privacy')}</button><button class="btn red" data-q>${t('settings.quit')}</button></div>
        <div class="set-ver">v${VERSION} (${BUILD})</div>`;
    };
    p.innerHTML = `<h2>${t('settings.title')}</h2><div class="set-body"></div>`;
    render();
    const dim = this.modal(p, () => { });
    p.addEventListener('click', e => {
      const b = e.target.closest('button');
      if (!b || b.classList.contains('xbtn')) return;
      g.audio.play('ui_click');
      if (b.dataset.k) { S[b.dataset.k] = !S[b.dataset.k]; g.audio.apply(); g.saveSettings(); render(); }
      else if (b.hasAttribute('data-r')) this.toast(t('settings.noPurchases'));
      else if (b.hasAttribute('data-pv')) this.toast(t('settings.privacySoon'));
      else if (b.hasAttribute('data-q')) { dim.remove(); g.quit(); }
    });
  }

  dev() {
    const g = this.g, sim = g.sim;
    const p = el('div', 'parch panel-w');
    p.style.height = '80%';
    let tab = this.devTab || 'coins';
    const tabs = [['coins', 'Coins & time'], ['upg', 'Upgrades'], ['prog', 'Progress'], ['sw', 'Switches']];
    const render = () => {
      this.devTab = tab;
      let h = `<div class="dev-tabs">${tabs.map(([k, n]) => `<button class="btn ${k === tab ? 'yellow' : 'brown'}" data-tab="${k}">${n}</button>`).join('')}</div><div class="dev-body">`;
      if (tab === 'coins') {
        h += `<h4>Coins</h4><div class="dev-grid">${[1000, 10000, 100000, 1000000].map(n => `<button class="btn blue" data-coins="${n}">+${fmt(n)}</button>`).join('')}</div>
          <h4>Time & growth</h4><div class="dev-grid c3"><button class="btn brown" data-time="600">+10 min</button><button class="btn brown" data-time="3600">+1 h</button><button class="btn brown" data-time="28800">+8 h</button></div>
          <div style="margin-top:0.4rem"><button class="btn brown" style="width:100%;min-height:2.8rem;font-size:1rem" data-ripen>Ripen all stoves</button></div>
          <h4>Dishes</h4>${sim.s.unlocked.map(d => `<div class="dev-row"><span>${d}${sim.s.enabled[d] ? '' : ' (focus off)'}</span><button class="btn ${sim.s.devOff[d] ? 'gray' : ''}" data-crop="${d}">${sim.s.devOff[d] ? 'OFF' : 'ON'}</button></div>`).join('') || '<div class="dev-row sub">—</div>'}`;
      } else if (tab === 'upg') {
        h += `<div class="dev-grid c3" style="margin-bottom:0.6rem"><button class="btn" data-buyall>Buy all</button><button class="btn red" data-unbuyall>Reset all</button><button class="btn blue" data-buynext>Buy next</button></div>` +
          UPGRADES.map(u => `<div class="dev-row sub"><span>${u.title} <small style="opacity:.6">${u.id} · ${fmt(u.price)}</small></span><button class="btn ${sim.s.bought[u.id] ? '' : 'gray'}" data-u="${u.id}">${sim.s.bought[u.id] ? 'bought' : 'buy'}</button></div>`).join('');
      } else if (tab === 'prog') {
        h += `<div class="dev-grid c3"><button class="btn blue" data-skiptut>Skip tutorial</button><button class="btn blue" data-skiphint>Skip hint</button><button class="btn red" data-resettut>Reset tutorials</button></div>
          <h4>Start scenario</h4>${g.tut.names().map(n => `<div class="dev-row"><span>${n}</span><button class="btn" data-sc="${n}">Start</button></div>`).join('')}
          <h4>Progress</h4><button class="btn red" style="width:100%;min-height:3rem" data-resetall>Reset progress</button>`;
      } else {
        h += [['adsOff', 'Ads unavailable'], ['adsStub', 'Rewarded with stub'], ['inters', 'Interstitials'], ['fps', 'FPS counter'], ['ambB', 'Background sound B'], ['hideDev', 'Hide DEV button']].map(([k, n]) =>
          `<div class="dev-row"><span>${n}</span><button class="btn ${g.settings[k] ? '' : 'gray'}" data-sw="${k}">${g.settings[k] ? 'ON' : 'OFF'}</button></div>`).join('');
      }
      h += '</div>';
      const sc = p.querySelector('.dev-body')?.scrollTop || 0;
      p.querySelector('.dev-wrap').innerHTML = h;
      p.querySelector('.dev-body').scrollTop = sc;
    };
    p.innerHTML = `<h2>Dev menu</h2><div class="dev-wrap" style="display:flex;flex-direction:column;min-height:0;flex:1"></div>`;
    render();
    const dim = this.modal(p, () => { });
    dim.classList.add('devdim');
    $('#app').appendChild(dim);
    p.addEventListener('click', e => {
      const b = e.target.closest('button');
      if (!b || b.classList.contains('xbtn')) return;
      const d = b.dataset;
      if (d.tab) tab = d.tab;
      else if (d.coins) g.grantCoins(+d.coins, 'dev');
      else if (d.time) g.skipTime(+d.time);
      else if (b.hasAttribute('data-ripen')) sim.ripenAll();
      else if (d.crop) { sim.s.devOff[d.crop] = !sim.s.devOff[d.crop]; sim.fillQueue(); }
      else if (d.u) { if (sim.s.bought[d.u]) sim.unbuy(d.u); else g.devBuy(d.u); }
      else if (b.hasAttribute('data-buyall')) { for (let pass = 0; pass < 20; pass++) UPGRADES.forEach(u => { if (sim.canBuy(u.id)) g.devBuy(u.id); }); }
      else if (b.hasAttribute('data-buynext')) { const u = UPGRADES.filter(x => sim.canBuy(x.id)).sort((a, c) => a.price - c.price)[0]; if (u) g.devBuy(u.id); }
      else if (b.hasAttribute('data-unbuyall')) { sim.s.bought = {}; sim.recalc(); }
      else if (b.hasAttribute('data-skiptut')) { g.tut.skipAll(); dim.remove(); return; }
      else if (b.hasAttribute('data-skiphint')) { g.tut.skipCurrent(); dim.remove(); return; }
      else if (b.hasAttribute('data-resettut')) g.tut.reset();
      else if (d.sc) { dim.remove(); g.tut.start(d.sc, true); return; }
      else if (b.hasAttribute('data-resetall')) { g.resetProgress(); return; }
      else if (d.sw) { g.settings[d.sw] = !g.settings[d.sw]; g.saveSettings(); g.audio.apply(); }
      g.save();
      render();
    });
  }

  rewardedAd(placement) {
    return new Promise(res => {
      const S = this.g.settings;
      if (S.adsOff) { this.toast(t('ad.unavailable')); this.g.audio.play('refuse'); res(false); return; }
      if (!S.adsStub) { this.g.lastRewarded = performance.now(); res(true); return; }
      const a = $('#ad');
      let left = B.rewardedTime, done = false;
      a.innerHTML = `<div class="a-stub">${t('ad.stub')}</div><button class="xbtn">X</button><div class="a-title">${t('ad.rewarded')}</div><div class="a-place">${t('ad.placement', { id: placement })}</div><div class="a-ring"><i style="--p:0"></i><span>${left}</span></div><div class="a-msg"></div>`;
      a.classList.add('on');
      const msg = a.querySelector('.a-msg'), ring = a.querySelector('.a-ring i'), num = a.querySelector('.a-ring span');
      const t0 = performance.now();
      const tick = () => {
        if (!a.classList.contains('on')) return;
        const el2 = (performance.now() - t0) / 1000;
        left = Math.max(0, B.rewardedTime - el2);
        ring.style.setProperty('--p', (el2 / B.rewardedTime * 100).toFixed(1));
        num.textContent = Math.ceil(left);
        if (left <= 0 && !done) { done = true; msg.innerHTML = `${t('ad.rewardEarned')}<br>${t('ad.tapToContinue')}`; num.textContent = '✓'; }
        else if (!done) msg.innerHTML = `${t('ad.rewardIn', { n: Math.ceil(left) })}<br>${t('ad.closeNoReward')}`;
        requestAnimationFrame(tick);
      };
      tick();
      a.querySelector('.xbtn').addEventListener('click', () => { a.classList.remove('on'); a.innerHTML = ''; this.g.lastRewarded = performance.now(); res(done); });
    });
  }

  interstitial(placement) {
    return new Promise(res => {
      const a = $('#ad');
      a.innerHTML = `<div class="a-stub">${t('ad.stub')}</div><button class="xbtn">X</button><div class="a-title">${t('ad.interstitial')}</div><div class="a-place">${t('ad.placement', { id: placement })}</div>`;
      a.classList.add('on');
      a.querySelector('.xbtn').addEventListener('click', () => { a.classList.remove('on'); a.innerHTML = ''; res(); });
    });
  }
}

export function clock(sec) {
  sec = Math.max(0, Math.ceil(sec));
  return Math.floor(sec / 60) + ':' + String(sec % 60).padStart(2, '0');
}
