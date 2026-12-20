import { settings } from '../settings';

/** All sound effects are synthesised with WebAudio: no audio files needed. */
export type SoundName =
  | 'click' | 'card' | 'deal' | 'play' | 'flip' | 'hit' | 'crit' | 'shield' | 'heal' | 'draw'
  | 'defeat' | 'capture' | 'hurt' | 'pass' | 'turn' | 'joker' | 'win' | 'lose' | 'error' | 'join';

class Sfx {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private noiseBuf: AudioBuffer | null = null;

  constructor() {
    const unlock = () => {
      this.ensure();
      if (this.ctx?.state === 'suspended') void this.ctx.resume();
    };
    window.addEventListener('pointerdown', unlock, { capture: true });
    window.addEventListener('keydown', unlock, { capture: true });
    settings.subscribe(() => this.applyVolume());
  }

  private ensure(): AudioContext | null {
    if (this.ctx) return this.ctx;
    const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AC) return null;
    this.ctx = new AC();
    this.master = this.ctx.createGain();
    this.master.connect(this.ctx.destination);
    this.applyVolume();
    const len = Math.floor(this.ctx.sampleRate * 0.6);
    this.noiseBuf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = this.noiseBuf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    return this.ctx;
  }

  private applyVolume() {
    if (!this.master) return;
    const s = settings.get();
    this.master.gain.value = s.muted ? 0 : s.volume * 0.7;
  }

  private noise(t: number, dur: number, freq: number, q: number, gain: number, type: BiquadFilterType = 'bandpass') {
    const ctx = this.ctx!;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuf;
    const f = ctx.createBiquadFilter();
    f.type = type;
    f.frequency.value = freq;
    f.Q.value = q;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(gain, t + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(f).connect(g).connect(this.master!);
    src.start(t, Math.random() * 0.3, dur + 0.05);
  }

  private tone(t: number, freq: number, dur: number, gain: number, type: OscillatorType = 'sine', endFreq?: number) {
    const ctx = this.ctx!;
    const o = ctx.createOscillator();
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    if (endFreq) o.frequency.exponentialRampToValueAtTime(endFreq, t + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(gain, t + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(this.master!);
    o.start(t);
    o.stop(t + dur + 0.05);
  }

  play(name: SoundName, delayMs = 0) {
    const s = settings.get();
    if (s.muted || s.volume <= 0) return;
    const ctx = this.ensure();
    if (!ctx || ctx.state !== 'running') return;
    const t = ctx.currentTime + delayMs / 1000;
    switch (name) {
      case 'click':
        this.tone(t, 900, 0.05, 0.12, 'triangle');
        break;
      case 'card':
      case 'deal':
        this.noise(t, 0.09, 3200, 0.9, name === 'deal' ? 0.25 : 0.35);
        break;
      case 'flip':
        this.noise(t, 0.06, 2400, 1.2, 0.3);
        this.noise(t + 0.06, 0.07, 3600, 1.2, 0.25);
        break;
      case 'play':
        this.noise(t, 0.14, 1800, 0.7, 0.4);
        this.tone(t + 0.05, 180, 0.18, 0.25, 'sine', 90);
        break;
      case 'hit':
        this.tone(t, 160, 0.28, 0.55, 'sine', 45);
        this.noise(t, 0.12, 900, 0.8, 0.35, 'lowpass');
        break;
      case 'crit':
        this.tone(t, 220, 0.35, 0.55, 'sawtooth', 50);
        this.noise(t, 0.2, 1200, 0.6, 0.45, 'lowpass');
        this.tone(t + 0.03, 120, 0.4, 0.5, 'sine', 40);
        break;
      case 'shield':
        this.tone(t, 1320, 0.5, 0.15, 'triangle');
        this.tone(t + 0.01, 1980, 0.35, 0.08, 'sine');
        break;
      case 'heal':
        [523, 659, 784, 1046].forEach((f, i) => this.tone(t + i * 0.07, f, 0.35, 0.12, 'sine'));
        break;
      case 'draw':
        [0, 0.06, 0.12].forEach((d) => this.noise(t + d, 0.07, 3800, 1, 0.22));
        break;
      case 'defeat':
        this.noise(t, 0.5, 600, 0.5, 0.4, 'lowpass');
        [392, 494, 587, 784].forEach((f, i) => this.tone(t + 0.1 + i * 0.08, f, 0.5, 0.14, 'triangle'));
        break;
      case 'capture':
        [587, 740, 880, 1175].forEach((f, i) => this.tone(t + i * 0.07, f, 0.45, 0.14, 'triangle'));
        this.tone(t + 0.3, 1760, 0.6, 0.06, 'sine');
        break;
      case 'hurt':
        this.tone(t, 300, 0.32, 0.4, 'square', 110);
        this.noise(t, 0.2, 500, 0.7, 0.35, 'lowpass');
        break;
      case 'pass':
        this.tone(t, 440, 0.18, 0.12, 'triangle', 330);
        break;
      case 'turn':
        this.tone(t, 784, 0.6, 0.14, 'sine');
        this.tone(t + 0.12, 1175, 0.7, 0.1, 'sine');
        break;
      case 'joker':
        [523, 622, 784, 932, 1046].forEach((f, i) => this.tone(t + i * 0.05, f, 0.3, 0.1, 'square'));
        break;
      case 'win':
        [523, 659, 784, 1046, 784, 1046, 1318].forEach((f, i) => this.tone(t + i * 0.12, f, 0.5, 0.15, 'triangle'));
        break;
      case 'lose':
        [392, 349, 311, 262].forEach((f, i) => this.tone(t + i * 0.22, f, 0.6, 0.16, 'sawtooth', f * 0.97));
        break;
      case 'error':
        this.tone(t, 200, 0.15, 0.18, 'square');
        break;
      case 'join':
        this.tone(t, 660, 0.2, 0.12, 'sine');
        this.tone(t + 0.1, 990, 0.3, 0.1, 'sine');
        break;
    }
  }
}

export const sfx = new Sfx();
