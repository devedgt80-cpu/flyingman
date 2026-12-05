/**
 * Web Audio API Audio Synthesizer
 * Zero external audio assets required - ultra-fast, robust, crisp sounds!
 */

class SoundEngine {
  private ctx: AudioContext | null = null;
  public muted: boolean = false;
  public musicEnabled: boolean = true;
  private musicGain: GainNode | null = null;
  private musicInterval: number | null = null;

  private initContext() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume();
    }
  }

  public setMuted(muted: boolean) {
    this.muted = muted;
    if (muted && this.musicInterval) {
      this.stopMusic();
    }
  }

  public playTone(
    freq: number,
    duration = 0.15,
    type: OscillatorType = 'sine',
    delay = 0,
    vol = 0.15
  ) {
    if (this.muted) return;
    try {
      this.initContext();
      if (!this.ctx) return;

      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, this.ctx.currentTime + delay);

      const startTime = this.ctx.currentTime + delay;
      gain.gain.setValueAtTime(vol, startTime);
      gain.gain.exponentialRampToValueAtTime(0.001, startTime + duration);

      osc.connect(gain);
      gain.connect(this.ctx.destination);

      osc.start(startTime);
      osc.stop(startTime + duration + 0.05);
    } catch (e) {
      // AudioContext policy suppression
    }
  }

  // SFX Presets
  public click() {
    this.playTone(800, 0.05, 'sine', 0, 0.08);
  }

  public boost() {
    this.playTone(320, 0.12, 'triangle', 0, 0.15);
    this.playTone(520, 0.16, 'triangle', 0.06, 0.15);
    this.playTone(740, 0.2, 'sine', 0.12, 0.12);
  }

  public gift() {
    this.playTone(988, 0.1, 'sine', 0, 0.15);
    this.playTone(1318, 0.18, 'sine', 0.08, 0.15);
    this.playTone(1760, 0.25, 'triangle', 0.16, 0.12);
  }

  public questionOrb() {
    this.playTone(600, 0.1, 'square', 0, 0.09);
    this.playTone(900, 0.14, 'square', 0.08, 0.09);
    this.playTone(1200, 0.2, 'sine', 0.16, 0.12);
  }

  public correct() {
    this.playTone(523, 0.14, 'sine', 0, 0.18);
    this.playTone(659, 0.14, 'sine', 0.1, 0.18);
    this.playTone(784, 0.25, 'sine', 0.2, 0.22);
    this.playTone(1046, 0.35, 'triangle', 0.3, 0.2);
  }

  public wrong() {
    this.playTone(280, 0.2, 'sawtooth', 0, 0.15);
    this.playTone(190, 0.35, 'sawtooth', 0.12, 0.18);
  }

  public fifty() {
    this.playTone(880, 0.1, 'triangle', 0, 0.12);
    this.playTone(660, 0.15, 'triangle', 0.1, 0.12);
  }

  public hit() {
    this.playTone(140, 0.25, 'sawtooth', 0, 0.22);
    this.playTone(90, 0.35, 'sawtooth', 0.1, 0.2);
  }

  public shield() {
    this.playTone(440, 0.15, 'sine', 0, 0.15);
    this.playTone(660, 0.18, 'sine', 0.1, 0.18);
    this.playTone(880, 0.3, 'sine', 0.2, 0.2);
  }

  public win() {
    const notes = [523, 659, 784, 1046, 1318, 1568];
    notes.forEach((f, i) => {
      this.playTone(f, 0.35, 'sine', i * 0.15, 0.2);
    });
  }

  public lose() {
    const notes = [440, 370, 311, 220, 155];
    notes.forEach((f, i) => {
      this.playTone(f, 0.3, 'triangle', i * 0.2, 0.18);
    });
  }

  public combo(streak: number) {
    const base = Math.min(800 + streak * 100, 1600);
    this.playTone(base, 0.15, 'sine', 0, 0.2);
    this.playTone(base * 1.25, 0.25, 'sine', 0.08, 0.22);
  }

  // Atmospheric ambient flight sound generator
  public startAmbientFlight() {
    if (this.muted || !this.musicEnabled || this.musicInterval) return;
    const chords = [
      [220, 277, 330], // A Major
      [196, 247, 294], // G Major
      [174, 220, 261], // F Major
      [261, 330, 392], // C Major
    ];
    let step = 0;

    const playChord = () => {
      if (this.muted || !this.musicEnabled) return;
      const current = chords[step % chords.length];
      current.forEach((freq) => {
        this.playTone(freq, 2.8, 'sine', 0, 0.018);
      });
      step++;
    };

    playChord();
    this.musicInterval = window.setInterval(playChord, 3000);
  }

  public stopMusic() {
    if (this.musicInterval) {
      clearInterval(this.musicInterval);
      this.musicInterval = null;
    }
  }
}

export const sound = new SoundEngine();
