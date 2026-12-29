// rng.js — deterministic seeded randomness (mulberry32) for THORNWILD.
// Every random choice in the simulation flows through one of these streams,
// so a seed always replays the exact same game.

/** FNV-1a hash of a string, as an unsigned 32-bit int. */
export function hashSeed(text) {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

/** A mulberry32 stream: fast, deterministic, identical on every machine. */
export function makeRng(seed) {
  let state = (typeof seed === 'string' ? hashSeed(seed) : seed >>> 0) || 1;
  const next = () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  return {
    next,
    /** Float in [min, max). */
    range: (min, max) => min + next() * (max - min),
    /** Integer in [min, max] inclusive. */
    int: (min, max) => min + Math.floor(next() * (max - min + 1)),
    /** True with probability p. */
    chance: (p) => next() < p,
    /** A random element of arr. */
    pick: (arr) => arr[Math.floor(next() * arr.length)],
    /** A signed jitter in [-amt, amt]. */
    jitter: (amt) => (next() * 2 - 1) * amt,
  };
}

/** FNV-1a over a string, hex — used for the simulation state hash. */
export function fnvHex(text) {
  return hashSeed(text).toString(16).padStart(8, '0');
}
