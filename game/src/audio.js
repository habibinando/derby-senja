// Derby Senja — every sound is synthesized with WebAudio, no audio files.
// The bank is created on the first user gesture (browsers block audio
// before that) and stays silent when muted.
export class SoundBank {
  constructor() {
    this.ctx = null;
    this.muted = false;
  }

  /** Call from a click or keypress: unlocks the AudioContext. */
  unlock() {
    if (!this.ctx) {
      try {
        const AudioContext = window.AudioContext || window.webkitAudioContext;
        this.ctx = new AudioContext();
      } catch {
        this.ctx = null;
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  }

  toggleMute() {
    this.muted = !this.muted;
    return this.muted;
  }

  /** A short burst of filtered noise, the raw material for kicks and crowd. */
  noiseBurst({ duration = 0.2, frequency = 1200, gain = 0.25, type = 'bandpass' } = {}) {
    if (!this.ctx || this.muted) return;
    const ctx = this.ctx;
    const length = Math.max(1, Math.floor(ctx.sampleRate * duration));
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) data[i] = Math.random() * 2 - 1;
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = type;
    filter.frequency.value = frequency;
    const amp = ctx.createGain();
    amp.gain.setValueAtTime(gain, ctx.currentTime);
    amp.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + duration);
    source.connect(filter).connect(amp).connect(ctx.destination);
    source.start();
  }

  /** A pure tone that slides from one pitch to another. */
  tone({ from = 440, to = 440, duration = 0.15, gain = 0.2, type = 'sine' } = {}) {
    if (!this.ctx || this.muted) return;
    const ctx = this.ctx;
    const osc = ctx.createOscillator();
    osc.type = type;
    osc.frequency.setValueAtTime(from, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(Math.max(1, to), ctx.currentTime + duration);
    const amp = ctx.createGain();
    amp.gain.setValueAtTime(gain, ctx.currentTime);
    amp.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + duration);
    osc.connect(amp).connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + duration + 0.02);
  }

  /** Boot thump + click when a foot meets the ball. */
  kick(power = 1) {
    this.tone({ from: 150, to: 55, duration: 0.12, gain: 0.28 * power, type: 'sine' });
    this.noiseBurst({ duration: 0.06, frequency: 900, gain: 0.18 * power });
  }

  /** A referee whistle: two sharp blasts. */
  whistle(blasts = 1) {
    for (let i = 0; i < blasts; i++) {
      const delay = i * 0.28;
      setTimeout(() => {
        this.tone({ from: 2350, to: 2250, duration: 0.22, gain: 0.14, type: 'square' });
      }, delay * 1000);
    }
  }

  /** The long triple blast that ends the match. */
  fullTimeWhistle() {
    this.whistle(3);
  }

  /** A rising swell of crowd noise after a goal. */
  crowdCheer() {
    this.noiseBurst({ duration: 1.6, frequency: 700, gain: 0.3, type: 'bandpass' });
    this.noiseBurst({ duration: 1.2, frequency: 1400, gain: 0.14, type: 'highpass' });
    this.tone({ from: 523, to: 784, duration: 0.5, gain: 0.1, type: 'triangle' });
  }

  /** A soft blip for buttons and switching players. */
  click() {
    this.tone({ from: 660, to: 880, duration: 0.07, gain: 0.12, type: 'triangle' });
  }
}
