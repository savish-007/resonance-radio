(function (global) {
  'use strict';

  class RadioAudioEngine {
    constructor() {
      this.ctx = null;
      this.enabled = false;
      this.noiseGain = null;
      this.signalGain = null;
      this.signalOsc = null;
      this.subOsc = null;
      this.masterGain = null;
    }

    init() {
      if (this.ctx) return;
      const AudioCtx = global.AudioContext || global.webkitAudioContext;
      if (!AudioCtx) return;

      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = 0.0;
      this.masterGain.connect(this.ctx.destination);

      // Filtered white noise for radio static
      const bufferSize = this.ctx.sampleRate * 2;
      const noiseBuffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
      const data = noiseBuffer.getChannelData(0);
      for (let i = 0; i < bufferSize; i++) {
        data[i] = Math.random() * 2 - 1;
      }

      const noiseSrc = this.ctx.createBufferSource();
      noiseSrc.buffer = noiseBuffer;
      noiseSrc.loop = true;

      const bandpass = this.ctx.createBiquadFilter();
      bandpass.type = 'bandpass';
      bandpass.frequency.value = 1100;
      bandpass.Q.value = 0.9;

      this.noiseGain = this.ctx.createGain();
      this.noiseGain.gain.value = 0.08;

      noiseSrc.connect(bandpass);
      bandpass.connect(this.noiseGain);
      this.noiseGain.connect(this.masterGain);
      noiseSrc.start();

      // Warm station carrier tone (audible harmonic pair)
      this.signalOsc = this.ctx.createOscillator();
      this.signalOsc.type = 'sine';
      this.signalOsc.frequency.value = 440;

      this.subOsc = this.ctx.createOscillator();
      this.subOsc.type = 'triangle';
      this.subOsc.frequency.value = 660;

      this.signalGain = this.ctx.createGain();
      this.signalGain.gain.value = 0.0;

      const subGain = this.ctx.createGain();
      subGain.gain.value = 0.25;

      this.signalOsc.connect(this.signalGain);
      this.subOsc.connect(subGain);
      subGain.connect(this.signalGain);
      this.signalGain.connect(this.masterGain);

      this.signalOsc.start();
      this.subOsc.start();
    }

    setEnabled(flag) {
      this.enabled = Boolean(flag);
      if (this.enabled) {
        this.init();
        if (this.ctx && this.ctx.state === 'suspended') {
          this.ctx.resume().catch(() => {});
        }
      }
      if (this.masterGain && this.ctx) {
        const now = this.ctx.currentTime;
        this.masterGain.gain.setTargetAtTime(this.enabled ? 0.35 : 0.0, now, 0.05);
      }
      return this.enabled;
    }

    updateReception(clarityPct, targetFreq_kHz) {
      if (!this.enabled || !this.ctx || !this.noiseGain || !this.signalGain) return;
      const clarity = Math.max(0, Math.min(1, clarityPct / 100));
      const now = this.ctx.currentTime;

      // Static drops sharply as clarity approaches 100%
      const staticLevel = 0.14 * Math.pow(1 - clarity, 1.4) + 0.004;
      const carrierLevel = 0.16 * Math.pow(clarity, 1.8);

      // Pitch subtly reflects station band
      const baseHz = 260 + ((targetFreq_kHz - 500) / 1100) * 260;
      this.signalOsc.frequency.setTargetAtTime(baseHz, now, 0.08);
      this.subOsc.frequency.setTargetAtTime(baseHz * 1.5, now, 0.08);

      this.noiseGain.gain.setTargetAtTime(staticLevel, now, 0.06);
      this.signalGain.gain.setTargetAtTime(carrierLevel, now, 0.06);
    }

    playLockChime() {
      if (!this.enabled || !this.ctx) return;
      const notes = [523.25, 659.25, 783.99, 1046.5];
      const start = this.ctx.currentTime;
      notes.forEach((freq, idx) => {
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = 'sine';
        osc.frequency.value = freq;
        gain.gain.setValueAtTime(0.001, start + idx * 0.075);
        gain.gain.exponentialRampToValueAtTime(0.18, start + idx * 0.075 + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.001, start + idx * 0.075 + 0.32);
        osc.connect(gain);
        gain.connect(this.masterGain);
        osc.start(start + idx * 0.075);
        osc.stop(start + idx * 0.075 + 0.35);
      });
    }
  }

  global.RadioAudioEngine = RadioAudioEngine;
})(window);
