// audio.js — tiny WebAudio synth: every sound is an oscillator blip, so the
// game ships no audio files and works offline. The context is created on
// the first player input (browser autoplay rules), M mutes, and a soft
// two-note harbour ambience loops underneath while you fish.

export function createAudio() {
  let ctx = null, master = null, muted = false, ambientTimer = null;

  function ensure() {
    if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return true; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return false;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = muted ? 0 : 0.5;
    master.connect(ctx.destination);
    startAmbience();
    return true;
  }

  function tone(freq, dur, type = 'sine', vol = 0.22, slideTo = null, delay = 0) {
    if (!ctx || muted) return;
    const t0 = ctx.currentTime + delay;
    const osc = ctx.createOscillator(), gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
    gain.gain.setValueAtTime(vol, t0);
    gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    osc.connect(gain); gain.connect(master);
    osc.start(t0); osc.stop(t0 + dur + 0.02);
  }

  function noise(dur, vol = 0.16, delay = 0) {
    if (!ctx || muted) return;
    const t0 = ctx.currentTime + delay;
    const buffer = ctx.createBuffer(1, ctx.sampleRate * dur, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / data.length);
    const src = ctx.createBufferSource(); src.buffer = buffer;
    const filter = ctx.createBiquadFilter(); filter.type = 'lowpass'; filter.frequency.value = 900;
    const gain = ctx.createGain(); gain.gain.value = vol;
    src.connect(filter); filter.connect(gain); gain.connect(master);
    src.start(t0);
  }

  // Gentle waves + a distant gull cry every few seconds.
  function startAmbience() {
    const loop = () => {
      noise(1.6, 0.045);
      if (Math.random() < 0.4) tone(1350, 0.35, 'sine', 0.035, 980, 0.5);
      ambientTimer = setTimeout(loop, 2600 + Math.random() * 2200);
    };
    loop();
  }

  const sounds = {
    cast: () => { tone(520, 0.28, 'sine', 0.14, 190); },
    splash: () => { noise(0.32, 0.2); tone(300, 0.18, 'sine', 0.1, 140); },
    bite: () => { tone(880, 0.12, 'square', 0.12); tone(1174, 0.16, 'square', 0.12, null, 0.13); },
    hook: () => { tone(660, 0.14, 'triangle', 0.22, 990); noise(0.2, 0.14); },
    catch: () => { [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.24, 'triangle', 0.2, null, i * 0.11)); },
    snap: () => { tone(1200, 0.22, 'sawtooth', 0.16, 180); noise(0.25, 0.18); },
    slack: () => { tone(420, 0.4, 'sine', 0.16, 210); },
    miss: () => { tone(340, 0.3, 'sine', 0.14, 220); },
    buy: () => { tone(988, 0.12, 'triangle', 0.2); tone(1318, 0.2, 'triangle', 0.2, null, 0.1); },
    deny: () => { tone(196, 0.22, 'square', 0.1); },
    start: () => { [392, 523, 659].forEach((f, i) => tone(f, 0.26, 'triangle', 0.16, null, i * 0.12)); },
    summary: () => { [659, 784, 988, 784].forEach((f, i) => tone(f, 0.34, 'triangle', 0.18, null, i * 0.17)); },
  };

  return {
    unlock: ensure,
    play(name) { if (sounds[name]) sounds[name](); },
    toggleMute() {
      muted = !muted;
      if (master) master.gain.value = muted ? 0 : 0.5;
      return muted;
    },
    get muted() { return muted; },
  };
}
