import levelBangMusicUrl from '../assets/level-bang.mp3?url';

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

/**
 * Procedural soundscape, plus the user's Level! track embedded in the build.
 * All other sounds are built from Web Audio oscillators and filtered noise.
 */
export class AudioEngine {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.sfxBus = null;
    this.ambientBus = null;
    this.noiseBuffer = null;
    this.muted = false;
    this.theme = null;
    this.pendingTheme = 'lobby';
    this.ambientNodes = [];
    this.ambientGain = null;
    this.heartClock = 0.5;
    this.whisperClock = 2.5;
    this.creakClock = 6;
    this.lowSanityClock = 4;
    this.lowSanityPulses = 0;
    this._unlocked = false;
    this.levelMusic = null;
    this.levelMusicGain = null;
    this.levelMusicSource = null;
    this._levelMusicResetPending = false;
    this._levelMusicActive = false;
    this._levelMusicFailed = false;
  }

  get available() {
    return Boolean(this.ctx);
  }

  init() {
    if (this.ctx) {
      this.resume();
      return;
    }
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    if (!AudioContextClass) return;
    try {
      this.ctx = new AudioContextClass();
      this.master = this.ctx.createGain();
      this.master.gain.value = this.muted ? 0 : 0.78;
      this.master.connect(this.ctx.destination);
      this.sfxBus = this.ctx.createGain();
      this.sfxBus.gain.value = 0.9;
      this.sfxBus.connect(this.master);
      this.ambientBus = this.ctx.createGain();
      this.ambientBus.gain.value = 0.62;
      this.ambientBus.connect(this.master);
      this.noiseBuffer = this._makeNoiseBuffer(2.2);
      this.theme = null;
      if (this.pendingTheme) this.setTheme(this.pendingTheme);
      this.resume();
    } catch {
      this.ctx = null;
    }
  }

  resume() {
    if (this.ctx?.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  }

  setMuted(muted) {
    this.muted = Boolean(muted);
    if (this.levelMusic && !this.levelMusicSource) this.levelMusic.muted = this.muted;
    if (!this.master || !this.ctx) return;
    this.master.gain.cancelScheduledValues(this.ctx.currentTime);
    this.master.gain.setTargetAtTime(this.muted ? 0 : 0.78, this.ctx.currentTime, 0.04);
  }

  _makeNoiseBuffer(seconds) {
    const length = Math.floor(this.ctx.sampleRate * seconds);
    const buffer = this.ctx.createBuffer(1, length, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let last = 0;
    for (let i = 0; i < length; i += 1) {
      const white = Math.random() * 2 - 1;
      last = (last + 0.02 * white) / 1.02;
      data[i] = last * 3.5 + white * 0.35;
    }
    return buffer;
  }

  _noiseSource(loop = false) {
    const source = this.ctx.createBufferSource();
    source.buffer = this.noiseBuffer;
    source.loop = loop;
    if (loop) {
      source.loopStart = Math.random() * 0.8;
      source.loopEnd = source.loopStart + 1.2;
    }
    return source;
  }

  _trackAmbient(node) {
    this.ambientNodes.push(node);
    return node;
  }

  _stopAmbient() {
    for (const node of this.ambientNodes) {
      try {
        if (typeof node.stop === 'function') node.stop();
      } catch {
        // already stopped
      }
      try {
        node.disconnect();
      } catch {
        // already disconnected
      }
    }
    this.ambientNodes = [];
    try {
      this.ambientGain?.disconnect();
    } catch {
      // ignore
    }
    this.ambientGain = null;
  }

  setTheme(theme) {
    this.pendingTheme = theme;
    if (!this.ctx || !this.ambientBus) {
      this.theme = theme;
      return;
    }
    if (this.theme === theme) return;
    this._stopAmbient();
    this.theme = theme;
    const ctx = this.ctx;
    const bus = ctx.createGain();
    bus.gain.value = 0;
    bus.connect(this.ambientBus);
    bus.gain.setTargetAtTime(1, ctx.currentTime, 0.8);
    this.ambientGain = bus;
    this._trackAmbient(bus);

    const addOscillator = (freq, type, gain, filterFreq) => {
      const osc = ctx.createOscillator();
      osc.type = type;
      osc.frequency.value = freq;
      const out = ctx.createGain();
      out.gain.value = gain;
      let tail = osc;
      if (filterFreq) {
        const filter = ctx.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.value = filterFreq;
        filter.Q.value = 0.7;
        osc.connect(filter);
        tail = filter;
      }
      tail.connect(out);
      out.connect(bus);
      osc.start();
      this._trackAmbient(osc);
      this._trackAmbient(out);
      this._trackAmbient(tail);
      return osc;
    };

    const addNoise = (type, freq, q, gain, lfoRate = 0) => {
      const source = this._noiseSource(true);
      const filter = ctx.createBiquadFilter();
      filter.type = type;
      filter.frequency.value = freq;
      filter.Q.value = q;
      const out = ctx.createGain();
      out.gain.value = gain;
      source.connect(filter);
      filter.connect(out);
      out.connect(bus);
      if (lfoRate > 0) {
        const lfo = ctx.createOscillator();
        lfo.frequency.value = lfoRate;
        const lfoGain = ctx.createGain();
        lfoGain.gain.value = gain * 0.45;
        lfo.connect(lfoGain);
        lfoGain.connect(out.gain);
        lfo.start();
        this._trackAmbient(lfo);
        this._trackAmbient(lfoGain);
      }
      source.start();
      this._trackAmbient(source);
      this._trackAmbient(filter);
      this._trackAmbient(out);
    };

    if (theme === 'lobby') {
      addOscillator(50, 'sine', 0.075, 190);
      addOscillator(100, 'sawtooth', 0.016, 240);
      addOscillator(150, 'sine', 0.012, 300);
      addNoise('bandpass', 3100, 9, 0.008, 0.21);
      addNoise('lowpass', 150, 0.8, 0.055, 0.07);
    } else if (theme === 'warehouse') {
      addOscillator(41, 'triangle', 0.085, 170);
      addOscillator(61.5, 'sine', 0.03, 220);
      addOscillator(82.4, 'sine', 0.016, 240);
      addNoise('lowpass', 290, 0.9, 0.08, 0.11);
      addNoise('bandpass', 720, 2.2, 0.014, 0.17);
    } else {
      addOscillator(58, 'sine', 0.035, 180);
      addOscillator(87, 'triangle', 0.012, 240);
      addNoise('lowpass', 760, 0.8, 0.105, 0.16);
      addNoise('bandpass', 1850, 1.1, 0.026, 0.09);
      addNoise('highpass', 4300, 0.8, 0.01, 0.13);
    }
  }

  _ensureLevelMusic() {
    if (this.levelMusic) return this.levelMusic;
    if (!levelBangMusicUrl || typeof Audio === 'undefined') {
      this._levelMusicFailed = true;
      return null;
    }
    try {
      const element = new Audio(levelBangMusicUrl);
      element.preload = 'auto';
      element.loop = true;
      element.addEventListener('error', () => {
        this._levelMusicFailed = true;
        this._levelMusicActive = false;
        console.warn('[audio] Level ! music failed to load; using the synthesized alarm instead.');
      });
      this.levelMusic = element;
      this._connectLevelMusic();
      return element;
    } catch {
      this._levelMusicFailed = true;
      return null;
    }
  }

  _connectLevelMusic() {
    if (!this.levelMusic || this.levelMusicSource || !this.ctx || !this.master) return;
    try {
      const source = this.ctx.createMediaElementSource(this.levelMusic);
      const gain = this.ctx.createGain();
      gain.gain.value = 0.62;
      source.connect(gain);
      gain.connect(this.master);
      this.levelMusicSource = source;
      this.levelMusicGain = gain;
    } catch {
      // Fall back to the element's own volume if Web Audio routing is blocked.
      this.levelMusic.volume = 0.62;
      this.levelMusic.muted = this.muted;
    }
  }

  // Called once when a level event is loaded. Only Level ! (music: level-bang)
  // owns this track; every other level stops and rewinds it.
  enterLevelMusic(enabled) {
    if (!enabled) {
      this.stopLevelMusic();
      return;
    }
    this._levelMusicFailed = false;
    this._levelMusicResetPending = true;
    this._levelMusicActive = false;
    const element = this._ensureLevelMusic();
    if (element) {
      element.pause();
      try { element.currentTime = 0; } catch { /* not loaded yet */ }
    }
  }

  stopLevelMusic() {
    this._levelMusicActive = false;
    this._levelMusicResetPending = false;
    if (!this.levelMusic) return;
    this.levelMusic.pause();
    try { this.levelMusic.currentTime = 0; } catch { /* not loaded yet */ }
  }

  // Tick-driven play/pause. Returns true when the real track is available;
  // main.js only falls back to the synthesized klaxon if this returns false.
  setLevelMusicActive(active) {
    if (!active) {
      this._levelMusicActive = false;
      if (this.levelMusic && !this.levelMusic.paused) this.levelMusic.pause();
      return false;
    }
    const element = this._ensureLevelMusic();
    if (!element || this._levelMusicFailed) return false;
    this._connectLevelMusic();
    if (this._levelMusicResetPending) {
      try { element.currentTime = 0; } catch { /* not loaded yet */ }
      this._levelMusicResetPending = false;
    }
    if (element.paused) {
      this.resume();
      const play = element.play();
      if (play?.catch) {
        play.catch(() => {
          this._levelMusicActive = false;
          this._levelMusicFailed = true;
        });
      }
    }
    this._levelMusicActive = true;
    return !this._levelMusicFailed;
  }

  _tone({ freq, endFreq = freq, type = 'sine', duration = 0.12, gain = 0.05, delay = 0, attack = 0.008 }) {
    if (!this.ctx) return;
    const ctx = this.ctx;
    const start = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    osc.type = type;
    osc.frequency.setValueAtTime(Math.max(20, freq), start);
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), start + duration);
    const amp = ctx.createGain();
    amp.gain.setValueAtTime(0.0001, start);
    amp.gain.exponentialRampToValueAtTime(Math.max(0.0002, gain), start + attack);
    amp.gain.exponentialRampToValueAtTime(0.0001, start + duration);
    osc.connect(amp);
    amp.connect(this.sfxBus);
    osc.start(start);
    osc.stop(start + duration + 0.03);
  }

  _noiseBurst({ duration = 0.12, gain = 0.08, type = 'bandpass', freq = 800, endFreq = freq, q = 1, delay = 0, attack = 0.004 }) {
    if (!this.ctx) return;
    const ctx = this.ctx;
    const start = ctx.currentTime + delay;
    const source = ctx.createBufferSource();
    source.buffer = this.noiseBuffer;
    source.loop = true;
    const filter = ctx.createBiquadFilter();
    filter.type = type;
    filter.Q.value = q;
    filter.frequency.setValueAtTime(freq, start);
    filter.frequency.exponentialRampToValueAtTime(Math.max(30, endFreq), start + duration);
    const amp = ctx.createGain();
    amp.gain.setValueAtTime(0.0001, start);
    amp.gain.exponentialRampToValueAtTime(Math.max(0.0002, gain), start + attack);
    amp.gain.exponentialRampToValueAtTime(0.0001, start + duration);
    source.connect(filter);
    filter.connect(amp);
    amp.connect(this.sfxBus);
    source.start(start, Math.random());
    source.stop(start + duration + 0.03);
  }

  uiClick() {
    this._tone({ freq: 440, endFreq: 320, type: 'sine', duration: 0.06, gain: 0.028 });
  }

  uiConfirm() {
    this._tone({ freq: 330, endFreq: 440, type: 'triangle', duration: 0.12, gain: 0.04 });
    this._tone({ freq: 495, endFreq: 660, type: 'sine', duration: 0.16, gain: 0.035, delay: 0.07 });
  }

  footstep(surface = 'carpet', intensity = 1) {
    if (!this.ctx) return;
    if (surface === 'carpet') {
      this._noiseBurst({ duration: 0.11, gain: 0.055 * intensity, type: 'lowpass', freq: 620, endFreq: 160, q: 0.7 });
      this._tone({ freq: 74, endFreq: 48, duration: 0.07, gain: 0.028 * intensity });
    } else if (surface === 'concrete') {
      this._noiseBurst({ duration: 0.075, gain: 0.05 * intensity, type: 'bandpass', freq: 520, endFreq: 240, q: 0.8 });
      this._tone({ freq: 90, endFreq: 52, duration: 0.06, gain: 0.034 * intensity });
      this._noiseBurst({ duration: 0.16, gain: 0.014 * intensity, type: 'bandpass', freq: 1200, endFreq: 500, q: 3, delay: 0.04 });
    } else {
      this._noiseBurst({ duration: 0.16, gain: 0.075 * intensity, type: 'bandpass', freq: 900, endFreq: 420, q: 0.6 });
      this._noiseBurst({ duration: 0.2, gain: 0.03 * intensity, type: 'highpass', freq: 2300, endFreq: 3600, q: 0.5, delay: 0.02 });
      this._tone({ freq: 260, endFreq: 170, duration: 0.07, gain: 0.016 * intensity, delay: 0.01 });
    }
  }

  flashClick(on) {
    this._tone({ freq: on ? 1300 : 900, endFreq: on ? 1900 : 600, type: 'square', duration: 0.025, gain: 0.022 });
    this._noiseBurst({ duration: 0.035, gain: 0.026, type: 'highpass', freq: 2700, q: 0.7 });
  }

  pickup(type) {
    if (type === 'fuse' || type === 'keycard') {
      this._tone({ freq: 523.25, endFreq: 523.25, type: 'triangle', duration: 0.2, gain: 0.05 });
      this._tone({ freq: 659.25, endFreq: 659.25, type: 'sine', duration: 0.28, gain: 0.05, delay: 0.09 });
      this._tone({ freq: 783.99, endFreq: 783.99, type: 'sine', duration: 0.36, gain: 0.04, delay: 0.18 });
    } else if (type === 'almond') {
      this._tone({ freq: 392, endFreq: 470, type: 'sine', duration: 0.14, gain: 0.045 });
      this._tone({ freq: 587, endFreq: 640, type: 'sine', duration: 0.18, gain: 0.035, delay: 0.08 });
    } else {
      this._tone({ freq: 330, endFreq: 495, type: 'triangle', duration: 0.1, gain: 0.04 });
      this._tone({ freq: 660, endFreq: 660, type: 'sine', duration: 0.09, gain: 0.03, delay: 0.07 });
    }
  }

  containerOpen(style = 'drawer', intensity = 1) {
    const gain = clamp(intensity, 0, 1);
    if (gain < 0.03) return;
    if (style === 'drawer') {
      // Wooden rollers, then a soft hollow pop as the drawer reaches its stop.
      this._noiseBurst({ duration: 0.32, gain: 0.055 * gain, type: 'bandpass', freq: 520, endFreq: 280, q: 1.1, attack: 0.02 });
      this._tone({ freq: 142, endFreq: 108, type: 'triangle', duration: 0.28, gain: 0.032 * gain, attack: 0.02 });
      this._tone({ freq: 196, endFreq: 176, type: 'sine', duration: 0.09, gain: 0.03 * gain, delay: 0.27 });
    } else if (style === 'locker' || style === 'medcabinet') {
      // Metal latch, hinge squeak and the door swinging clear of the frame.
      this._tone({ freq: 920, endFreq: 620, type: 'square', duration: 0.06, gain: 0.022 * gain });
      this._noiseBurst({ duration: 0.35, gain: 0.045 * gain, type: 'highpass', freq: 1900, endFreq: 900, q: 1.2, delay: 0.05, attack: 0.02 });
      this._tone({ freq: 328, endFreq: 384, type: 'sawtooth', duration: 0.36, gain: 0.018 * gain, delay: 0.06, attack: 0.06 });
      this._tone({ freq: 108, endFreq: 92, type: 'triangle', duration: 0.16, gain: 0.028 * gain, delay: 0.32 });
    } else if (style === 'crate') {
      // Wooden lid levering open.
      this._noiseBurst({ duration: 0.42, gain: 0.062 * gain, type: 'bandpass', freq: 420, endFreq: 210, q: 1.4, attack: 0.03 });
      this._tone({ freq: 126, endFreq: 86, type: 'sawtooth', duration: 0.34, gain: 0.034 * gain, attack: 0.03 });
      this._tone({ freq: 74, endFreq: 61, type: 'sine', duration: 0.2, gain: 0.035 * gain, delay: 0.35 });
    } else {
      // Wooden cabinet doors.
      this._noiseBurst({ duration: 0.38, gain: 0.05 * gain, type: 'bandpass', freq: 500, endFreq: 260, q: 1.2, attack: 0.025 });
      this._tone({ freq: 154, endFreq: 112, type: 'triangle', duration: 0.3, gain: 0.032 * gain, attack: 0.03 });
      this._tone({ freq: 216, endFreq: 184, type: 'sine', duration: 0.12, gain: 0.024 * gain, delay: 0.3 });
    }
  }

  use(itemType) {
    if (itemType === 'almond') {
      this._tone({ freq: 240, endFreq: 320, type: 'sine', duration: 0.08, gain: 0.05 });
      this._tone({ freq: 300, endFreq: 420, type: 'sine', duration: 0.09, gain: 0.045, delay: 0.11 });
      this._tone({ freq: 380, endFreq: 540, type: 'sine', duration: 0.12, gain: 0.04, delay: 0.22 });
      this._tone({ freq: 523.25, endFreq: 659.25, type: 'sine', duration: 0.45, gain: 0.035, delay: 0.34 });
    } else {
      this._tone({ freq: 180, endFreq: 110, type: 'square', duration: 0.05, gain: 0.035 });
      this._tone({ freq: 300, endFreq: 740, type: 'triangle', duration: 0.22, gain: 0.04, delay: 0.06 });
      this._noiseBurst({ duration: 0.08, gain: 0.04, type: 'highpass', freq: 2200, q: 0.7, delay: 0.05 });
    }
  }

  doorUnlock() {
    this._tone({ freq: 72, endFreq: 44, type: 'square', duration: 0.28, gain: 0.09 });
    this._noiseBurst({ duration: 0.34, gain: 0.1, type: 'bandpass', freq: 900, endFreq: 260, q: 1.2, delay: 0.05 });
    this._tone({ freq: 392, endFreq: 392, type: 'sine', duration: 0.3, gain: 0.05, delay: 0.3 });
    this._tone({ freq: 587.33, endFreq: 587.33, type: 'sine', duration: 0.45, gain: 0.05, delay: 0.42 });
  }

  growl(intensity = 1) {
    const gain = clamp(intensity, 0, 1);
    if (gain < 0.05) return;
    this._tone({ freq: 68, endFreq: 36, type: 'sawtooth', duration: 0.85, gain: 0.13 * gain, attack: 0.15 });
    this._noiseBurst({ duration: 0.8, gain: 0.13 * gain, type: 'lowpass', freq: 240, endFreq: 90, q: 2.2, attack: 0.12 });
    this._tone({ freq: 104, endFreq: 53, type: 'square', duration: 0.7, gain: 0.025 * gain, attack: 0.2, delay: 0.1 });
  }

  // Each entity family gets its own procedural audio signature, so hearing
  // what is hunting you is information, not just noise.
  setAlarm(active) {
    if (this._alarmActive === Boolean(active)) return;
    this._alarmActive = Boolean(active);
    if (this._alarmTimer) {
      clearInterval(this._alarmTimer);
      this._alarmTimer = null;
    }
    if (!active || typeof window === 'undefined') return;
    this._alarmPhase = 0;
    // Level ! audio reference: an alarm that is LOUD, piercing and constant,
    // not a gentle chime. Stack a rising/falling hospital klaxon (saw + square
    // octave), a sub-bass throb and distress noise; alternate pitch direction
    // every beat so it sounds like a rotating emergency beacon.
    const pulse = () => {
      if (!this.ctx) return;
      const up = this._alarmPhase % 2 === 0;
      this._alarmPhase += 1;
      const lo = up ? 360 : 1020;
      const hi = up ? 1020 : 360;
      this._tone({ freq: lo, endFreq: hi, type: 'sawtooth', duration: 0.38, gain: 0.095, attack: 0.012 });
      this._tone({ freq: hi, endFreq: lo, type: 'square', duration: 0.3, gain: 0.042, delay: 0.38, attack: 0.008 });
      this._tone({ freq: up ? 96 : 82, endFreq: up ? 74 : 64, type: 'sawtooth', duration: 0.62, gain: 0.055, attack: 0.03 });
      this._tone({ freq: 46, endFreq: 44, type: 'sine', duration: 0.72, gain: 0.085, attack: 0.04 });
      this._noiseBurst({ duration: 0.2, gain: 0.038, type: 'highpass', freq: 1450, endFreq: 2300, q: 1.3 });
      this._noiseBurst({ duration: 0.55, gain: 0.022, type: 'bandpass', freq: 520, endFreq: 760, q: 1.8, delay: 0.2 });
    };
    pulse();
    this._alarmTimer = window.setInterval(pulse, 1350);
  }

  hallucination() {
    this._tone({ freq: 172, endFreq: 92, type: 'triangle', duration: 0.65, gain: 0.045, attack: 0.1 });
    this._tone({ freq: 392, endFreq: 280, type: 'sine', duration: 0.5, gain: 0.026, delay: 0.18, attack: 0.12 });
    this._noiseBurst({ duration: 0.6, gain: 0.032, type: 'bandpass', freq: 780, endFreq: 420, q: 2.2, attack: 0.14 });
  }

  // v1.21: one-shot surge when a living hunter first locks onto the player.
  // Layered under the heartbeat so pursuit has a clear audible start.
  chaseSting() {
    this._tone({ freq: 74, endFreq: 42, type: 'sawtooth', duration: 0.7, gain: 0.085, attack: 0.012 });
    this._tone({ freq: 148, endFreq: 96, type: 'triangle', duration: 0.55, gain: 0.04, delay: 0.04, attack: 0.02 });
    this._noiseBurst({ duration: 0.55, gain: 0.048, type: 'bandpass', freq: 520, endFreq: 2200, q: 1.3, attack: 0.08 });
  }

  entityCue(type = 'hound', intensity = 1) {
    const gain = clamp(intensity, 0, 1);
    this.cueCounts ??= {};
    this.cueCounts[type] = (this.cueCounts[type] ?? 0) + 1;
    this.lastCue = { type, gain };
    if (gain < 0.05) return;
    if (type === 'partygoer') {
      // A three-note, too-cheerful giggle trill.
      this._tone({ freq: 420, endFreq: 560, type: 'sine', duration: 0.12, gain: 0.05 * gain });
      this._tone({ freq: 560, endFreq: 470, type: 'sine', duration: 0.12, gain: 0.05 * gain, delay: 0.13 });
      this._tone({ freq: 470, endFreq: 660, type: 'sine', duration: 0.17, gain: 0.043 * gain, delay: 0.26 });
      this._noiseBurst({ duration: 0.3, gain: 0.025 * gain, type: 'bandpass', freq: 1600, endFreq: 2100, q: 3 });
    } else if (type === 'skinstealer') {
      // A sudden torn shriek as the disguise drops.
      this._tone({ freq: 520, endFreq: 180, type: 'sawtooth', duration: 0.5, gain: 0.07 * gain, attack: 0.02 });
      this._noiseBurst({ duration: 0.38, gain: 0.07 * gain, type: 'highpass', freq: 1900, endFreq: 600, q: 1.4, attack: 0.02 });
    } else if (type === 'faceling') {
      // A long, close, breathy whisper that has no mouth behind it.
      this._noiseBurst({ duration: 1.5, gain: 0.035 * gain, type: 'bandpass', freq: 720, endFreq: 420, q: 5, attack: 0.45 });
      this._tone({ freq: 148, endFreq: 138, type: 'sine', duration: 1.25, gain: 0.018 * gain, attack: 0.35 });
    } else if (type === 'bacteria') {
      // Metal-wire groan.
      this._tone({ freq: 86, endFreq: 70, type: 'square', duration: 1.1, gain: 0.09 * gain, attack: 0.18 });
      this._tone({ freq: 174, endFreq: 131, type: 'triangle', duration: 0.9, gain: 0.03 * gain, delay: 0.05, attack: 0.15 });
      this._noiseBurst({ duration: 0.9, gain: 0.06 * gain, type: 'bandpass', freq: 540, endFreq: 250, q: 3, attack: 0.1 });
    } else if (type === 'clump') {
      // Wet, rising, unstoppable squelch.
      this._tone({ freq: 58, endFreq: 96, type: 'sawtooth', duration: 0.55, gain: 0.11 * gain, attack: 0.03 });
      this._noiseBurst({ duration: 0.65, gain: 0.095 * gain, type: 'lowpass', freq: 480, endFreq: 140, q: 2.5, attack: 0.04 });
      this._tone({ freq: 115, endFreq: 190, type: 'square', duration: 0.4, gain: 0.028 * gain, delay: 0.08 });
    } else if (type === 'watcher') {
      // A thin glassy whine and a low, patient exhale from the dark.
      this._tone({ freq: 880, endFreq: 1240, type: 'sine', duration: 0.55, gain: 0.028 * gain, attack: 0.1 });
      this._noiseBurst({ duration: 0.8, gain: 0.04 * gain, type: 'highpass', freq: 2600, endFreq: 1400, q: 4, attack: 0.18 });
      this._tone({ freq: 72, endFreq: 58, type: 'sawtooth', duration: 0.7, gain: 0.05 * gain, attack: 0.12 });
    } else if (type === 'scratcher') {
      // Four fast claws scraping along a concrete wall.
      for (let i = 0; i < 4; i += 1) {
        this._noiseBurst({ duration: 0.11, gain: 0.07 * gain, type: 'highpass', freq: 2900, endFreq: 1100, q: 1.4, delay: i * 0.09, attack: 0.006 });
        this._tone({ freq: 1100 + i * 70, endFreq: 300, type: 'sawtooth', duration: 0.13, gain: 0.026 * gain, delay: i * 0.09, attack: 0.006 });
      }
    } else if (type === 'deathmoth') {
      // Papery wingbeats that speed up as it closes in.
      for (let i = 0; i < 7; i += 1) {
        this._noiseBurst({ duration: 0.075, gain: (0.048 + i * 0.004) * gain, type: 'bandpass', freq: 1250 + i * 80, endFreq: 700, q: 2.1, delay: i * 0.085, attack: 0.01 });
      }
      this._tone({ freq: 1560, endFreq: 1180, type: 'sine', duration: 0.8, gain: 0.018 * gain, delay: 0.15, attack: 0.12 });
    } else if (type === 'wretch') {
      // Low, wet, heavy breathing that breaks into a short growl.
      this._tone({ freq: 76, endFreq: 44, type: 'sawtooth', duration: 0.9, gain: 0.095 * gain, attack: 0.15 });
      this._noiseBurst({ duration: 0.95, gain: 0.07 * gain, type: 'lowpass', freq: 520, endFreq: 150, q: 2.1, attack: 0.1 });
      this._tone({ freq: 118, endFreq: 140, type: 'triangle', duration: 0.55, gain: 0.03 * gain, delay: 0.18, attack: 0.05 });
    } else if (type === 'bone_thief') {
      // Dry knuckles clicking as the thief scuttles away with your supplies.
      for (let i = 0; i < 6; i += 1) {
        this._noiseBurst({ duration: 0.06, gain: 0.06 * gain, type: 'bandpass', freq: 2400 - i * 120, endFreq: 1200, q: 4, delay: i * 0.075, attack: 0.004 });
        this._tone({ freq: 720 - i * 40, endFreq: 380, type: 'square', duration: 0.05, gain: 0.018 * gain, delay: i * 0.075 });
      }
      this._noiseBurst({ duration: 0.5, gain: 0.035 * gain, type: 'highpass', freq: 3200, endFreq: 1500, q: 1.5, delay: 0.2, attack: 0.05 });
    } else if (type === 'party_host') {
      // A wheezing, detuned party-organ chord with a low stamp underneath.
      this._tone({ freq: 196, endFreq: 190, type: 'square', duration: 1.1, gain: 0.045 * gain, attack: 0.08 });
      this._tone({ freq: 247, endFreq: 240, type: 'triangle', duration: 1.1, gain: 0.05 * gain, attack: 0.08 });
      this._tone({ freq: 311, endFreq: 300, type: 'sawtooth', duration: 0.95, gain: 0.032 * gain, delay: 0.06, attack: 0.1 });
      this._tone({ freq: 62, endFreq: 48, type: 'sine', duration: 0.55, gain: 0.09 * gain, delay: 0.3 });
    } else if (type === 'killjoy') {
      // A long, disappointed exhale that swallows the room tone.
      this._noiseBurst({ duration: 1.6, gain: 0.05 * gain, type: 'lowpass', freq: 900, endFreq: 240, q: 2.4, attack: 0.2 });
      this._tone({ freq: 246, endFreq: 164, type: 'sine', duration: 1.25, gain: 0.04 * gain, attack: 0.25 });
      this._tone({ freq: 123, endFreq: 92, type: 'triangle', duration: 1.1, gain: 0.03 * gain, delay: 0.12, attack: 0.2 });
    } else if (type === 'kitty') {
      // A small, sweet, slightly wrong meow.
      this._tone({ freq: 640, endFreq: 880, type: 'sine', duration: 0.18, gain: 0.055 * gain, attack: 0.02 });
      this._tone({ freq: 880, endFreq: 540, type: 'sine', duration: 0.28, gain: 0.05 * gain, delay: 0.17, attack: 0.04 });
      this._noiseBurst({ duration: 0.3, gain: 0.018 * gain, type: 'bandpass', freq: 1500, endFreq: 900, q: 3, delay: 0.1, attack: 0.03 });
    } else if (type === 'jester') {
      // A four-note carnival giggle and the jingle of a cap bell.
      for (let i = 0; i < 4; i += 1) {
        this._tone({ freq: 520 + (i % 2) * 140 - i * 24, endFreq: 680 - i * 30, type: 'triangle', duration: 0.11, gain: 0.055 * gain, delay: i * 0.12, attack: 0.01 });
      }
      for (let i = 0; i < 3; i += 1) {
        this._tone({ freq: 1480 + i * 120, endFreq: 1200, type: 'sine', duration: 0.2, gain: 0.02 * gain, delay: 0.36 + i * 0.1, attack: 0.004 });
      }
    } else if (type === 'window') {
      // Dry wooden slats rattling in an empty room, with a breath behind them.
      for (let i = 0; i < 4; i += 1) {
        this._noiseBurst({ duration: 0.09, gain: 0.05 * gain, type: 'bandpass', freq: 1200 + i * 80, endFreq: 760, q: 3.4, delay: i * 0.16, attack: 0.01 });
        this._tone({ freq: 260 - i * 12, endFreq: 180, type: 'triangle', duration: 0.14, gain: 0.025 * gain, delay: i * 0.16 + 0.02, attack: 0.01 });
      }
      this._noiseBurst({ duration: 1.1, gain: 0.035 * gain, type: 'lowpass', freq: 620, endFreq: 280, q: 3, delay: 0.2, attack: 0.3 });
    } else if (type === 'smiler') {
      this.smilerWake(gain * 0.8);
    } else {
      this.growl(gain);
    }
  }

  smilerWake(intensity = 1) {
    const gain = clamp(intensity, 0, 1);
    if (gain < 0.05) return;
    this._noiseBurst({ duration: 1.3, gain: 0.06 * gain, type: 'bandpass', freq: 2400, endFreq: 900, q: 3.5, attack: 0.5 });
    this._tone({ freq: 740, endFreq: 520, type: 'sine', duration: 0.9, gain: 0.018 * gain, attack: 0.35 });
  }

  smilerStun() {
    this._noiseBurst({ duration: 0.7, gain: 0.11, type: 'highpass', freq: 2400, endFreq: 700, q: 1.2, attack: 0.015 });
    this._tone({ freq: 1320, endFreq: 380, type: 'sawtooth', duration: 0.55, gain: 0.03 });
    this._tone({ freq: 880, endFreq: 220, type: 'sine', duration: 0.65, gain: 0.03, delay: 0.04 });
  }

  hurt() {
    this._noiseBurst({ duration: 0.28, gain: 0.2, type: 'lowpass', freq: 950, endFreq: 170, q: 0.8 });
    this._tone({ freq: 110, endFreq: 44, type: 'sawtooth', duration: 0.3, gain: 0.11 });
    this._tone({ freq: 420, endFreq: 210, type: 'triangle', duration: 0.14, gain: 0.045 });
  }

  death() {
    this._tone({ freq: 180, endFreq: 32, type: 'sawtooth', duration: 1.8, gain: 0.1, attack: 0.02 });
    this._noiseBurst({ duration: 1.6, gain: 0.14, type: 'lowpass', freq: 640, endFreq: 75, q: 1.4 });
    this._tone({ freq: 96, endFreq: 36, type: 'sine', duration: 2.1, gain: 0.08, delay: 0.25 });
  }

  /** A single entity's original first-person kill sting for the kill-cam. */
  killScare(type = 'hound') {
    // Shared impact / lunge layer.
    this._noiseBurst({ duration: 0.5, gain: 0.15, type: 'highpass', freq: 2200, endFreq: 620, q: 1.2, attack: 0.008 });
    this._tone({ freq: 240, endFreq: 60, type: 'sawtooth', duration: 0.55, gain: 0.11, attack: 0.01 });
    this._tone({ freq: 70, endFreq: 38, type: 'sine', duration: 1.45, gain: 0.14, delay: 0.15, attack: 0.02 });
    const flavor = {
      hound: () => {
        this._tone({ freq: 132, endFreq: 48, type: 'sawtooth', duration: 0.85, gain: 0.085, attack: 0.015 });
        this._noiseBurst({ duration: 0.7, gain: 0.1, type: 'bandpass', freq: 780, endFreq: 260, q: 1.4, attack: 0.01 });
      },
      smiler: () => {
        this._tone({ freq: 1480, endFreq: 2160, type: 'sine', duration: 0.7, gain: 0.04, attack: 0.03 });
        this._noiseBurst({ duration: 0.9, gain: 0.09, type: 'highpass', freq: 3200, endFreq: 1800, q: 3, attack: 0.03 });
      },
      skinstealer: () => {
        this._tone({ freq: 620, endFreq: 128, type: 'sawtooth', duration: 0.8, gain: 0.09, attack: 0.015 });
        this._noiseBurst({ duration: 0.65, gain: 0.11, type: 'bandpass', freq: 1700, endFreq: 420, q: 2.4, attack: 0.02 });
      },
      partygoer: () => {
        [740, 660, 520, 420].forEach((freq, index) => {
          this._tone({ freq, endFreq: freq * 0.72, type: 'sine', duration: 0.16, gain: 0.06, delay: index * 0.11, attack: 0.015 });
        });
        this._noiseBurst({ duration: 0.55, gain: 0.07, type: 'bandpass', freq: 1900, endFreq: 900, q: 3.2, attack: 0.02 });
      },
      faceling: () => {
        this._noiseBurst({ duration: 1.2, gain: 0.085, type: 'bandpass', freq: 640, endFreq: 320, q: 5, attack: 0.25 });
        this._tone({ freq: 150, endFreq: 112, type: 'sine', duration: 1.3, gain: 0.03, attack: 0.2 });
      },
      bacteria: () => {
        for (let i = 0; i < 3; i += 1) {
          this._tone({ freq: 90 + i * 44, endFreq: 58 + i * 16, type: 'square', duration: 0.8, gain: 0.065, delay: i * 0.07, attack: 0.02 });
        }
        this._noiseBurst({ duration: 0.95, gain: 0.1, type: 'highpass', freq: 3100, endFreq: 900, q: 1.3, attack: 0.02 });
      },
      clump: () => {
        this._tone({ freq: 56, endFreq: 102, type: 'sawtooth', duration: 0.7, gain: 0.11, attack: 0.02 });
        this._noiseBurst({ duration: 1.05, gain: 0.12, type: 'lowpass', freq: 520, endFreq: 120, q: 2.6, attack: 0.03 });
        this._tone({ freq: 170, endFreq: 86, type: 'triangle', duration: 0.45, gain: 0.045, delay: 0.2 });
      },
      watcher: () => {
        for (let i = 0; i < 5; i += 1) {
          this._noiseBurst({ duration: 0.1, gain: 0.06, type: 'highpass', freq: 3400 + i * 180, endFreq: 1600, q: 2, delay: 0.14 + i * 0.055, attack: 0.004 });
        }
        this._tone({ freq: 1180, endFreq: 640, type: 'sine', duration: 0.85, gain: 0.04, delay: 0.08, attack: 0.02 });
      },
      scratcher: () => {
        for (let i = 0; i < 5; i += 1) {
          this._noiseBurst({ duration: 0.12, gain: 0.09, type: 'highpass', freq: 2900, endFreq: 800, q: 1.4, delay: i * 0.07, attack: 0.004 });
          this._tone({ freq: 1300 - i * 90, endFreq: 280, type: 'sawtooth', duration: 0.12, gain: 0.035, delay: i * 0.07, attack: 0.004 });
        }
      },
      deathmoth: () => {
        for (let i = 0; i < 9; i += 1) {
          this._noiseBurst({ duration: 0.075, gain: 0.08, type: 'bandpass', freq: 1200 + i * 140, endFreq: 600, q: 2.1, delay: i * 0.065, attack: 0.008 });
        }
        this._tone({ freq: 1720, endFreq: 980, type: 'sine', duration: 0.9, gain: 0.035, delay: 0.12, attack: 0.02 });
      },
      wretch: () => {
        this._tone({ freq: 88, endFreq: 36, type: 'sawtooth', duration: 1.05, gain: 0.11, attack: 0.03 });
        this._noiseBurst({ duration: 1.1, gain: 0.1, type: 'lowpass', freq: 540, endFreq: 110, q: 2.2, attack: 0.04 });
        this._tone({ freq: 196, endFreq: 104, type: 'square', duration: 0.52, gain: 0.035, delay: 0.1, attack: 0.04 });
      },
    };
    (flavor[type] ?? flavor.hound)();
  }

  win() {
    [261.63, 329.63, 392, 523.25, 659.25].forEach((freq, index) => {
      this._tone({ freq, endFreq: freq, type: 'triangle', duration: 1.2, gain: 0.055, delay: index * 0.19, attack: 0.05 });
      this._tone({ freq: freq / 2, endFreq: freq / 2, type: 'sine', duration: 1.4, gain: 0.035, delay: index * 0.19, attack: 0.08 });
    });
  }

  levelDown() {
    this._noiseBurst({ duration: 1.5, gain: 0.12, type: 'lowpass', freq: 1200, endFreq: 90, q: 1.2, attack: 0.3 });
    this._tone({ freq: 98, endFreq: 49, type: 'sine', duration: 1.6, gain: 0.07, attack: 0.2 });
    this._tone({ freq: 392, endFreq: 523.25, type: 'triangle', duration: 0.8, gain: 0.035, delay: 0.65, attack: 0.05 });
  }

  _heartbeat(intensity) {
    const gain = 0.07 + intensity * 0.12;
    this._tone({ freq: 62, endFreq: 38, type: 'sine', duration: 0.16, gain, attack: 0.015 });
    this._tone({ freq: 54, endFreq: 34, type: 'sine', duration: 0.2, gain: gain * 0.72, delay: 0.2, attack: 0.02 });
  }

  update(dt, { threat = 0, sanity = 100 } = {}) {
    if (!this.ctx || this.ctx.state !== 'running') return;
    const clampedThreat = clamp(threat, 0, 1);
    this.heartClock -= dt;
    if (clampedThreat > 0.06 && this.heartClock <= 0) {
      this._heartbeat(clampedThreat);
      this.heartClock = 1.05 - clampedThreat * 0.52;
    } else if (clampedThreat <= 0.06 && this.heartClock <= 0) {
      this.heartClock = 0.4;
    }

    // Low sanity: faint glassy pulse and occasional whispers.
    const fear = clamp((45 - sanity) / 45, 0, 1);
    this.lowSanityClock -= dt;
    if (fear > 0.05 && this.lowSanityClock <= 0) {
      this.lowSanityClock = 5.5 - fear * 3;
      this.lowSanityPulses += 1;
      this._tone({ freq: 880 + Math.random() * 240, endFreq: 620 + Math.random() * 200, type: 'sine', duration: 1.8, gain: 0.012 + fear * 0.025, attack: 0.45 });
      this._tone({ freq: 932, endFreq: 680, type: 'sine', duration: 2.1, gain: 0.008 + fear * 0.018, attack: 0.5, delay: 0.16 });
      this._noiseBurst({ duration: 1.2, gain: 0.018 + fear * 0.035, type: 'bandpass', freq: 1900, endFreq: 1200, q: 4, attack: 0.5, delay: 0.25 });
    }

    if (this.theme === 'warehouse') {
      this.creakClock -= dt;
      if (this.creakClock <= 0) {
        this.creakClock = 7 + Math.random() * 10;
        this._tone({ freq: 150 + Math.random() * 100, endFreq: 80 + Math.random() * 40, type: 'sawtooth', duration: 0.7, gain: 0.012, attack: 0.2 });
        this._noiseBurst({ duration: 0.4, gain: 0.02, type: 'bandpass', freq: 1100 + Math.random() * 900, endFreq: 640, q: 8, attack: 0.12 });
      }
    }
  }
}
