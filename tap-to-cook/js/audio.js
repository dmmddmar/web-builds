const NAMES = ['ui_click', 'tap_plant', 'fruit_pop', 'harvest_pop', 'stall_place', 'coin_ding', 'sale_coins', 'coin_rain', 'refuse', 'upgrade_fanfare', 'new_crop_jingle', 'boost_start', 'water_splash', 'whoosh', 'page_turn', 'farm_buyout_fanfare', 'seeder_shot', 'seeder_landing'];

export class Audio {
  constructor(settings) {
    this.settings = settings;
    this.ctx = null;
    this.buf = {};
    this.last = {};
  }

  unlock() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    this.master = this.ctx.createGain(); this.master.connect(this.ctx.destination);
    this.sfx = this.ctx.createGain(); this.sfx.connect(this.master);
    this.mus = this.ctx.createGain(); this.mus.gain.value = 0.32; this.mus.connect(this.master);
    this.amb = this.ctx.createGain(); this.amb.gain.value = 0.05; this.amb.connect(this.master);
    NAMES.forEach(n => this.load(n));
    this.load('music_farm').then(() => this.startMusic());
    this.startAmbience();
    this.apply();
  }

  async load(n) {
    try {
      const r = await fetch('assets/sfx/' + n + '.m4a');
      const a = await r.arrayBuffer();
      this.buf[n] = await this.ctx.decodeAudioData(a);
    } catch (e) { }
  }

  apply() {
    if (!this.ctx) return;
    const s = this.settings;
    this.sfx.gain.value = s.sound ? 0.8 : 0;
    this.mus.gain.value = s.music ? 0.3 : 0;
    this.amb.gain.value = s.ambience ? (s.ambB ? 0.035 : 0.05) : 0;
    if (this.noiseFilter) this.noiseFilter.frequency.value = s.ambB ? 900 : 3200;
  }

  play(n, vol = 1, rate = 1, gap = 0.04) {
    if (!this.ctx || !this.buf[n]) return;
    const now = this.ctx.currentTime;
    if (this.last[n] && now - this.last[n] < gap) return;
    this.last[n] = now;
    const src = this.ctx.createBufferSource();
    src.buffer = this.buf[n];
    src.playbackRate.value = rate * (0.96 + Math.random() * 0.08);
    const g = this.ctx.createGain(); g.gain.value = vol;
    src.connect(g); g.connect(this.sfx);
    src.start();
  }

  startMusic() {
    if (!this.buf.music_farm || this.musicSrc) return;
    const src = this.ctx.createBufferSource();
    src.buffer = this.buf.music_farm; src.loop = true;
    src.connect(this.mus); src.start();
    this.musicSrc = src;
  }

  startAmbience() {
    const ctx = this.ctx, len = ctx.sampleRate * 2;
    const b = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = b.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (0.5 + 0.5 * Math.sin(i / len * Math.PI * 6) ** 2) * (Math.random() < 0.002 ? 3 : 1);
    const src = ctx.createBufferSource(); src.buffer = b; src.loop = true;
    const f = ctx.createBiquadFilter(); f.type = 'highpass'; f.frequency.value = 3200;
    src.connect(f); f.connect(this.amb); src.start();
    this.noiseFilter = f;
  }

  vibrate(ms = 12) {
    if (this.settings.vibration && navigator.vibrate) navigator.vibrate(ms);
  }
}
