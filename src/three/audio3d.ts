export type CatMeowMood = 'happy' | 'attack' | 'hurt' | 'summon' | 'victory';

interface FormantVoiceOptions {
  freqStart: number;
  freqPeak?: number;
  freqEnd: number;
  peakRatio?: number;
  duration: number;
  delay?: number;
  attack?: number;
  gain?: number;
  f1Start: number;
  f1End: number;
  f2Start: number;
  f2End: number;
  q1?: number;
  q2?: number;
  vibratoHz?: number;
  vibratoDepth?: number;
  amHz?: number;
  amDepth?: number;
  breathGain?: number;
  breathFreq?: number;
  breathEndFreq?: number;
  breathDuration?: number;
  subMix?: number;
  directMix?: number;
}

const BGM_ACTIVE_GAIN = 0.13;

class GameAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private bgmGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;
  private voiceBus: GainNode | null = null;
  private voiceCompressor: DynamicsCompressorNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;

  private muted = false;
  private bgmEnabled = true;
  private volume = 0.9;
  private bgmInterval: number | null = null;
  private bgmStep = 0;

  private lastAttackMeowMs = 0;
  private lastDogBarkMs = 0;
  private lastDogGrowlMs = 0;
  private lastDogWhimperMs = 0;

  private nowMs(): number {
    return typeof performance !== 'undefined' && performance.now ? performance.now() : Date.now();
  }

  private getNoiseBuffer(ctx: AudioContext): AudioBuffer {
    if (!this.noiseBuffer || this.noiseBuffer.sampleRate !== ctx.sampleRate) {
      const length = Math.max(1, Math.floor(ctx.sampleRate * 1.5));
      const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < length; i++) {
        data[i] = Math.random() * 2 - 1;
      }
      this.noiseBuffer = buffer;
    }
    return this.noiseBuffer;
  }

  private ensure(): AudioContext | null {
    return this.ensureContext();
  }

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.muted ? 0 : this.volume;
      this.masterGain.connect(this.ctx.destination);

      this.sfxGain = this.ctx.createGain();
      this.sfxGain.gain.value = 0.85;
      this.sfxGain.connect(this.masterGain);

      this.bgmGain = this.ctx.createGain();
      this.bgmGain.gain.value = this.bgmEnabled ? BGM_ACTIVE_GAIN : 0;
      this.bgmGain.connect(this.masterGain);

      // Dedicated amplified + cleanly limited voice bus so Cat & Dog voices cut through BGM/SFX
      this.voiceCompressor = this.ctx.createDynamicsCompressor();
      this.voiceCompressor.threshold.setValueAtTime(-12, this.ctx.currentTime);
      this.voiceCompressor.knee.setValueAtTime(12, this.ctx.currentTime);
      this.voiceCompressor.ratio.setValueAtTime(6, this.ctx.currentTime);
      this.voiceCompressor.attack.setValueAtTime(0.003, this.ctx.currentTime);
      this.voiceCompressor.release.setValueAtTime(0.12, this.ctx.currentTime);

      this.voiceBus = this.ctx.createGain();
      this.voiceBus.gain.value = 1.85;
      this.voiceBus.connect(this.voiceCompressor);
      this.voiceCompressor.connect(this.masterGain);
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  public unlock() {
    this.ensureContext();
  }

  public setMuted(muted: boolean) {
    this.muted = muted;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(muted ? 0 : this.volume, this.ctx.currentTime, 0.03);
    }
  }

  public setBgmEnabled(enabled: boolean) {
    this.bgmEnabled = enabled;
    if (this.bgmGain && this.ctx) {
      this.bgmGain.gain.setTargetAtTime(enabled ? BGM_ACTIVE_GAIN : 0, this.ctx.currentTime, 0.05);
    }
  }

  public setVolume(v: number) {
    this.volume = Math.max(0, Math.min(1, v));
    if (this.masterGain && this.ctx && !this.muted) {
      this.masterGain.gain.setTargetAtTime(this.volume, this.ctx.currentTime, 0.03);
    }
  }

  private playTone(
    freqStart: number,
    freqEnd: number,
    duration: number,
    type: OscillatorType = 'triangle',
    gainLevel = 0.28,
    delay = 0,
    targetNode?: GainNode | null,
  ) {
    const ctx = this.ensureContext();
    if (!ctx || this.muted) return;
    const dest = targetNode ?? this.sfxGain;
    if (!dest) return;

    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(Math.max(40, freqStart), now);
    osc.frequency.exponentialRampToValueAtTime(Math.max(40, freqEnd), now + duration);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(gainLevel, now + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(gain);
    gain.connect(dest);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  private playNoise(duration: number, gainLevel = 0.22, filterFreq = 900) {
    const ctx = this.ensureContext();
    if (!ctx || this.muted || !this.sfxGain) return;

    const length = Math.max(1, Math.floor(ctx.sampleRate * duration));
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) {
      data[i] = (Math.random() * 2 - 1) * (1 - i / length);
    }
    const src = ctx.createBufferSource();
    src.buffer = buffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = filterFreq;

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(gainLevel, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + duration);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.sfxGain);
    src.start();
  }

  public startBgm() {
    if (this.bgmInterval !== null) return;
    const melody = [261.6, 329.6, 392.0, 523.3, 392.0, 329.6, 293.7, 349.2, 440.0, 349.2, 329.6, 392.0];
    const bass = [130.8, 130.8, 164.8, 164.8, 146.8, 146.8, 196.0, 196.0];
    this.bgmInterval = window.setInterval(() => {
      if (this.muted || !this.bgmEnabled || !this.ctx || this.ctx.state !== 'running') return;
      const m = melody[this.bgmStep % melody.length];
      const b = bass[this.bgmStep % bass.length];
      this.playTone(m, m * 1.005, 0.22, 'triangle', 0.16, 0, this.bgmGain);
      if (this.bgmStep % 2 === 0) {
        this.playTone(b, b * 0.98, 0.34, 'sine', 0.22, 0, this.bgmGain);
      }
      this.bgmStep++;
    }, 280);
  }

  public stopBgm() {
    if (this.bgmInterval !== null) {
      clearInterval(this.bgmInterval);
      this.bgmInterval = null;
    }
  }

  public jump(isDouble = false) {
    this.playTone(isDouble ? 360 : 240, isDouble ? 680 : 480, 0.14, 'sine', 0.22);
  }

  public jumpPad() {
    this.playTone(220, 880, 0.26, 'triangle', 0.28);
    this.playTone(440, 1120, 0.2, 'sine', 0.16, 0.06);
  }

  public claw() {
    this.playNoise(0.11, 0.2, 2400);
    this.playTone(540, 210, 0.12, 'sawtooth', 0.14);
  }

  public yarn() {
    this.playTone(460, 260, 0.16, 'sine', 0.22);
  }

  public dash() {
    this.playNoise(0.16, 0.22, 1800);
    this.playTone(300, 740, 0.14, 'triangle', 0.18);
  }

  public fishgun() {
    this.playTone(760, 260, 0.09, 'square', 0.14);
  }

  public shotgun() {
    this.playNoise(0.2, 0.38, 950);
    this.playTone(170, 58, 0.18, 'sawtooth', 0.26);
  }

  public sword() {
    this.playTone(880, 320, 0.16, 'sawtooth', 0.18);
    this.playNoise(0.12, 0.16, 3200);
  }

  public bazooka() {
    this.playNoise(0.24, 0.3, 620);
    this.playTone(190, 90, 0.24, 'triangle', 0.28);
  }

  public explosion() {
    this.playNoise(0.45, 0.5, 420);
    this.playTone(120, 36, 0.42, 'sawtooth', 0.34);
  }

  public hit() {
    this.playTone(220, 110, 0.09, 'square', 0.18);
  }

  public hurt() {
    this.playTone(280, 110, 0.2, 'sawtooth', 0.26);
  }

  public pickup() {
    this.playTone(523.3, 659.3, 0.1, 'triangle', 0.24);
    this.playTone(659.3, 987.8, 0.14, 'triangle', 0.24, 0.08);
  }

  public summon() {
    this.playTone(520, 780, 0.14, 'sine', 0.22);
    this.playTone(780, 620, 0.18, 'sine', 0.2, 0.11);
  }

  public transform() {
    this.playTone(180, 720, 0.42, 'sawtooth', 0.24);
    this.playTone(360, 1080, 0.42, 'triangle', 0.22, 0.1);
  }

  public ko() {
    this.playTone(440, 554.4, 0.12, 'triangle', 0.24);
    this.playTone(554.4, 659.3, 0.14, 'triangle', 0.24, 0.1);
    this.playTone(659.3, 880, 0.22, 'triangle', 0.26, 0.2);
  }

  public victory() {
    const notes = [523.3, 659.3, 784.0, 1046.5];
    notes.forEach((n, idx) => {
      this.playTone(n, n * 1.01, 0.24, 'triangle', 0.25, idx * 0.11);
    });
  }

  public gameOver() {
    const notes = [392.0, 349.2, 311.1, 261.6];
    notes.forEach((n, idx) => {
      this.playTone(n, n * 0.96, 0.26, 'sawtooth', 0.2, idx * 0.14);
    });
  }

  // --- Formant-Synthesized Cat & Dog Voice Acting ---

  private playFormantVoice(opts: FormantVoiceOptions): void {
    if (this.muted) return;
    const ctx = this.ensure();
    if (!ctx || !this.voiceBus) return;

    try {
      const delay = Math.max(0, opts.delay ?? 0);
      const duration = Math.max(0.05, opts.duration);
      const t0 = ctx.currentTime + delay;
      const t1 = t0 + duration;
      const peakRatio = Math.max(0.12, Math.min(0.85, opts.peakRatio ?? 0.36));
      const tPeak = t0 + duration * peakRatio;
      const attack = Math.min(Math.max(0.008, opts.attack ?? 0.022), duration * 0.45);
      const peakGain = Math.max(0.001, opts.gain ?? 0.52);

      // Glottal oscillator pair (sawtooth + warm triangle reinforcement)
      const oscMain = ctx.createOscillator();
      oscMain.type = 'sawtooth';
      const oscSub = ctx.createOscillator();
      oscSub.type = 'triangle';

      const fStart = Math.max(35, opts.freqStart);
      const fPeak = Math.max(35, opts.freqPeak ?? opts.freqStart);
      const fEnd = Math.max(35, opts.freqEnd);

      oscMain.frequency.setValueAtTime(fStart, t0);
      oscSub.frequency.setValueAtTime(fStart, t0);
      if (opts.freqPeak !== undefined) {
        oscMain.frequency.exponentialRampToValueAtTime(fPeak, tPeak);
        oscMain.frequency.exponentialRampToValueAtTime(fEnd, t1);
        oscSub.frequency.exponentialRampToValueAtTime(fPeak, tPeak);
        oscSub.frequency.exponentialRampToValueAtTime(fEnd, t1);
      } else {
        oscMain.frequency.exponentialRampToValueAtTime(fEnd, t1);
        oscSub.frequency.exponentialRampToValueAtTime(fEnd, t1);
      }

      // Optional pitch vibrato LFO
      let vibLfo: OscillatorNode | null = null;
      if (opts.vibratoHz && opts.vibratoDepth) {
        vibLfo = ctx.createOscillator();
        vibLfo.type = 'sine';
        vibLfo.frequency.setValueAtTime(opts.vibratoHz, t0);
        const vibGain = ctx.createGain();
        vibGain.gain.setValueAtTime(opts.vibratoDepth, t0);
        vibLfo.connect(vibGain);
        vibGain.connect(oscMain.frequency);
        vibGain.connect(oscSub.frequency);
      }

      // Mix glottal oscillators
      const glottalBus = ctx.createGain();
      glottalBus.gain.setValueAtTime(1.0, t0);
      const subGain = ctx.createGain();
      subGain.gain.setValueAtTime(opts.subMix ?? 0.65, t0);

      oscMain.connect(glottalBus);
      oscSub.connect(subGain);
      subGain.connect(glottalBus);

      // Parallel warm resonant vowel formant filters (F1 + F2, moderate Q so energy stays full)
      const f1 = ctx.createBiquadFilter();
      f1.type = 'bandpass';
      f1.Q.setValueAtTime(opts.q1 ?? 2.6, t0);
      f1.frequency.setValueAtTime(Math.max(80, opts.f1Start), t0);
      f1.frequency.exponentialRampToValueAtTime(Math.max(80, opts.f1End), t1);

      const f2 = ctx.createBiquadFilter();
      f2.type = 'bandpass';
      f2.Q.setValueAtTime(opts.q2 ?? 3.0, t0);
      f2.frequency.setValueAtTime(Math.max(120, opts.f2Start), t0);
      f2.frequency.exponentialRampToValueAtTime(Math.max(120, opts.f2End), t1);

      const f1Gain = ctx.createGain();
      f1Gain.gain.setValueAtTime(1.45, t0);
      const f2Gain = ctx.createGain();
      f2Gain.gain.setValueAtTime(1.15, t0);

      // Strong direct fundamental triangle harmonic layer so voices ring out unmistakably clear
      const directFilter = ctx.createBiquadFilter();
      directFilter.type = 'lowpass';
      directFilter.frequency.setValueAtTime(Math.max(400, opts.f2Start * 1.1), t0);
      const directGain = ctx.createGain();
      directGain.gain.setValueAtTime(opts.directMix ?? 0.48, t0);
      oscSub.connect(directFilter);
      directFilter.connect(directGain);

      // Vocal amplitude envelope
      const env = ctx.createGain();
      env.gain.setValueAtTime(0.0001, t0);
      env.gain.linearRampToValueAtTime(peakGain, t0 + attack);
      env.gain.exponentialRampToValueAtTime(0.0001, t1);

      glottalBus.connect(f1);
      glottalBus.connect(f2);
      f1.connect(f1Gain);
      f2.connect(f2Gain);

      // Optional AM flutter (e.g. 26Hz growl or raspy roar)
      let amLfo: OscillatorNode | null = null;
      if (opts.amHz && opts.amDepth) {
        const amStage = ctx.createGain();
        const depth = Math.max(0.05, Math.min(0.5, opts.amDepth));
        amStage.gain.setValueAtTime(1 - depth, t0);

        amLfo = ctx.createOscillator();
        amLfo.type = 'sine';
        amLfo.frequency.setValueAtTime(opts.amHz, t0);
        const amGain = ctx.createGain();
        amGain.gain.setValueAtTime(depth, t0);
        amLfo.connect(amGain);
        amGain.connect(amStage.gain);

        f1Gain.connect(amStage);
        f2Gain.connect(amStage);
        directGain.connect(amStage);
        amStage.connect(env);
      } else {
        f1Gain.connect(env);
        f2Gain.connect(env);
        directGain.connect(env);
      }

      env.connect(this.voiceBus);

      // Optional breathy/raspy consonant noise burst
      if (opts.breathGain && opts.breathGain > 0) {
        const bDur = Math.max(0.03, opts.breathDuration ?? duration * 0.45);
        const src = ctx.createBufferSource();
        src.buffer = this.getNoiseBuffer(ctx);
        const maxOffset = Math.max(0, src.buffer.duration - bDur - 0.05);
        const offset = maxOffset > 0 ? Math.random() * maxOffset : 0;

        const bFlt = ctx.createBiquadFilter();
        bFlt.type = 'bandpass';
        bFlt.Q.setValueAtTime(1.6, t0);
        bFlt.frequency.setValueAtTime(Math.max(120, opts.breathFreq ?? 1500), t0);
        if (opts.breathEndFreq) {
          bFlt.frequency.exponentialRampToValueAtTime(Math.max(120, opts.breathEndFreq), t0 + bDur);
        }

        const bEnv = ctx.createGain();
        bEnv.gain.setValueAtTime(0.0001, t0);
        bEnv.gain.linearRampToValueAtTime(opts.breathGain, t0 + Math.min(0.015, bDur * 0.35));
        bEnv.gain.exponentialRampToValueAtTime(0.0001, t0 + bDur);

        src.connect(bFlt);
        bFlt.connect(bEnv);
        bEnv.connect(this.voiceBus);
        src.start(t0, offset, bDur + 0.03);
        src.stop(t0 + bDur + 0.04);
      }

      oscMain.start(t0);
      oscSub.start(t0);
      vibLfo?.start(t0);
      amLfo?.start(t0);

      const stopTime = t1 + 0.03;
      oscMain.stop(stopTime);
      oscSub.stop(stopTime);
      vibLfo?.stop(stopTime);
      amLfo?.stop(stopTime);
    } catch {
      // Safe no-op if AudioContext is locked or unavailable
    }
  }

  public catMeow(mood: CatMeowMood = 'happy', pitchScale = 1.0): void {
    this.ensure();
    if (this.muted) return;
    const s = Math.max(0.55, Math.min(1.85, Number(pitchScale) || 1.0));
    const fs = 0.75 + 0.25 * s; // gentle formant scaling so vowel stays natural

    if (mood === 'attack') {
      const now = this.nowMs();
      if (now - this.lastAttackMeowMs < 650) return;
      this.lastAttackMeowMs = now;
      this.playFormantVoice({
        freqStart: 560 * s,
        freqPeak: 930 * s,
        freqEnd: 610 * s,
        peakRatio: 0.32,
        duration: 0.17,
        attack: 0.012,
        gain: 0.56,
        f1Start: 780 * fs,
        f1End: 520 * fs,
        f2Start: 2150 * fs,
        f2End: 1320 * fs,
        q1: 2.6,
        q2: 3.1,
        directMix: 0.48,
        breathGain: 0.12,
        breathFreq: 2400 * fs,
        breathDuration: 0.06,
      });
      return;
    }

    if (mood === 'hurt') {
      this.playFormantVoice({
        freqStart: 760 * s,
        freqPeak: 960 * s,
        freqEnd: 380 * s,
        peakRatio: 0.22,
        duration: 0.35,
        attack: 0.012,
        gain: 0.6,
        f1Start: 820 * fs,
        f1End: 460 * fs,
        f2Start: 2250 * fs,
        f2End: 1080 * fs,
        q1: 2.8,
        q2: 3.4,
        directMix: 0.5,
        vibratoHz: 8.0,
        vibratoDepth: 16 * s,
        breathGain: 0.15,
        breathFreq: 2100 * fs,
        breathEndFreq: 1100 * fs,
        breathDuration: 0.14,
      });
      return;
    }

    if (mood === 'summon') {
      // Cheerful two-syllable "Meo! Meo!" rally call
      this.playFormantVoice({
        freqStart: 520 * s,
        freqPeak: 820 * s,
        freqEnd: 560 * s,
        peakRatio: 0.38,
        duration: 0.18,
        delay: 0,
        attack: 0.016,
        gain: 0.56,
        f1Start: 760 * fs,
        f1End: 490 * fs,
        f2Start: 2050 * fs,
        f2End: 1220 * fs,
        q1: 2.6,
        q2: 3.2,
        directMix: 0.48,
        vibratoHz: 5.5,
        vibratoDepth: 8 * s,
        breathGain: 0.1,
        breathFreq: 1900 * fs,
        breathDuration: 0.06,
      });
      this.playFormantVoice({
        freqStart: 590 * s,
        freqPeak: 930 * s,
        freqEnd: 620 * s,
        peakRatio: 0.36,
        duration: 0.23,
        delay: 0.19,
        attack: 0.016,
        gain: 0.58,
        f1Start: 780 * fs,
        f1End: 480 * fs,
        f2Start: 2120 * fs,
        f2End: 1150 * fs,
        q1: 2.6,
        q2: 3.2,
        directMix: 0.5,
        vibratoHz: 6.0,
        vibratoDepth: 10 * s,
        breathGain: 0.1,
        breathFreq: 2050 * fs,
        breathDuration: 0.07,
      });
      return;
    }

    if (mood === 'victory') {
      // Joyful 3-meow celebration riff
      const notes = [
        { scale: 1.0, delay: 0.0, dur: 0.18 },
        { scale: 1.14, delay: 0.19, dur: 0.19 },
        { scale: 1.3, delay: 0.39, dur: 0.36 },
      ];
      notes.forEach((n, idx) => {
        const ns = s * n.scale;
        const nfs = 0.75 + 0.25 * ns;
        this.playFormantVoice({
          freqStart: 510 * ns,
          freqPeak: 840 * ns,
          freqEnd: (idx === 2 ? 640 : 540) * ns,
          peakRatio: idx === 2 ? 0.42 : 0.38,
          duration: n.dur,
          delay: n.delay,
          attack: 0.016,
          gain: idx === 2 ? 0.62 : 0.55,
          f1Start: 760 * nfs,
          f1End: 480 * nfs,
          f2Start: 2080 * nfs,
          f2End: 1160 * nfs,
          q1: 2.6,
          q2: 3.2,
          directMix: 0.52,
          vibratoHz: 6.2,
          vibratoDepth: (idx === 2 ? 14 : 8) * ns,
          breathGain: 0.1,
          breathFreq: 2000 * nfs,
          breathDuration: 0.07,
        });
      });
      return;
    }

    // Default 'happy': sweet rising-then-falling "Meo-oow~"
    this.playFormantVoice({
      freqStart: 480 * s,
      freqPeak: 790 * s,
      freqEnd: 455 * s,
      peakRatio: 0.4,
      duration: 0.32,
      attack: 0.022,
      gain: 0.58,
      f1Start: 760 * fs,
      f1End: 480 * fs,
      f2Start: 2050 * fs,
      f2End: 1150 * fs,
      q1: 2.6,
      q2: 3.2,
      directMix: 0.5,
      vibratoHz: 5.5,
      vibratoDepth: 10 * s,
      breathGain: 0.11,
      breathFreq: 1900 * fs,
      breathEndFreq: 1200 * fs,
      breathDuration: 0.09,
    });
  }

  public catRoar(): void {
    this.ensure();
    if (this.muted) return;
    // Fierce Tiger/Panther/Lion transformation roar
    this.playFormantVoice({
      freqStart: 205,
      freqPeak: 295,
      freqEnd: 92,
      peakRatio: 0.25,
      duration: 0.66,
      attack: 0.022,
      gain: 0.68,
      f1Start: 540,
      f1End: 290,
      f2Start: 1280,
      f2End: 620,
      q1: 2.4,
      q2: 2.8,
      directMix: 0.52,
      vibratoHz: 6.5,
      vibratoDepth: 12,
      amHz: 28,
      amDepth: 0.34,
      breathGain: 0.36,
      breathFreq: 1150,
      breathEndFreq: 380,
      breathDuration: 0.58,
      subMix: 0.72,
    });
    // Deep chest rumble layer routed through voiceBus
    this.playTone(96, 44, 0.58, 'sine', 0.42, 0, this.voiceBus);
  }

  public dogBark(isBoss = false, doubleBark = true): void {
    this.ensure();
    if (this.muted) return;
    const now = this.nowMs();
    const cooldown = isBoss ? 650 : 1050;
    if (now - this.lastDogBarkMs < cooldown) return;
    this.lastDogBarkMs = now;

    const p = isBoss ? 0.68 : 1.0;
    const f = isBoss ? 0.76 : 1.0;
    const gap = isBoss ? 0.175 : 0.145;
    const dur = isBoss ? 0.165 : 0.135;

    const triggerOne = (delay: number, boost: number) => {
      this.playFormantVoice({
        freqStart: 270 * p * boost,
        freqPeak: 335 * p * boost,
        freqEnd: 128 * p * boost,
        peakRatio: 0.24,
        duration: dur,
        delay,
        attack: 0.008,
        gain: isBoss ? 0.66 : 0.58,
        f1Start: 430 * f,
        f1End: 290 * f,
        f2Start: 990 * f,
        f2End: 640 * f,
        q1: 2.4,
        q2: 2.8,
        directMix: 0.52,
        breathGain: isBoss ? 0.28 : 0.2,
        breathFreq: 980 * f,
        breathEndFreq: 460 * f,
        breathDuration: dur * 0.72,
        subMix: 0.65,
      });
    };

    triggerOne(0, 1.0);
    if (doubleBark) {
      triggerOne(gap, 1.08);
    }
  }

  public dogGrowl(isBoss = false): void {
    this.ensure();
    if (this.muted) return;
    const now = this.nowMs();
    if (now - this.lastDogGrowlMs < 1800) return;
    this.lastDogGrowlMs = now;

    const p = isBoss ? 0.68 : 1.0;
    const f = isBoss ? 0.78 : 1.0;

    this.playFormantVoice({
      freqStart: 122 * p,
      freqPeak: 132 * p,
      freqEnd: 92 * p,
      peakRatio: 0.4,
      duration: 0.54,
      attack: 0.04,
      gain: isBoss ? 0.62 : 0.54,
      f1Start: 360 * f,
      f1End: 260 * f,
      f2Start: 780 * f,
      f2End: 560 * f,
      q1: 2.4,
      q2: 2.8,
      directMix: 0.48,
      amHz: 26,
      amDepth: 0.42,
      breathGain: isBoss ? 0.22 : 0.16,
      breathFreq: 620 * f,
      breathEndFreq: 320 * f,
      breathDuration: 0.45,
      subMix: 0.7,
    });
  }

  public dogHowl(isBoss = false): void {
    this.ensure();
    if (this.muted) return;
    const p = isBoss ? 0.68 : 1.0;
    const f = isBoss ? 0.78 : 1.0;
    const dur = isBoss ? 1.08 : 0.92;

    this.playFormantVoice({
      freqStart: 225 * p,
      freqPeak: 545 * p,
      freqEnd: 205 * p,
      peakRatio: 0.42,
      duration: dur,
      attack: 0.1,
      gain: isBoss ? 0.66 : 0.58,
      f1Start: 680 * f,
      f1End: 350 * f,
      f2Start: 1180 * f,
      f2End: 720 * f,
      q1: 3.0,
      q2: 3.5,
      directMix: 0.55,
      vibratoHz: 5.2,
      vibratoDepth: 11 * p,
      breathGain: 0.16,
      breathFreq: 860 * f,
      breathEndFreq: 420 * f,
      breathDuration: dur * 0.75,
      subMix: 0.75,
    });
    // Eerie sub-bass backing routed through voiceBus
    this.playTone(84 * p, 44 * p, dur * 0.85, 'sine', isBoss ? 0.36 : 0.26, 0, this.voiceBus);
  }

  public dogWhimper(isBoss = false): void {
    this.ensure();
    if (this.muted) return;
    const now = this.nowMs();
    if (now - this.lastDogWhimperMs < 700) return;
    this.lastDogWhimperMs = now;

    const p = isBoss ? 0.72 : 1.0;
    const f = isBoss ? 0.82 : 1.0;

    this.playFormantVoice({
      freqStart: 560 * p,
      freqPeak: 710 * p,
      freqEnd: 305 * p,
      peakRatio: 0.24,
      duration: 0.25,
      attack: 0.012,
      gain: isBoss ? 0.56 : 0.52,
      f1Start: 620 * f,
      f1End: 390 * f,
      f2Start: 1650 * f,
      f2End: 960 * f,
      q1: 2.7,
      q2: 3.2,
      directMix: 0.48,
      vibratoHz: 7.0,
      vibratoDepth: 9 * p,
      breathGain: 0.1,
      breathFreq: 1400 * f,
      breathDuration: 0.09,
    });
  }
}

export const gameAudio = new GameAudioEngine();
