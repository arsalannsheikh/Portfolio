// Space Soundtrack Controller:
// 1. Automatically plays /audio/interstellar.mp3 (drop Hans Zimmer's Interstellar MP3 into public/audio/interstellar.mp3) with smooth volume fades.
// 2. If /audio/interstellar.mp3 is not placed in public/audio/ yet, plays a 3/4 rippling A4-E5 felt-piano + soaring stepwise cathedral pipe-organ score.

const TRACK_URL = '/audio/interstellar.mp3';

interface ThemeMeasure {
  bassHz: number;
  leadHz: number;
  harmonyHz: readonly [number, number, number];
}

// 8-measure 3/4 cathedral pipe-organ progression (rippling A4-E5 broken fifths + stepwise soaring organ lead)
const THEME_MEASURES: readonly ThemeMeasure[] = [
  // 1-2: Fmaj7 — lead climbs A4 -> B4 -> C5
  { bassHz: 43.65, leadHz: 440.0, harmonyHz: [174.61, 220.0, 329.63] },
  { bassHz: 43.65, leadHz: 523.25, harmonyHz: [174.61, 246.94, 329.63] },
  // 3-4: G6 — lead climbs B4 -> D5
  { bassHz: 49.0, leadHz: 493.88, harmonyHz: [196.0, 246.94, 329.63] },
  { bassHz: 49.0, leadHz: 587.33, harmonyHz: [196.0, 293.66, 329.63] },
  // 5-6: Am9 — lead soars to E5 -> C5
  { bassHz: 55.0, leadHz: 659.25, harmonyHz: [220.0, 261.63, 329.63] },
  { bassHz: 55.0, leadHz: 523.25, harmonyHz: [220.0, 246.94, 329.63] },
  // 7-8: G/B -> E7sus4 — lead resolves D5 -> B4
  { bassHz: 61.74, leadHz: 587.33, harmonyHz: [196.0, 246.94, 293.66] },
  { bassHz: 41.2, leadHz: 493.88, harmonyHz: [164.81, 220.0, 329.63] },
];

// 3/4 meter 6-note rippling broken-fifth ostinato per measure (A4 - E5 - A4 - E5 - B4 - E5)
const RIPPLE_PATTERN_HZ: readonly number[] = [
  440.0, 659.25, 440.0, 659.25, 493.88, 659.25,
];

function createCathedralImpulse(
  ctx: AudioContext,
  durationSec: number,
  decayRate: number,
): AudioBuffer {
  const sampleRate = ctx.sampleRate;
  const length = Math.floor(sampleRate * durationSec);
  const impulse = ctx.createBuffer(2, length, sampleRate);

  for (let ch = 0; ch < 2; ch += 1) {
    const data = impulse.getChannelData(ch);
    let lp = 0;
    for (let i = 0; i < length; i += 1) {
      const t = i / sampleRate;
      const preDelay = t < 0.025 ? t / 0.025 : 1.0;
      const env = Math.exp(-t * decayRate) * preDelay;
      const white = Math.random() * 2 - 1;
      lp = lp * 0.78 + white * 0.22;
      data[i] = lp * env * 0.55;
    }
  }

  return impulse;
}

function createPipeOrganWave(ctx: AudioContext): PeriodicWave {
  const real = new Float32Array([0, 0, 0, 0, 0, 0, 0, 0]);
  const imag = new Float32Array([0, 1.0, 0.58, 0.28, 0.18, 0.07, 0.04, 0.02]);
  return ctx.createPeriodicWave(real, imag, { disableNormalization: false });
}

class SpaceSoundtrackController {
  private audioEl: HTMLAudioElement | null = null;
  private mp3Checked = false;
  private mp3Available = false;
  private fadeRafId: number | null = null;

  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private organFilter: BiquadFilterNode | null = null;
  private bassOsc: OscillatorNode | null = null;
  private leadOsc: OscillatorNode | null = null;
  private leadGain: GainNode | null = null;
  private harmonyOscs: OscillatorNode[] = [];
  private stepTimerId: number | null = null;
  private rippleStep = 0;
  private measureIdx = 0;

  private active = false;
  private journeyP = 0;
  private listeners = new Set<(enabled: boolean) => void>();

  public isEnabled(): boolean {
    return this.active;
  }

  public subscribe(listener: (enabled: boolean) => void): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  private emit(): void {
    this.listeners.forEach((fn) => fn(this.active));
  }

  private async probeMp3Track(): Promise<boolean> {
    if (this.mp3Checked) return this.mp3Available;
    this.mp3Checked = true;
    try {
      const res = await fetch(TRACK_URL, { method: 'HEAD', cache: 'no-cache' });
      const contentType = (res.headers.get('content-type') ?? '').toLowerCase();
      if (res.ok && contentType.startsWith('audio/')) {
        const el = new Audio(TRACK_URL);
        el.loop = true;
        el.preload = 'auto';
        el.volume = 0;
        this.audioEl = el;
        this.mp3Available = true;
        document.addEventListener('visibilitychange', this.handleVisibility);
        return true;
      }
    } catch {
      this.mp3Available = false;
    }
    return false;
  }

  private rampMp3Volume(targetVol: number, pauseOnZero: boolean): void {
    if (!this.audioEl) return;
    if (this.fadeRafId !== null) {
      window.cancelAnimationFrame(this.fadeRafId);
      this.fadeRafId = null;
    }
    const el = this.audioEl;
    const step = () => {
      const diff = targetVol - el.volume;
      if (Math.abs(diff) < 0.015) {
        el.volume = Math.max(0, Math.min(1, targetVol));
        if (pauseOnZero && targetVol <= 0.001) {
          el.pause();
        }
        this.fadeRafId = null;
        return;
      }
      el.volume = Math.max(0, Math.min(1, el.volume + diff * 0.12));
      this.fadeRafId = window.requestAnimationFrame(step);
    };
    this.fadeRafId = window.requestAnimationFrame(step);
  }

  private initSynthFallback(): void {
    if (this.ctx) return;
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext })
        .webkitAudioContext;
    const ctx = new AudioCtx();
    this.ctx = ctx;

    const master = ctx.createGain();
    master.gain.setValueAtTime(0.0001, ctx.currentTime);
    master.connect(ctx.destination);
    this.masterGain = master;

    const dryBus = ctx.createGain();
    dryBus.gain.value = 0.42;
    dryBus.connect(master);

    const convolver = ctx.createConvolver();
    convolver.buffer = createCathedralImpulse(ctx, 4.6, 1.12);
    const wetBus = ctx.createGain();
    wetBus.gain.value = 0.72;
    convolver.connect(wetBus);
    wetBus.connect(master);

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(880, ctx.currentTime);
    filter.Q.value = 0.6;
    filter.connect(dryBus);
    filter.connect(convolver);
    this.organFilter = filter;

    const organWave = createPipeOrganWave(ctx);
    const m0 = THEME_MEASURES[0];

    const organBus = ctx.createGain();
    organBus.gain.value = 0.22;
    organBus.connect(filter);

    const bass = ctx.createOscillator();
    bass.setPeriodicWave(organWave);
    bass.frequency.setValueAtTime(m0.bassHz, ctx.currentTime);
    const bassGain = ctx.createGain();
    bassGain.gain.value = 0.46;
    bass.connect(bassGain);
    bassGain.connect(organBus);
    bass.start();
    this.bassOsc = bass;

    const lead = ctx.createOscillator();
    lead.setPeriodicWave(organWave);
    lead.frequency.setValueAtTime(m0.leadHz, ctx.currentTime);
    const lGain = ctx.createGain();
    lGain.gain.value = 0.22;
    lead.connect(lGain);
    lGain.connect(organBus);
    lead.start();
    this.leadOsc = lead;
    this.leadGain = lGain;

    this.harmonyOscs = m0.harmonyHz.map((hz, idx) => {
      const osc = ctx.createOscillator();
      osc.setPeriodicWave(organWave);
      osc.frequency.setValueAtTime(hz, ctx.currentTime);
      osc.detune.value = (idx - 1) * 3.5;
      const g = ctx.createGain();
      g.gain.value = 0.14;
      osc.connect(g);
      g.connect(organBus);
      osc.start();
      return osc;
    });

    document.addEventListener('visibilitychange', this.handleVisibility);
  }

  private handleVisibility = (): void => {
    if (!this.active) return;
    if (this.mp3Available && this.audioEl) {
      if (document.hidden) {
        this.rampMp3Volume(0, true);
      } else {
        void this.audioEl.play().catch(() => {});
        this.rampMp3Volume(0.76, false);
      }
      return;
    }
    if (this.ctx && this.masterGain) {
      const now = this.ctx.currentTime;
      this.masterGain.gain.cancelScheduledValues(now);
      this.masterGain.gain.setTargetAtTime(
        document.hidden ? 0.0001 : 0.5,
        now,
        0.35,
      );
    }
  };

  private tickThreeQuarterStep = (): void => {
    if (!this.ctx || !this.organFilter || !this.active || document.hidden) {
      return;
    }
    const ctx = this.ctx;
    const now = ctx.currentTime;
    const beatInBar = this.rippleStep % RIPPLE_PATTERN_HZ.length;

    // Advance 3/4 measure every 6 eighth-note ripples
    if (beatInBar === 0 && this.rippleStep > 0) {
      this.measureIdx = (this.measureIdx + 1) % THEME_MEASURES.length;
      const m = THEME_MEASURES[this.measureIdx];
      this.bassOsc?.frequency.setTargetAtTime(m.bassHz, now, 0.18);
      this.leadOsc?.frequency.setTargetAtTime(m.leadHz, now, 0.22);
      this.harmonyOscs.forEach((osc, i) => {
        osc.frequency.setTargetAtTime(m.harmonyHz[i] ?? m.harmonyHz[0], now, 0.2);
      });
    }

    const noteHz = RIPPLE_PATTERN_HZ[beatInBar];
    this.rippleStep += 1;

    // Rippling felt-piano / celesta broken-fifth note (A4 <-> E5 in 3/4 waltz pulse)
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(noteHz, now);

    const overtone = ctx.createOscillator();
    overtone.type = 'triangle';
    overtone.frequency.setValueAtTime(noteHz * 2, now);

    const env = ctx.createGain();
    const isDownbeat = beatInBar === 0;
    const peak = (isDownbeat ? 0.075 : 0.048) * (0.8 + this.journeyP * 0.35);
    env.gain.setValueAtTime(0.0001, now);
    env.gain.linearRampToValueAtTime(peak, now + 0.01);
    env.gain.exponentialRampToValueAtTime(0.0001, now + 0.54);

    const overtoneGain = ctx.createGain();
    overtoneGain.gain.value = 0.22;

    osc.connect(env);
    overtone.connect(overtoneGain);
    overtoneGain.connect(env);
    env.connect(this.organFilter);

    osc.start(now);
    overtone.start(now);
    osc.stop(now + 0.58);
    overtone.stop(now + 0.58);
  };

  public async setEnabled(enable: boolean): Promise<void> {
    if (enable === this.active) return;

    if (enable) {
      const hasMp3 = await this.probeMp3Track();
      this.active = true;

      if (hasMp3 && this.audioEl) {
        try {
          await this.audioEl.play();
          this.rampMp3Volume(0.76, false);
          this.emit();
          return;
        } catch {
          // Fall through to Web Audio if play fails
        }
      }

      this.initSynthFallback();
      if (!this.ctx || !this.masterGain) return;
      if (this.ctx.state === 'suspended') {
        await this.ctx.resume();
      }
      const now = this.ctx.currentTime;
      this.masterGain.gain.cancelScheduledValues(now);
      this.masterGain.gain.setTargetAtTime(0.5, now, 0.4);

      if (this.stepTimerId === null) {
        this.tickThreeQuarterStep();
        // ~96 BPM in 3/4 (eighth-note ripple = 290ms)
        this.stepTimerId = window.setInterval(this.tickThreeQuarterStep, 290);
      }
      this.setJourneyProgress(this.journeyP);
      this.emit();
      return;
    }

    this.active = false;
    if (this.mp3Available && this.audioEl) {
      this.rampMp3Volume(0, true);
    }
    if (this.stepTimerId !== null) {
      window.clearInterval(this.stepTimerId);
      this.stepTimerId = null;
    }
    if (this.ctx && this.masterGain) {
      const now = this.ctx.currentTime;
      this.masterGain.gain.cancelScheduledValues(now);
      this.masterGain.gain.setTargetAtTime(0.0001, now, 0.25);
    }
    this.emit();
  }

  public async toggle(): Promise<void> {
    await this.setEnabled(!this.active);
  }

  public setJourneyProgress(p: number): void {
    const clamped = Math.max(0, Math.min(1, p));
    this.journeyP = clamped;
    if (!this.ctx || !this.active || this.mp3Available) return;

    const now = this.ctx.currentTime;
    const swell = Math.max(0, Math.min(1, (clamped - 0.18) / 0.65));
    if (this.organFilter) {
      this.organFilter.frequency.setTargetAtTime(860 + swell * 1550, now, 0.18);
    }
    if (this.leadGain) {
      this.leadGain.gain.setTargetAtTime(0.18 + swell * 0.16, now, 0.22);
    }
  }
}

export const spaceAudio = new SpaceSoundtrackController();
