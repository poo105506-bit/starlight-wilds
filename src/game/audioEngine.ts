import { BiomeId, HeroineId, SpellElement } from './types';

export type MusicMood = 'glade' | 'romance' | 'night' | 'boss';

// Lush anime-RPG 4-chord emotional progressions (frequencies in Hz)
const CHORD_PROGRESSIONS: Record<
  MusicMood,
  { bass: number; chord: number[]; melody: number[] }[]
> = {
  // Fmaj7 -> G6 -> Em7 -> Am9 (Ghibli / open-world wonder)
  glade: [
    { bass: 87.31, chord: [174.61, 220.0, 261.63, 329.63], melody: [523.25, 659.25, 587.33, 440.0] },
    { bass: 98.0, chord: [196.0, 246.94, 293.66, 329.63], melody: [587.33, 659.25, 783.99, 659.25] },
    { bass: 82.41, chord: [164.81, 196.0, 246.94, 293.66], melody: [493.88, 587.33, 659.25, 392.0] },
    { bass: 110.0, chord: [220.0, 261.63, 329.63, 493.88], melody: [523.25, 493.88, 440.0, 392.0] },
  ],
  // Dbmaj7 -> Eb6 -> Cm7 -> Fm9 (Deeply tender, romantic felt-piano & harp)
  romance: [
    { bass: 69.3, chord: [138.59, 174.61, 207.65, 261.63], melody: [523.25, 466.16, 415.3, 349.23] },
    { bass: 77.78, chord: [155.56, 196.0, 233.08, 261.63], melody: [466.16, 523.25, 622.25, 523.25] },
    { bass: 65.41, chord: [130.81, 155.56, 196.0, 233.08], melody: [466.16, 415.3, 392.0, 311.13] },
    { bass: 87.31, chord: [174.61, 207.65, 261.63, 392.0], melody: [415.3, 392.0, 349.23, 311.13] },
  ],
  // Am9 -> Fmaj7 -> Dm9 -> E7sus4 (Dreamy starry celesta night)
  night: [
    { bass: 110.0, chord: [220.0, 261.63, 329.63, 493.88], melody: [659.25, 587.33, 523.25, 493.88] },
    { bass: 87.31, chord: [174.61, 220.0, 261.63, 329.63], melody: [523.25, 493.88, 440.0, 329.63] },
    { bass: 73.42, chord: [146.83, 174.61, 220.0, 329.63], melody: [587.33, 523.25, 440.0, 349.23] },
    { bass: 82.41, chord: [164.81, 220.0, 246.94, 329.63], melody: [493.88, 440.0, 392.0, 329.63] },
  ],
  // Dm -> Bb -> C -> A7 (Heroic dramatic boss pulse)
  boss: [
    { bass: 73.42, chord: [146.83, 174.61, 220.0, 293.66], melody: [587.33, 523.25, 440.0, 349.23] },
    { bass: 58.27, chord: [116.54, 146.83, 174.61, 233.08], melody: [466.16, 523.25, 587.33, 466.16] },
    { bass: 65.41, chord: [130.81, 164.81, 196.0, 261.63], melody: [523.25, 587.33, 659.25, 523.25] },
    { bass: 55.0, chord: [110.0, 138.59, 164.81, 220.0], melody: [554.37, 523.25, 440.0, 329.63] },
  ],
};

// Warm musical 4-note heroine leitmotifs
const HEROINE_MOTIFS: Record<HeroineId | 'yeliuli', number[]> = {
  liyue: [659.25, 587.33, 523.25, 440.0], // Gentle descending moonlit celesta
  feiyan: [329.63, 440.0, 493.88, 659.25], // Warm passionate rising fifths
  xiyin: [440.0, 587.33, 587.33, 440.0], // Symmetrical playful crystal harp
  yeliuli: [311.13, 392.0, 466.16, 554.37], // Mysterious shadowed minor-6th
};

class StarlightAudioEngine {
  private ctx: AudioContext | null = null;
  private compressor: DynamicsCompressorNode | null = null;
  private warmthLow: BiquadFilterNode | null = null;
  private silkHigh: BiquadFilterNode | null = null;
  private masterGain: GainNode | null = null;
  private impactFilter: BiquadFilterNode | null = null;
  private sfxGain: GainNode | null = null;
  private bgmGain: GainNode | null = null;
  private ambientGain: GainNode | null = null;
  private reverb: ConvolverNode | null = null;
  private reverbSend: GainNode | null = null;
  private pinkNoiseBuffer: AudioBuffer | null = null;

  private unlocked = false;
  private muted = false;
  private bgmVolume = 0.48;
  private sfxVolume = 0.78;
  private mood: MusicMood = 'glade';
  private biome: BiomeId = 'glade';
  private romanceDucked = false;
  private barIndex = 0;
  private beatIndex = 0;
  private bgmInterval: number | null = null;
  private ambientInterval: number | null = null;
  private heartbeatInterval: number | null = null;
  private harvestCombo = 0;
  private lastHarvestAt = 0;

  public unlock(): void {
    if (typeof window === 'undefined') return;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();

      // Studio Master Chain: Impact Filter -> Warmth LowShelf -> Silk HighCut -> Glue Compressor -> Master Gain
      this.impactFilter = this.ctx.createBiquadFilter();
      this.impactFilter.type = 'lowpass';
      this.impactFilter.frequency.value = 16000;

      this.warmthLow = this.ctx.createBiquadFilter();
      this.warmthLow.type = 'lowshelf';
      this.warmthLow.frequency.value = 160;
      this.warmthLow.gain.value = 3.2;

      this.silkHigh = this.ctx.createBiquadFilter();
      this.silkHigh.type = 'lowpass';
      this.silkHigh.frequency.value = 6400; // Eliminates harsh mobile speaker ear fatigue!
      this.silkHigh.Q.value = 0.6;

      this.compressor = this.ctx.createDynamicsCompressor();
      this.compressor.threshold.value = -16;
      this.compressor.knee.value = 18;
      this.compressor.ratio.value = 3.2;
      this.compressor.attack.value = 0.008;
      this.compressor.release.value = 0.18;

      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.muted ? 0 : 0.94;

      this.impactFilter.connect(this.warmthLow);
      this.warmthLow.connect(this.silkHigh);
      this.silkHigh.connect(this.compressor);
      this.compressor.connect(this.masterGain);
      this.masterGain.connect(this.ctx.destination);

      this.sfxGain = this.ctx.createGain();
      this.sfxGain.gain.value = this.sfxVolume;
      this.sfxGain.connect(this.warmthLow);

      this.bgmGain = this.ctx.createGain();
      this.bgmGain.gain.value = this.bgmVolume;
      this.bgmGain.connect(this.impactFilter);

      this.ambientGain = this.ctx.createGain();
      this.ambientGain.gain.value = 0.2;
      this.ambientGain.connect(this.impactFilter);

      this.reverb = this.createVelvetReverb(this.ctx, 2.8, 3.1);
      this.reverbSend = this.ctx.createGain();
      this.reverbSend.gain.value = 0.34;
      this.reverbSend.connect(this.reverb);
      this.reverb.connect(this.impactFilter);

      this.pinkNoiseBuffer = this.createPinkNoiseBuffer(this.ctx, 2.0);
    }

    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }

    if (!this.unlocked && this.ctx) {
      this.unlocked = true;
      this.startBgmLoop();
      this.startAmbientLoop();
    }
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public setMuted(mute: boolean): void {
    this.muted = mute;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(mute ? 0 : 0.94, this.ctx.currentTime, 0.04);
    }
  }

  public setMood(mood: MusicMood): void {
    this.mood = mood;
  }

  public setBiome(biome: BiomeId): void {
    this.biome = biome;
  }

  public setRomanceDucking(active: boolean): void {
    this.romanceDucked = active;
    if (this.ambientGain && this.ctx) {
      this.ambientGain.gain.setTargetAtTime(active ? 0.09 : 0.2, this.ctx.currentTime, 0.25);
    }
  }

  public triggerImpactFilterDip(): void {
    if (!this.ctx || !this.impactFilter || this.muted) return;
    const now = this.ctx.currentTime;
    this.impactFilter.frequency.cancelScheduledValues(now);
    this.impactFilter.frequency.setValueAtTime(16000, now);
    this.impactFilter.frequency.exponentialRampToValueAtTime(480, now + 0.04);
    this.impactFilter.frequency.exponentialRampToValueAtTime(16000, now + 0.34);
  }

  public startHeartbeat(bpm = 68): void {
    const safeBpm = Math.max(58, Math.min(92, bpm));
    if (this.heartbeatInterval !== null) return;
    const beat = () => {
      if (!this.ctx || !this.sfxGain || this.muted) return;
      const now = this.ctx.currentTime;
      this.playSubDrop(now, 84, 44, 0.14, 0.22);
      this.playSubDrop(now + 0.16, 92, 46, 0.16, 0.16);
    };
    beat();
    this.heartbeatInterval = window.setInterval(beat, Math.round(60000 / safeBpm));
  }

  public stopHeartbeat(): void {
    if (this.heartbeatInterval !== null) {
      window.clearInterval(this.heartbeatInterval);
      this.heartbeatInterval = null;
    }
  }

  /** Warm low-passed stereo reverb impulse (velvet hall, zero metallic hiss) */
  private createVelvetReverb(ctx: AudioContext, seconds: number, decay: number): ConvolverNode {
    const rate = ctx.sampleRate;
    const len = Math.floor(rate * seconds);
    const impulse = ctx.createBuffer(2, len, rate);
    for (let ch = 0; ch < 2; ch++) {
      const data = impulse.getChannelData(ch);
      let lp = 0;
      for (let i = 0; i < len; i++) {
        const env = Math.pow(1 - i / len, decay);
        const white = Math.random() * 2 - 1;
        lp = lp * 0.82 + white * 0.18; // Smooth warm hall tail
        data[i] = lp * env * 0.9;
      }
    }
    const conv = ctx.createConvolver();
    conv.buffer = impulse;
    return conv;
  }

  /** True pink noise buffer (warm & organic for fire, wind, water, thunder) */
  private createPinkNoiseBuffer(ctx: AudioContext, seconds: number): AudioBuffer {
    const len = Math.floor(ctx.sampleRate * seconds);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const out = buf.getChannelData(0);
    let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
    for (let i = 0; i < len; i++) {
      const white = Math.random() * 2 - 1;
      b0 = 0.99886 * b0 + white * 0.0555179;
      b1 = 0.99332 * b1 + white * 0.0750759;
      b2 = 0.96900 * b2 + white * 0.1538520;
      b3 = 0.86650 * b3 + white * 0.3104856;
      b4 = 0.55000 * b4 + white * 0.5329522;
      b5 = -0.7616 * b5 - white * 0.0168980;
      out[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.09;
      b6 = white * 0.115926;
    }
    return buf;
  }

  private startBgmLoop(): void {
    if (this.bgmInterval !== null) return;
    this.bgmInterval = window.setInterval(() => {
      if (!this.ctx || this.ctx.state !== 'running' || this.muted || this.bgmVolume <= 0.01) return;
      this.tickMusicBeat();
    }, 410);
  }

  private startAmbientLoop(): void {
    if (this.ambientInterval !== null) return;
    this.ambientInterval = window.setInterval(() => {
      if (!this.ctx || !this.ambientGain || this.ctx.state !== 'running' || this.muted) return;
      const now = this.ctx.currentTime;
      const pan = Math.random() * 1.2 - 0.6;
      if (this.biome === 'sakura') {
        if (Math.random() < 0.34) {
          this.playFeltNote(880, now, 1.4, 0.035, this.ambientGain, pan, 0.72);
        }
      } else if (this.biome === 'crystal') {
        if (Math.random() < 0.35) {
          this.playFeltNote(659.25 + Math.random() * 320, now, 1.1, 0.032, this.ambientGain, pan, 0.8);
        }
      } else if (this.biome === 'ember') {
        if (Math.random() < 0.42) {
          this.playFilteredNoise(now, 1.1, 0.055, 280, 1.5, this.ambientGain, pan);
        }
      } else {
        if (Math.random() < 0.4) {
          this.playFilteredNoise(now, 0.06, 0.045, 1100, 2.2, this.ambientGain, pan);
        }
      }
    }, 1450);
  }

  private tickMusicBeat(): void {
    if (!this.ctx || !this.bgmGain) return;
    const now = this.ctx.currentTime + 0.02;
    const prog = CHORD_PROGRESSIONS[this.mood];
    const bar = prog[this.barIndex % prog.length];
    const beat = this.beatIndex;

    if (this.mood === 'boss') {
      // Punchy cinematic pulse
      if (beat % 2 === 0) {
        this.playSubDrop(now, 108, 42, 0.16, 0.22);
      }
      this.playHarpPluck(bar.bass * 2, now, 0.36, 0.12, this.bgmGain, 0);
      const mel = bar.melody[beat % bar.melody.length];
      this.playFeltNote(mel, now, 0.42, 0.09, this.bgmGain, (beat % 2 === 0 ? -0.3 : 0.3), 0.35);
    } else {
      // Beat 0: Warm lush 3-voice string/pad chord + soft bass root
      if (beat === 0) {
        this.playWarmPad(bar.bass, now, 3.3, 0.095);
        this.playWarmPad(bar.chord[1], now + 0.04, 3.2, 0.055);
        this.playWarmPad(bar.chord[3], now + 0.09, 3.1, 0.042);
      }
      // Flowing acoustic harp arpeggio across chord tones
      const arpFreq = bar.chord[beat % bar.chord.length] * (beat >= 4 ? 2 : 1);
      const arpPan = ((beat % 4) - 1.5) * 0.22;
      this.playHarpPluck(arpFreq, now, 1.25, this.romanceDucked ? 0.055 : 0.075, this.bgmGain, arpPan);

      // Expressive felt-piano melody on poetic beats (0, 2, 4, 6)
      if (beat % 2 === 0) {
        const melFreq = bar.melody[(beat / 2) % bar.melody.length];
        const vol = this.mood === 'romance' ? 0.11 : 0.088;
        this.playFeltNote(melFreq, now + 0.02, 1.5, this.romanceDucked ? vol * 0.85 : vol, this.bgmGain, -arpPan * 0.6, 0.58);
      }
    }

    this.beatIndex = (this.beatIndex + 1) % 8;
    if (this.beatIndex === 0) {
      this.barIndex = (this.barIndex + 1) % prog.length;
    }
  }

  private connectPanned(node: AudioNode, dest: AudioNode, pan: number, reverbAmt: number): void {
    if (!this.ctx || !this.reverbSend) return;
    let out: AudioNode = node;
    if (typeof this.ctx.createStereoPanner === 'function') {
      const panner = this.ctx.createStereoPanner();
      panner.pan.value = Math.max(-0.9, Math.min(0.9, pan));
      node.connect(panner);
      out = panner;
    }
    out.connect(dest);
    if (reverbAmt > 0) {
      const send = this.ctx.createGain();
      send.gain.value = reverbAmt;
      out.connect(send);
      send.connect(this.reverbSend);
    }
  }

  /** Warm Felt-Piano / Soft Celesta voice (fundamental + gentle 2nd harmonic + rounded filter envelope) */
  private playFeltNote(
    freq: number,
    start: number,
    duration: number,
    volume: number,
    dest: AudioNode,
    pan = 0,
    reverbAmt = 0.52
  ): void {
    if (!this.ctx) return;
    const osc1 = this.ctx.createOscillator();
    const osc2 = this.ctx.createOscillator();
    const filter = this.ctx.createBiquadFilter();
    const gain = this.ctx.createGain();

    osc1.type = 'sine';
    osc1.frequency.setValueAtTime(freq, start);
    osc2.type = 'triangle';
    osc2.frequency.setValueAtTime(freq * 2, start);
    osc2.detune.setValueAtTime(3.5, start);

    const g2 = this.ctx.createGain();
    g2.gain.value = 0.16;

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(Math.min(3600, freq * 4.5), start);
    filter.frequency.exponentialRampToValueAtTime(Math.max(420, freq * 1.6), start + duration * 0.7);

    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.linearRampToValueAtTime(volume, start + 0.018);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);

    osc1.connect(filter);
    osc2.connect(g2);
    g2.connect(filter);
    filter.connect(gain);
    this.connectPanned(gain, dest, pan, reverbAmt);

    osc1.start(start);
    osc2.start(start);
    osc1.stop(start + duration + 0.05);
    osc2.stop(start + duration + 0.05);
  }

  /** Silky Acoustic Harp Pluck */
  private playHarpPluck(
    freq: number,
    start: number,
    duration: number,
    volume: number,
    dest: AudioNode,
    pan = 0
  ): void {
    if (!this.ctx) return;
    const osc = this.ctx.createOscillator();
    const filter = this.ctx.createBiquadFilter();
    const gain = this.ctx.createGain();

    osc.type = 'triangle';
    osc.frequency.setValueAtTime(freq, start);
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(Math.min(2800, freq * 4), start);
    filter.frequency.exponentialRampToValueAtTime(Math.max(260, freq * 1.15), start + duration * 0.85);

    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.linearRampToValueAtTime(volume, start + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);

    osc.connect(filter);
    filter.connect(gain);
    this.connectPanned(gain, dest, pan, 0.45);

    osc.start(start);
    osc.stop(start + duration + 0.04);
  }

  /** Velvet Warm Pad (dual detuned sine/triangle through slow lowpass) */
  private playWarmPad(freq: number, start: number, duration: number, volume: number): void {
    if (!this.ctx || !this.bgmGain) return;
    const oscA = this.ctx.createOscillator();
    const oscB = this.ctx.createOscillator();
    const filter = this.ctx.createBiquadFilter();
    const gain = this.ctx.createGain();

    oscA.type = 'sine';
    oscA.frequency.setValueAtTime(freq, start);
    oscB.type = 'triangle';
    oscB.frequency.setValueAtTime(freq, start);
    oscB.detune.setValueAtTime(5, start);

    const gB = this.ctx.createGain();
    gB.gain.value = 0.25;

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(620, start);
    filter.frequency.linearRampToValueAtTime(980, start + duration * 0.45);
    filter.frequency.linearRampToValueAtTime(540, start + duration);

    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.linearRampToValueAtTime(volume, start + 0.85);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);

    oscA.connect(filter);
    oscB.connect(gB);
    gB.connect(filter);
    filter.connect(gain);
    this.connectPanned(gain, this.bgmGain, 0, 0.48);

    oscA.start(start);
    oscB.start(start);
    oscA.stop(start + duration + 0.08);
    oscB.stop(start + duration + 0.08);
  }

  private playSubDrop(
    start: number,
    startHz: number,
    endHz: number,
    duration: number,
    volume: number,
    pan = 0
  ): void {
    if (!this.ctx || !this.sfxGain) return;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(startHz, start);
    osc.frequency.exponentialRampToValueAtTime(Math.max(28, endHz), start + duration);
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.linearRampToValueAtTime(volume, start + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
    osc.connect(gain);
    this.connectPanned(gain, this.sfxGain, pan, 0.08);
    osc.start(start);
    osc.stop(start + duration + 0.03);
  }

  private playFilteredNoise(
    start: number,
    duration: number,
    volume: number,
    freqStart: number,
    q = 1.0,
    dest?: AudioNode,
    pan = 0,
    freqEnd?: number
  ): void {
    if (!this.ctx || !this.sfxGain || !this.pinkNoiseBuffer) return;
    const src = this.ctx.createBufferSource();
    src.buffer = this.pinkNoiseBuffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(freqStart, start);
    if (freqEnd !== undefined) {
      filter.frequency.exponentialRampToValueAtTime(Math.max(120, freqEnd), start + duration);
    }
    filter.Q.value = q;

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.linearRampToValueAtTime(volume, start + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);

    src.connect(filter);
    filter.connect(gain);
    this.connectPanned(gain, dest || this.sfxGain, pan, 0.22);
    src.start(start);
    src.stop(start + duration + 0.03);
  }

  public playSpellCast(element: SpellElement, pan = 0): void {
    if (!this.ctx || !this.sfxGain || this.muted) return;
    const now = this.ctx.currentTime;
    switch (element) {
      case 'fire':
        // Warm cinematic whoosh + meaty sub ignition
        this.playSubDrop(now, 115, 42, 0.2, 0.3, pan);
        this.playFilteredNoise(now, 0.26, 0.42, 1600, 0.85, this.sfxGain, pan, 340);
        break;
      case 'ice':
        // Sparkling crystal wind-chime triad (sweet & crystalline, zero shrillness!)
        this.playFeltNote(783.99, now, 0.36, 0.14, this.sfxGain, pan, 0.62);
        this.playFeltNote(1174.66, now + 0.028, 0.32, 0.1, this.sfxGain, pan, 0.68);
        this.playFilteredNoise(now, 0.12, 0.18, 2800, 2.0, this.sfxGain, pan, 4200);
        break;
      case 'lightning':
        // Deep thunder crack + crisp harmonic snap
        this.playSubDrop(now, 150, 38, 0.22, 0.34, pan);
        this.playFilteredNoise(now, 0.18, 0.44, 2400, 1.1, this.sfxGain, pan, 620);
        this.playHarpPluck(659.25, now, 0.16, 0.14, this.sfxGain, pan);
        break;
      case 'arcane':
        // Dreamy ascending harp flourish
        this.playFeltNote(523.25, now, 0.42, 0.13, this.sfxGain, pan, 0.65);
        this.playFeltNote(659.25, now + 0.035, 0.38, 0.11, this.sfxGain, pan, 0.7);
        this.playFeltNote(783.99, now + 0.07, 0.35, 0.09, this.sfxGain, pan, 0.72);
        break;
      case 'gravity':
        // Deep velvet singularity pull
        this.playSubDrop(now, 52, 130, 0.34, 0.28, pan);
        this.playFilteredNoise(now, 0.32, 0.24, 300, 1.8, this.sfxGain, pan, 920);
        break;
    }
  }

  public playLayeredHit(element: SpellElement, critical: boolean, pan = 0): void {
    if (!this.ctx || !this.sfxGain || this.muted) return;
    const now = this.ctx.currentTime;
    // Satisfying round thump (115 -> 38Hz)
    this.playSubDrop(now, critical ? 132 : 108, 38, 0.16, critical ? 0.36 : 0.24, pan);
    // Tactile mid-pop transient
    this.playFilteredNoise(now, 0.08, critical ? 0.34 : 0.22, 1200, 1.4, this.sfxGain, pan, 420);

    if (element === 'ice') {
      this.playFeltNote(987.77, now, 0.24, 0.12, this.sfxGain, pan, 0.55);
    } else if (element === 'lightning') {
      this.playFilteredNoise(now, 0.12, 0.28, 2200, 1.3, this.sfxGain, pan, 680);
    } else if (element === 'arcane') {
      this.playFeltNote(783.99, now, 0.28, 0.12, this.sfxGain, pan, 0.65);
    }
    if (critical) {
      this.playFeltNote(1046.5, now + 0.02, 0.34, 0.12, this.sfxGain, pan, 0.6);
      this.triggerImpactFilterDip();
    }
  }

  public playReaction(pan = 0): void {
    if (!this.ctx || !this.sfxGain || this.muted) return;
    const now = this.ctx.currentTime;
    this.triggerImpactFilterDip();
    this.playSubDrop(now, 145, 34, 0.32, 0.44, pan);
    this.playFilteredNoise(now, 0.34, 0.38, 1500, 0.9, this.sfxGain, pan, 360);
    [392.0, 523.25, 659.25, 783.99].forEach((f, idx) => {
      this.playFeltNote(f, now + idx * 0.028, 0.58, 0.12, this.sfxGain!, pan, 0.72);
    });
  }

  public playSteamHiss(pan = 0): void {
    if (!this.ctx || !this.sfxGain || this.muted) return;
    this.playFilteredNoise(this.ctx.currentTime, 0.5, 0.28, 1900, 1.0, this.sfxGain, pan, 900);
  }

  public playDash(): void {
    if (!this.ctx || !this.sfxGain || this.muted) return;
    const now = this.ctx.currentTime;
    this.playFilteredNoise(now, 0.19, 0.26, 700, 1.1, this.sfxGain, 0, 1900);
    this.playHarpPluck(523.25, now, 0.22, 0.09, this.sfxGain, 0);
  }

  public playHarvest(pan = 0): void {
    if (!this.ctx || !this.sfxGain || this.muted) return;
    const now = this.ctx.currentTime;
    if (now - this.lastHarvestAt < 2.0) {
      this.harvestCombo = Math.min(7, this.harvestCombo + 1);
    } else {
      this.harvestCombo = 0;
    }
    this.lastHarvestAt = now;
    // Warm kalimba / marimba pentatonic ascent
    const notes = [392.0, 440.0, 523.25, 587.33, 659.25, 783.99, 880.0, 1046.5];
    const freq = notes[this.harvestCombo];
    this.playFeltNote(freq, now, 0.34, 0.16, this.sfxGain, pan, 0.5);
    this.playHarpPluck(freq * 1.5, now + 0.03, 0.26, 0.08, this.sfxGain, pan);
  }

  public playBuild(pan = 0): void {
    if (!this.ctx || !this.sfxGain || this.muted) return;
    const now = this.ctx.currentTime;
    this.playSubDrop(now, 105, 48, 0.16, 0.24, pan);
    // Warm major-9 harp strum
    [329.63, 440.0, 523.25, 659.25, 783.99].forEach((f, i) => {
      this.playHarpPluck(f, now + i * 0.04, 0.65, 0.12, this.sfxGain!, pan);
    });
  }

  public playHeroineMotif(
    heroineId: HeroineId | 'yeliuli',
    mode: 'fragment' | 'full' = 'full',
    pan = 0
  ): void {
    if (!this.ctx || !this.sfxGain || this.muted) return;
    const now = this.ctx.currentTime;
    const notes = HEROINE_MOTIFS[heroineId];
    if (mode === 'fragment') {
      const n = notes[Math.floor(Math.random() * 2)];
      this.playFeltNote(n, now, 0.72, 0.1, this.sfxGain, pan, 0.72);
      return;
    }
    const step = heroineId === 'feiyan' ? 0.095 : 0.125;
    notes.forEach((f, idx) => {
      this.playFeltNote(f, now + idx * step, 0.95, 0.13, this.sfxGain!, pan, 0.75);
      if (heroineId === 'feiyan' && (idx === 0 || idx === 2)) {
        this.playSubDrop(now + idx * step, 100, 50, 0.11, 0.14, pan);
      }
    });
  }

  /** Ultra-soft warm raindrop/felt-key dialogue voice tick (never buzzy or shrill!) */
  public playTypewriterTick(heroineId: HeroineId | 'yeliuli', jealous = false): void {
    if (!this.ctx || !this.sfxGain || this.muted) return;
    const now = this.ctx.currentTime;
    const base =
      heroineId === 'liyue' ? 587.33 : heroineId === 'feiyan' ? 466.16 : heroineId === 'xiyin' ? 698.46 : 369.99;
    this.playFeltNote(base * (jealous ? 0.94 : 1), now, 0.065, jealous ? 0.065 : 0.045, this.sfxGain, 0, 0.2);
  }

  public playAffectionUp(heroineId: HeroineId): void {
    this.playHeroineMotif(heroineId, 'full', 0);
  }

  public playBondUltimate(): void {
    if (!this.ctx || !this.sfxGain || this.muted) return;
    const now = this.ctx.currentTime;
    this.triggerImpactFilterDip();
    this.playFilteredNoise(now, 0.34, 0.28, 500, 1.0, this.sfxGain, 0, 2200);
    this.playSubDrop(now + 0.28, 140, 32, 0.45, 0.46, 0);
    [261.63, 329.63, 392.0, 493.88, 587.33, 783.99].forEach((f, idx) => {
      this.playFeltNote(f, now + 0.28 + idx * 0.036, 1.65, 0.14, this.sfxGain!, (idx - 2.5) * 0.22, 0.85);
    });
  }

  public playVowTheme(): void {
    if (!this.ctx || !this.sfxGain || this.muted) return;
    const now = this.ctx.currentTime;
    const melody = [392.0, 493.88, 523.25, 659.25, 783.99, 659.25, 587.33, 783.99];
    melody.forEach((f, idx) => {
      this.playFeltNote(f, now + idx * 0.28, 1.6, 0.13, this.sfxGain!, (idx % 2 === 0 ? -0.25 : 0.25), 0.85);
      this.playHarpPluck(f * 0.5, now + idx * 0.28, 1.5, 0.08, this.sfxGain!, 0);
    });
  }

  public playFirework(pan = 0): void {
    if (!this.ctx || !this.sfxGain || this.muted) return;
    const now = this.ctx.currentTime;
    this.playSubDrop(now, 120, 38, 0.26, 0.3, pan);
    this.playFilteredNoise(now + 0.03, 0.52, 0.28, 1800, 0.9, this.sfxGain, pan, 480);
    [587.33, 783.99, 987.77, 1174.66].forEach((f, idx) => {
      this.playFeltNote(f, now + 0.05 + idx * 0.055, 0.85, 0.095, this.sfxGain!, pan, 0.8);
    });
  }
}

export const audioEngine = new StarlightAudioEngine();
