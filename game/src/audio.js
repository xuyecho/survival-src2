// audio.js — tiny generated WebAudio sounds: no files, just oscillators.
// Everything is guarded so a headless or muted browser stays silent and safe.

let actx = null;

export function initAudio() {
  try {
    if (!actx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (AC) actx = new AC();
    }
    if (actx && actx.state === 'suspended') actx.resume();
  } catch {
    actx = null;
  }
}

function blip(freqA, freqB, dur, type, gain) {
  if (!actx) return;
  try {
    const t = actx.currentTime;
    const osc = actx.createOscillator();
    const g = actx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freqA, t);
    osc.frequency.exponentialRampToValueAtTime(Math.max(30, freqB), t + dur);
    g.gain.setValueAtTime(gain, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    osc.connect(g).connect(actx.destination);
    osc.start(t);
    osc.stop(t + dur);
  } catch {
    /* silence is fine */
  }
}

export function sfx(name) {
  switch (name) {
    case 'chop':
      blip(210, 120, 0.07, 'square', 0.05);
      break;
    case 'pickup':
      blip(620, 920, 0.09, 'sine', 0.06);
      break;
    case 'hit':
      blip(160, 70, 0.1, 'sawtooth', 0.07);
      break;
    case 'craft':
      blip(520, 520, 0.06, 'triangle', 0.06);
      setTimeout(() => blip(780, 780, 0.08, 'triangle', 0.06), 55);
      break;
    case 'eat':
      blip(300, 190, 0.11, 'sine', 0.06);
      break;
    case 'build':
      blip(140, 90, 0.12, 'triangle', 0.08);
      break;
    case 'error':
      blip(130, 110, 0.14, 'square', 0.05);
      break;
    default:
      break;
  }
}
