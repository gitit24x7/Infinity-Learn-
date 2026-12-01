/* =====================================================================
   AUDIO — soft sounds generated with the Web Audio API (no files).
   Off by default; the store flips `enabled`.
   ===================================================================== */
export const SFX = {
  enabled: false,
  ctx: null as AudioContext | null,
  last: 0,
  ensure(): AudioContext | null {
    if (!this.ctx) {
      const C = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (C) this.ctx = new C();
    }
    return this.ctx;
  },
  tone(freq: number, dur: number, gain: number, type: OscillatorType = "sine", when = 0) {
    if (!this.enabled) return; const c = this.ensure(); if (!c) return;
    const t = c.currentTime + when, o = c.createOscillator(), g = c.createGain();
    o.type = type; o.frequency.value = freq;
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(gain, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(c.destination); o.start(t); o.stop(t + dur + 0.05);
  },
  /** gentle click when a token or step completes (throttled) */
  click() { const now = performance.now(); if (now - this.last < 70) return; this.last = now; this.tone(1400, 0.03, 0.025, "triangle"); },
  /** resonant chord when a puzzle is solved */
  solve() { this.tone(392, 1.6, 0.06); this.tone(587.3, 1.6, 0.04, "sine", 0.08); this.tone(784, 1.8, 0.025, "sine", 0.16); }
};
export const reduceMotion = typeof window !== "undefined" && !!window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;
