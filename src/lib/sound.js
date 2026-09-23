let audioCtx = null;

function getContext() {
  const Ctx = window.AudioContext || window.webkitAudioContext;
  if (!Ctx) return null;
  if (!audioCtx) audioCtx = new Ctx();
  if (audioCtx.state === 'suspended') audioCtx.resume();
  return audioCtx;
}

function playTones(freqs, volume) {
  try {
    const ctx = getContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const peak = Math.max(0.0001, Math.min(1, volume));

    freqs.forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.value = freq;
      const start = now + i * 0.14;
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.exponentialRampToValueAtTime(peak, start + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.6);
      osc.connect(gain).connect(ctx.destination);
      osc.start(start);
      osc.stop(start + 0.65);
    });
  } catch {
    // Web Audio unavailable — fail silently, sound is a nice-to-have
  }
}

// Ascending two-tone — "back to work" (used when a work block starts).
export function playWorkStartChime(volume = 0.6) {
  playTones([880, 1108.73], volume);
}

// Descending two-tone — "time to relax" (used when a break starts).
export function playBreakStartChime(volume = 0.6) {
  playTones([1108.73, 659.25], volume);
}

// Single short "pip", used once per second for the last 5 seconds of any phase.
export function playBeep(volume = 0.6) {
  try {
    const ctx = getContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const peak = Math.max(0.0001, Math.min(1, volume));

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.value = 1046.5;
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(peak, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.16);
    osc.connect(gain).connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.18);
  } catch {
    // Web Audio unavailable — fail silently, sound is a nice-to-have
  }
}

// ---------- Background study noise (white / pink / brown / lofi) ----------

function makeNoiseBuffer(ctx, type) {
  const seconds = 4;
  const length = ctx.sampleRate * seconds;
  const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
  const data = buffer.getChannelData(0);

  if (type === 'pink') {
    // Paul Kellet's economy pink-noise filter.
    let b0 = 0;
    let b1 = 0;
    let b2 = 0;
    let b3 = 0;
    let b4 = 0;
    let b5 = 0;
    let b6 = 0;
    for (let i = 0; i < length; i++) {
      const white = Math.random() * 2 - 1;
      b0 = 0.99886 * b0 + white * 0.0555179;
      b1 = 0.99332 * b1 + white * 0.0750759;
      b2 = 0.969 * b2 + white * 0.153852;
      b3 = 0.8665 * b3 + white * 0.3104856;
      b4 = 0.55 * b4 + white * 0.5329522;
      b5 = -0.7616 * b5 - white * 0.016898;
      const pink = b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362;
      b6 = white * 0.115926;
      data[i] = pink * 0.11;
    }
  } else if (type === 'brown') {
    // Random walk (integrated white noise), clamped to avoid runaway drift.
    let last = 0;
    for (let i = 0; i < length; i++) {
      const white = Math.random() * 2 - 1;
      last = (last + 0.02 * white) / 1.02;
      data[i] = Math.max(-1, Math.min(1, last * 3.5));
    }
  } else {
    for (let i = 0; i < length; i++) data[i] = Math.random() * 2 - 1;
  }
  return buffer;
}

// Built-in "lofi" ambient bed: a warm filtered rumble plus a quiet hiss
// layer and sparse vinyl-style crackle — an original synthesized texture
// (no licensed music involved), not a substitute for an actual lofi track,
// but a calm loop that ships with the app and needs nothing imported.
function makeLofiBuffer(ctx) {
  const seconds = 8;
  const length = ctx.sampleRate * seconds;
  const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
  const data = buffer.getChannelData(0);

  let brown = 0;
  let b0 = 0;
  let b1 = 0;
  let b2 = 0;
  let b3 = 0;
  let b4 = 0;
  let b5 = 0;
  let b6 = 0;

  for (let i = 0; i < length; i++) {
    const t = i / ctx.sampleRate;

    const whiteA = Math.random() * 2 - 1;
    brown = (brown + 0.015 * whiteA) / 1.015;
    const warmLayer = brown * 3.2;

    const whiteB = Math.random() * 2 - 1;
    b0 = 0.99886 * b0 + whiteB * 0.0555179;
    b1 = 0.99332 * b1 + whiteB * 0.0750759;
    b2 = 0.969 * b2 + whiteB * 0.153852;
    b3 = 0.8665 * b3 + whiteB * 0.3104856;
    b4 = 0.55 * b4 + whiteB * 0.5329522;
    b5 = -0.7616 * b5 - whiteB * 0.016898;
    const pink = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + whiteB * 0.5362) * 0.11;
    b6 = whiteB * 0.115926;
    const hissLayer = pink * 0.35;

    // One full cycle across the whole loop: identical value *and* slope at
    // both ends, so it stitches back to itself with no audible seam.
    const wobble = 0.85 + 0.15 * Math.sin((2 * Math.PI * t) / seconds);

    let sample = (warmLayer + hissLayer) * wobble;

    // Sparse "vinyl" crackle — a click has no fixed phase to break at the
    // loop point, so its random placement stays inaudible as a seam.
    if (Math.random() < 0.00025) {
      sample += (Math.random() * 2 - 1) * 0.5;
    }

    data[i] = Math.max(-1, Math.min(1, sample));
  }
  return buffer;
}

let noiseSource = null;
let noiseGain = null;
let noiseGeneration = 0;

// Shared 3-band EQ the noise/lofi/custom signal always passes through, so
// "Blanco/Rosa/Marrón" (and everything else routed here) can be equalized
// live — kept alive across start/stop cycles so slider changes apply
// immediately even between play sessions.
let eqLowShelf = null;
let eqPeaking = null;
let eqHighShelf = null;

function ensureEqChain(ctx) {
  if (eqLowShelf) return;
  eqLowShelf = ctx.createBiquadFilter();
  eqLowShelf.type = 'lowshelf';
  eqLowShelf.frequency.value = 320;

  eqPeaking = ctx.createBiquadFilter();
  eqPeaking.type = 'peaking';
  eqPeaking.frequency.value = 1000;
  eqPeaking.Q.value = 0.9;

  eqHighShelf = ctx.createBiquadFilter();
  eqHighShelf.type = 'highshelf';
  eqHighShelf.frequency.value = 3200;

  eqLowShelf.connect(eqPeaking).connect(eqHighShelf).connect(ctx.destination);
}

// bass/mid/treble in dB, roughly -12..+12.
export function setNoiseEQ({ bass = 0, mid = 0, treble = 0 } = {}) {
  const ctx = getContext();
  if (!ctx) return;
  ensureEqChain(ctx);
  eqLowShelf.gain.value = bass;
  eqPeaking.gain.value = mid;
  eqHighShelf.gain.value = treble;
}

// Decoded custom track (e.g. a lofi file the user picked), cached by path so
// switching away and back — or a restart that just reopened the same file —
// doesn't need to re-read and re-decode it every time.
let customTrackCache = null; // { path, buffer }

export function stopNoise() {
  noiseGeneration += 1; // invalidates any in-flight startNoise() still loading
  if (noiseSource) {
    try {
      noiseSource.stop();
    } catch {
      // already stopped
    }
    noiseSource.disconnect();
    noiseSource = null;
  }
  if (noiseGain) {
    noiseGain.disconnect();
    noiseGain = null;
  }
}

// fetchBytes(path) => Promise<ArrayBuffer>, provided by the caller (it needs
// Electron's main process to actually read the file — see electronBridge.js).
export async function ensureCustomTrack(path, fetchBytes) {
  if (!path) return null;
  if (customTrackCache?.path === path) return customTrackCache.buffer;
  const ctx = getContext();
  if (!ctx) return null;
  const arrayBuffer = await fetchBytes(path);
  const buffer = await ctx.decodeAudioData(arrayBuffer);
  customTrackCache = { path, buffer };
  return buffer;
}

export async function startNoise(type, volume = 0.3, { customPath, fetchBytes } = {}) {
  stopNoise();
  if (type === 'none') return;
  const myGeneration = noiseGeneration;
  try {
    const ctx = getContext();
    if (!ctx) return;

    let buffer;
    if (type === 'custom') {
      if (!customPath || !fetchBytes) return;
      buffer = await ensureCustomTrack(customPath, fetchBytes);
      if (!buffer) return;
    } else if (type === 'lofi') {
      buffer = makeLofiBuffer(ctx);
    } else {
      buffer = makeNoiseBuffer(ctx, type);
    }
    // stopNoise() (or another startNoise()) may have run while we awaited
    // the file load/decode above — don't resurrect a superseded request.
    if (myGeneration !== noiseGeneration) return;

    ensureEqChain(ctx);
    noiseSource = ctx.createBufferSource();
    noiseSource.buffer = buffer;
    noiseSource.loop = true;
    noiseGain = ctx.createGain();
    noiseGain.gain.value = Math.max(0, Math.min(1, volume));
    noiseSource.connect(noiseGain).connect(eqLowShelf);
    noiseSource.start();
  } catch {
    // Web Audio / decode failure — fail silently, ambient noise is a nice-to-have
  }
}

export function setNoiseVolume(volume) {
  if (noiseGain) noiseGain.gain.value = Math.max(0, Math.min(1, volume));
}

export function isNoisePlaying() {
  return noiseSource !== null;
}
