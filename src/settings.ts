import { KEYS, readJson, writeJson } from './net/storage';

export type Speed = 'slow' | 'normal' | 'fast';

export interface Settings {
  cardPack: string;
  background: string;
  speed: Speed;
  volume: number; // 0..1
  muted: boolean;
  sortHand: boolean;
  reduceMotion: boolean;
}

const DEFAULTS: Settings = {
  cardPack: 'gilded',
  background: 'throne',
  speed: 'normal',
  volume: 0.6,
  muted: false,
  sortHand: true,
  reduceMotion: false,
};

type Listener = (s: Settings, changed: (keyof Settings)[]) => void;

class SettingsStore {
  private value: Settings;
  private listeners = new Set<Listener>();

  constructor() {
    const saved = readJson<Partial<Settings>>('local', KEYS.settings) ?? {};
    this.value = { ...DEFAULTS, ...saved };
    if (!saved.reduceMotion && typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches) {
      this.value.reduceMotion = true;
    }
  }

  get(): Settings {
    return this.value;
  }

  set(patch: Partial<Settings>) {
    const changed = (Object.keys(patch) as (keyof Settings)[]).filter((k) => patch[k] !== this.value[k]);
    if (!changed.length) return;
    this.value = { ...this.value, ...patch };
    writeJson('local', KEYS.settings, this.value);
    for (const l of this.listeners) l(this.value, changed);
  }

  subscribe(fn: Listener): () => void {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  /** Multiplier applied to animation durations and frame pauses. */
  timeScale(): number {
    if (this.value.reduceMotion) return 0.35;
    return this.value.speed === 'slow' ? 1.45 : this.value.speed === 'fast' ? 0.6 : 1;
  }
}

export const settings = new SettingsStore();
