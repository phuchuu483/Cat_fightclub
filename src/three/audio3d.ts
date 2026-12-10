class GameAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private bgmGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;

  private muted = false;
  private bgmEnabled = true;
  private volume = 0.72;
  private bgmInterval: number | null = null;
  private bgmStep = 0;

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
      this.bgmGain.gain.value = this.bgmEnabled ? 0.22 : 0;
      this.bgmGain.connect(this.masterGain);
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
      this.bgmGain.gain.setTargetAtTime(enabled ? 0.22 : 0, this.ctx.currentTime, 0.05);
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
}

export const gameAudio = new GameAudioEngine();
