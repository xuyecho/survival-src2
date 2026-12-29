// weather.js — the weather machine: clear, rain, storm and fog, rolled on a
// deterministic schedule. Weather changes how far torchlight reaches, how
// fast the survivor moves, and how quickly hunger burns.

export const WEATHERS = [
  { id: 'clear', name: 'Clear', moveMul: 1, torchMul: 1, hungerMul: 1 },
  { id: 'rain', name: 'Rain', moveMul: 0.92, torchMul: 0.72, hungerMul: 1.05 },
  { id: 'storm', name: 'Storm', moveMul: 0.82, torchMul: 0.5, hungerMul: 1.15 },
  { id: 'fog', name: 'Fog', moveMul: 0.95, torchMul: 0.85, hungerMul: 1 },
];

export function weatherById(id) {
  return WEATHERS.find((w) => w.id === id) ?? WEATHERS[0];
}

/** Fresh weather state; the first stretch is always clear so day 1 is fair. */
export function createWeather() {
  return { kind: 'clear', ticksLeft: 700 };
}

/** Advance the weather clock; storms only ever grow out of rain. */
export function updateWeather(sim) {
  const w = sim.weather;
  w.ticksLeft--;
  if (w.ticksLeft > 0) return;
  const roll = sim.rng.next();
  let kind = 'clear';
  if (w.kind === 'rain' && roll < 0.3) kind = 'storm';
  else if (roll < 0.52) kind = 'clear';
  else if (roll < 0.78) kind = 'rain';
  else kind = 'fog';
  w.kind = kind;
  w.ticksLeft = sim.rng.int(420, 900);
  if (kind !== 'clear') simPushMessage(sim, `Weather turns: ${weatherById(kind).name}`);
}

// Small indirection so this file stays free of a sim.js import cycle.
function simPushMessage(sim, text) {
  sim.messages.push({ text, t: 0 });
  if (sim.messages.length > 3) sim.messages.shift();
}
