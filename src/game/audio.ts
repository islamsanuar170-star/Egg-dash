// Procedural Web Audio API synthesizer — zero external audio files.
// Includes voice throttling, 3D distance attenuation, distinct zone music,
// chase tempo shift, separate mute controls, and background tab pausing.

export type SurfaceSound = 'grass' | 'water' | 'sand' | 'snow' | 'stone' | 'lava' | 'magic';

const ZONE_PATTERNS: Record<number, { scale: number[]; notes: number[]; wave: OscillatorType; tempoMs: number }> = {
  0: { scale: [1, 1.122, 1.26, 1.498, 1.682, 2], notes: [0, 2, 3, 2, 4, 3, 2, 1], wave: 'triangle', tempoMs: 360 },
  1: { scale: [1, 1.122, 1.26, 1.498, 1.682, 2], notes: [0, 2, 4, 2, 5, 4, 3, 2], wave: 'triangle', tempoMs: 340 },
  2: { scale: [1, 1.189, 1.335, 1.498, 1.782, 2], notes: [0, 3, 2, 4, 5, 4, 3, 1], wave: 'sine', tempoMs: 380 },
  3: { scale: [1, 1.059, 1.26, 1.335, 1.498, 1.682], notes: [0, 1, 2, 3, 2, 1, 4, 2], wave: 'sawtooth', tempoMs: 330 },
  4: { scale: [1, 1.122, 1.189, 1.498, 1.587, 2], notes: [0, 0, 2, 3, 4, 3, 2, 1], wave: 'triangle', tempoMs: 310 },
  5: { scale: [1, 1.122, 1.26, 1.498, 1.888, 2], notes: [5, 4, 3, 2, 3, 4, 5, 3], wave: 'sine', tempoMs: 420 },
  6: { scale: [1, 1.059, 1.189, 1.335, 1.498, 1.782], notes: [0, 0, 3, 2, 1, 0, 4, 3], wave: 'sawtooth', tempoMs: 280 },
  7: { scale: [1, 1.189, 1.335, 1.498, 1.682, 2], notes: [0, 2, 1, 3, 2, 4, 3, 5], wave: 'sine', tempoMs: 400 },
  8: { scale: [1, 1.122, 1.26, 1.414, 1.498, 2], notes: [0, 2, 0, 4, 3, 2, 1, 0], wave: 'square', tempoMs: 300 },
  9: { scale: [1, 1.189, 1.335, 1.498, 1.782, 2], notes: [0, 4, 2, 5, 3, 4, 1, 2], wave: 'sawtooth', tempoMs: 260 },
  10: { scale: [1, 1.26, 1.498, 1.782, 2, 2.245], notes: [0, 2, 4, 5, 4, 2, 3, 1], wave: 'sine', tempoMs: 350 },
  11: { scale: [1, 1.122, 1.26, 1.498, 1.682, 2], notes: [4, 2, 3, 5, 4, 3, 2, 0], wave: 'triangle', tempoMs: 390 },
  12: { scale: [1, 1.122, 1.26, 1.498, 1.682, 2], notes: [0, 4, 3, 5, 4, 2, 4, 0], wave: 'triangle', tempoMs: 340 },
  13: { scale: [1, 1.122, 1.189, 1.498, 1.587, 1.888], notes: [0, 3, 2, 5, 4, 3, 1, 2], wave: 'sine', tempoMs: 370 },
  14: { scale: [1, 1.26, 1.414, 1.682, 2, 2.378], notes: [0, 3, 1, 4, 2, 5, 3, 1], wave: 'sawtooth', tempoMs: 320 },
};

export class SoundEngine {
  private ctx: AudioContext | null = null;
  private musicTimer: number | null = null;
  private stepIdx = 0;
  public musicVolume = 0.35;
  public sfxVolume = 0.6;
  public musicMuted = false;
  public sfxMuted = false;
  private baseHz = 261.63;
  private zoneId = 0;
  private isChased = false;
  private unlocked = false;
  private hidden = false;
  private lastPlayed = new Map<string, number>();

  constructor() {
    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', this.handleVisibility);
    }
  }

  private handleVisibility = (): void => {
    this.hidden = document.hidden;
    if (!this.ctx) return;
    if (this.hidden) {
      if (this.ctx.state === 'running') {
        void this.ctx.suspend().catch(() => {});
      }
    } else if (this.unlocked && this.ctx.state === 'suspended') {
      void this.ctx.resume().catch(() => {});
    }
  };

  public unlock(): void {
    if (this.unlocked) {
      if (this.ctx && this.ctx.state === 'suspended' && !this.hidden) {
        void this.ctx.resume().catch(() => {});
      }
      return;
    }
    try {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      this.ctx = new AudioCtx();
      this.unlocked = true;
      this.startMusicLoop();
    } catch {
      this.ctx = null;
    }
  }

  public setVolumes(music: number, sfx: number, musicMuted = false, sfxMuted = false): void {
    this.musicVolume = Math.max(0, Math.min(1, music));
    this.sfxVolume = Math.max(0, Math.min(1, sfx));
    this.musicMuted = musicMuted;
    this.sfxMuted = sfxMuted;
  }

  public setZoneMusic(baseHz: number, chased: boolean, zoneId = 0): void {
    const changed = this.isChased !== chased || this.zoneId !== zoneId;
    this.baseHz = baseHz;
    this.zoneId = zoneId;
    this.isChased = chased;
    if (changed && this.unlocked) {
      this.restartMusicLoop();
    }
  }

  private canPlay(key: string, minGapMs: number): boolean {
    if (!this.ctx || this.ctx.state !== 'running' || this.hidden || this.sfxMuted || this.sfxVolume <= 0.01) {
      return false;
    }
    const now = performance.now();
    const prev = this.lastPlayed.get(key) ?? 0;
    if (now - prev < minGapMs) return false;
    this.lastPlayed.set(key, now);
    return true;
  }

  public distanceGain(distance: number, maxDistance = 38): number {
    if (distance <= 3) return 1;
    if (distance >= maxDistance) return 0.06;
    const t = 1 - (distance - 3) / (maxDistance - 3);
    return Math.max(0.06, t * t);
  }

  private restartMusicLoop(): void {
    if (this.musicTimer !== null) {
      window.clearInterval(this.musicTimer);
      this.musicTimer = null;
    }
    this.startMusicLoop();
  }

  private startMusicLoop(): void {
    if (!this.ctx) return;
    const preset = ZONE_PATTERNS[this.zoneId] ?? ZONE_PATTERNS[0];
    const tempoMs = this.isChased ? Math.max(150, Math.round(preset.tempoMs * 0.52)) : preset.tempoMs;
    const pattern = this.isChased ? [0, 3, 2, 4, 0, 3, 5, 4] : preset.notes;

    this.musicTimer = window.setInterval(() => {
      if (!this.ctx || this.ctx.state !== 'running' || this.hidden || this.musicMuted || this.musicVolume <= 0.01) {
        return;
      }
      const now = this.ctx.currentTime;
      const note = preset.scale[pattern[this.stepIdx % pattern.length]];
      this.stepIdx++;

      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = this.isChased ? 'sawtooth' : preset.wave;
      osc.frequency.setValueAtTime(Math.max(40, (this.baseHz || 261.63) * note), now);

      const vol = this.musicVolume * (this.isChased ? 0.036 : 0.046);
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.exponentialRampToValueAtTime(vol, now + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + (this.isChased ? 0.13 : 0.24));

      const filter = this.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = this.isChased ? 1650 : 1150;

      osc.connect(filter);
      filter.connect(gain);
      gain.connect(this.ctx.destination);
      osc.onended = () => {
        osc.disconnect();
        filter.disconnect();
        gain.disconnect();
      };
      osc.start(now);
      osc.stop(now + 0.28);
    }, tempoMs);
  }

  private tone(
    freq: number,
    endFreq: number,
    duration: number,
    type: OscillatorType = 'sine',
    volumeScale = 0.2,
    delay = 0,
    distGain = 1
  ): void {
    if (!this.ctx || this.ctx.state !== 'running' || this.hidden || this.sfxMuted || this.sfxVolume <= 0.01) return;
    const now = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (endFreq !== freq) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq), now + duration);
    }
    const safeDur = Math.max(0.02, duration);
    const attack = Math.min(0.012, safeDur * 0.4);
    const peak = Math.max(0.0008, this.sfxVolume * volumeScale * distGain);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(peak, now + attack);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + safeDur);
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.onended = () => {
      osc.disconnect();
      gain.disconnect();
    };
    osc.start(now);
    osc.stop(now + safeDur + 0.02);
  }

  public playFootstep(surface: SurfaceSound = 'grass'): void {
    if (!this.canPlay('footstep', 230)) return;
    if (surface === 'water') {
      this.tone(320, 160, 0.09, 'sine', 0.075);
    } else if (surface === 'sand') {
      this.tone(180, 110, 0.07, 'triangle', 0.06);
    } else if (surface === 'snow') {
      this.tone(520, 320, 0.07, 'triangle', 0.055);
    } else if (surface === 'stone') {
      this.tone(290, 140, 0.06, 'square', 0.045);
    } else if (surface === 'lava') {
      this.tone(140, 95, 0.09, 'sawtooth', 0.06);
    } else if (surface === 'magic') {
      this.tone(600, 740, 0.08, 'sine', 0.05);
    } else {
      this.tone(155, 95, 0.065, 'triangle', 0.055);
    }
  }

  public playJump(): void {
    if (!this.canPlay('jump', 160)) return;
    this.tone(240, 540, 0.14, 'triangle', 0.16);
  }

  public playPickup(): void {
    if (!this.canPlay('pickup', 140)) return;
    this.tone(420, 760, 0.11, 'sine', 0.18);
    this.tone(660, 920, 0.1, 'triangle', 0.14, 0.05);
  }

  public playDrop(): void {
    if (!this.canPlay('drop', 180)) return;
    this.tone(380, 170, 0.14, 'triangle', 0.16);
  }

  public playPlace(): void {
    if (!this.canPlay('place', 160)) return;
    this.tone(520, 390, 0.11, 'triangle', 0.15);
    this.tone(650, 780, 0.13, 'sine', 0.13, 0.06);
  }

  public playAlert(distance = 0): void {
    if (!this.canPlay('alert', 450)) return;
    const dg = this.distanceGain(distance);
    this.tone(580, 920, 0.12, 'sawtooth', 0.14, 0, dg);
    this.tone(860, 460, 0.18, 'sawtooth', 0.13, 0.11, dg);
  }

  public playRoar(distance = 0, archetype = 'default'): void {
    if (!this.canPlay('roar', 1100)) return;
    const dg = this.distanceGain(distance, 46);
    if (archetype === 'hen') {
      this.tone(720, 1180, 0.09, 'sawtooth', 0.14, 0, dg);
      this.tone(1060, 620, 0.11, 'sawtooth', 0.14, 0.08, dg);
      this.tone(680, 1290, 0.12, 'square', 0.09, 0.18, dg);
      this.tone(1120, 460, 0.16, 'sawtooth', 0.12, 0.28, dg);
    } else if (archetype === 'swan') {
      this.tone(540, 620, 0.16, 'sawtooth', 0.14, 0, dg);
      this.tone(620, 410, 0.22, 'sawtooth', 0.13, 0.14, dg);
    } else if (archetype === 'scorpion' || archetype === 'crab') {
      this.tone(420, 180, 0.08, 'square', 0.12, 0, dg);
      this.tone(360, 140, 0.08, 'square', 0.12, 0.09, dg);
      this.tone(300, 120, 0.12, 'sawtooth', 0.14, 0.18, dg);
    } else if (archetype === 'tiger') {
      this.tone(190, 75, 0.34, 'sawtooth', 0.19, 0, dg);
      this.tone(250, 95, 0.28, 'triangle', 0.13, 0.06, dg);
    } else if (archetype === 'yeti' || archetype === 'titan') {
      this.tone(110, 48, 0.48, 'sawtooth', 0.2, 0, dg);
      this.tone(82, 36, 0.5, 'square', 0.12, 0.05, dg);
    } else if (archetype === 'hound') {
      this.tone(240, 380, 0.1, 'sawtooth', 0.16, 0, dg);
      this.tone(360, 110, 0.22, 'sawtooth', 0.16, 0.1, dg);
    } else if (archetype === 'trex') {
      this.tone(160, 52, 0.46, 'sawtooth', 0.22, 0, dg);
      this.tone(220, 70, 0.38, 'square', 0.12, 0.06, dg);
    } else if (archetype === 'bird') {
      this.tone(1180, 620, 0.26, 'sawtooth', 0.14, 0, dg);
      this.tone(980, 1420, 0.14, 'triangle', 0.12, 0.16, dg);
    } else if (archetype === 'drone') {
      this.tone(880, 220, 0.14, 'square', 0.12, 0, dg);
      this.tone(1240, 480, 0.18, 'sawtooth', 0.1, 0.12, dg);
    } else if (archetype === 'fox') {
      this.tone(680, 980, 0.12, 'triangle', 0.14, 0, dg);
      this.tone(920, 520, 0.18, 'sine', 0.14, 0.1, dg);
    } else if (archetype === 'dragon') {
      this.tone(150, 64, 0.44, 'sawtooth', 0.2, 0, dg);
      this.tone(310, 120, 0.36, 'sawtooth', 0.14, 0.08, dg);
    } else {
      this.tone(175, 72, 0.34, 'sawtooth', 0.18, 0, dg);
      this.tone(125, 58, 0.38, 'square', 0.1, 0.04, dg);
    }
  }

  public playHit(): void {
    if (!this.canPlay('hit', 250)) return;
    this.tone(185, 52, 0.24, 'square', 0.22);
    this.tone(120, 40, 0.28, 'sawtooth', 0.17, 0.04);
  }

  public playEggCrack(distance = 0): void {
    if (!this.canPlay('crack', 320)) return;
    const dg = this.distanceGain(distance, 24);
    this.tone(920, 440, 0.06, 'square', 0.09, 0, dg);
    this.tone(720, 320, 0.07, 'square', 0.07, 0.07, dg);
  }

  public playCoin(): void {
    if (!this.canPlay('coin', 110)) return;
    this.tone(880, 1180, 0.08, 'sine', 0.13);
    this.tone(1320, 1560, 0.1, 'sine', 0.11, 0.05);
  }

  public playStep(): void {
    if (!this.canPlay('tm_step', 250)) return;
    this.tone(240, 340, 0.07, 'triangle', 0.085);
  }

  public playPurchase(): void {
    if (!this.canPlay('buy', 150)) return;
    this.tone(523, 523, 0.08, 'triangle', 0.17);
    this.tone(659, 659, 0.08, 'triangle', 0.17, 0.07);
    this.tone(784, 1046, 0.18, 'sine', 0.19, 0.14);
  }

  public playNotEnough(): void {
    if (!this.canPlay('nope', 220)) return;
    this.tone(240, 190, 0.11, 'square', 0.12);
    this.tone(180, 130, 0.14, 'square', 0.12, 0.1);
  }

  public playButton(): void {
    if (!this.canPlay('btn', 70)) return;
    this.tone(540, 680, 0.05, 'triangle', 0.09);
  }

  public playRebirth(): void {
    if (!this.canPlay('rebirth', 600)) return;
    const notes = [392, 523, 659, 784, 1046];
    notes.forEach((f, idx) => {
      this.tone(f, f * 1.02, 0.22, 'triangle', 0.18, idx * 0.09);
    });
  }

  public playHatch(rarityTier: number): void {
    if (!this.canPlay('hatch', 300)) return;
    const base = 440 + rarityTier * 55;
    this.tone(base, base * 1.25, 0.12, 'triangle', 0.19);
    this.tone(base * 1.25, base * 1.5, 0.14, 'triangle', 0.19, 0.1);
    this.tone(base * 1.5, base * 2, 0.3, 'sine', 0.22, 0.2);
  }

  public playGear(): void {
    if (!this.canPlay('gear', 180)) return;
    this.tone(360, 960, 0.16, 'square', 0.11);
  }

  public playThunder(): void {
    if (!this.canPlay('thunder', 2200)) return;
    this.tone(95, 42, 0.65, 'sawtooth', 0.16);
    this.tone(130, 48, 0.72, 'square', 0.08, 0.08);
  }

  public playCrystal(): void {
    if (!this.canPlay('crystal', 160)) return;
    this.tone(1046, 1568, 0.14, 'sine', 0.15);
    this.tone(1318, 1760, 0.16, 'triangle', 0.12, 0.06);
  }

  public playBossHit(): void {
    if (!this.canPlay('bosshit', 140)) return;
    this.tone(220, 88, 0.12, 'square', 0.16);
  }

  public playFish(): void {
    if (!this.canPlay('fish', 280)) return;
    this.tone(480, 920, 0.16, 'sine', 0.15);
  }

  public dispose(): void {
    if (typeof document !== 'undefined') {
      document.removeEventListener('visibilitychange', this.handleVisibility);
    }
    if (this.musicTimer !== null) {
      window.clearInterval(this.musicTimer);
      this.musicTimer = null;
    }
    if (this.ctx) {
      void this.ctx.close().catch(() => {});
      this.ctx = null;
    }
    this.lastPlayed.clear();
    this.unlocked = false;
  }
}
