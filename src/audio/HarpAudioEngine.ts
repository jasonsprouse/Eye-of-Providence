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

export type NarrationState = 'idle' | 'loading' | 'speaking';
export type NarrationMode = 'neural' | 'browser' | 'caption';

export interface NarrateOptions {
  onEnd?: () => void;
  onStateChange?: (state: NarrationState, mode: NarrationMode) => void;
  voice?: 'Kore' | 'Charon' | 'Puck' | 'Fenrir' | 'Zephyr';
}

export type SpeechModelState = 'idle' | 'loading' | 'ready' | 'error';

type WorkerOutMessage =
  | {type: 'progress'; percent: number}
  | {type: 'ready'; voiceId: string}
  | {type: 'audio'; id: number; buffer: ArrayBuffer}
  | {type: 'error'; id?: number; message: string};

const MAX_CLIENT_AUDIO_CACHE = 48;
const LOCAL_TTS_TIMEOUT_MS = 18_000;

export class HarpAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private voiceGain: GainNode | null = null;
  private windGain: GainNode | null = null;
  private windSource: AudioBufferSourceNode | null = null;
  private voiceSource: AudioBufferSourceNode | null = null;
  private muted = false;
  private ambientStarted = false;
  private isSpeaking = false;
  private narrationState: NarrationState = 'idle';
  private subtitleCallback: ((text: string) => void) | null = null;
  private stateCallback:
    | ((state: NarrationState, mode: NarrationMode) => void)
    | null = null;

  // Narration lifecycle guards
  private narrationToken = 0;
  private activeUtterance: SpeechSynthesisUtterance | null = null;
  private fallbackTimer: number | null = null;
  private speechStartTimer: number | null = null;
  private speechDeferTimer: number | null = null;
  private voiceEndWatchdog: number | null = null;
  private synthTimeoutTimer: number | null = null;
  private lastSpeechCancelAt = 0;

  // Client-side decoded AudioBuffer LRU cache for instant replays
  private audioCache = new Map<string, AudioBuffer>();

  // Preloaded local in-browser neural speech model (Piper ONNX + pure-ESM phonemizer in Web Worker)
  private ttsWorker: Worker | null = null;
  private modelState: SpeechModelState = 'idle';
  private modelProgress = 0;
  private preloadTimer: number | null = null;
  private nextSynthId = 1;
  private pendingSynth: {
    id: number;
    token: number;
    text: string;
    cacheKey: string;
    onEnd?: () => void;
    onStateChange?: (state: NarrationState, mode: NarrationMode) => void;
  } | null = null;
  private queuedForModelReady: {
    token: number;
    text: string;
    cacheKey: string;
    onEnd?: () => void;
    onStateChange?: (state: NarrationState, mode: NarrationMode) => void;
  } | null = null;

  getSpeechModelState(): {state: SpeechModelState; progress: number} {
    return {state: this.modelState, progress: this.modelProgress};
  }

  /**
   * Preloads the local in-browser Piper neural speech model in a background Web Worker.
   * Weights are cached persistently in browser CacheStorage so no backend API calls
   * or API keys are ever required.
   */
  preloadSpeechModel() {
    if (typeof window === 'undefined' || typeof Worker === 'undefined') {
      this.modelState = 'error';
      return;
    }
    if (
      this.modelState === 'loading' ||
      this.modelState === 'ready' ||
      this.preloadTimer !== null
    ) {
      return;
    }

    this.preloadTimer = window.setTimeout(() => {
      this.preloadTimer = null;
      this.startSpeechWorker();
    }, 400);
  }

  private startSpeechWorker() {
    if (this.ttsWorker || this.modelState === 'ready') return;
    this.modelState = 'loading';
    this.modelProgress = 0;
    console.info('[Audio] Preloading local neural voice (en_US-lessac-medium)...');

    try {
      const worker = new Worker(
        new URL('./piperTtsWorker.ts', import.meta.url),
        {type: 'module'}
      );
      worker.onmessage = (event: MessageEvent<WorkerOutMessage>) => {
        this.handleWorkerMessage(event.data);
      };
      worker.onerror = (event: ErrorEvent) => {
        const detail = event?.message || 'worker script error';
        this.handleWorkerFailure(`Local speech worker error (${detail}).`);
      };
      this.ttsWorker = worker;
      worker.postMessage({type: 'preload'});
    } catch (error: unknown) {
      const detail = error instanceof Error ? error.message : String(error);
      this.handleWorkerFailure(`Could not start local speech worker (${detail}).`);
    }
  }

  private handleWorkerFailure(reason: string) {
    console.warn(`[Audio] ${reason} Using browser speech / captions.`);
    this.modelState = 'error';
    if (this.synthTimeoutTimer !== null) {
      window.clearTimeout(this.synthTimeoutTimer);
      this.synthTimeoutTimer = null;
    }
    const pending = this.pendingSynth;
    this.pendingSynth = null;
    const queued = this.queuedForModelReady;
    this.queuedForModelReady = null;

    if (this.ttsWorker) {
      this.ttsWorker.terminate();
      this.ttsWorker = null;
    }
    if (pending && pending.token === this.narrationToken && !this.muted) {
      this.playBrowserSpeechOrCaptions(
        pending.text,
        pending.token,
        pending.onEnd,
        pending.onStateChange,
        false
      );
      return;
    }
    if (queued && queued.token === this.narrationToken && !this.muted) {
      const durationMs = Math.max(3600, Math.min(18000, queued.text.length * 56));
      this.startCaptionTimer(
        durationMs,
        queued.token,
        queued.onEnd,
        queued.onStateChange
      );
    }
  }

  private handleWorkerMessage(msg: WorkerOutMessage) {
    if (!msg) return;

    if (msg.type === 'progress') {
      this.modelProgress = msg.percent;
      return;
    }

    if (msg.type === 'ready') {
      this.modelState = 'ready';
      this.modelProgress = 100;
      console.info(`[Audio] Local neural voice ready (${msg.voiceId}).`);

      const queued = this.queuedForModelReady;
      this.queuedForModelReady = null;
      if (
        queued &&
        queued.token === this.narrationToken &&
        !this.muted &&
        this.ctx &&
        this.ttsWorker
      ) {
        this.synthesizeWithLocalModel(
          queued.text,
          queued.cacheKey,
          queued.token,
          queued.onEnd,
          queued.onStateChange
        );
      }
      return;
    }

    if (msg.type === 'audio') {
      const pending = this.pendingSynth;
      if (!pending || pending.id !== msg.id) return;
      this.pendingSynth = null;
      if (this.synthTimeoutTimer !== null) {
        window.clearTimeout(this.synthTimeoutTimer);
        this.synthTimeoutTimer = null;
      }
      if (pending.token !== this.narrationToken || this.muted || !this.ctx) {
        return;
      }

      void this.ctx
        .decodeAudioData(msg.buffer.slice(0))
        .then((decoded) => {
          if (pending.token !== this.narrationToken || this.muted) return;
          this.setCachedBuffer(pending.cacheKey, decoded);
          return this.playVoiceBuffer(
            decoded,
            pending.token,
            pending.onEnd,
            pending.onStateChange
          );
        })
        .catch(() => {
          if (pending.token !== this.narrationToken || this.muted) return;
          this.playBrowserSpeechOrCaptions(
            pending.text,
            pending.token,
            pending.onEnd,
            pending.onStateChange
          );
        });
      return;
    }

    if (msg.type === 'error') {
      if (msg.id === undefined) {
        this.handleWorkerFailure(msg.message);
        return;
      }
      const pending = this.pendingSynth;
      if (!pending || pending.id !== msg.id) return;
      this.pendingSynth = null;
      if (this.synthTimeoutTimer !== null) {
        window.clearTimeout(this.synthTimeoutTimer);
        this.synthTimeoutTimer = null;
      }
      if (pending.token === this.narrationToken && !this.muted) {
        console.warn(`[Audio] Local synthesis error: ${msg.message}`);
        this.playBrowserSpeechOrCaptions(
          pending.text,
          pending.token,
          pending.onEnd,
          pending.onStateChange,
          false
        );
      }
    }
  }

  setSubtitleCallback(cb: (text: string) => void) {
    this.subtitleCallback = cb;
  }

  setNarrationStateCallback(
    cb: (state: NarrationState, mode: NarrationMode) => void
  ) {
    this.stateCallback = cb;
  }

  get isMuted(): boolean {
    return this.muted;
  }

  get speaking(): boolean {
    return this.isSpeaking;
  }

  get state(): NarrationState {
    return this.narrationState;
  }

  /** Lazily initializes and unlocks Web Audio on first user or XR interaction. */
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
        this.masterGain.gain.value = 0.58;
        this.masterGain.connect(this.ctx.destination);

        this.voiceGain = this.ctx.createGain();
        this.voiceGain.gain.value = 1.45;
        this.voiceGain.connect(this.masterGain);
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
        this.muted ? 0 : 0.58,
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

  private setWindDucked(ducked: boolean) {
    if (!this.windGain || !this.ctx) return;
    this.windGain.gain.setTargetAtTime(
      ducked ? 0.09 : 0.24,
      this.ctx.currentTime,
      0.18
    );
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

  private getCachedBuffer(key: string): AudioBuffer | null {
    const existing = this.audioCache.get(key);
    if (!existing) return null;
    this.audioCache.delete(key);
    this.audioCache.set(key, existing);
    return existing;
  }

  private setCachedBuffer(key: string, buffer: AudioBuffer) {
    if (this.audioCache.has(key)) {
      this.audioCache.delete(key);
    }
    this.audioCache.set(key, buffer);
    while (this.audioCache.size > MAX_CLIENT_AUDIO_CACHE) {
      const oldestKey = this.audioCache.keys().next().value;
      if (oldestKey === undefined) break;
      this.audioCache.delete(oldestKey);
    }
  }

  private emitState(
    state: NarrationState,
    mode: NarrationMode,
    perCall?: (state: NarrationState, mode: NarrationMode) => void
  ) {
    this.narrationState = state;
    this.isSpeaking = state !== 'idle';
    perCall?.(state, mode);
    this.stateCallback?.(state, mode);
  }

  /**
   * Narrates historical text using a zero-API-call 3-tier pipeline built for
   * Meta Quest Browser WebXR, Android XR, GitHub Pages, and Desktop browsers:
   * 1. Preloaded local Piper ONNX neural voice (Web Worker -> Web Audio, cached in LRU + OPFS)
   * 2. Hardened browser SpeechSynthesis fallback (retained utterance + stall recovery)
   * 3. Synchronized timed captions so audio tours and status cues never hang
   */
  narrate(text: string, onEndOrOptions?: (() => void) | NarrateOptions) {
    const options: NarrateOptions =
      typeof onEndOrOptions === 'function'
        ? {onEnd: onEndOrOptions}
        : (onEndOrOptions ?? {});
    const {onEnd, onStateChange} = options;

    this.stopNarration();
    const token = this.narrationToken;
    const cleanText = text.replace(/\s+/g, ' ').trim();
    if (!cleanText) {
      onEnd?.();
      return;
    }

    const audioReady = this.ensureAudio();
    this.subtitleCallback?.(cleanText);

    if (this.muted) {
      onEnd?.();
      return;
    }

    // Play an introductory soft harp chord beneath narration
    this.pluckNote(0, 'G-Harp', 0.11);
    window.setTimeout(() => {
      if (this.narrationToken === token && !this.muted) {
        this.pluckNote(4, 'Y-Harp', 0.09);
      }
    }, 140);

    const cacheKey = `piper:${cleanText}`;
    const cached = this.getCachedBuffer(cacheKey);
    if (cached && audioReady && this.ctx && this.voiceGain) {
      void this.playVoiceBuffer(cached, token, onEnd, onStateChange);
      return;
    }

    if (this.modelState === 'idle') {
      this.preloadSpeechModel();
    }

    if (
      this.modelState === 'ready' &&
      this.ttsWorker &&
      audioReady &&
      Boolean(this.ctx)
    ) {
      this.synthesizeWithLocalModel(
        cleanText,
        cacheKey,
        token,
        onEnd,
        onStateChange
      );
      return;
    }

    // While the local model finishes preloading on first visit (or if unsupported),
    // try browser speech immediately; if browser speech is silent (e.g. Quest VR),
    // automatically speak via the local model as soon as preload finishes.
    this.playBrowserSpeechOrCaptions(
      cleanText,
      token,
      onEnd,
      onStateChange,
      this.modelState === 'loading' && audioReady && Boolean(this.ctx),
      cacheKey
    );
  }

  private synthesizeWithLocalModel(
    text: string,
    cacheKey: string,
    token: number,
    onEnd?: () => void,
    onStateChange?: (state: NarrationState, mode: NarrationMode) => void
  ) {
    if (!this.ttsWorker) {
      this.playBrowserSpeechOrCaptions(text, token, onEnd, onStateChange);
      return;
    }

    const id = this.nextSynthId++;
    this.pendingSynth = {id, token, text, cacheKey, onEnd, onStateChange};
    this.emitState('loading', 'neural', onStateChange);

    if (this.synthTimeoutTimer !== null) {
      window.clearTimeout(this.synthTimeoutTimer);
    }
    this.synthTimeoutTimer = window.setTimeout(() => {
      this.synthTimeoutTimer = null;
      if (this.pendingSynth?.id !== id) return;
      this.pendingSynth = null;
      if (token !== this.narrationToken || this.muted) return;
      this.playBrowserSpeechOrCaptions(text, token, onEnd, onStateChange);
    }, LOCAL_TTS_TIMEOUT_MS);

    try {
      this.ttsWorker.postMessage({type: 'synthesize', id, text});
    } catch {
      this.pendingSynth = null;
      if (this.synthTimeoutTimer !== null) {
        window.clearTimeout(this.synthTimeoutTimer);
        this.synthTimeoutTimer = null;
      }
      this.playBrowserSpeechOrCaptions(text, token, onEnd, onStateChange);
    }
  }

  private async playVoiceBuffer(
    buffer: AudioBuffer,
    token: number,
    onEnd?: () => void,
    onStateChange?: (state: NarrationState, mode: NarrationMode) => void
  ) {
    if (!this.ctx || !this.voiceGain || token !== this.narrationToken) return;

    if (this.ctx.state === 'suspended') {
      try {
        await this.ctx.resume();
      } catch {
        // Proceed — Quest may already be unlocking audio
      }
    }
    if (token !== this.narrationToken || this.muted) return;

    const source = this.ctx.createBufferSource();
    source.buffer = buffer;
    source.connect(this.voiceGain);
    this.voiceSource = source;
    this.setWindDucked(true);
    this.emitState('speaking', 'neural', onStateChange);

    let finished = false;
    const finish = () => {
      if (finished) return;
      finished = true;
      if (this.voiceEndWatchdog !== null) {
        window.clearTimeout(this.voiceEndWatchdog);
        this.voiceEndWatchdog = null;
      }
      if (this.voiceSource === source) {
        this.voiceSource = null;
      }
      if (token !== this.narrationToken) return;
      this.setWindDucked(false);
      this.emitState('idle', 'neural', onStateChange);
      onEnd?.();
    };

    source.onended = finish;
    this.voiceEndWatchdog = window.setTimeout(
      finish,
      Math.max(1500, Math.ceil((buffer.duration + 1.5) * 1000))
    );

    try {
      source.start(0);
    } catch {
      finish();
    }
  }

  private pickPreferredBrowserVoice(): SpeechSynthesisVoice | null {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
      return null;
    }
    const voices = window.speechSynthesis.getVoices();
    if (!voices || voices.length === 0) return null;
    return (
      voices.find(
        (v) =>
          v.lang.startsWith('en') &&
          /natural|neural|google|samantha|daniel/i.test(v.name)
      ) ??
      voices.find((v) => v.lang.startsWith('en')) ??
      voices[0] ??
      null
    );
  }

  private playBrowserSpeechOrCaptions(
    text: string,
    token: number,
    onEnd?: () => void,
    onStateChange?: (state: NarrationState, mode: NarrationMode) => void,
    queueForLocalModelIfSilent = false,
    cacheKey = `piper:${text}`
  ) {
    if (token !== this.narrationToken || this.muted) return;

    const captionDurationMs = Math.max(
      3600,
      Math.min(18000, text.length * 56)
    );

    const handleSilentBrowserSpeech = (remainingMs: number) => {
      if (token !== this.narrationToken || this.muted) return;
      if (
        queueForLocalModelIfSilent &&
        this.modelState === 'loading' &&
        this.ttsWorker &&
        this.ctx
      ) {
        // Browser speech is silent (e.g. Meta Quest VR) while local voice finishes preloading:
        // queue this narration so it plays automatically through Web Audio once ready.
        this.queuedForModelReady = {
          token,
          text,
          cacheKey,
          onEnd,
          onStateChange,
        };
        this.emitState('loading', 'neural', onStateChange);
        return;
      }
      if (
        queueForLocalModelIfSilent &&
        this.modelState === 'ready' &&
        this.ttsWorker &&
        this.ctx
      ) {
        this.synthesizeWithLocalModel(
          text,
          cacheKey,
          token,
          onEnd,
          onStateChange
        );
        return;
      }
      this.startCaptionTimer(remainingMs, token, onEnd, onStateChange);
    };

    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        const synth = window.speechSynthesis;
        if (synth.speaking || synth.pending) {
          synth.cancel();
          this.lastSpeechCancelAt = performance.now();
        }
        const utterance = new SpeechSynthesisUtterance(text);
        const preferred = this.pickPreferredBrowserVoice();
        if (preferred) utterance.voice = preferred;
        utterance.lang = preferred?.lang || 'en-US';
        utterance.rate = 0.96;
        utterance.pitch = 1.0;
        utterance.volume = 0.95;

        // Retain reference so Chromium/Android never GCs mid-utterance
        this.activeUtterance = utterance;
        this.setWindDucked(true);
        this.emitState('speaking', 'browser', onStateChange);

        let started = false;
        let finished = false;
        const finish = () => {
          if (finished) return;
          finished = true;
          this.clearSpeechTimers();
          if (this.activeUtterance === utterance) {
            this.activeUtterance = null;
          }
          if (token !== this.narrationToken) return;
          this.setWindDucked(false);
          this.emitState('idle', 'browser', onStateChange);
          onEnd?.();
        };

        utterance.onstart = () => {
          started = true;
          if (this.speechStartTimer !== null) {
            window.clearTimeout(this.speechStartTimer);
            this.speechStartTimer = null;
          }
        };
        utterance.onend = finish;
        utterance.onerror = () => {
          if (token !== this.narrationToken || finished) return;
          if (!started) {
            this.clearSpeechTimers();
            this.activeUtterance = null;
            this.setWindDucked(false);
            handleSilentBrowserSpeech(captionDurationMs);
            return;
          }
          finish();
        };

        const beginSpeak = () => {
          if (token !== this.narrationToken || finished || this.muted) return;
          // Detect Quest Browser / headless silent drops where onstart never fires
          this.speechStartTimer = window.setTimeout(() => {
            this.speechStartTimer = null;
            if (started || finished || token !== this.narrationToken) return;
            try {
              synth.cancel();
              this.lastSpeechCancelAt = performance.now();
            } catch {
              // Ignore
            }
            this.activeUtterance = null;
            this.setWindDucked(false);
            handleSilentBrowserSpeech(Math.max(2400, captionDurationMs - 1600));
          }, 1800);

          // Max-duration watchdog so Audio Tour can never stall if onend is dropped
          this.fallbackTimer = window.setTimeout(
            finish,
            Math.max(captionDurationMs + 4500, 12000)
          );

          synth.speak(utterance);
          if (synth.paused) {
            synth.resume();
          }
        };

        // Chromium drops utterances queued synchronously right after speechSynthesis.cancel()
        const sinceCancel = performance.now() - this.lastSpeechCancelAt;
        if (sinceCancel < 80) {
          this.speechDeferTimer = window.setTimeout(() => {
            this.speechDeferTimer = null;
            beginSpeak();
          }, 65);
        } else {
          beginSpeak();
        }
        return;
      } catch {
        // Fall through to local model queue or timed caption mode
      }
    }

    handleSilentBrowserSpeech(captionDurationMs);
  }

  private startCaptionTimer(
    durationMs: number,
    token: number,
    onEnd?: () => void,
    onStateChange?: (state: NarrationState, mode: NarrationMode) => void
  ) {
    if (token !== this.narrationToken) return;
    this.clearSpeechTimers();
    this.emitState('speaking', 'caption', onStateChange);
    this.fallbackTimer = window.setTimeout(() => {
      this.fallbackTimer = null;
      if (token !== this.narrationToken) return;
      this.emitState('idle', 'caption', onStateChange);
      onEnd?.();
    }, durationMs);
  }

  private clearSpeechTimers() {
    if (this.fallbackTimer !== null) {
      window.clearTimeout(this.fallbackTimer);
      this.fallbackTimer = null;
    }
    if (this.speechStartTimer !== null) {
      window.clearTimeout(this.speechStartTimer);
      this.speechStartTimer = null;
    }
    if (this.speechDeferTimer !== null) {
      window.clearTimeout(this.speechDeferTimer);
      this.speechDeferTimer = null;
    }
    if (this.voiceEndWatchdog !== null) {
      window.clearTimeout(this.voiceEndWatchdog);
      this.voiceEndWatchdog = null;
    }
    if (this.synthTimeoutTimer !== null) {
      window.clearTimeout(this.synthTimeoutTimer);
      this.synthTimeoutTimer = null;
    }
  }

  stopNarration() {
    this.narrationToken++;
    this.clearSpeechTimers();
    this.pendingSynth = null;
    this.queuedForModelReady = null;

    if (this.voiceSource) {
      try {
        this.voiceSource.onended = null;
        this.voiceSource.stop();
        this.voiceSource.disconnect();
      } catch {
        // Ignore already stopped source
      }
      this.voiceSource = null;
    }

    this.activeUtterance = null;
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        if (window.speechSynthesis.speaking || window.speechSynthesis.pending) {
          window.speechSynthesis.cancel();
          this.lastSpeechCancelAt = performance.now();
        }
      } catch {
        // Ignore browser speech cancel edge cases
      }
    }

    this.setWindDucked(false);
    if (this.narrationState !== 'idle') {
      this.narrationState = 'idle';
      this.isSpeaking = false;
      this.stateCallback?.('idle', 'neural');
    } else {
      this.isSpeaking = false;
    }
  }

  dispose() {
    this.stopNarration();
    if (this.preloadTimer !== null) {
      window.clearTimeout(this.preloadTimer);
      this.preloadTimer = null;
    }
    if (this.ttsWorker) {
      this.ttsWorker.terminate();
      this.ttsWorker = null;
    }
    this.audioCache.clear();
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
