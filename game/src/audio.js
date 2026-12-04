// STARFALL PROSPECT — sound. Tiny synthesized bleeps through WebAudio,
// no audio files at all. The context is created on the first user gesture
// (browsers block audio before that) and every cue is a short oscillator
// envelope. M toggles mute.
export function createAudio() {
  let ctx = null;
  let muted = false;

  function ensure() {
    if (!ctx) {
      try {
        const AudioContext = window.AudioContext || window.webkitAudioContext;
        if (AudioContext) ctx = new AudioContext();
      } catch {
        ctx = null;
      }
    }
    if (ctx && ctx.state === 'suspended') ctx.resume().catch(() => {});
    return ctx;
  }

  function tone(freq, duration, type, gainValue, slideTo) {
    if (muted) return;
    const ac = ensure();
    if (!ac) return;
    const now = ac.currentTime;
    const osc = ac.createOscillator();
    const gain = ac.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, now + duration);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(gainValue, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(gain).connect(ac.destination);
    osc.start(now);
    osc.stop(now + duration + 0.05);
  }

  return {
    unlock() { ensure(); },
    toggleMute() { muted = !muted; return muted; },
    get muted() { return muted; },
    // Two-note chime when a scan completes and a find lands.
    discovery() {
      tone(660, 0.16, 'sine', 0.12);
      setTimeout(() => tone(990, 0.28, 'sine', 0.12), 90);
    },
    // Soft blip while a scan is running.
    scanTick() { tone(440, 0.06, 'triangle', 0.05); },
    // Low thud on an asteroid hit.
    thud() { tone(110, 0.18, 'sawtooth', 0.14, 55); },
    // Rising arpeggio for mission complete.
    fanfare() {
      [523, 659, 784, 1047].forEach((f, i) =>
        setTimeout(() => tone(f, 0.3, 'sine', 0.1), i * 110));
    },
    // Flat buzz for game over.
    fail() { tone(220, 0.5, 'square', 0.07, 110); },
    // Click for docking / refuel start.
    dock() { tone(520, 0.1, 'sine', 0.09, 780); },
  };
}
