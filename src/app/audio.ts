export interface AudioSettings {
  muted: boolean;
  music: boolean;
}

export class Soundscape {
  private context: AudioContext | null = null;
  private master: GainNode | null = null;
  private musicNodes: OscillatorNode[] = [];
  private settings: AudioSettings = { muted: false, music: false };

  configure(settings: AudioSettings): void {
    this.settings = settings;
    if (this.master && this.context) {
      this.master.gain.setTargetAtTime(settings.muted ? 0 : 0.2, this.context.currentTime, 0.12);
    }
    if (settings.music) this.startMusic();
    else this.stopMusic();
  }

  unlock(): void {
    if (!this.context) {
      this.context = new AudioContext();
      this.master = this.context.createGain();
      this.master.gain.value = this.settings.muted ? 0 : 0.2;
      this.master.connect(this.context.destination);
    }
    if (this.context.state === 'suspended') void this.context.resume();
    if (this.settings.music) this.startMusic();
  }

  private tone(freqStart: number, freqEnd: number, duration: number, type: OscillatorType = 'sine', volume = 0.18, delay = 0): void {
    if (!this.context || !this.master || this.settings.muted) return;
    const osc = this.context.createOscillator();
    const gain = this.context.createGain();
    const now = this.context.currentTime + delay;
    osc.type = type;
    osc.frequency.setValueAtTime(freqStart, now);
    osc.frequency.exponentialRampToValueAtTime(Math.max(40, freqEnd), now + duration);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(volume, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(gain);
    gain.connect(this.master);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  pop(): void {
    this.tone(760, 240, 0.2, 'sine', 0.22);
  }

  curePop(): void {
    this.tone(540, 920, 0.18, 'triangle', 0.18);
  }

  evolve(): void {
    this.tone(330, 495, 0.14, 'sine', 0.16, 0);
    this.tone(495, 660, 0.18, 'sine', 0.16, 0.08);
  }

  devolve(): void {
    this.tone(520, 260, 0.18, 'triangle', 0.14);
  }

  alert(): void {
    this.tone(440, 415, 0.18, 'triangle', 0.15, 0);
    this.tone(440, 415, 0.22, 'triangle', 0.15, 0.16);
  }

  victory(): void {
    this.tone(293.66, 293.66, 0.35, 'sine', 0.16, 0);
    this.tone(369.99, 369.99, 0.4, 'sine', 0.16, 0.12);
    this.tone(440, 440, 0.55, 'sine', 0.18, 0.24);
  }

  defeat(): void {
    this.tone(329.63, 220, 0.4, 'triangle', 0.16, 0);
    this.tone(246.94, 146.83, 0.55, 'triangle', 0.16, 0.18);
  }

  private startMusic(): void {
    if (!this.context || !this.master || this.musicNodes.length > 0) return;
    const now = this.context.currentTime;
    for (const [frequency, volume] of [
      [55, 0.032],
      [82.41, 0.02],
      [110, 0.012],
    ] as const) {
      const oscillator = this.context.createOscillator();
      const gain = this.context.createGain();
      oscillator.type = 'sine';
      oscillator.frequency.value = frequency;
      gain.gain.value = volume;
      oscillator.connect(gain);
      gain.connect(this.master);
      oscillator.start(now);
      this.musicNodes.push(oscillator);
    }
  }

  private stopMusic(): void {
    for (const oscillator of this.musicNodes) {
      try {
        oscillator.stop();
      } catch {
        /* Oscillator already ended. */
      }
    }
    this.musicNodes = [];
  }
}

export const soundscape = new Soundscape();
