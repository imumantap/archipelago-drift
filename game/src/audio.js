// Synthesised sound with WebAudio — no audio files. A low engine hum that
// follows the throttle, rising scan pings, a bright discovery chime, and
// dull thuds for hull damage. Starts on the first user gesture.

export function createAudio() {
  let ctx = null;
  let engineGain = null;
  let lastScanPing = 0;

  function ensureContext() {
    if (ctx) return true;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return false;
    ctx = new AC();
    const osc = ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.value = 55;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 240;
    engineGain = ctx.createGain();
    engineGain.gain.value = 0;
    osc.connect(filter).connect(engineGain).connect(ctx.destination);
    osc.start();
    return true;
  }

  function tone(freq, seconds, type, volume, slideTo) {
    if (!ensureContext()) return;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type || 'sine';
    osc.frequency.setValueAtTime(freq, ctx.currentTime);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, ctx.currentTime + seconds);
    gain.gain.setValueAtTime(volume || 0.08, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + seconds);
    osc.connect(gain).connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + seconds);
  }

  return {
    /** Engine hum follows the throttle; call every frame. */
    setEngine(burning) {
      if (!ctx || !engineGain) return;
      engineGain.gain.setTargetAtTime(burning ? 0.05 : 0.0, ctx.currentTime, 0.08);
    },
    scanPing(progress) {
      const now = performance.now();
      if (now - lastScanPing < 260) return;
      lastScanPing = now;
      tone(520 + progress * 420, 0.12, 'sine', 0.05);
    },
    discovery() {
      tone(660, 0.18, 'sine', 0.09);
      setTimeout(() => tone(880, 0.22, 'sine', 0.09), 110);
      setTimeout(() => tone(1320, 0.3, 'sine', 0.07), 230);
    },
    relic() {
      tone(523, 0.25, 'triangle', 0.1);
      setTimeout(() => tone(784, 0.25, 'triangle', 0.1), 140);
      setTimeout(() => tone(1046, 0.45, 'triangle', 0.1), 280);
    },
    damage() {
      tone(110, 0.16, 'square', 0.06, 60);
    },
    dock() {
      tone(392, 0.15, 'sine', 0.07);
      setTimeout(() => tone(587, 0.2, 'sine', 0.07), 120);
    },
    upgrade() {
      tone(440, 0.12, 'triangle', 0.08);
      setTimeout(() => tone(660, 0.2, 'triangle', 0.08), 100);
    },
    win() {
      [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => tone(f, 0.4, 'triangle', 0.09), i * 160));
    },
    lose() {
      tone(330, 0.5, 'sawtooth', 0.06, 110);
    },
    unlock() {
      ensureContext();
      if (ctx && ctx.state === 'suspended') ctx.resume();
    },
  };
}
