export class SoundEngine {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.engineOsc = null;
    this.engineSub = null;
    this.engineGain = null;
    this.driftGain = null;
    this.stepTimer = 0;
  }

  init() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume();
      return;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();

    // Car Engine synth
    this.engineGain = this.ctx.createGain();
    this.engineGain.gain.value = 0.0;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 340;

    this.engineOsc = this.ctx.createOscillator();
    this.engineOsc.type = 'sawtooth';
    this.engineOsc.frequency.value = 55;

    this.engineSub = this.ctx.createOscillator();
    this.engineSub.type = 'triangle';
    this.engineSub.frequency.value = 28;

    this.engineOsc.connect(filter);
    this.engineSub.connect(filter);
    filter.connect(this.engineGain);
    this.engineGain.connect(this.ctx.destination);

    this.engineOsc.start();
    this.engineSub.start();

    // Drift tire screech (filtered noise)
    const bufSize = this.ctx.sampleRate;
    const noiseBuf = this.ctx.createBuffer(1, bufSize, this.ctx.sampleRate);
    const data = noiseBuf.getChannelData(0);
    for (let i = 0; i < bufSize; i++) data[i] = Math.random() * 2 - 1;
    const noise = this.ctx.createBufferSource();
    noise.buffer = noiseBuf;
    noise.loop = true;

    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 1350;
    bp.Q.value = 4.0;

    this.driftGain = this.ctx.createGain();
    this.driftGain.gain.value = 0;

    noise.connect(bp);
    bp.connect(this.driftGain);
    this.driftGain.connect(this.ctx.destination);
    noise.start();
  }

  setMuted(m) {
    this.muted = m;
    if (this.engineGain && m) this.engineGain.gain.value = 0;
    if (this.driftGain && m) this.driftGain.gain.value = 0;
  }

  updateCar(inCar, speedKmh, throttle, drifting, nitro) {
    if (!this.ctx || !this.engineGain) return;
    if (this.muted || !inCar) {
      this.engineGain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.08);
      this.driftGain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.05);
      return;
    }
    const norm = Math.min(1, Math.abs(speedKmh) / 220);
    const gearMod = (Math.abs(speedKmh) % 45) / 45;
    const baseFreq = 46 + norm * 85 + gearMod * 38 + (throttle ? 14 : 0) + (nitro ? 35 : 0);
    this.engineOsc.frequency.setTargetAtTime(baseFreq, this.ctx.currentTime, 0.05);
    this.engineSub.frequency.setTargetAtTime(baseFreq * 0.5, this.ctx.currentTime, 0.05);
    const vol = 0.045 + norm * 0.05 + (throttle ? 0.025 : 0);
    this.engineGain.gain.setTargetAtTime(vol, this.ctx.currentTime, 0.06);

    const screech = (drifting && Math.abs(speedKmh) > 25) ? 0.06 : 0;
    this.driftGain.gain.setTargetAtTime(screech, this.ctx.currentTime, 0.05);
  }

  playFootstep(dt, moving, sprinting) {
    if (!this.ctx || this.muted || !moving) return;
    this.stepTimer -= dt;
    if (this.stepTimer <= 0) {
      this.stepTimer = sprinting ? 0.28 : 0.42;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(110, this.ctx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(42, this.ctx.currentTime + 0.06);
      g.gain.setValueAtTime(0.06, this.ctx.currentTime);
      g.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + 0.07);
      osc.connect(g);
      g.connect(this.ctx.destination);
      osc.start();
      osc.stop(this.ctx.currentTime + 0.07);
    }
  }

  playHorn() {
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime;
    [340, 425].forEach(f => {
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.value = f;
      g.gain.setValueAtTime(0.07, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.35);
      osc.connect(g);
      g.connect(this.ctx.destination);
      osc.start(t);
      osc.stop(t + 0.36);
    });
  }

  playChime(success = true) {
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime;
    const notes = success ? [523, 659, 784, 1046] : [330, 260];
    notes.forEach((f, idx) => {
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.value = f;
      g.gain.setValueAtTime(0.09, t + idx * 0.09);
      g.gain.exponentialRampToValueAtTime(0.001, t + idx * 0.09 + 0.22);
      osc.connect(g);
      g.connect(this.ctx.destination);
      osc.start(t + idx * 0.09);
      osc.stop(t + idx * 0.09 + 0.24);
    });
  }
}
