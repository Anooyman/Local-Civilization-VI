// 原创的程序化环境声与界面提示音。全部由 Web Audio 现场合成，不加载任何外部声音素材。
// 浏览器要求用户交互后才能播放，因此所有入口在被首次交互触发时都会安全地失败或恢复。
class AmbientAudio {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.padGain = null;
    this.enabled = false;
    this.ready = false;
    this.timer = null;
    this.nextAt = 0;
    this.started = false;
  }

  async enable() {
    this.enabled = true;
    try {
      if (!this.ctx) this.build();
      if (this.ctx && this.ctx.state === 'suspended') await this.ctx.resume();
      if (this.master) this.master.gain.setTargetAtTime(0.22, this.ctx.currentTime, 0.6);
    } catch { /* 无音频设备或被浏览器策略拒绝时静默降级。 */ }
  }

  disable() {
    this.enabled = false;
    try {
      if (this.ctx && this.master) this.master.gain.setTargetAtTime(0, this.ctx.currentTime, 0.25);
    } catch { /* ignore */ }
  }

  build() {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    const ctx = this.ctx = new AC();
    this.master = ctx.createGain();
    this.master.gain.value = 0;
    this.master.connect(ctx.destination);
    const pad = this.padGain = ctx.createGain();
    pad.gain.value = 0.0;
    pad.connect(this.master);
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass'; filter.frequency.value = 760; filter.Q.value = 0.5;
    filter.connect(pad);
    // 五声音阶的缓慢和声垫，每个音高带一点失谐以产生轻微流动。
    const roots = [146.83, 220.0, 293.66];
    roots.forEach((freq, i) => {
      const osc = ctx.createOscillator();
      osc.type = i === 1 ? 'sine' : 'triangle';
      osc.frequency.value = freq;
      osc.detune.value = i === 0 ? -4 : i === 1 ? 3 : 0;
      const g = ctx.createGain();
      g.gain.value = i === 0 ? 0.016 : i === 1 ? 0.012 : 0.008;
      osc.connect(g).connect(filter);
      const lfo = ctx.createOscillator();
      lfo.frequency.value = 0.035 + i * 0.017;
      const lg = ctx.createGain();
      lg.gain.value = 0.007;
      lfo.connect(lg).connect(g.gain);
      osc.start(); lfo.start();
      this.nodes = this.nodes || [];
      this.nodes.push(osc, lfo);
    });
    pad.gain.setTargetAtTime(0.55, ctx.currentTime, 4);
    // 极轻的风噪
    try {
      const len = ctx.sampleRate * 4;
      const buf = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = buf.getChannelData(0);
      let last = 0;
      for (let i = 0; i < len; i++) {
        const white = Math.random() * 2 - 1;
        last = last * 0.985 + white * 0.015;
        data[i] = last * 0.35;
      }
      const src = ctx.createBufferSource();
      src.buffer = buf; src.loop = true;
      const nf = ctx.createBiquadFilter(); nf.type = 'lowpass'; nf.frequency.value = 420;
      const ng = ctx.createGain(); ng.gain.value = 0.035;
      src.connect(nf).connect(ng).connect(this.master);
      src.start();
    } catch { /* ignore */ }
    this.ready = true;
    this.started = true;
    this.timer = setInterval(() => this.tick(), 800);
  }

  tick() {
    if (!this.enabled || !this.ctx || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    if (now < this.nextAt) return;
    this.nextAt = now + 2.2 + Math.random() * 3.8;
    // 在每个乐句里偶尔留白，让声音不像机械的循环。
    if (Math.random() < 0.2) return;
    const scale = [293.66, 329.63, 369.99, 440.0, 493.88, 587.33, 659.25, 739.99];
    const freq = scale[Math.floor(Math.random() * scale.length)];
    this.tone(freq, 0.055, 2.6, 'sine', 0.004);
    if (Math.random() < 0.3) this.tone(freq * 2, 0.018, 1.4, 'triangle', 0.002);
  }

  tone(freq, level, duration, type = 'sine', attack = 0.01) {
    if (!this.ctx || !this.master) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = type; osc.frequency.value = freq;
    g.gain.setValueAtTime(0, now);
    g.gain.linearRampToValueAtTime(level, now + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(g).connect(this.master);
    osc.start(now); osc.stop(now + duration + 0.05);
  }

  sfx(kind = 'click') {
    if (!this.enabled) return;
    try {
      if (!this.ctx) this.build();
      if (this.ctx.state === 'suspended') this.ctx.resume();
      if (this.master && this.enabled && this.master.gain.value < 0.01) {
        this.master.gain.setTargetAtTime(0.22, this.ctx.currentTime, 0.5);
      }
      const now = this.ctx.currentTime;
      if (kind === 'chime') { this.tone(587.33, 0.05, 0.9, 'sine', 0.004); }
      else if (kind === 'error') { this.tone(155, 0.06, 0.22, 'triangle', 0.005); }
      else if (kind === 'victory') { [440, 554.37, 659.25, 880].forEach((f, i) => setTimeout(() => this.tone(f, 0.07, 2.4, 'sine', 0.02), i * 160)); }
      else { this.tone(660, 0.025, 0.08, 'triangle', 0.003); }
    } catch { /* ignore */ }
  }
}

export const audio = new AmbientAudio();
