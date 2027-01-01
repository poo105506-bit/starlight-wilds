import { BiomeId, HeroineId, SpellElement } from './types';

export type MusicMood = 'glade' | 'romance' | 'night' | 'boss';

const SCALES: Record<MusicMood, number[]> = {
  glade: [261.63, 293.66, 329.63, 392.0, 440.0, 523.25, 587.33, 659.25, 783.99],
  romance: [220.0, 261.63, 293.66, 329.63, 349.23, 440.0, 523.25, 587.33, 659.25, 698.46],
  night: [220.0, 246.94, 261.63, 329.63, 392.0, 440.0, 493.88, 523.25, 659.25],
  boss: [146.83, 174.61, 196.0, 220.0, 261.63, 293.66, 349.23, 440.0, 523.25],
};

// Muse's exact 4-note heroine leitmotif architecture:
// Liyue: descending celesta like falling moonlight
// Feiyan: ascending syncopated leap (pluck + small taiko)
// Xiyin: palindromic symmetrical 4 notes (glass harp)
// Yeliuli: inverted motif with subtle eerie detune
const HEROINE_MOTIFS: Record<HeroineId | 'yeliuli', number[]> = {
  liyue: [987.77, 783.99, 659.25, 523.25],
  feiyan: [440.0, 587.33, 659.25, 880.0],
  xiyin: [587.33, 880.0, 880.0, 587.33],
  yeliuli: [518.0, 655.0, 777.0, 978.0],
};

class StarlightAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private impactFilter: BiquadFilterNode | null = null;
  private sfxGain: GainNode | null = null;
  private bgmGain: GainNode | null = null;
  private ambientGain: GainNode | null = null;
  private reverb: ConvolverNode | null = null;
  private reverbSend: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;

  private unlocked = false;
  private muted = false;
  private bgmVolume = 0.42;
  private sfxVolume = 0.74;
  private mood: MusicMood = 'glade';
  private biome: BiomeId = 'glade';
  private romanceDucked = false;
  private stepIndex = 0;
  private bgmInterval: number | null = null;
  private ambientInterval: number | null = null;
  private heartbeatInterval: number | null = null;
  private heartbeatBpm = 64;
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

      this.impactFilter = this.ctx.createBiquadFilter();
      this.impactFilter.type = 'lowpass';
      this.impactFilter.frequency.value = 18000;

      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.muted ? 0 : 0.92;
      this.impactFilter.connect(this.masterGain);
      this.masterGain.connect(this.ctx.destination);

      this.sfxGain = this.ctx.createGain();
      this.sfxGain.gain.value = this.sfxVolume;
      this.sfxGain.connect(this.masterGain);

      this.bgmGain = this.ctx.createGain();
      this.bgmGain.gain.value = this.bgmVolume;
      this.bgmGain.connect(this.impactFilter);

      this.ambientGain = this.ctx.createGain();
      this.ambientGain.gain.value = 0.24;
      this.ambientGain.connect(this.impactFilter);

      this.reverb = this.createImpulseReverb(this.ctx, 2.5, 2.7);
      this.reverbSend = this.ctx.createGain();
      this.reverbSend.gain.value = 0.36;
      this.reverbSend.connect(this.reverb);
      this.reverb.connect(this.impactFilter);

      this.noiseBuffer = this.createNoiseBuffer(this.ctx, 1.8);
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
      this.masterGain.gain.setTargetAtTime(mute ? 0 : 0.92, this.ctx.currentTime, 0.04);
    }
  }

  public setVolumes(bgm: number, sfx: number): void {
    this.bgmVolume = Math.max(0, Math.min(1, bgm));
    this.sfxVolume = Math.max(0, Math.min(1, sfx));
    if (this.bgmGain && this.ctx) {
      this.bgmGain.gain.setTargetAtTime(this.bgmVolume, this.ctx.currentTime, 0.05);
    }
    if (this.sfxGain && this.ctx) {
      this.sfxGain.gain.setTargetAtTime(this.sfxVolume, this.ctx.currentTime, 0.05);
    }
  }

  public setMood(mood: MusicMood): void {
    this.mood = mood;
  }

  public setBiome(biome: BiomeId): void {
    this.biome = biome;
  }

  /** Automatically ducks ambient bed by ~6dB during close-up romance dialogues */
  public setRomanceDucking(active: boolean): void {
    this.romanceDucked = active;
    if (this.ambientGain && this.ctx) {
      this.ambientGain.gain.setTargetAtTime(active ? 0.11 : 0.24, this.ctx.currentTime, 0.25);
    }
  }

  /** Muse's cinematic "ear-ring" dynamic low-pass dip on ultimates & heavy crits */
  public triggerImpactFilterDip(): void {
    if (!this.ctx || !this.impactFilter || this.muted) return;
    const now = this.ctx.currentTime;
    this.impactFilter.frequency.cancelScheduledValues(now);
    this.impactFilter.frequency.setValueAtTime(18000, now);
    this.impactFilter.frequency.exponentialRampToValueAtTime(420, now + 0.045);
    this.impactFilter.frequency.exponentialRampToValueAtTime(18000, now + 0.36);
  }

  /** Scarce 60->90bpm heartbeat ONLY during blush/confession/vow zoom-in */
  public startHeartbeat(bpm = 68): void {
    this.heartbeatBpm = Math.max(58, Math.min(96, bpm));
    if (this.heartbeatInterval !== null) return;
    const beat = () => {
      if (!this.ctx || !this.sfxGain || this.muted) return;
      const now = this.ctx.currentTime;
      this.playTone(96, 'sine', now, 0.11, 0.2, this.sfxGain, 260, 0.06, 54, 0);
      this.playTone(108, 'sine', now + 0.14, 0.13, 0.15, this.sfxGain, 260, 0.06, 52, 0);
    };
    beat();
    this.heartbeatInterval = window.setInterval(beat, Math.round(60000 / this.heartbeatBpm));
  }

  public stopHeartbeat(): void {
    if (this.heartbeatInterval !== null) {
      window.clearInterval(this.heartbeatInterval);
      this.heartbeatInterval = null;
    }
  }

  private createImpulseReverb(ctx: AudioContext, seconds: number, decay: number): ConvolverNode {
    const rate = ctx.sampleRate;
    const len = Math.floor(rate * seconds);
    const impulse = ctx.createBuffer(2, len, rate);
    for (let ch = 0; ch < 2; ch++) {
      const data = impulse.getChannelData(ch);
      for (let i = 0; i < len; i++) {
        const env = Math.pow(1 - i / len, decay);
        data[i] = (Math.random() * 2 - 1) * env * 0.62;
      }
    }
    const conv = ctx.createConvolver();
    conv.buffer = impulse;
    return conv;
  }

  private createNoiseBuffer(ctx: AudioContext, seconds: number): AudioBuffer {
    const len = Math.floor(ctx.sampleRate * seconds);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    return buf;
  }

  private startBgmLoop(): void {
    if (this.bgmInterval !== null) return;
    this.bgmInterval = window.setInterval(() => {
      if (!this.ctx || this.ctx.state !== 'running' || this.muted || this.bgmVolume <= 0.01) return;
      this.tickMusicStep();
    }, 340);
  }

  private startAmbientLoop(): void {
    if (this.ambientInterval !== null) return;
    this.ambientInterval = window.setInterval(() => {
      if (!this.ctx || !this.ambientGain || this.ctx.state !== 'running' || this.muted) return;
      const now = this.ctx.currentTime;
      const pan = Math.random() * 1.4 - 0.7;

      if (this.biome === 'sakura') {
        // Soft water ripple + occasional wind-chime / bamboo shishi-odoshi knock
        if (Math.random() < 0.35) {
          this.playTone(1318.5, 'sine', now, 0.9, 0.04, this.ambientGain, 4500, 0.75, undefined, pan);
        } else if (Math.random() < 0.2) {
          this.playTone(210, 'triangle', now, 0.08, 0.05, this.ambientGain, 700, 0.35, 140, pan);
        }
      } else if (this.biome === 'crystal') {
        // Resonant cave crystal droplet
        if (Math.random() < 0.38) {
          const dropFreq = 880 + Math.random() * 620;
          this.playTone(dropFreq, 'sine', now, 0.55, 0.045, this.ambientGain, 5200, 0.85, dropFreq * 1.12, pan);
        }
      } else if (this.biome === 'ember') {
        // Low canyon wind hum
        if (Math.random() < 0.45) {
          this.playNoise(now, 0.85, 0.04, 340, 2.2, this.ambientGain, pan);
        }
      } else {
        // Glade campfire soft crackle + gentle firefly shimmer
        if (Math.random() < 0.42) {
          this.playNoise(now, 0.045, 0.04, 2400 + Math.random() * 1400, 3.0, this.ambientGain, pan);
        }
      }
    }, 1150);
  }

  private tickMusicStep(): void {
    if (!this.ctx || !this.bgmGain || !this.reverbSend) return;
    const now = this.ctx.currentTime;
    const scale = SCALES[this.mood];
    const step = this.stepIndex++;

    if (this.mood === 'boss') {
      const bassNote = scale[step % 4 === 0 ? 0 : step % 4 === 2 ? 1 : 0] * 0.5;
      this.playTone(bassNote, 'sawtooth', now, 0.24, 0.14, this.bgmGain, 520, 0.15, undefined, 0);
      if (step % 2 === 0) {
        const arp = scale[3 + ((step * 3) % (scale.length - 3))];
        this.playTone(arp, 'triangle', now, 0.22, 0.095, this.bgmGain, 2000, 0.35, undefined, (step % 3 - 1) * 0.35);
      }
      if (step % 4 === 0) this.playKick(now, 0.18, 0);
      return;
    }

    if (step % 8 === 0) {
      const rootIdx = this.mood === 'romance' ? [0, 3, 2, 4][(step / 8) % 4] : [0, 3, 4, 2][(step / 8) % 4];
      const root = scale[rootIdx] * 0.5;
      this.playPad(root, now, 2.9, 0.08);
      this.playPad(root * 1.5, now, 2.9, 0.055);
      this.playPad(root * (this.mood === 'night' ? 1.8 : 2.25), now + 0.08, 2.7, 0.042);
    }

    const pattern =
      this.mood === 'romance'
        ? [0, 2, 4, 6, 5, 7, 4, 8, 3, 5, 7, 9, 6, 4, 5, 2]
        : this.mood === 'night'
          ? [0, -1, 4, 6, -1, 7, 5, -1, 2, -1, 6, 8, 4, -1, 3, -1]
          : [0, 2, 4, -1, 5, 4, 7, -1, 6, 4, 3, 5, 8, -1, 5, 2];

    const idx = pattern[step % pattern.length];
    if (idx >= 0) {
      const freq = scale[idx % scale.length];
      const wave: OscillatorType = this.mood === 'romance' ? 'sine' : 'triangle';
      const dur = this.mood === 'romance' ? 1.15 : 0.72;
      this.playTone(freq, wave, now, dur, this.romanceDucked ? 0.075 : 0.088, this.bgmGain, 2600, 0.55, undefined, ((step % 5) - 2) * 0.14);
      if (step % 4 === 0) {
        this.playTone(freq * 2, 'sine', now + 0.02, dur * 0.78, 0.028, this.bgmGain, 4200, 0.72, undefined, 0);
      }
    }
  }

  private playPad(freq: number, start: number, duration: number, volume: number): void {
    if (!this.ctx || !this.bgmGain || !this.reverbSend) return;
    const osc = this.ctx.createOscillator();
    const filter = this.ctx.createBiquadFilter();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, start);
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(840, start);
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.linearRampToValueAtTime(volume, start + 0.72);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.bgmGain);
    gain.connect(this.reverbSend);
    osc.start(start);
    osc.stop(start + duration + 0.05);
  }

  private connectPanned(node: AudioNode, dest: AudioNode, pan: number, reverbAmt: number): void {
    if (!this.ctx || !this.reverbSend) return;
    let out: AudioNode = node;
    if (typeof this.ctx.createStereoPanner === 'function') {
      const panner = this.ctx.createStereoPanner();
      panner.pan.value = Math.max(-0.95, Math.min(0.95, pan));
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

  private playTone(
    freq: number,
    type: OscillatorType,
    start: number,
    duration: number,
    volume: number,
    dest: AudioNode,
    cutoff = 3000,
    reverbAmt = 0.25,
    freqEnd?: number,
    pan = 0
  ): void {
    if (!this.ctx) return;
    const osc = this.ctx.createOscillator();
    const filter = this.ctx.createBiquadFilter();
    const gain = this.ctx.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(freq, start);
    if (freqEnd !== undefined) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(25, freqEnd), start + duration);
    }
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(cutoff, start);
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.linearRampToValueAtTime(volume, start + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);

    osc.connect(filter);
    filter.connect(gain);
    this.connectPanned(gain, dest, pan, reverbAmt);

    osc.start(start);
    osc.stop(start + duration + 0.04);
  }

  private playNoise(
    start: number,
    duration: number,
    volume: number,
    bandFreq: number,
    q = 1.2,
    dest?: AudioNode,
    pan = 0
  ): void {
    if (!this.ctx || !this.sfxGain || !this.noiseBuffer) return;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(bandFreq, start);
    filter.Q.value = q;

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.linearRampToValueAtTime(volume, start + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);

    src.connect(filter);
    filter.connect(gain);
    this.connectPanned(gain, dest || this.sfxGain, pan, 0.16);

    src.start(start);
    src.stop(start + duration + 0.03);
  }

  private playKick(start: number, volume = 0.28, pan = 0): void {
    if (!this.ctx || !this.sfxGain) return;
    this.playTone(124, 'sine', start, 0.19, volume, this.sfxGain, 380, 0.05, 38, pan);
  }

  public playSpellCast(element: SpellElement, pan = 0): void {
    if (!this.ctx || !this.sfxGain || this.muted) return;
    const now = this.ctx.currentTime;
    switch (element) {
      case 'fire':
        this.playNoise(now, 0.24, 0.3, 700, 0.9, this.sfxGain, pan);
        this.playTone(260, 'sawtooth', now, 0.22, 0.15, this.sfxGain, 1100, 0.22, 82, pan);
        this.playKick(now, 0.22, pan);
        break;
      case 'ice':
        this.playTone(1046, 'sine', now, 0.26, 0.15, this.sfxGain, 5200, 0.45, 1568, pan);
        this.playTone(1568, 'triangle', now + 0.03, 0.22, 0.11, this.sfxGain, 6000, 0.55, 2093, pan);
        this.playNoise(now, 0.11, 0.16, 4400, 2.5, this.sfxGain, pan);
        break;
      case 'lightning':
        this.playNoise(now, 0.14, 0.26, 2900, 1.8, this.sfxGain, pan);
        this.playTone(880, 'sawtooth', now, 0.14, 0.15, this.sfxGain, 3600, 0.3, 180, pan);
        break;
      case 'arcane':
        this.playTone(587.33, 'sine', now, 0.32, 0.14, this.sfxGain, 3200, 0.55, 880, pan);
        this.playTone(880, 'triangle', now + 0.04, 0.26, 0.1, this.sfxGain, 4400, 0.65, 1174, pan);
        break;
      case 'gravity':
        // Reverse-suction feel
        this.playTone(72, 'sine', now, 0.38, 0.22, this.sfxGain, 650, 0.5, 240, pan);
        this.playNoise(now, 0.26, 0.14, 460, 2.4, this.sfxGain, pan);
        break;
    }
  }

  /** Three-layer combat hit impact: Sub thump (120->40Hz) + Elemental texture + Reverb tail */
  public playLayeredHit(element: SpellElement, critical: boolean, pan = 0): void {
    if (!this.ctx || !this.sfxGain || this.muted) return;
    const now = this.ctx.currentTime;
    this.playTone(125, 'sine', now, 0.16, critical ? 0.34 : 0.22, this.sfxGain, 420, 0.08, 40, pan);

    if (element === 'fire') {
      this.playNoise(now, 0.16, 0.26, 900, 1.0, this.sfxGain, pan);
    } else if (element === 'ice') {
      this.playTone(1760, 'triangle', now, 0.16, 0.14, this.sfxGain, 6200, 0.55, 2480, pan);
    } else if (element === 'lightning') {
      this.playTone(620, 'sawtooth', now, 0.12, 0.16, this.sfxGain, 3800, 0.35, 180, pan);
    } else if (element === 'arcane') {
      this.playTone(987.77, 'sine', now, 0.24, 0.14, this.sfxGain, 4800, 0.65, 1318.5, pan);
    } else {
      this.playTone(90, 'triangle', now, 0.22, 0.2, this.sfxGain, 900, 0.5, 260, pan);
    }

    if (critical) {
      this.triggerImpactFilterDip();
    }
  }

  public playReaction(pan = 0): void {
    if (!this.ctx || !this.sfxGain || this.muted) return;
    const now = this.ctx.currentTime;
    this.triggerImpactFilterDip();
    this.playKick(now, 0.38, pan);
    this.playNoise(now, 0.32, 0.28, 1350, 0.9, this.sfxGain, pan);
    [523.25, 659.25, 783.99, 1046.5].forEach((f, idx) => {
      this.playTone(f, 'triangle', now + idx * 0.025, 0.44, 0.12, this.sfxGain!, 4800, 0.65, undefined, pan);
    });
  }

  public playSteamHiss(pan = 0): void {
    if (!this.ctx || !this.sfxGain || this.muted) return;
    this.playNoise(this.ctx.currentTime, 0.45, 0.2, 3200, 1.4, this.sfxGain, pan);
  }

  public playDash(): void {
    if (!this.ctx || !this.sfxGain || this.muted) return;
    const now = this.ctx.currentTime;
    this.playNoise(now, 0.17, 0.2, 1600, 1.3, this.sfxGain, 0);
    this.playTone(440, 'sine', now, 0.15, 0.1, this.sfxGain, 2400, 0.3, 880, 0);
  }

  public playHarvest(pan = 0): void {
    if (!this.ctx || !this.sfxGain || this.muted) return;
    const now = this.ctx.currentTime;
    if (now - this.lastHarvestAt < 1.8) {
      this.harvestCombo = Math.min(7, this.harvestCombo + 1);
    } else {
      this.harvestCombo = 0;
    }
    this.lastHarvestAt = now;
    const notes = [523.25, 587.33, 659.25, 783.99, 880.0, 1046.5, 1174.66, 1318.51];
    const freq = notes[this.harvestCombo];
    this.playTone(freq, 'triangle', now, 0.22, 0.16, this.sfxGain, 4500, 0.45, undefined, pan);
    this.playTone(freq * 1.5, 'sine', now + 0.03, 0.18, 0.09, this.sfxGain, 5200, 0.55, undefined, pan);
  }

  public playBuild(pan = 0): void {
    if (!this.ctx || !this.sfxGain || this.muted) return;
    const now = this.ctx.currentTime;
    this.playKick(now, 0.22, pan);
    [392.0, 523.25, 659.25, 783.99].forEach((f, i) => {
      this.playTone(f, 'triangle', now + i * 0.045, 0.36, 0.13, this.sfxGain!, 4200, 0.52, undefined, pan);
    });
  }

  /** Muse's fragmented vs full heroine 4-note leitmotif */
  public playHeroineMotif(
    heroineId: HeroineId | 'yeliuli',
    mode: 'fragment' | 'full' = 'full',
    pan = 0
  ): void {
    if (!this.ctx || !this.sfxGain || this.muted) return;
    const now = this.ctx.currentTime;
    const notes = HEROINE_MOTIFS[heroineId];
    const wave: OscillatorType =
      heroineId === 'feiyan' ? 'triangle' : heroineId === 'yeliuli' ? 'sawtooth' : 'sine';

    if (mode === 'fragment') {
      const n = notes[Math.floor(Math.random() * 2)];
      this.playTone(n, wave, now, 0.55, 0.1, this.sfxGain, 4200, 0.7, undefined, pan);
      return;
    }

    const step = heroineId === 'feiyan' ? 0.068 : 0.09;
    notes.forEach((f, idx) => {
      this.playTone(f, wave, now + idx * step, 0.65, 0.13, this.sfxGain!, 4800, 0.72, undefined, pan);
      if (heroineId === 'feiyan' && (idx === 0 || idx === 2)) {
        this.playKick(now + idx * step, 0.14, pan);
      }
    });
  }

  /** Distinct typewriter voice chime per heroine (faster & punchier when jealous!) */
  public playTypewriterTick(heroineId: HeroineId | 'yeliuli', jealous = false): void {
    if (!this.ctx || !this.sfxGain || this.muted) return;
    const now = this.ctx.currentTime;
    if (heroineId === 'liyue') {
      this.playTone(jealous ? 740 : 880, 'sine', now, 0.045, jealous ? 0.07 : 0.045, this.sfxGain, 3200, 0.25);
    } else if (heroineId === 'feiyan') {
      this.playTone(jealous ? 620 : 540, 'triangle', now, 0.04, jealous ? 0.085 : 0.055, this.sfxGain, 2600, 0.12);
    } else if (heroineId === 'xiyin') {
      this.playTone(jealous ? 1120 : 1240, 'square', now, 0.032, 0.035, this.sfxGain, 3800, 0.18);
    } else {
      this.playTone(390, 'sawtooth', now, 0.05, 0.045, this.sfxGain, 1200, 0.3);
    }
  }

  public playAffectionUp(heroineId: HeroineId): void {
    if (!this.ctx || !this.sfxGain || this.muted) return;
    this.playHeroineMotif(heroineId, 'full', 0);
  }

  public playBondUltimate(): void {
    if (!this.ctx || !this.sfxGain || this.muted) return;
    const now = this.ctx.currentTime;
    this.triggerImpactFilterDip();
    this.playTone(220, 'sawtooth', now, 0.34, 0.17, this.sfxGain, 2200, 0.4, 880, 0);
    this.playNoise(now, 0.34, 0.2, 1600, 0.9, this.sfxGain, 0);
    this.playKick(now + 0.32, 0.44, 0);
    [261.63, 329.63, 392.0, 523.25, 659.25, 783.99, 1046.5].forEach((f, idx) => {
      this.playTone(f, 'triangle', now + 0.32 + idx * 0.03, 1.4, 0.13, this.sfxGain!, 5200, 0.82, undefined, (idx - 3) * 0.22);
    });
  }

  public playVowTheme(): void {
    if (!this.ctx || !this.sfxGain || this.muted) return;
    const now = this.ctx.currentTime;
    // Complete unified Starlight Wilds vow theme chord progression
    const melody = [523.25, 659.25, 783.99, 987.77, 1046.5, 987.77, 783.99, 1318.51];
    melody.forEach((f, idx) => {
      this.playTone(f, 'sine', now + idx * 0.22, 1.3, 0.12, this.sfxGain!, 5400, 0.85, undefined, (idx % 2 === 0 ? -0.25 : 0.25));
      this.playTone(f * 0.5, 'triangle', now + idx * 0.22, 1.4, 0.07, this.sfxGain!, 1800, 0.7, undefined, 0);
    });
  }

  public playFirework(pan = 0): void {
    if (!this.ctx || !this.sfxGain || this.muted) return;
    const now = this.ctx.currentTime;
    this.playKick(now, 0.24, pan);
    this.playNoise(now, 0.44, 0.24, 2200, 1.1, this.sfxGain, pan);
    [783.99, 987.77, 1174.66, 1567.98].forEach((f, idx) => {
      this.playTone(f, 'sine', now + 0.04 + idx * 0.05, 0.72, 0.095, this.sfxGain!, 6000, 0.75, undefined, pan);
    });
  }
}

export const audioEngine = new StarlightAudioEngine();
