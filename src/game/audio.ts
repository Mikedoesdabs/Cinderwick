import { MonsterVariant } from './types';

export class SoundEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private droneGain: GainNode | null = null;
  private muted = false;
  private initialized = false;
  private musicTimer: number | null = null;
  private lastStepTime = 0;
  private lastHeartbeatTime = 0;
  private lastPlayerBreathTime = 0;
  private lastMonsterBreathTime = 0;
  private lastScrapeTime = 0;
  private lastGateSoundTime = 0;
  private lastSteamTime = 0;
  private noiseBuffer: AudioBuffer | null = null;

  public unlock(): void {
    if (this.initialized) {
      if (this.ctx && this.ctx.state === 'suspended') {
        void this.ctx.resume();
      }
      return;
    }

    try {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;

      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.muted ? 0 : 0.45;
      this.masterGain.connect(this.ctx.destination);

      // Pre-generate reusable 1s white noise buffer for footsteps, breathing, steam, and scrapes
      const len = Math.floor(this.ctx.sampleRate * 1.0);
      this.noiseBuffer = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const data = this.noiseBuffer.getChannelData(0);
      for (let i = 0; i < len; i++) {
        data[i] = Math.random() * 2 - 1;
      }

      this.startAmbientDrone();
      this.startMusicBoxMotif();
      this.initialized = true;
    } catch {
      // Ignore audio initialization restrictions
    }
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(muted ? 0 : 0.45, this.ctx.currentTime, 0.05);
    }
  }

  public isMuted(): boolean {
    return this.muted;
  }

  private playFilteredNoise(
    duration: number,
    filterType: BiquadFilterType,
    freqStart: number,
    freqEnd: number,
    q: number,
    peakGain: number,
    attack = 0.02,
    delay = 0
  ): void {
    if (!this.ctx || !this.masterGain || !this.noiseBuffer || this.muted) return;
    const now = this.ctx.currentTime + delay;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    src.loop = true;

    const filter = this.ctx.createBiquadFilter();
    filter.type = filterType;
    filter.Q.setValueAtTime(q, now);
    filter.frequency.setValueAtTime(freqStart, now);
    filter.frequency.exponentialRampToValueAtTime(Math.max(40, freqEnd), now + duration);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(peakGain, now + Math.min(attack, duration * 0.45));
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);
    src.start(now, Math.random() * 0.4);
    src.stop(now + duration + 0.02);
  }

  private startAmbientDrone(): void {
    if (!this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;

    this.droneGain = this.ctx.createGain();
    this.droneGain.gain.setValueAtTime(0.08, now);
    this.droneGain.connect(this.masterGain);

    const osc1 = this.ctx.createOscillator();
    osc1.type = 'triangle';
    osc1.frequency.setValueAtTime(55, now);

    const osc2 = this.ctx.createOscillator();
    osc2.type = 'sine';
    osc2.frequency.setValueAtTime(82.41, now);

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(190, now);

    const lfo = this.ctx.createOscillator();
    lfo.frequency.setValueAtTime(0.11, now);
    const lfoGain = this.ctx.createGain();
    lfoGain.gain.setValueAtTime(75, now);
    lfo.connect(lfoGain);
    lfoGain.connect(filter.frequency);

    osc1.connect(filter);
    osc2.connect(filter);
    filter.connect(this.droneGain);

    osc1.start(now);
    osc2.start(now);
    lfo.start(now);
  }

  private startMusicBoxMotif(): void {
    // Eerie sparse music-box progression (A minor + tritone tension)
    const notes = [440, 523.25, 493.88, 392, 440, 0, 349.23, 329.63, 311.13, 329.63, 0, 0];
    let step = 0;

    this.musicTimer = window.setInterval(() => {
      if (!this.ctx || !this.masterGain || this.muted || this.ctx.state !== 'running') return;
      const freq = notes[step % notes.length];
      step++;
      if (freq <= 0) return;

      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now);
      osc.frequency.exponentialRampToValueAtTime(freq * 0.996, now + 1.4);

      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(0.055, now + 0.018);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 1.5);

      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(now);
      osc.stop(now + 1.55);
    }, 950);
  }

  public playFootstep(crouching: boolean, sprinting: boolean): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const nowMs = performance.now();
    const interval = crouching ? 400 : sprinting ? 200 : 295;
    if (nowMs - this.lastStepTime < interval) return;
    this.lastStepTime = nowMs;

    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'triangle';
    const baseFreq = crouching ? 98 : sprinting ? 185 : 138;
    osc.frequency.setValueAtTime(baseFreq + Math.random() * 24, now);
    osc.frequency.exponentialRampToValueAtTime(crouching ? 44 : 52, now + 0.075);

    const vol = crouching ? 0.042 : sprinting ? 0.145 : 0.085;
    gain.gain.setValueAtTime(vol, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.085);

    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.095);

    // Grit/sole scuff texture
    this.playFilteredNoise(
      crouching ? 0.05 : sprinting ? 0.08 : 0.06,
      'bandpass',
      crouching ? 650 : sprinting ? 1350 : 950,
      crouching ? 420 : 620,
      1.6,
      crouching ? 0.02 : sprinting ? 0.095 : 0.048,
      0.008
    );
  }

  public playPlayerBreathing(staminaRatio: number): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const nowMs = performance.now();
    const cadence = 410 + staminaRatio * 140;
    if (nowMs - this.lastPlayerBreathTime < cadence) return;
    this.lastPlayerBreathTime = nowMs;

    const fatigue = 1 - Math.max(0, Math.min(1, staminaRatio));
    const peak = 0.042 + fatigue * 0.048;
    // Quick gasp-inhale followed by short exhale
    this.playFilteredNoise(0.16, 'bandpass', 720, 1080, 2.2, peak * 0.85, 0.04, 0);
    this.playFilteredNoise(0.21, 'bandpass', 940, 560, 1.9, peak, 0.03, 0.17);
  }

  public playPlayerExhale(): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const nowMs = performance.now();
    if (nowMs - this.lastPlayerBreathTime < 340) return;
    this.lastPlayerBreathTime = nowMs;
    this.playFilteredNoise(0.32, 'bandpass', 820, 440, 2.0, 0.065, 0.04, 0);
  }

  public playLand(impactSpeed: number): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const strength = Math.max(0.25, Math.min(1.2, impactSpeed / 12));
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(115, now);
    osc.frequency.exponentialRampToValueAtTime(38, now + 0.14);
    gain.gain.setValueAtTime(0.16 * strength, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.17);

    this.playFilteredNoise(0.11, 'lowpass', 900, 260, 1.0, 0.11 * strength, 0.008);
  }

  public playClothRustle(): void {
    this.playFilteredNoise(0.13, 'bandpass', 1100, 650, 1.3, 0.05, 0.02);
  }

  public playClimb(kind: 'ledge' | 'ladder'): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    if (kind === 'ladder') {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(340 + Math.random() * 40, now);
      osc.frequency.exponentialRampToValueAtTime(180, now + 0.06);
      gain.gain.setValueAtTime(0.07, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.07);
      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(now);
      osc.stop(now + 0.08);
      return;
    }

    // Ledge grab cloth scrape + effort thump
    this.playFilteredNoise(0.18, 'bandpass', 880, 460, 1.5, 0.08, 0.015);
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(128, now);
    osc.frequency.exponentialRampToValueAtTime(64, now + 0.11);
    gain.gain.setValueAtTime(0.09, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.13);
  }

  public playCrateScrape(): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const nowMs = performance.now();
    if (nowMs - this.lastScrapeTime < 210) return;
    this.lastScrapeTime = nowMs;
    this.playFilteredNoise(0.19, 'bandpass', 280, 190, 2.2, 0.075, 0.02);
  }

  public playPlateClick(pressed: boolean): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(pressed ? 175 : 220, now);
    osc.frequency.exponentialRampToValueAtTime(pressed ? 82 : 120, now + 0.09);
    gain.gain.setValueAtTime(0.08, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.1);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.11);
  }

  public playGateMechanism(): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const nowMs = performance.now();
    if (nowMs - this.lastGateSoundTime < 310) return;
    this.lastGateSoundTime = nowMs;

    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(92 + Math.random() * 18, now);
    osc.frequency.exponentialRampToValueAtTime(54, now + 0.16);
    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(420, now);
    gain.gain.setValueAtTime(0.085, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
    osc.connect(lp);
    lp.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.19);
    this.playFilteredNoise(0.16, 'bandpass', 1400, 900, 3.0, 0.04, 0.01);
  }

  public playSteamHiss(distanceFactor: number): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const nowMs = performance.now();
    if (nowMs - this.lastSteamTime < 380) return;
    this.lastSteamTime = nowMs;
    const vol = Math.max(0, Math.min(0.1, (1 - distanceFactor) * 0.11));
    if (vol < 0.01) return;
    this.playFilteredNoise(0.34, 'highpass', 1800, 1100, 0.9, vol, 0.04);
  }

  public playMonsterThud(distanceFactor: number): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const vol = Math.max(0, Math.min(0.28, (1 - distanceFactor) * 0.3));
    if (vol < 0.015) return;

    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(68, now);
    osc.frequency.exponentialRampToValueAtTime(28, now + 0.22);

    gain.gain.setValueAtTime(vol, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.24);

    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.25);
  }

  public playMonsterYell(variant: MonsterVariant = 'scullery_brute'): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const base =
      variant === 'pale_matron' ? 290 : variant === 'bell_keeper' ? 125 : 155;

    // Guttural vocal shriek/roar layer
    [1, 1.07, 0.52].forEach((mult, idx) => {
      if (!this.ctx || !this.masterGain) return;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = idx === 2 ? 'triangle' : 'sawtooth';
      osc.frequency.setValueAtTime(base * mult * 0.85, now);
      osc.frequency.linearRampToValueAtTime(base * mult * 1.28, now + 0.14);
      osc.frequency.exponentialRampToValueAtTime(base * mult * 0.56, now + 0.72);

      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(variant === 'pale_matron' ? 980 : 620, now);
      bp.Q.setValueAtTime(1.8, now);

      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(idx === 2 ? 0.16 : 0.12, now + 0.07);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.78);

      osc.connect(bp);
      bp.connect(gain);
      gain.connect(this.masterGain);
      osc.start(now);
      osc.stop(now + 0.82);
    });

    // Harsh breath roar burst
    this.playFilteredNoise(0.68, 'bandpass', 880, 360, 1.6, 0.18, 0.05);
  }

  public playMonsterBreathing(distanceFactor: number): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const nowMs = performance.now();
    if (nowMs - this.lastMonsterBreathTime < 820) return;
    const vol = Math.max(0, Math.min(0.18, (1 - distanceFactor) * 0.2));
    if (vol < 0.015) return;
    this.lastMonsterBreathTime = nowMs;

    // Heavy gravelly inhale then ragged exhale
    this.playFilteredNoise(0.26, 'bandpass', 340, 520, 2.8, vol * 0.75, 0.05, 0);
    this.playFilteredNoise(0.38, 'bandpass', 480, 240, 2.4, vol, 0.05, 0.28);
  }

  public playHeartbeat(intensity: number): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const nowMs = performance.now();
    const gap = intensity > 0.7 ? 420 : 680;
    if (nowMs - this.lastHeartbeatTime < gap) return;
    this.lastHeartbeatTime = nowMs;

    const now = this.ctx.currentTime;
    const pulse = (delay: number, peak: number) => {
      if (!this.ctx || !this.masterGain) return;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(58, now + delay);
      osc.frequency.exponentialRampToValueAtTime(32, now + delay + 0.12);
      gain.gain.setValueAtTime(0.001, now + delay);
      gain.gain.linearRampToValueAtTime(peak, now + delay + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, now + delay + 0.14);
      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(now + delay);
      osc.stop(now + delay + 0.15);
    };

    pulse(0, 0.16 * intensity);
    pulse(0.14, 0.1 * intensity);
  }

  public playLighter(on: boolean): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = on ? 'sawtooth' : 'sine';
    osc.frequency.setValueAtTime(on ? 900 : 420, now);
    osc.frequency.exponentialRampToValueAtTime(on ? 2400 : 120, now + 0.09);

    gain.gain.setValueAtTime(0.08, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.1);

    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.11);
  }

  public playInteract(kind: 'lever' | 'key' | 'nome' | 'jump' | 'door'): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;

    if (kind === 'jump') {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(160, now);
      osc.frequency.exponentialRampToValueAtTime(280, now + 0.1);
      gain.gain.setValueAtTime(0.06, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.11);
      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(now);
      osc.stop(now + 0.12);
      this.playClothRustle();
      return;
    }

    if (kind === 'lever') {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'square';
      osc.frequency.setValueAtTime(135, now);
      osc.frequency.exponentialRampToValueAtTime(62, now + 0.18);
      gain.gain.setValueAtTime(0.12, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(now);
      osc.stop(now + 0.21);
      return;
    }

    if (kind === 'nome') {
      [780, 1040].forEach((f, idx) => {
        if (!this.ctx || !this.masterGain) return;
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(f, now + idx * 0.09);
        osc.frequency.exponentialRampToValueAtTime(f * 1.18, now + idx * 0.09 + 0.08);
        gain.gain.setValueAtTime(0.075, now + idx * 0.09);
        gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.09 + 0.16);
        osc.connect(gain);
        gain.connect(this.masterGain);
        osc.start(now + idx * 0.09);
        osc.stop(now + idx * 0.09 + 0.18);
      });
      return;
    }

    if (kind === 'key' || kind === 'door') {
      const freqs = kind === 'key' ? [659.25, 880] : [180, 240, 320];
      freqs.forEach((f, idx) => {
        if (!this.ctx || !this.masterGain) return;
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = kind === 'door' ? 'triangle' : 'sine';
        osc.frequency.setValueAtTime(f, now + idx * 0.08);
        gain.gain.setValueAtTime(0.09, now + idx * 0.08);
        gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.08 + 0.55);
        osc.connect(gain);
        gain.connect(this.masterGain);
        osc.start(now + idx * 0.08);
        osc.stop(now + idx * 0.08 + 0.58);
      });
    }
  }

  public playChime(bellIndex: number, fail = false): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    if (fail) {
      [115, 124].forEach((f) => {
        if (!this.ctx || !this.masterGain) return;
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(f, now);
        osc.frequency.exponentialRampToValueAtTime(f * 0.8, now + 0.35);
        gain.gain.setValueAtTime(0.09, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.38);
        osc.connect(gain);
        gain.connect(this.masterGain);
        osc.start(now);
        osc.stop(now + 0.4);
      });
      return;
    }

    const baseFreqs = [246.94, 329.63, 392.0, 523.25];
    const base = baseFreqs[Math.max(0, Math.min(3, bellIndex - 1))];
    [1, 2.0, 2.98].forEach((mult, idx) => {
      if (!this.ctx || !this.masterGain) return;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = idx === 0 ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(base * mult, now);
      gain.gain.setValueAtTime(idx === 0 ? 0.14 : 0.05 / idx, now);
      gain.gain.exponentialRampToValueAtTime(0.0005, now + (idx === 0 ? 1.45 : 0.85));
      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(now);
      osc.stop(now + 1.5);
    });
  }

  public playFireWhoosh(): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    this.playFilteredNoise(0.45, 'bandpass', 360, 1450, 1.4, 0.14, 0.04);
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(125, now);
    osc.frequency.exponentialRampToValueAtTime(52, now + 0.22);
    gain.gain.setValueAtTime(0.11, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.25);
  }

  public playBreak(kind: 'ceramic' | 'glass' | 'tip'): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;

    if (kind === 'tip') {
      [210, 145].forEach((freq, i) => {
        if (!this.ctx || !this.masterGain) return;
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(freq + Math.random() * 35, now + i * 0.055);
        osc.frequency.exponentialRampToValueAtTime(75, now + i * 0.055 + 0.09);
        gain.gain.setValueAtTime(0.085, now + i * 0.055);
        gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.055 + 0.1);
        osc.connect(gain);
        gain.connect(this.masterGain);
        osc.start(now + i * 0.055);
        osc.stop(now + i * 0.055 + 0.11);
      });
      return;
    }

    // Crisp noise burst + high ringing shards for porcelain/glass shatter
    const dur = 0.24;
    const buf = this.ctx.createBuffer(1, Math.floor(this.ctx.sampleRate * dur), this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < data.length; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (data.length * 0.28));
    }
    const noise = this.ctx.createBufferSource();
    noise.buffer = buf;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'highpass';
    filter.frequency.setValueAtTime(kind === 'glass' ? 2400 : 1350, now);

    const nGain = this.ctx.createGain();
    nGain.gain.setValueAtTime(kind === 'glass' ? 0.16 : 0.14, now);
    nGain.gain.exponentialRampToValueAtTime(0.001, now + dur);

    noise.connect(filter);
    filter.connect(nGain);
    nGain.connect(this.masterGain);
    noise.start(now);

    const chimeFreqs = kind === 'glass' ? [2650, 3420, 4180] : [1420, 1960, 2540];
    chimeFreqs.forEach((f, idx) => {
      if (!this.ctx || !this.masterGain) return;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(f + Math.random() * 140, now + idx * 0.025);
      gain.gain.setValueAtTime(0.045, now + idx * 0.025);
      gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.025 + 0.16);
      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(now + idx * 0.025);
      osc.stop(now + idx * 0.025 + 0.17);
    });
  }

  public playGrab(): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;

    // Sudden heavy snatch + shrill tension chord
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(190, now);
    osc.frequency.exponentialRampToValueAtTime(72, now + 0.35);

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(950, now);
    filter.frequency.exponentialRampToValueAtTime(240, now + 0.35);

    gain.gain.setValueAtTime(0.18, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.38);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.4);
  }

  public playKillImpact(): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;

    // Deep bone-jarring impact thud
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(105, now);
    osc.frequency.exponentialRampToValueAtTime(24, now + 0.45);
    gain.gain.setValueAtTime(0.35, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.48);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.5);

    // Short crunch noise burst
    const dur = 0.16;
    const buf = this.ctx.createBuffer(1, Math.floor(this.ctx.sampleRate * dur), this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < data.length; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (data.length * 0.22));
    }
    const noise = this.ctx.createBufferSource();
    noise.buffer = buf;
    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(1100, now);
    const nGain = this.ctx.createGain();
    nGain.gain.setValueAtTime(0.22, now);
    nGain.gain.exponentialRampToValueAtTime(0.001, now + dur);
    noise.connect(lp);
    lp.connect(nGain);
    nGain.connect(this.masterGain);
    noise.start(now);
  }

  public playCaught(): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const freqs = [110, 116.54, 155.56];
    freqs.forEach((f) => {
      if (!this.ctx || !this.masterGain) return;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(f, now);
      osc.frequency.exponentialRampToValueAtTime(f * 0.65, now + 0.65);

      const filter = this.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(620, now);

      gain.gain.setValueAtTime(0.11, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.68);
      osc.connect(filter);
      filter.connect(gain);
      gain.connect(this.masterGain);
      osc.start(now);
      osc.stop(now + 0.7);
    });
  }

  public playClockTick(accent: boolean, volume = 0.06): void {
    if (!this.ctx || !this.masterGain || this.muted || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'triangle';
    const f = accent ? 1180 : 880;
    osc.frequency.setValueAtTime(f, now);
    osc.frequency.exponentialRampToValueAtTime(accent ? 420 : 320, now + 0.032);
    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.042);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.048);
    this.playFilteredNoise(0.022, 'bandpass', accent ? 2200 : 1750, 900, 2.8, volume * 0.45, 0.002);
  }

  public dispose(): void {
    if (this.musicTimer !== null) {
      clearInterval(this.musicTimer);
      this.musicTimer = null;
    }
    if (this.ctx) {
      void this.ctx.close();
      this.ctx = null;
    }
    this.initialized = false;
  }
}
