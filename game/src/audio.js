// All sound is synthesized with WebAudio: no audio files, nothing to download.
let context = null;
let muted = false;

export function isMuted() {
  return muted;
}

export function setMuted(value) {
  muted = value;
}

function audioContext() {
  if (context === null) {
    const AudioContext = window.AudioContext ?? window.webkitAudioContext;
    if (!AudioContext) return null;
    context = new AudioContext();
  }
  if (context.state === 'suspended') void context.resume();
  return context;
}

/** One short tone: frequency in Hz, when it starts, how long, how loud, what shape. */
function tone(freq, at, dur, gain, type = 'sine') {
  const ctx = audioContext();
  if (ctx === null || muted) return;
  const osc = ctx.createOscillator();
  const amp = ctx.createGain();
  osc.type = type;
  osc.frequency.value = freq;
  amp.gain.setValueAtTime(0, ctx.currentTime + at);
  amp.gain.linearRampToValueAtTime(gain, ctx.currentTime + at + 0.01);
  amp.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + at + dur);
  osc.connect(amp);
  amp.connect(ctx.destination);
  osc.start(ctx.currentTime + at);
  osc.stop(ctx.currentTime + at + dur + 0.05);
}

export const sfx = {
  select() { tone(660, 0, 0.07, 0.12, 'triangle'); },
  swap() { tone(440, 0, 0.08, 0.12, 'triangle'); tone(554, 0.05, 0.08, 0.1, 'triangle'); },
  invalid() { tone(160, 0, 0.16, 0.14, 'sawtooth'); },
  word(chain) {
    const base = 523 * Math.pow(1.12, Math.min(chain - 1, 4));
    [0, 1, 2].forEach((i) => tone(base * [1, 1.25, 1.5][i], i * 0.07, 0.16, 0.14));
  },
  levelUp() {
    [523, 659, 784, 1047].forEach((f, i) => tone(f, i * 0.09, 0.22, 0.15));
  },
  tick() { tone(880, 0, 0.05, 0.08, 'square'); },
  over() {
    [392, 330, 262, 196].forEach((f, i) => tone(f, i * 0.14, 0.25, 0.13, 'triangle'));
  },
  click() { tone(520, 0, 0.05, 0.1, 'triangle'); },
};
