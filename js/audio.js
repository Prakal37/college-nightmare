/**
 * AudioSystem - fully synthesized WebAudio sound effects and ambient pads.
 * No audio files needed. The AudioContext is created lazily on the first user
 * gesture so browser autoplay rules are respected.
 */

const THEME_CHORDS = {
  menu: [110.0, 164.81, 220.0, 261.63],
  campus: [130.81, 196.0, 261.63, 329.63],
  forest: [98.0, 146.83, 196.0, 233.08],
  shadow: [82.41, 123.47, 146.83, 207.65],
  throne: [73.42, 110.0, 146.83, 174.61],
  graduation: [130.81, 164.81, 196.0, 261.63, 329.63],
};

export class AudioSystem {
  constructor(settings = {}) {
    this.ctx = null;
    this.master = null;
    this.musicGain = null;
    this.sfxGain = null;
    this.muted = Boolean(settings.muted);
    this.musicVolume = Number.isFinite(settings.music) ? settings.music : 0.45;
    this.sfxVolume = Number.isFinite(settings.sfx) ? settings.sfx : 0.7;
    this.theme = null;
    this.ambient = null;
    this.failed = false;
    this.volumeNode = null;
  }

  /** Create the AudioContext. Safe to call repeatedly; must follow a user gesture. */
  unlock() {
    if (this.failed) return;
    try {
      if (!this.ctx) {
        const Ctx = window.AudioContext || window.webkitAudioContext;
        if (!Ctx) {
          this.failed = true;
          return;
        }
        this.ctx = new Ctx();
        this.master = this.ctx.createGain();
        this.master.gain.value = this.muted ? 0 : 1;
        this.master.connect(this.ctx.destination);

        this.musicGain = this.ctx.createGain();
        this.musicGain.gain.value = this.musicVolume;
        this.musicGain.connect(this.master);

        this.sfxGain = this.ctx.createGain();
        this.sfxGain.gain.value = this.sfxVolume;
        this.sfxGain.connect(this.master);
      }
      if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
      if (this.theme && !this.ambient) this._startAmbient(this.theme);
    } catch (err) {
      this.failed = true;
      console.warn('[College Nightmare] Audio unavailable:', err);
    }
  }

  applySettings(settings = {}) {
    if (typeof settings.muted === 'boolean') this.muted = settings.muted;
    if (Number.isFinite(Number(settings.music))) this.musicVolume = Math.max(0, Math.min(1, Number(settings.music)));
    if (Number.isFinite(Number(settings.sfx))) this.sfxVolume = Math.max(0, Math.min(1, Number(settings.sfx)));
    if (this.master) this.master.gain.value = this.muted ? 0 : 1;
    if (this.musicGain) this.musicGain.gain.value = this.musicVolume;
    if (this.sfxGain) this.sfxGain.gain.value = this.sfxVolume;
  }

  toggleMute() {
    this.muted = !this.muted;
    if (this.master) this.master.gain.value = this.muted ? 0 : 1;
    return this.muted;
  }

  /* ------------------------------------------------------------------ */
  /*  Ambient pads                                                       */
  /* ------------------------------------------------------------------ */

  setTheme(theme) {
    if (theme === this.theme) return;
    this.theme = theme;
    this._stopAmbient();
    if (!theme) return;
    if (this.ctx) this._startAmbient(theme);
  }

  _startAmbient(theme) {
    const chord = THEME_CHORDS[theme];
    if (!chord || !this.ctx) return;
    try {
      const ctx = this.ctx;
      const out = ctx.createGain();
      out.gain.value = 0;
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 620;
      filter.Q.value = 0.8;
      out.connect(filter);
      filter.connect(this.musicGain);
      out.gain.linearRampToValueAtTime(0.16, ctx.currentTime + 2.2);

      const oscs = [];
      chord.forEach((freq, i) => {
        const osc = ctx.createOscillator();
        osc.type = i % 2 === 0 ? 'sine' : 'triangle';
        osc.frequency.value = freq * (i === chord.length - 1 ? 2 : 1);
        osc.detune.value = (i % 2 ? 1 : -1) * 5;
        const g = ctx.createGain();
        g.gain.value = i === 0 ? 0.5 : 0.22;
        osc.connect(g);
        g.connect(out);
        osc.start();
        oscs.push(osc);
      });

      // Slow filter sweep for a breathing, eerie pad.
      const lfo = ctx.createOscillator();
      lfo.type = 'sine';
      lfo.frequency.value = 0.09;
      const lfoGain = ctx.createGain();
      lfoGain.gain.value = 190;
      lfo.connect(lfoGain);
      lfoGain.connect(filter.frequency);
      lfo.start();
      oscs.push(lfo);

      this.ambient = { out, oscs, filter };
    } catch (err) {
      console.warn('[College Nightmare] Ambient failed:', err);
    }
  }

  _stopAmbient() {
    if (!this.ambient || !this.ctx) {
      this.ambient = null;
      return;
    }
    const { out, oscs } = this.ambient;
    try {
      const now = this.ctx.currentTime;
      out.gain.cancelScheduledValues(now);
      out.gain.setValueAtTime(Math.max(out.gain.value, 0.0001), now);
      out.gain.exponentialRampToValueAtTime(0.0001, now + 0.35);
      for (const osc of oscs) osc.stop(now + 0.45);
    } catch {
      /* ignore */
    }
    this.ambient = null;
  }

  /* ------------------------------------------------------------------ */
  /*  Sound effects                                                      */
  /* ------------------------------------------------------------------ */

  _tone(freq, start, dur, type = 'sine', vol = 0.18, slideTo = null) {
    if (!this.ctx || !this.sfxGain) return;
    try {
      const ctx = this.ctx;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, start);
      if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), start + dur);
      g.gain.setValueAtTime(0.0001, start);
      g.gain.exponentialRampToValueAtTime(vol, start + Math.min(0.02, dur * 0.25));
      g.gain.exponentialRampToValueAtTime(0.0001, start + dur);
      osc.connect(g);
      g.connect(this.sfxGain);
      osc.start(start);
      osc.stop(start + dur + 0.05);
    } catch {
      /* ignore */
    }
  }

  play(name) {
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime + 0.01;
    switch (name) {
      case 'click':
        this._tone(680, t, 0.06, 'triangle', 0.12, 520);
        break;
      case 'hover':
        this._tone(880, t, 0.035, 'sine', 0.05);
        break;
      case 'collect':
        this._tone(660, t, 0.1, 'sine', 0.16);
        this._tone(990, t + 0.08, 0.16, 'sine', 0.16);
        break;
      case 'correct':
        this._tone(523.25, t, 0.13, 'triangle', 0.16);
        this._tone(659.25, t + 0.09, 0.13, 'triangle', 0.16);
        this._tone(783.99, t + 0.18, 0.26, 'triangle', 0.18);
        break;
      case 'wrong':
        this._tone(233.08, t, 0.2, 'sawtooth', 0.1, 155.56);
        this._tone(174.61, t + 0.16, 0.3, 'sawtooth', 0.09, 110);
        break;
      case 'step':
        this._tone(523.25, t, 0.1, 'sine', 0.14);
        this._tone(783.99, t + 0.09, 0.18, 'sine', 0.14);
        break;
      case 'mission':
        [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => this._tone(f, t + i * 0.085, 0.3, 'triangle', 0.15));
        break;
      case 'world':
        [392, 523.25, 659.25, 783.99, 1046.5, 1318.5].forEach((f, i) => this._tone(f, t + i * 0.11, 0.42, 'triangle', 0.15));
        break;
      case 'bell':
        this._tone(880, t, 1.1, 'sine', 0.2);
        this._tone(1320, t, 0.8, 'sine', 0.08);
        this._tone(880, t + 0.32, 1.0, 'sine', 0.14);
        break;
      case 'fail':
        this._tone(196, t, 0.28, 'sawtooth', 0.12, 130.81);
        this._tone(146.83, t + 0.2, 0.45, 'sawtooth', 0.11, 98);
        break;
      case 'tick':
        this._tone(1200, t, 0.04, 'square', 0.05);
        break;
      case 'boss':
        this._tone(110, t, 0.5, 'sawtooth', 0.14, 55);
        this._tone(440, t + 0.05, 0.7, 'sine', 0.08, 880);
        break;
      case 'unlock':
        [659.25, 880, 1174.66].forEach((f, i) => this._tone(f, t + i * 0.08, 0.3, 'sine', 0.13));
        break;
      default:
        break;
    }
  }
}
