// Generated sound: every effect and the music loop are synthesised with
// WebAudio at runtime. No audio files, no network. Audio starts on the
// first user gesture, as browsers require.
let ctx = null;
let master = null;
let musicTimer = null;
let musicStep = 0;
export let soundOn = true;

export function ensureAudio() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  ctx = new AC();
  master = ctx.createGain();
  master.gain.value = 0.5;
  master.connect(ctx.destination);
  startMusic();
}

export function toggleSound() {
  soundOn = !soundOn;
  if (master) master.gain.value = soundOn ? 0.5 : 0;
  return soundOn;
}

function tone(freq, dur, type, vol, slideTo, delay) {
  if (!ctx || !soundOn) return;
  const t0 = ctx.currentTime + (delay || 0);
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type || 'sine';
  osc.frequency.setValueAtTime(freq, t0);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(30, slideTo), t0 + dur);
  gain.gain.setValueAtTime(vol || 0.18, t0);
  gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
  osc.connect(gain); gain.connect(master);
  osc.start(t0); osc.stop(t0 + dur + 0.02);
}

function noiseBurst(dur, vol, filterFreq, delay) {
  if (!ctx || !soundOn) return;
  const t0 = ctx.currentTime + (delay || 0);
  const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
  const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ctx.createBufferSource();
  src.buffer = buffer;
  const filter = ctx.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.value = filterFreq || 1200;
  const gain = ctx.createGain();
  gain.gain.value = vol || 0.2;
  src.connect(filter); filter.connect(gain); gain.connect(master);
  src.start(t0);
}

export const sfx = {
  click() { tone(660, 0.06, 'triangle', 0.12); },
  select() { tone(880, 0.08, 'triangle', 0.12); tone(1320, 0.1, 'sine', 0.08, null, 0.05); },
  step() { noiseBurst(0.05, 0.05, 500); },
  shoot() { noiseBurst(0.12, 0.16, 2400); tone(1200, 0.12, 'sawtooth', 0.05, 300); },
  slash() { noiseBurst(0.14, 0.2, 3200); tone(900, 0.1, 'square', 0.04, 220); },
  hit() { tone(160, 0.16, 'square', 0.2, 70); noiseBurst(0.1, 0.18, 700); },
  crit() { tone(220, 0.25, 'square', 0.24, 60); noiseBurst(0.2, 0.26, 500); tone(1560, 0.18, 'triangle', 0.14, null, 0.03); },
  miss() { noiseBurst(0.18, 0.1, 1800); tone(500, 0.16, 'sine', 0.07, 260); },
  heal() { [523, 659, 784].forEach((f, i) => tone(f, 0.22, 'sine', 0.12, null, i * 0.09)); },
  shove() { tone(120, 0.2, 'square', 0.2, 60); noiseBurst(0.16, 0.16, 400); },
  flare() { noiseBurst(0.4, 0.22, 900); tone(300, 0.4, 'sawtooth', 0.08, 90); },
  turret() { tone(440, 0.1, 'square', 0.12); tone(660, 0.12, 'square', 0.12, null, 0.1); },
  mark() { tone(1046, 0.14, 'triangle', 0.14); tone(1046, 0.14, 'triangle', 0.1, null, 0.16); },
  ko() { tone(392, 0.3, 'triangle', 0.16, 130); noiseBurst(0.25, 0.14, 600, 0.05); },
  enemyTurn() { tone(196, 0.18, 'triangle', 0.12); tone(147, 0.22, 'triangle', 0.12, null, 0.14); },
  heroTurn() { tone(523, 0.14, 'triangle', 0.12); tone(784, 0.18, 'triangle', 0.12, null, 0.1); },
  victory() { [523, 659, 784, 1046, 1318].forEach((f, i) => tone(f, 0.34, 'triangle', 0.16, null, i * 0.13)); },
  defeat() { [392, 330, 262, 196].forEach((f, i) => tone(f, 0.4, 'triangle', 0.15, null, i * 0.18)); },
  denied() { tone(180, 0.12, 'square', 0.1); tone(160, 0.14, 'square', 0.1, null, 0.1); },
};

// A gentle glasshouse waltz: soft plucked arpeggio over a slow bass note.
const CHORDS = [
  [261.6, 329.6, 392.0], [220.0, 261.6, 329.6],
  [174.6, 220.0, 261.6], [196.0, 246.9, 293.7],
];
function startMusic() {
  if (musicTimer) return;
  musicTimer = setInterval(() => {
    if (!ctx || !soundOn) return;
    const chord = CHORDS[Math.floor(musicStep / 6) % CHORDS.length];
    const note = chord[musicStep % 3];
    tone(note * 2, 0.5, 'sine', 0.045);
    if (musicStep % 6 === 0) tone(chord[0] / 2, 1.6, 'triangle', 0.06);
    musicStep++;
  }, 420);
}
