import type {HarpVariant} from '../types.ts';

// D Lydian celestial harp frequencies (Hz) tuned for rich harmonic resonance
const HARP_SCALE_HZ = [
  293.66, // D4
  329.63, // E4
  369.99, // F#4
  415.30, // G#4 (Lydian #4 shimmer)
  440.00, // A4
  493.88, // B4
  554.37, // C#5
  587.33, // D5
  659.25, // E5
  739.99, // F#5
  880.00, // A5
];

export class HarpAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private windGain: GainNode | null = null;
  private windSource: AudioBufferSourceNode | null = null;
  private muted = false;
  private ambientStarted = false;
  private isSpeaking = false;
  private subtitleCallback: ((text: string) => void) | null = null;
  private fallbackTimer: number | null = null;

  setSubtitleCallback(cb: (text: string) => void) {
    this.subtitleCallback = cb;
  }

  get isMuted(): boolean {
    return this.muted;
  }

  get speaking(): boolean {
    return this.isSpeaking;
  }

  /** Lazily initializes and unlocks Web Audio on first user interaction. */
  ensureAudio(): boolean {
    if (this.muted) return false;
    try {
      if (!this.ctx) {
        const AudioCtx =
          window.AudioContext ||
          (window as unknown as {webkitAudioContext: typeof AudioContext})
            .webkitAudioContext;
        if (!AudioCtx) return false;
        this.ctx = new AudioCtx();
        this.masterGain = this.ctx.createGain();
        this.masterGain.gain.value = 0.55;
        this.masterGain.connect(this.ctx.destination);
      }
      if (this.ctx.state === 'suspended') {
        void this.ctx.resume();
      }
      if (!this.ambientStarted) {
        this.startForestBreeze();
      }
      return true;
    } catch {
      return false;
    }
  }

  toggleMute(): boolean {
    this.muted = !this.muted;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(
        this.muted ? 0 : 0.55,
        this.ctx.currentTime,
        0.08
      );
    }
    if (this.muted) {
      this.stopNarration();
    } else {
      this.ensureAudio();
    }
    return this.muted;
  }

  /** Procedural soft woodland breeze through pines using filtered pink noise. */
  private startForestBreeze() {
    if (!this.ctx || !this.masterGain || this.ambientStarted) return;
    this.ambientStarted = true;

    const sampleRate = this.ctx.sampleRate;
    const bufferSize = sampleRate * 4;
    const buffer = this.ctx.createBuffer(1, bufferSize, sampleRate);
    const data = buffer.getChannelData(0);

    // Paul Kellet's pink noise approximation for gentle organic wind
    let b0 = 0;
    let b1 = 0;
    let b2 = 0;
    for (let i = 0; i < bufferSize; i++) {
      const white = Math.random() * 2 - 1;
      b0 = 0.99765 * b0 + white * 0.099046;
      b1 = 0.963 * b1 + white * 0.2965164;
      b2 = 0.57 * b2 + white * 1.0526913;
      data[i] = (b0 + b1 + b2 + white * 0.1848) * 0.04;
    }

    const noise = this.ctx.createBufferSource();
    noise.buffer = buffer;
    noise.loop = true;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 340;
    filter.Q.value = 0.85;

    // Slow LFO modulating breeze swell
    const lfo = this.ctx.createOscillator();
    const lfoGain = this.ctx.createGain();
    lfo.frequency.value = 0.11;
    lfoGain.gain.value = 130;
    lfo.connect(lfoGain);
    lfoGain.connect(filter.frequency);
    lfo.start();

    this.windGain = this.ctx.createGain();
    this.windGain.gain.value = 0.24;

    noise.connect(filter);
    filter.connect(this.windGain);
    this.windGain.connect(this.masterGain);
    noise.start();
    this.windSource = noise;
  }

  /** Plucks a single luminous harp string using additive harmonic partials. */
  pluckNote(noteIndex: number, variant: HarpVariant = 'Y-Harp', volume = 0.22) {
    if (!this.ensureAudio() || !this.ctx || !this.masterGain) return;

    const freq =
      HARP_SCALE_HZ[
        ((noteIndex % HARP_SCALE_HZ.length) + HARP_SCALE_HZ.length) %
          HARP_SCALE_HZ.length
      ];
    const now = this.ctx.currentTime;
    const isGreen = variant === 'G-Harp';
    const baseFreq = isGreen ? freq * 0.9818 : freq; // 432Hz-ish warmth vs 528Hz brightness

    const noteGain = this.ctx.createGain();
    noteGain.gain.setValueAtTime(0.0001, now);
    noteGain.gain.linearRampToValueAtTime(volume, now + 0.014);
    noteGain.gain.exponentialRampToValueAtTime(0.0008, now + 2.4);

    const lowpass = this.ctx.createBiquadFilter();
    lowpass.type = 'lowpass';
    lowpass.frequency.setValueAtTime(isGreen ? 2600 : 3800, now);
    lowpass.frequency.exponentialRampToValueAtTime(520, now + 1.9);

    noteGain.connect(lowpass);
    lowpass.connect(this.masterGain);

    const partials: Array<[number, OscillatorType, number]> = isGreen
      ? [
          [1, 'triangle', 0.65],
          [2, 'sine', 0.28],
          [3, 'sine', 0.11],
        ]
      : [
          [1, 'triangle', 0.55],
          [2, 'triangle', 0.26],
          [3, 'sine', 0.16],
          [4, 'sine', 0.08],
        ];

    for (const [mult, type, amp] of partials) {
      const osc = this.ctx.createOscillator();
      const pGain = this.ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(baseFreq * mult, now);
      pGain.gain.setValueAtTime(amp, now);
      osc.connect(pGain);
      pGain.connect(noteGain);
      osc.start(now);
      osc.stop(now + 2.5);
    }
  }

  /** Plays a cascading celestial harp glissando (e.g., when an NPE buys a Harp of God). */
  playHarpGlissando(variant: HarpVariant) {
    if (!this.ensureAudio()) return;
    const pattern =
      variant === 'G-Harp' ? [0, 2, 4, 7, 9, 10] : [0, 1, 3, 4, 6, 7, 9, 10];
    pattern.forEach((idx, i) => {
      window.setTimeout(() => {
        this.pluckNote(idx, variant, 0.16);
      }, i * 95);
    });
  }

  /** Plays a gentle two-note chime when selecting an ancestor node. */
  playNodeChime(noteIndex: number) {
    this.pluckNote(noteIndex, 'G-Harp', 0.2);
    window.setTimeout(() => {
      this.pluckNote(noteIndex + 2, 'Y-Harp', 0.12);
    }, 110);
  }

  /** Plays a directional harmonic radar ping when guiding the explorer to a hidden forest Harp. */
  playRadarPing(variant: HarpVariant) {
    if (!this.ensureAudio()) return;
    if (variant === 'G-Harp') {
      this.pluckNote(2, 'G-Harp', 0.18);
      window.setTimeout(() => this.pluckNote(6, 'G-Harp', 0.15), 140);
      window.setTimeout(() => this.pluckNote(9, 'G-Harp', 0.11), 300);
    } else {
      this.pluckNote(4, 'Y-Harp', 0.18);
      window.setTimeout(() => this.pluckNote(7, 'Y-Harp', 0.16), 130);
      window.setTimeout(() => this.pluckNote(10, 'Y-Harp', 0.12), 270);
    }
  }

  /**
   * Multi-sensory discovery fanfare:
   * - G-Harp (Aurora): Lush 432Hz emerald chord bloom with shimmering high harmonic wash
   * - Y-Harp (Sunburst): Radiant 528Hz golden sunburst arpeggio rising into a bright apex
   */
  playRelicDiscoveryFanfare(variant: HarpVariant) {
    if (!this.ensureAudio() || !this.ctx || !this.masterGain) return;

    const pattern =
      variant === 'G-Harp'
        ? [0, 2, 4, 6, 7, 9, 10]
        : [0, 3, 4, 6, 7, 9, 10, 10];
    pattern.forEach((note, idx) => {
      window.setTimeout(() => {
        this.pluckNote(note, variant, variant === 'G-Harp' ? 0.17 : 0.19);
      }, idx * 85);
    });

    // Subtle sustained aurora pad (G-Harp) or golden bell bloom (Y-Harp)
    const now = this.ctx.currentTime;
    const padGain = this.ctx.createGain();
    padGain.gain.setValueAtTime(0.0001, now);
    padGain.gain.linearRampToValueAtTime(0.08, now + 0.45);
    padGain.gain.exponentialRampToValueAtTime(0.0008, now + 4.2);

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(variant === 'G-Harp' ? 920 : 1850, now);
    filter.frequency.exponentialRampToValueAtTime(420, now + 4.0);

    padGain.connect(filter);
    filter.connect(this.masterGain);

    const chordFreqs =
      variant === 'G-Harp'
        ? [146.83, 220.0, 293.66, 369.99] // Warm D-major emerald aurora drone
        : [220.0, 293.66, 415.3, 554.37]; // Luminous Lydian solar sunburst chord

    for (const f of chordFreqs) {
      const osc = this.ctx.createOscillator();
      osc.type = variant === 'G-Harp' ? 'sine' : 'triangle';
      osc.frequency.setValueAtTime(f, now);
      osc.connect(padGain);
      osc.start(now);
      osc.stop(now + 4.3);
    }
  }

  /** Grand converging emerald-aurora + solar-sunburst symphony when all 6 Harps are found. */
  playConvergenceSymphony() {
    if (!this.ensureAudio()) return;
    const sequence: Array<[number, HarpVariant, number]> = [
      [0, 'G-Harp', 0],
      [2, 'G-Harp', 110],
      [4, 'Y-Harp', 220],
      [6, 'G-Harp', 330],
      [7, 'Y-Harp', 440],
      [9, 'G-Harp', 560],
      [10, 'Y-Harp', 680],
      [7, 'G-Harp', 880],
      [10, 'Y-Harp', 960],
    ];
    for (const [note, variant, delay] of sequence) {
      window.setTimeout(() => this.pluckNote(note, variant, 0.2), delay);
    }
  }

  /** Radiant 528 Hz Venus & Winter Solstice keystone lock chime for the Newport Tower alignment. */
  playSolsticeAlignmentChord() {
    if (!this.ensureAudio() || !this.ctx || !this.masterGain) return;
    const notes = [0, 3, 5, 7, 10];
    notes.forEach((n, i) => {
      window.setTimeout(() => this.pluckNote(n, 'Y-Harp', 0.18), i * 110);
    });

    const now = this.ctx.currentTime;
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(0.09, now + 0.35);
    gain.gain.exponentialRampToValueAtTime(0.0008, now + 3.8);

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(2200, now);
    filter.frequency.exponentialRampToValueAtTime(520, now + 3.6);

    gain.connect(filter);
    filter.connect(this.masterGain);

    for (const freq of [264, 396, 528, 792]) {
      const osc = this.ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now);
      osc.connect(gain);
      osc.start(now);
      osc.stop(now + 3.9);
    }
  }

  /** Narrates historical text via Web Speech Synthesis with graceful visual fallback. */
  narrate(text: string, onEnd?: () => void) {
    this.stopNarration();
    this.ensureAudio();
    this.subtitleCallback?.(text);

    if (this.muted) {
      onEnd?.();
      return;
    }

    // Play an introductory soft harp chord beneath narration
    this.pluckNote(0, 'G-Harp', 0.11);
    window.setTimeout(() => this.pluckNote(4, 'Y-Harp', 0.09), 140);

    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
        const utterance = new SpeechSynthesisUtterance(text);
        utterance.rate = 0.96;
        utterance.pitch = 1.0;
        utterance.volume = 0.92;
        this.isSpeaking = true;
        utterance.onend = () => {
          this.isSpeaking = false;
          onEnd?.();
        };
        utterance.onerror = () => {
          this.isSpeaking = false;
          onEnd?.();
        };
        window.speechSynthesis.speak(utterance);
        return;
      } catch {
        // Fall through to timed subtitle display
      }
    }

    this.isSpeaking = true;
    const durationMs = Math.max(3500, Math.min(11000, text.length * 48));
    this.fallbackTimer = window.setTimeout(() => {
      this.isSpeaking = false;
      this.fallbackTimer = null;
      onEnd?.();
    }, durationMs);
  }

  stopNarration() {
    if (this.fallbackTimer !== null) {
      window.clearTimeout(this.fallbackTimer);
      this.fallbackTimer = null;
    }
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // Ignore browser speech cancel edge cases
      }
    }
    this.isSpeaking = false;
  }

  dispose() {
    this.stopNarration();
    try {
      this.windSource?.stop();
    } catch {
      // Ignore already stopped
    }
    if (this.ctx) {
      void this.ctx.close();
      this.ctx = null;
    }
  }
}
