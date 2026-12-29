/**
 * VECTOR audio engine — every sound is synthesised with the Web Audio API,
 * so the game ships with zero audio assets and starts instantly.
 *
 * Channels: master → { weapons, ui, ambient }
 */

import type { WeaponClass } from './types';

/** Gun sounds are shared per weapon class. */
export type GunKind = WeaponClass;

interface SoundHandle {
  stop: () => void;
}

class AudioEngine {
  private ctx: AudioContext | null = null;
  private master!: GainNode;
  private weaponsBus!: GainNode;
  private uiBus!: GainNode;
  private ambientBus!: GainNode;
  private noiseBuf!: AudioBuffer;
  private ambientStarted = false;
  private reloadHandle: SoundHandle | null = null;
  private volumes = { master: 0.8, weapons: 0.8, ui: 0.65, ambient: 0.45 };
  private lastShotAt: Partial<Record<GunKind, number>> = {};
  private lastBotShotAt = 0;
  private activeVoices = 0;

  get ready(): boolean {
    return !!this.ctx && this.ctx.state === 'running';
  }

  init(): void {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') void this.ctx.resume();
      return;
    }
    try {
      const AC: typeof AudioContext | undefined =
        window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
      const ctx = this.ctx;

      this.master = ctx.createGain();
      const comp = ctx.createDynamicsCompressor();
      comp.threshold.value = -12;
      comp.knee.value = 18;
      comp.ratio.value = 5;
      comp.attack.value = 0.002;
      comp.release.value = 0.12;
      this.master.connect(comp);
      comp.connect(ctx.destination);

      this.weaponsBus = ctx.createGain();
      this.uiBus = ctx.createGain();
      this.ambientBus = ctx.createGain();
      this.weaponsBus.connect(this.master);
      this.uiBus.connect(this.master);
      this.ambientBus.connect(this.master);

      // shared white-noise buffer (2 seconds)
      const len = ctx.sampleRate * 2;
      this.noiseBuf = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = this.noiseBuf.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;

      this.applyVolumes(this.volumes);
      if (ctx.state === 'suspended') void ctx.resume();
    } catch {
      this.ctx = null;
    }
  }

  applyVolumes(v: { master: number; weapons: number; ui: number; ambient: number }): void {
    this.volumes = { ...v };
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const curve = (x: number) => Math.pow(Math.max(0, Math.min(1, x)), 1.5);
    this.master.gain.setTargetAtTime(curve(v.master) * 0.9, t, 0.03);
    this.weaponsBus.gain.setTargetAtTime(curve(v.weapons), t, 0.03);
    this.uiBus.gain.setTargetAtTime(curve(v.ui) * 0.9, t, 0.03);
    this.ambientBus.gain.setTargetAtTime(curve(v.ambient), t, 0.05);
  }

  /* ------------------------- Ambient bed ------------------------- */

  startAmbient(): void {
    if (!this.ctx || this.ambientStarted) return;
    this.ambientStarted = true;
    const ctx = this.ctx;

    // Low reactor drone
    const droneGain = ctx.createGain();
    droneGain.gain.value = 0.075;
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 170;
    lp.Q.value = 0.8;
    droneGain.connect(lp);
    lp.connect(this.ambientBus);

    const o1 = ctx.createOscillator();
    o1.type = 'sawtooth';
    o1.frequency.value = 55;
    const o2 = ctx.createOscillator();
    o2.type = 'sine';
    o2.frequency.value = 82.6;
    const o3 = ctx.createOscillator();
    o3.type = 'triangle';
    o3.frequency.value = 110.4;
    const g2 = ctx.createGain();
    g2.gain.value = 0.45;
    const g3 = ctx.createGain();
    g3.gain.value = 0.14;
    o1.connect(droneGain);
    o2.connect(g2).connect(droneGain);
    o3.connect(g3).connect(droneGain);

    // Slow breathing LFO
    const lfo = ctx.createOscillator();
    lfo.frequency.value = 0.07;
    const lfoGain = ctx.createGain();
    lfoGain.gain.value = 0.03;
    lfo.connect(lfoGain).connect(droneGain.gain);

    // Air / ventilation noise
    const air = ctx.createBufferSource();
    air.buffer = this.noiseBuf;
    air.loop = true;
    const airFilter = ctx.createBiquadFilter();
    airFilter.type = 'bandpass';
    airFilter.frequency.value = 360;
    airFilter.Q.value = 0.35;
    const airGain = ctx.createGain();
    airGain.gain.value = 0.05;
    air.connect(airFilter).connect(airGain).connect(this.ambientBus);

    // Faint high shimmer
    const hum = ctx.createOscillator();
    hum.type = 'sine';
    hum.frequency.value = 1244;
    const humGain = ctx.createGain();
    humGain.gain.value = 0.006;
    hum.connect(humGain).connect(this.ambientBus);

    const t = ctx.currentTime;
    o1.start(t);
    o2.start(t);
    o3.start(t);
    lfo.start(t);
    air.start(t);
    hum.start(t);
  }

  /* ------------------------- primitives ------------------------- */

  private get now(): number {
    return this.ctx ? this.ctx.currentTime : 0;
  }

  private noiseBurst(t: number, dur: number, gain: number, opts: { type?: BiquadFilterType; freq: number; freqEnd?: number; q?: number; bus?: GainNode; attack?: number }): void {
    const ctx = this.ctx;
    if (!ctx) return;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuf;
    src.loop = true;
    const offset = Math.random() * 1.5;
    const filter = ctx.createBiquadFilter();
    filter.type = opts.type ?? 'bandpass';
    filter.frequency.setValueAtTime(opts.freq, t);
    if (opts.freqEnd) filter.frequency.exponentialRampToValueAtTime(Math.max(20, opts.freqEnd), t + dur);
    filter.Q.value = opts.q ?? 0.8;
    const g = ctx.createGain();
    const attack = opts.attack ?? 0.002;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, gain), t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(filter);
    filter.connect(g);
    g.connect(opts.bus ?? this.routeBus ?? this.weaponsBus);
    src.start(t, offset, dur + 0.05);
    src.stop(t + dur + 0.06);
    src.onended = () => {
      try {
        src.disconnect();
        filter.disconnect();
        g.disconnect();
      } catch {
        /* ignore */
      }
    };
  }

  private tone(t: number, type: OscillatorType, f0: number, f1: number, dur: number, gain: number, bus?: GainNode, attack = 0.002): void {
    const ctx = this.ctx;
    if (!ctx) return;
    const osc = ctx.createOscillator();
    osc.type = type;
    osc.frequency.setValueAtTime(f0, t);
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, gain), t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(g);
    g.connect(bus ?? this.routeBus ?? this.weaponsBus);
    osc.start(t);
    osc.stop(t + dur + 0.03);
    osc.onended = () => {
      try {
        osc.disconnect();
        g.disconnect();
      } catch {
        /* ignore */
      }
    };
  }

  private mechanical(t: number, freq: number, gain: number, dur = 0.035, bus?: GainNode): void {
    this.noiseBurst(t, dur, gain, { type: 'bandpass', freq, q: 3, bus, attack: 0.001 });
    this.tone(t, 'triangle', freq * 0.6, freq * 0.35, dur * 0.9, gain * 0.35, bus, 0.001);
  }

  /* ------------------------- weapons ------------------------- */

  gunshot(kind: GunKind): void {
    if (!this.ctx) return;
    const ctx = this.ctx;
    const t = ctx.currentTime + 0.001;
    const nowMs = performance.now();
    // hard throttle: never more than one gunshot voice every 22 ms per weapon
    if (nowMs - (this.lastShotAt[kind] ?? 0) < 20) return;
    this.lastShotAt[kind] = nowMs;
    if (this.activeVoices > 26) return;
    this.activeVoices++;
    window.setTimeout(() => {
      this.activeVoices = Math.max(0, this.activeVoices - 1);
    }, 220);

    const p = 0.96 + Math.random() * 0.08;

    switch (kind) {
      case 'ar': {
        this.noiseBurst(t, 0.1, 0.5, { type: 'bandpass', freq: 1500 * p, freqEnd: 900, q: 0.9 });
        this.noiseBurst(t, 0.17, 0.22, { type: 'lowpass', freq: 760 * p, freqEnd: 380 });
        this.tone(t, 'sine', 172 * p, 60, 0.1, 0.5);
        this.tone(t, 'square', 2100 * p, 800, 0.02, 0.055);
        break;
      }
      case 'marksman': {
        this.noiseBurst(t, 0.055, 0.55, { type: 'highpass', freq: 1900 * p });
        this.noiseBurst(t, 0.17, 0.52, { type: 'bandpass', freq: 920 * p, freqEnd: 620, q: 0.6 });
        this.noiseBurst(t + 0.025, 0.3, 0.28, { type: 'lowpass', freq: 520 * p, freqEnd: 260 });
        this.tone(t, 'sine', 122 * p, 44, 0.19, 0.66);
        this.mechanical(t + 0.045, 2700, 0.05, 0.03);
        break;
      }
      case 'cannon': {
        this.noiseBurst(t, 0.24, 0.78, { type: 'lowpass', freq: 1600 * p, freqEnd: 600 });
        this.noiseBurst(t, 0.32, 0.46, { type: 'bandpass', freq: 580 * p, freqEnd: 380, q: 0.5 });
        this.noiseBurst(t + 0.04, 0.36, 0.2, { type: 'lowpass', freq: 320 });
        this.tone(t, 'sine', 112 * p, 35, 0.32, 0.92);
        this.tone(t, 'sawtooth', 190 * p, 58, 0.11, 0.2);
        break;
      }
      case 'smg': {
        this.noiseBurst(t, 0.055, 0.36, { type: 'bandpass', freq: 2400 * p, freqEnd: 1700, q: 0.8 });
        this.noiseBurst(t, 0.04, 0.18, { type: 'highpass', freq: 3300 });
        this.tone(t, 'sine', 212 * p, 86, 0.06, 0.34);
        this.tone(t, 'square', 1500, 700, 0.014, 0.035);
        break;
      }
      case 'sniper': {
        this.noiseBurst(t, 0.06, 0.85, { type: 'highpass', freq: 2600 * p });
        this.noiseBurst(t, 0.24, 0.72, { type: 'bandpass', freq: 1050 * p, freqEnd: 620, q: 0.45 });
        this.noiseBurst(t + 0.02, 0.68, 0.42, { type: 'lowpass', freq: 440 * p, freqEnd: 220 });
        this.tone(t, 'sine', 88 * p, 28, 0.4, 0.98);
        this.tone(t, 'sawtooth', 140 * p, 46, 0.16, 0.22);
        // long range echo
        this.noiseBurst(t + 0.14, 0.44, 0.2, { type: 'lowpass', freq: 680, freqEnd: 300 });
        this.noiseBurst(t + 0.29, 0.5, 0.1, { type: 'lowpass', freq: 480, freqEnd: 220 });
        break;
      }
    }
  }

  /**
   * Stylised reload foley, timed to match the viewmodel animations.
   * Returns a handle so switching weapons can cut the remaining sounds.
   */
  startReload(kind: GunKind, timeScale = 1): SoundHandle | null {
    if (!this.ctx) return null;
    this.stopReload();
    const ctx = this.ctx;
    const t0 = ctx.currentTime + 0.02;
    const bus = ctx.createGain();
    bus.connect(this.weaponsBus);

    const events: { t: number; freq: number; gain: number; dur?: number; kind?: 'click' | 'mag' }[] = [];
    switch (kind) {
      case 'ar':
        events.push(
          { t: 0.24, freq: 1900, gain: 0.25, kind: 'click' },
          { t: 0.42, freq: 620, gain: 0.3, kind: 'mag' },
          { t: 1.0, freq: 900, gain: 0.34, kind: 'mag' },
          { t: 1.08, freq: 2400, gain: 0.24, kind: 'click' },
          { t: 1.58, freq: 1500, gain: 0.3, kind: 'click' },
          { t: 1.76, freq: 2100, gain: 0.32, kind: 'click' },
        );
        break;
      case 'marksman':
        events.push(
          { t: 0.32, freq: 1900, gain: 0.25, kind: 'click' },
          { t: 0.48, freq: 600, gain: 0.3, kind: 'mag' },
          { t: 1.24, freq: 880, gain: 0.36, kind: 'mag' },
          { t: 1.33, freq: 2300, gain: 0.25, kind: 'click' },
          { t: 2.0, freq: 1400, gain: 0.3, kind: 'click' },
          { t: 2.16, freq: 2000, gain: 0.32, kind: 'click' },
        );
        break;
      case 'cannon':
        events.push(
          { t: 0.22, freq: 2800, gain: 0.2, kind: 'click' },
          { t: 0.5, freq: 3200, gain: 0.26, kind: 'click' },
          { t: 0.82, freq: 3200, gain: 0.26, kind: 'click' },
          { t: 1.14, freq: 3200, gain: 0.26, kind: 'click' },
          { t: 1.46, freq: 3200, gain: 0.26, kind: 'click' },
          { t: 1.8, freq: 2600, gain: 0.3, kind: 'click' },
          { t: 2.02, freq: 1700, gain: 0.34, kind: 'mag' },
        );
        break;
      case 'smg':
        events.push(
          { t: 0.18, freq: 1800, gain: 0.24, kind: 'click' },
          { t: 0.32, freq: 640, gain: 0.28, kind: 'mag' },
          { t: 0.74, freq: 920, gain: 0.34, kind: 'mag' },
          { t: 0.82, freq: 2400, gain: 0.22, kind: 'click' },
          { t: 1.16, freq: 1500, gain: 0.28, kind: 'click' },
          { t: 1.3, freq: 2100, gain: 0.3, kind: 'click' },
        );
        break;
      case 'sniper':
        events.push(
          { t: 0.46, freq: 1900, gain: 0.24, kind: 'click' },
          { t: 0.66, freq: 560, gain: 0.3, kind: 'mag' },
          { t: 1.86, freq: 760, gain: 0.36, kind: 'mag' },
          { t: 1.97, freq: 2200, gain: 0.24, kind: 'click' },
          { t: 2.42, freq: 1300, gain: 0.3, kind: 'click' },
          { t: 2.66, freq: 1700, gain: 0.28, kind: 'click' },
          { t: 2.9, freq: 2100, gain: 0.34, kind: 'click' },
        );
        break;
    }

    // route the scheduled sounds through the reload bus
    this.routeBus = bus;
    for (const ev of events) {
      const at = t0 + ev.t * timeScale;
      if (ev.kind === 'mag') {
        this.noiseBurst(at, ev.dur ?? 0.09, ev.gain, { type: 'bandpass', freq: ev.freq, freqEnd: ev.freq * 0.55, q: 2.2, attack: 0.003 });
        this.noiseBurst(at + 0.015, 0.05, ev.gain * 0.5, { type: 'bandpass', freq: ev.freq * 2.1, q: 3, attack: 0.001 });
        this.tone(at, 'triangle', ev.freq * 0.32, ev.freq * 0.18, 0.08, ev.gain * 0.45);
      } else {
        this.noiseBurst(at, ev.dur ?? 0.035, ev.gain, { type: 'bandpass', freq: ev.freq, q: 3.2, attack: 0.001 });
        this.tone(at, 'square', ev.freq * 0.45, ev.freq * 0.28, 0.03, ev.gain * 0.3);
      }
    }
    this.routeBus = undefined;

    const handle: SoundHandle = {
      stop: () => {
        try {
          bus.gain.setTargetAtTime(0, ctx.currentTime, 0.015);
          window.setTimeout(() => {
            try {
              bus.disconnect();
            } catch {
              /* ignore */
            }
          }, 150);
        } catch {
          /* ignore */
        }
      },
    };
    this.reloadHandle = handle;
    return handle;
  }

  private routeBus: GainNode | undefined;

  stopReload(): void {
    if (this.reloadHandle) {
      this.reloadHandle.stop();
      this.reloadHandle = null;
    }
  }

  /* ------------------------- feedback ------------------------- */

  emptyClick(): void {
    if (!this.ctx) return;
    const t = this.now;
    this.noiseBurst(t, 0.025, 0.22, { type: 'bandpass', freq: 2800, q: 4, attack: 0.001 });
    this.tone(t, 'square', 900, 500, 0.025, 0.06);
  }

  hitmarker(head: boolean, kill: boolean): void {
    if (!this.ctx) return;
    const t = this.now;
    const base = head ? 2100 : 1450;
    // confirmation ticks live on the weapons/feedback bus so that slider controls them
    this.tone(t, 'triangle', base, base * 0.82, 0.05, head ? 0.19 : 0.15, this.weaponsBus, 0.001);
    if (head) this.tone(t + 0.018, 'sine', 2950, 2400, 0.06, 0.12, this.weaponsBus, 0.001);
    if (kill) this.tone(t + 0.03, 'sine', head ? 3600 : 2300, head ? 2900 : 1800, 0.09, 0.1, this.weaponsBus, 0.001);
  }

  destroy(kind: 'target' | 'core' | 'bot'): void {
    if (!this.ctx) return;
    const t = this.now;
    if (kind === 'bot') {
      this.noiseBurst(t, 0.22, 0.42, { type: 'lowpass', freq: 1300, freqEnd: 300 });
      this.tone(t, 'sine', 150, 42, 0.26, 0.55);
      this.tone(t, 'sawtooth', 420, 90, 0.2, 0.14);
      this.noiseBurst(t + 0.02, 0.14, 0.2, { type: 'bandpass', freq: 2200, freqEnd: 900, q: 1.2 });
    } else {
      this.noiseBurst(t, 0.09, 0.34, { type: 'bandpass', freq: kind === 'core' ? 1200 : 900, freqEnd: 480, q: 0.8 });
      this.tone(t, 'sine', kind === 'core' ? 880 : 720, kind === 'core' ? 320 : 260, 0.13, 0.3);
      if (kind === 'core') this.tone(t + 0.02, 'triangle', 2100, 1500, 0.1, 0.1);
    }
  }

  miss(): void {
    if (!this.ctx) return;
    const t = this.now;
    this.noiseBurst(t, 0.06, 0.12, { type: 'lowpass', freq: 420, freqEnd: 180, attack: 0.002 });
  }

  /** Distant bot blaster shot. */
  botShot(): void {
    if (!this.ctx) return;
    const nowMs = performance.now();
    if (nowMs - this.lastBotShotAt < 55) return;
    this.lastBotShotAt = nowMs;
    const t = this.now;
    this.noiseBurst(t, 0.09, 0.3, { type: 'bandpass', freq: 1250, freqEnd: 480, q: 0.7 });
    this.tone(t, 'square', 330, 110, 0.1, 0.18);
    this.tone(t, 'sine', 140, 58, 0.12, 0.28);
  }

  /** Rising cue that plays while a bot charges a shot. */
  botCharge(): void {
    if (!this.ctx) return;
    this.tone(this.now, 'sine', 620, 1280, 0.34, 0.06, this.weaponsBus, 0.1);
  }

  playerHurt(): void {
    if (!this.ctx) return;
    const t = this.now;
    this.noiseBurst(t, 0.16, 0.46, { type: 'lowpass', freq: 520, freqEnd: 150 });
    this.tone(t, 'sine', 132, 52, 0.2, 0.55);
  }

  playerDown(): void {
    if (!this.ctx) return;
    const t = this.now;
    this.tone(t, 'sawtooth', 240, 70, 0.5, 0.26, this.weaponsBus, 0.01);
    this.tone(t + 0.06, 'sine', 110, 38, 0.62, 0.42, this.weaponsBus, 0.01);
    this.noiseBurst(t, 0.4, 0.22, { type: 'lowpass', freq: 380, freqEnd: 120 });
  }

  /** Pickup collected. Health plays a rising two-note chime, ammo a crisp double click. */
  pickup(health: boolean): void {
    if (!this.ctx) return;
    const t = this.now;
    if (health) {
      this.tone(t, 'sine', 660, 660, 0.1, 0.13, this.weaponsBus, 0.004);
      this.tone(t + 0.08, 'sine', 990, 990, 0.16, 0.13, this.weaponsBus, 0.004);
      this.tone(t + 0.08, 'triangle', 1320, 1320, 0.14, 0.05, this.weaponsBus, 0.004);
    } else {
      this.tone(t, 'square', 420, 300, 0.045, 0.1, this.weaponsBus, 0.002);
      this.noiseBurst(t, 0.04, 0.16, { type: 'bandpass', freq: 2400, q: 3, attack: 0.001 });
      this.tone(t + 0.07, 'square', 520, 380, 0.05, 0.1, this.weaponsBus, 0.002);
    }
  }

  /** Short alert horn when a wave or stage begins. */
  waveStart(big: boolean): void {
    if (!this.ctx) return;
    const t = this.now;
    this.tone(t, 'sawtooth', big ? 164 : 196, big ? 164 : 196, 0.34, 0.11, this.uiBus, 0.03);
    this.tone(t, 'sine', big ? 82 : 98, big ? 82 : 98, 0.42, 0.2, this.uiBus, 0.04);
    this.tone(t + 0.2, 'triangle', big ? 246 : 294, big ? 246 : 294, 0.32, 0.09, this.uiBus, 0.02);
  }

  /** Bright stinger when a wave or stage is cleared. */
  waveClear(): void {
    if (!this.ctx) return;
    const t = this.now;
    [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => {
      this.tone(t + i * 0.07, 'triangle', f, f, 0.24, 0.11, this.uiBus, 0.006);
    });
  }

  /* ------------------------- UI ------------------------- */

  uiHover(): void {
    if (!this.ctx) return;
    this.tone(this.now, 'sine', 1150, 1000, 0.03, 0.035, this.uiBus, 0.002);
  }

  uiClick(): void {
    if (!this.ctx) return;
    const t = this.now;
    this.tone(t, 'triangle', 560, 400, 0.07, 0.11, this.uiBus, 0.002);
    this.noiseBurst(t, 0.03, 0.1, { type: 'bandpass', freq: 2600, q: 2.5, bus: this.uiBus, attack: 0.001 });
  }

  uiBack(): void {
    if (!this.ctx) return;
    const t = this.now;
    this.tone(t, 'triangle', 420, 300, 0.08, 0.09, this.uiBus, 0.002);
  }

  uiToggle(on: boolean): void {
    if (!this.ctx) return;
    const t = this.now;
    this.tone(t, 'sine', on ? 880 : 620, on ? 1080 : 520, 0.06, 0.08, this.uiBus, 0.002);
  }

  uiDeploy(): void {
    if (!this.ctx) return;
    const t = this.now;
    this.tone(t, 'triangle', 320, 640, 0.16, 0.14, this.uiBus, 0.01);
    this.tone(t + 0.09, 'sine', 960, 1280, 0.2, 0.1, this.uiBus, 0.01);
    this.noiseBurst(t, 0.14, 0.14, { type: 'bandpass', freq: 1800, freqEnd: 3200, q: 1.5, bus: this.uiBus, attack: 0.04 });
  }

  levelUp(): void {
    if (!this.ctx) return;
    const t = this.now;
    const notes = [523.25, 659.25, 783.99, 1046.5, 1318.51, 1567.98];
    notes.forEach((f, i) => {
      const at = t + i * 0.085;
      this.tone(at, 'triangle', f, f * 0.999, 0.42, 0.16, this.uiBus, 0.008);
      this.tone(at, 'sine', f * 2, f * 2, 0.3, 0.055, this.uiBus, 0.008);
    });
    this.noiseBurst(t + 0.05, 0.6, 0.05, { type: 'highpass', freq: 5200, bus: this.uiBus, attack: 0.15 });
    this.tone(t, 'sine', 130.81, 130.81, 0.9, 0.12, this.uiBus, 0.04);
  }

  unlock(): void {
    if (!this.ctx) return;
    const t = this.now;
    this.tone(t, 'sine', 1174.66, 1174.66, 0.25, 0.12, this.uiBus, 0.004);
    this.tone(t + 0.1, 'sine', 1567.98, 1567.98, 0.35, 0.12, this.uiBus, 0.004);
    this.tone(t + 0.1, 'triangle', 783.99, 783.99, 0.3, 0.06, this.uiBus, 0.004);
  }

  /** Soft target-appear cue used by Reaction mode. */
  ping(): void {
    if (!this.ctx) return;
    const t = this.now;
    this.tone(t, 'sine', 1568, 1568, 0.09, 0.075, this.uiBus, 0.003);
    this.tone(t + 0.03, 'sine', 2093, 2093, 0.1, 0.045, this.uiBus, 0.003);
  }

  countdownTick(final: boolean): void {
    if (!this.ctx) return;
    const t = this.now;
    if (final) {
      this.tone(t, 'triangle', 880, 1320, 0.22, 0.15, this.uiBus, 0.004);
      this.tone(t, 'sine', 660, 990, 0.22, 0.1, this.uiBus, 0.004);
    } else {
      this.tone(t, 'triangle', 620, 620, 0.1, 0.12, this.uiBus, 0.003);
    }
  }
}

export const audio = new AudioEngine();
