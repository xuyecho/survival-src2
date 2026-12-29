// daynight.js — the day/night clock. One sim tick is 0.1 s of game time;
// a full cycle is 2,400 ticks (150 s of day, 90 s of night).

export const DAY_TICKS = 1500;
export const NIGHT_TICKS = 900;
export const CYCLE_TICKS = DAY_TICKS + NIGHT_TICKS;

/** Where a tick sits in the cycle: day count, light level, phase name. */
export function phaseAt(tick) {
  const t = ((tick % CYCLE_TICKS) + CYCLE_TICKS) % CYCLE_TICKS;
  const day = Math.floor(tick / CYCLE_TICKS) + 1;
  const isNight = t >= DAY_TICKS;
  let light;
  let name;
  if (!isNight) {
    if (t < 150) {
      light = 0.35 + (t / 150) * 0.65; // dawn ramp
      name = 'Dawn';
    } else if (t < 1250) {
      light = 1;
      name = t < 700 ? 'Morning' : 'Midday';
    } else {
      light = 1 - ((t - 1250) / 250) * 0.88; // dusk fade to 0.12
      name = 'Dusk';
    }
  } else {
    light = 0.12;
    name = 'Night';
  }
  return { day, t, isNight, light, name };
}

/** True on the exact tick night begins (used for spawns and warnings). */
export function isNightfall(tick) {
  return tick % CYCLE_TICKS === DAY_TICKS;
}

/** True on the exact tick day begins. */
export function isDaybreak(tick) {
  return tick % CYCLE_TICKS === 0 && tick > 0;
}
