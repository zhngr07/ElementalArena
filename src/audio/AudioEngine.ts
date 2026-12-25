import type { ElementId } from '../core/types';

export class AudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;
  private musicGain: GainNode | null = null;
  private uiGain: GainNode | null = null;
  private environmentGain: GainNode | null = null;
  private droneOsc1: OscillatorNode | null = null;
  private droneOsc2: OscillatorNode | null = null;
  private envNoiseSrc: AudioBufferSourceNode | null = null;
  private envFilter: BiquadFilterNode | null = null;
  private envAmbienceProfile: 'temple_wind' | 'volcanic_rumble' | 'glacial_breeze' | 'high_altitude_wind' | 'forest_breeze' = 'temple_wind';
  private droneStarted = false;
  private envStarted = false;
  private soundVolume = 0.75;
  private musicVolume = 0.45;
  private masterVolume = 1.0;
  private environmentVolume = 0.65;
  private uiVolume = 0.8;
  private hapticsEnabled = true;
  private muted = false;

  private hasUserGesture = false;
  private wantsAmbientMusic = false;
  private wantsArenaAmbience = false;
  private activeVoices = 0;
  private readonly maxVoices = 14;
  private readonly unlockHandler: () => void;

  constructor() {
    this.unlockHandler = () => {
      this.hasUserGesture = true;
      if (this.wantsAmbientMusic && !this.droneStarted) {
        this.startAmbientMusic();
      }
      if (this.wantsArenaAmbience && !this.envStarted) {
        this.startArenaAmbience();
      }
      if (this.ctx && this.ctx.state === 'suspended') {
        void this.ctx.resume().catch(() => {});
      }
    };
    if (typeof window !== 'undefined') {
      window.addEventListener('pointerdown', this.unlockHandler, { passive: true });
      window.addEventListener('touchstart', this.unlockHandler, { passive: true });
      window.addEventListener('keydown', this.unlockHandler, { passive: true });
    }
  }

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined' || !this.hasUserGesture) return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();

      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.muted ? 0 : this.masterVolume;
      this.masterGain.connect(this.ctx.destination);

      this.sfxGain = this.ctx.createGain();
      this.sfxGain.gain.value = this.soundVolume;
      this.sfxGain.connect(this.masterGain);

      this.musicGain = this.ctx.createGain();
      this.musicGain.gain.value = this.musicVolume * 0.22;
      this.musicGain.connect(this.masterGain);

      this.environmentGain = this.ctx.createGain();
      this.environmentGain.gain.value = this.environmentVolume * 0.14;
      this.environmentGain.connect(this.masterGain);

      this.uiGain = this.ctx.createGain();
      this.uiGain.gain.value = this.uiVolume;
      this.uiGain.connect(this.masterGain);
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  setVolumes(
    soundVolume: number,
    musicVolume: number,
    masterVolume = this.masterVolume,
    environmentVolume = this.environmentVolume,
    uiVolume = this.uiVolume,
  ): void {
    this.soundVolume = Math.max(0, Math.min(1, soundVolume));
    this.musicVolume = Math.max(0, Math.min(1, musicVolume));
    this.masterVolume = Math.max(0, Math.min(1, masterVolume));
    this.environmentVolume = Math.max(0, Math.min(1, environmentVolume));
    this.uiVolume = Math.max(0, Math.min(1, uiVolume));
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(this.muted ? 0 : this.masterVolume, this.ctx.currentTime, 0.04);
    }
    if (this.sfxGain && this.ctx) {
      this.sfxGain.gain.setTargetAtTime(this.soundVolume, this.ctx.currentTime, 0.04);
    }
    if (this.musicGain && this.ctx) {
      this.musicGain.gain.setTargetAtTime(this.musicVolume * 0.22, this.ctx.currentTime, 0.06);
    }
    if (this.environmentGain && this.ctx) {
      this.environmentGain.gain.setTargetAtTime(this.environmentVolume * 0.14, this.ctx.currentTime, 0.06);
    }
    if (this.uiGain && this.ctx) {
      this.uiGain.gain.setTargetAtTime(this.uiVolume, this.ctx.currentTime, 0.04);
    }
  }

  setHapticsEnabled(enabled: boolean): void {
    this.hapticsEnabled = enabled;
  }

  triggerHaptic(pattern: number | number[] = 12): void {
    if (!this.hapticsEnabled || typeof navigator === 'undefined') return;
    try {
      if (typeof navigator.vibrate === 'function') {
        navigator.vibrate(pattern);
      }
    } catch {
      // ignore unsupported platforms
    }
  }

  setMuted(muted: boolean): void {
    this.muted = muted;
    this.setVolumes(this.soundVolume, this.musicVolume, this.masterVolume, this.environmentVolume, this.uiVolume);
  }

  isMuted(): boolean {
    return this.muted;
  }

  startArenaAmbience(): void {
    this.wantsArenaAmbience = true;
    const ctx = this.ensureContext();
    if (!ctx || !this.environmentGain || this.envStarted) return;
    this.envStarted = true;

    // Gentle looping wind noise filtered through a low sweeping bandpass
    const len = ctx.sampleRate * 2;
    const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let last = 0;
    for (let i = 0; i < len; i++) {
      const white = Math.random() * 2 - 1;
      last = (last + 0.03 * white) / 1.03;
      data[i] = last * 2.5;
    }

    const src = ctx.createBufferSource();
    src.buffer = buffer;
    src.loop = true;

    const filter = ctx.createBiquadFilter();
    this.envFilter = filter;
    this.applyAmbienceFilterParams(filter, this.envAmbienceProfile);

    src.connect(filter).connect(this.environmentGain);
    src.start();
    this.envNoiseSrc = src;
  }

  private applyAmbienceFilterParams(
    filter: BiquadFilterNode,
    profile: 'temple_wind' | 'volcanic_rumble' | 'glacial_breeze' | 'high_altitude_wind' | 'forest_breeze',
  ): void {
    const now = this.ctx?.currentTime ?? 0;
    const cfg = {
      temple_wind: { type: 'bandpass' as BiquadFilterType, freq: 340, q: 0.7 },
      volcanic_rumble: { type: 'lowpass' as BiquadFilterType, freq: 145, q: 1.6 },
      glacial_breeze: { type: 'bandpass' as BiquadFilterType, freq: 920, q: 1.1 },
      high_altitude_wind: { type: 'bandpass' as BiquadFilterType, freq: 640, q: 0.55 },
      forest_breeze: { type: 'bandpass' as BiquadFilterType, freq: 510, q: 0.85 },
    }[profile];

    filter.type = cfg.type;
    if (this.ctx) {
      filter.frequency.setTargetAtTime(cfg.freq, now, 0.25);
      filter.Q.setTargetAtTime(cfg.q, now, 0.25);
    } else {
      filter.frequency.value = cfg.freq;
      filter.Q.value = cfg.q;
    }
  }

  setArenaAmbience(
    profile: 'temple_wind' | 'volcanic_rumble' | 'glacial_breeze' | 'high_altitude_wind' | 'forest_breeze',
  ): void {
    this.envAmbienceProfile = profile;
    if (this.envFilter) {
      this.applyAmbienceFilterParams(this.envFilter, profile);
    }
  }

  startAmbientMusic(): void {
    this.wantsAmbientMusic = true;
    const ctx = this.ensureContext();
    if (!ctx || !this.musicGain || this.droneStarted) return;
    this.droneStarted = true;

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 260;
    filter.connect(this.musicGain);

    this.droneOsc1 = ctx.createOscillator();
    this.droneOsc1.type = 'sawtooth';
    this.droneOsc1.frequency.value = 55; // A1 low dark fantasy drone

    this.droneOsc2 = ctx.createOscillator();
    this.droneOsc2.type = 'triangle';
    this.droneOsc2.frequency.value = 82.41; // E2 fifth

    this.droneOsc1.connect(filter);
    this.droneOsc2.connect(filter);
    this.droneOsc1.start();
    this.droneOsc2.start();
  }

  playMenuClick(): void {
    const ctx = this.ensureContext();
    const target = this.uiGain ?? this.sfxGain;
    if (!ctx || !target) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(520, now);
    osc.frequency.exponentialRampToValueAtTime(260, now + 0.07);
    g.gain.setValueAtTime(0.14, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.07);
    osc.connect(g).connect(target);
    osc.start(now);
    osc.stop(now + 0.08);
    this.triggerHaptic(8);
  }

  playPurchase(): void {
    const ctx = this.ensureContext();
    const target = this.uiGain ?? this.sfxGain;
    if (!ctx || !target) return;
    const now = ctx.currentTime;
    [523.25, 659.25, 783.99].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'triangle';
      const t0 = now + i * 0.055;
      osc.frequency.setValueAtTime(freq, t0);
      g.gain.setValueAtTime(0.13, t0);
      g.gain.exponentialRampToValueAtTime(0.001, t0 + 0.22);
      osc.connect(g).connect(target);
      osc.start(t0);
      osc.stop(t0 + 0.24);
    });
    this.triggerHaptic([12, 24, 16]);
  }

  playRewardClaim(): void {
    const ctx = this.ensureContext();
    const target = this.uiGain ?? this.sfxGain;
    if (!ctx || !target) return;
    const now = ctx.currentTime;
    [440, 554.37, 659.25, 880].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      const t0 = now + i * 0.05;
      osc.frequency.setValueAtTime(freq, t0);
      g.gain.setValueAtTime(0.12, t0);
      g.gain.exponentialRampToValueAtTime(0.001, t0 + 0.28);
      osc.connect(g).connect(target);
      osc.start(t0);
      osc.stop(t0 + 0.3);
    });
    this.triggerHaptic([14, 18, 22]);
  }

  playEquip(): void {
    const ctx = this.ensureContext();
    const target = this.uiGain ?? this.sfxGain;
    if (!ctx || !target) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(340, now);
    osc.frequency.exponentialRampToValueAtTime(590, now + 0.09);
    g.gain.setValueAtTime(0.12, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.11);
    osc.connect(g).connect(target);
    osc.start(now);
    osc.stop(now + 0.12);
    this.triggerHaptic(10);
  }

  playVictory(): void {
    const ctx = this.ensureContext();
    const target = this.sfxGain ?? this.uiGain;
    if (!ctx || !target) return;
    const now = ctx.currentTime;
    [392.0, 493.88, 587.33, 783.99].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'triangle';
      const t0 = now + i * 0.09;
      osc.frequency.setValueAtTime(freq, t0);
      g.gain.setValueAtTime(0.14, t0);
      g.gain.exponentialRampToValueAtTime(0.001, t0 + 0.55);
      osc.connect(g).connect(target);
      osc.start(t0);
      osc.stop(t0 + 0.58);
    });
    this.triggerHaptic([20, 40, 35]);
  }

  playDefeat(): void {
    const ctx = this.ensureContext();
    const target = this.sfxGain ?? this.uiGain;
    if (!ctx || !target) return;
    const now = ctx.currentTime;
    [293.66, 261.63, 220.0].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      const t0 = now + i * 0.14;
      osc.frequency.setValueAtTime(freq, t0);
      g.gain.setValueAtTime(0.14, t0);
      g.gain.exponentialRampToValueAtTime(0.001, t0 + 0.45);
      osc.connect(g).connect(target);
      osc.start(t0);
      osc.stop(t0 + 0.48);
    });
    this.triggerHaptic(30);
  }

  playJump(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(140, now);
    osc.frequency.exponentialRampToValueAtTime(320, now + 0.14);
    g.gain.setValueAtTime(0.16, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.15);
    osc.connect(g).connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.16);
  }

  playDodge(): void {
    this.playFilteredNoise(0.18, 900, 320, 0.2);
  }

  playBasicAttack(): void {
    const pitch = 0.92 + Math.random() * 0.16;
    this.playFilteredNoise(0.14, 1400 * pitch, 280, 0.22);
  }

  playBlockClang(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain) return;
    const now = ctx.currentTime;
    const osc1 = ctx.createOscillator();
    const osc2 = ctx.createOscillator();
    const g = ctx.createGain();
    osc1.type = 'square';
    osc2.type = 'triangle';
    osc1.frequency.setValueAtTime(640, now);
    osc2.frequency.setValueAtTime(980, now);
    osc1.frequency.exponentialRampToValueAtTime(280, now + 0.16);
    osc2.frequency.exponentialRampToValueAtTime(420, now + 0.16);
    g.gain.setValueAtTime(0.22, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
    osc1.connect(g);
    osc2.connect(g);
    g.connect(this.sfxGain);
    osc1.start(now);
    osc2.start(now);
    osc1.stop(now + 0.19);
    osc2.stop(now + 0.19);
  }

  playAbilityCast(element: ElementId): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain) return;
    const now = ctx.currentTime;

    if (element === 'fire') {
      this.playFilteredNoise(0.32, 850, 180, 0.28);
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(190, now);
      osc.frequency.exponentialRampToValueAtTime(65, now + 0.28);
      g.gain.setValueAtTime(0.2, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.3);
      osc.connect(g).connect(this.sfxGain);
      osc.start(now);
      osc.stop(now + 0.31);
    } else if (element === 'water') {
      this.playFilteredNoise(0.28, 1600, 480, 0.22);
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(420, now);
      osc.frequency.exponentialRampToValueAtTime(840, now + 0.2);
      g.gain.setValueAtTime(0.18, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
      osc.connect(g).connect(this.sfxGain);
      osc.start(now);
      osc.stop(now + 0.25);
    } else if (element === 'earth') {
      this.playFilteredNoise(0.36, 380, 90, 0.34);
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(110, now);
      osc.frequency.exponentialRampToValueAtTime(38, now + 0.34);
      g.gain.setValueAtTime(0.32, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.36);
      osc.connect(g).connect(this.sfxGain);
      osc.start(now);
      osc.stop(now + 0.37);
    } else {
      this.playFilteredNoise(0.26, 2200, 620, 0.24);
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(520, now);
      osc.frequency.exponentialRampToValueAtTime(1180, now + 0.18);
      g.gain.setValueAtTime(0.14, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
      osc.connect(g).connect(this.sfxGain);
      osc.start(now);
      osc.stop(now + 0.23);
    }
  }

  playImpact(heavy: boolean): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sine';
    const startFreq = heavy ? 145 : 195;
    osc.frequency.setValueAtTime(startFreq, now);
    osc.frequency.exponentialRampToValueAtTime(36, now + (heavy ? 0.24 : 0.14));
    g.gain.setValueAtTime(heavy ? 0.34 : 0.22, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + (heavy ? 0.26 : 0.15));
    osc.connect(g).connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.27);
    if (heavy) {
      this.playFilteredNoise(0.18, 900, 180, 0.26);
    }
  }

  playPerfectBlock(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain) return;
    const now = ctx.currentTime;
    const freqs = [880, 1320];
    freqs.forEach((f, idx) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(f, now + idx * 0.02);
      osc.frequency.exponentialRampToValueAtTime(f * 1.18, now + 0.22);
      g.gain.setValueAtTime(0.24, now + idx * 0.02);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.25);
      osc.connect(g).connect(this.sfxGain!);
      osc.start(now + idx * 0.02);
      osc.stop(now + 0.26);
    });
  }

  playPerfectDodge(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain) return;
    this.playFilteredNoise(0.2, 1800, 420, 0.22);
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(480, now);
    osc.frequency.exponentialRampToValueAtTime(920, now + 0.16);
    g.gain.setValueAtTime(0.18, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
    osc.connect(g).connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.19);
  }

  playCounterHit(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(220, now);
    osc.frequency.exponentialRampToValueAtTime(52, now + 0.26);
    g.gain.setValueAtTime(0.32, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.28);
    osc.connect(g).connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.29);
    this.playFilteredNoise(0.16, 1500, 240, 0.28);
  }

  playHurtReaction(heavy: boolean): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(heavy ? 160 : 210, now);
    osc.frequency.exponentialRampToValueAtTime(heavy ? 68 : 115, now + 0.14);
    g.gain.setValueAtTime(heavy ? 0.16 : 0.1, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.15);
    osc.connect(g).connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.16);
  }

  playPropBreak(): void {
    this.playFilteredNoise(0.28, 720, 110, 0.3);
    this.playImpact(true);
  }

  playMatchStart(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain) return;
    const now = ctx.currentTime;
    const notes = [293.66, 440, 587.33];
    notes.forEach((freq, idx) => {
      if (this.activeVoices >= this.maxVoices) return;
      this.activeVoices += 1;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'triangle';
      const t = now + idx * 0.055;
      osc.frequency.setValueAtTime(freq, t);
      g.gain.setValueAtTime(0.18, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.38);
      osc.connect(g).connect(this.sfxGain!);
      osc.onended = () => {
        this.activeVoices = Math.max(0, this.activeVoices - 1);
      };
      osc.start(t);
      osc.stop(t + 0.4);
    });
  }

  playMatchEnd(victory: boolean): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain) return;
    const now = ctx.currentTime;
    const notes = victory ? [293.66, 369.99, 440, 587.33] : [293.66, 261.63, 220, 174.61];
    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = victory ? 'triangle' : 'sawtooth';
      const t = now + idx * 0.12;
      osc.frequency.setValueAtTime(freq, t);
      g.gain.setValueAtTime(0.18, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.45);
      osc.connect(g).connect(this.sfxGain!);
      osc.start(t);
      osc.stop(t + 0.48);
    });
  }

  playTrapPlace(element: ElementId): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain) return;
    const now = ctx.currentTime;
    const base = element === 'fire' ? 280 : element === 'water' ? 520 : element === 'earth' ? 160 : 640;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = element === 'earth' ? 'triangle' : 'sine';
    osc.frequency.setValueAtTime(base, now);
    osc.frequency.exponentialRampToValueAtTime(base * 1.45, now + 0.14);
    g.gain.setValueAtTime(0.14, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
    osc.connect(g).connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.24);
  }

  playTrapTrigger(element: ElementId): void {
    const freq = element === 'fire' ? 980 : element === 'water' ? 1280 : element === 'earth' ? 420 : 1480;
    this.playFilteredNoise(0.28, freq, 220, 0.22);
  }

  playDecoySpawn(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(660, now);
    osc.frequency.exponentialRampToValueAtTime(340, now + 0.18);
    g.gain.setValueAtTime(0.12, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
    osc.connect(g).connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.22);
  }

  playReaction(element: ElementId): void {
    const startFreq = element === 'fire' ? 1100 : element === 'water' ? 1400 : element === 'earth' ? 620 : 1650;
    this.playFilteredNoise(0.36, startFreq, 240, 0.2);
  }

  playAwakeningStart(element: ElementId): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain) return;
    const now = ctx.currentTime;
    const root = element === 'fire' ? 220 : element === 'water' ? 293.66 : element === 'earth' ? 164.81 : 329.63;
    [1, 1.25, 1.5, 2].forEach((mult, i) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = i === 0 ? 'triangle' : 'sine';
      const t = now + i * 0.06;
      osc.frequency.setValueAtTime(root * mult, t);
      osc.frequency.exponentialRampToValueAtTime(root * mult * 1.06, t + 0.55);
      g.gain.setValueAtTime(0.12, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.65);
      osc.connect(g).connect(this.sfxGain!);
      osc.start(t);
      osc.stop(t + 0.68);
    });
  }

  playAwakeningEnd(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(420, now);
    osc.frequency.exponentialRampToValueAtTime(180, now + 0.35);
    g.gain.setValueAtTime(0.11, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.38);
    osc.connect(g).connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.4);
  }

  playUltimate(element: ElementId): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain) return;
    const now = ctx.currentTime;
    const sub = element === 'earth' ? 58 : element === 'fire' ? 76 : element === 'water' ? 92 : 112;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(sub * 1.4, now);
    osc.frequency.exponentialRampToValueAtTime(sub * 0.55, now + 0.85);
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 320;
    g.gain.setValueAtTime(0.24, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.9);
    osc.connect(lp).connect(g).connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.94);

    const nFreq = element === 'fire' ? 1400 : element === 'water' ? 2100 : element === 'earth' ? 480 : 1850;
    this.playFilteredNoise(0.72, nFreq, 180, 0.26);
  }

  private playFilteredNoise(
    duration: number,
    startFreq: number,
    endFreq: number,
    gainLevel: number,
  ): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain) return;
    if (this.activeVoices >= this.maxVoices) return;
    this.activeVoices += 1;
    const sampleCount = Math.floor(ctx.sampleRate * duration);
    const buffer = ctx.createBuffer(1, sampleCount, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < sampleCount; i++) {
      data[i] = Math.random() * 2 - 1;
    }

    const src = ctx.createBufferSource();
    src.buffer = buffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.Q.value = 1.4;
    const now = ctx.currentTime;
    filter.frequency.setValueAtTime(startFreq, now);
    filter.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq), now + duration);

    const g = ctx.createGain();
    g.gain.setValueAtTime(gainLevel, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + duration);

    src.connect(filter).connect(g).connect(this.sfxGain);
    src.onended = () => {
      this.activeVoices = Math.max(0, this.activeVoices - 1);
    };
    src.start(now);
  }

  dispose(): void {
    if (typeof window !== 'undefined') {
      window.removeEventListener('pointerdown', this.unlockHandler);
      window.removeEventListener('touchstart', this.unlockHandler);
      window.removeEventListener('keydown', this.unlockHandler);
    }
    try {
      this.droneOsc1?.stop();
      this.droneOsc2?.stop();
      this.envNoiseSrc?.stop();
      void this.ctx?.close();
    } catch {
      // ignore close errors
    }
    this.droneOsc1 = null;
    this.droneOsc2 = null;
    this.envNoiseSrc = null;
    this.envFilter = null;
    this.masterGain = null;
    this.sfxGain = null;
    this.musicGain = null;
    this.uiGain = null;
    this.environmentGain = null;
    this.ctx = null;
    this.droneStarted = false;
    this.envStarted = false;
  }
}
