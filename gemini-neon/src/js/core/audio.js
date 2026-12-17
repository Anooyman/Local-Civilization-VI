// 程序化音效合成器 (Web Audio API，零外部音频依赖)

class SoundEngine {
  constructor() {
    this.ctx = null;
    this.muted = false;
  }

  _ensureCtx() {
    if (this.muted) return null;
    if (!this.ctx && (window.AudioContext || window.webkitAudioContext)) {
      const AC = window.AudioContext || window.webkitAudioContext;
      this.ctx = new AC();
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  _tone(freq, dur, type = 'sine', vol = 0.08, delay = 0, endFreq = null) {
    let ctx = null;
    try { ctx = this._ensureCtx(); } catch (_) { return; }
    if (!ctx) return;
    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (endFreq) osc.frequency.exponentialRampToValueAtTime(endFreq, now + dur);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(vol, now + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + dur + 0.02);
  }

  click() {
    this._tone(520, 0.05, 'triangle', 0.05, 0, 380);
  }

  move() {
    this._tone(160, 0.07, 'sine', 0.06, 0, 110);
    this._tone(210, 0.06, 'triangle', 0.04, 0.06, 140);
  }

  combat(isRanged = false) {
    if (isRanged) {
      this._tone(880, 0.14, 'sawtooth', 0.05, 0, 260);
      this._tone(190, 0.12, 'triangle', 0.07, 0.11, 90);
    } else {
      this._tone(340, 0.11, 'sawtooth', 0.08, 0, 120);
      this._tone(620, 0.09, 'square', 0.05, 0.04, 280);
      this._tone(120, 0.16, 'triangle', 0.09, 0.08, 55);
    }
  }

  foundCity() {
    this._tone(261.6, 0.18, 'triangle', 0.09, 0);
    this._tone(329.6, 0.18, 'triangle', 0.09, 0.12);
    this._tone(392.0, 0.25, 'triangle', 0.10, 0.24);
    this._tone(523.3, 0.45, 'sine', 0.11, 0.36);
  }

  eureka() {
    this._tone(523.3, 0.15, 'sine', 0.07, 0);
    this._tone(659.3, 0.15, 'sine', 0.07, 0.09);
    this._tone(784.0, 0.22, 'sine', 0.08, 0.18);
    this._tone(1046.5, 0.35, 'triangle', 0.08, 0.27);
  }

  endTurn() {
    this._tone(310, 0.12, 'sine', 0.06, 0, 240);
    this._tone(440, 0.18, 'triangle', 0.06, 0.09, 520);
  }

  warHorn() {
    this._tone(146.8, 0.45, 'sawtooth', 0.09, 0, 138);
    this._tone(220.0, 0.55, 'sawtooth', 0.07, 0.18, 196);
  }

  toggleMute() {
    this.muted = !this.muted;
    return this.muted;
  }
}

export const sound = new SoundEngine();
