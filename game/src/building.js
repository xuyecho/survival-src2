// building.js — the 7 placeable structures: what they cost is in crafting.js,
// what they DO lives here: light, warmth, blocking, cooking, workbench access.

import { TILE } from './world.js';

export const STRUCTURES = {
  campfire: { name: 'Campfire', light: 175, blocks: false, hp: 90, fire: true },
  torchpost: { name: 'Torch Post', light: 135, blocks: false, hp: 40, fire: false },
  woodwall: { name: 'Wood Wall', light: 0, blocks: true, hp: 140, fire: false },
  stonewall: { name: 'Stone Wall', light: 0, blocks: true, hp: 300, fire: false },
  cookingrack: { name: 'Cooking Rack', light: 95, blocks: false, hp: 70, fire: true },
  workbench: { name: 'Workbench', light: 0, blocks: false, hp: 80, fire: false, station: true },
  shelter: { name: 'Shelter Hut', light: 65, blocks: true, hp: 320, fire: false, safe: true },
};

export function structureAt(sim, tx, ty) {
  return sim.structures.find((s) => s.tx === tx && s.ty === ty) ?? null;
}

export function canPlace(sim, tx, ty) {
  if (tx < 1 || ty < 1 || tx >= 110 - 1 || ty >= 110 - 1) return false;
  if (sim.world.water[ty * 110 + tx]) return false;
  if (structureAt(sim, tx, ty)) return false;
  if (sim.world.nodes.some((n) => n.tx === tx && n.ty === ty)) return false;
  return true;
}

export function placeStructure(sim, type, tx, ty) {
  const def = STRUCTURES[type];
  const s = {
    id: sim.structures.length + 1,
    type,
    tx,
    ty,
    x: tx * TILE + TILE / 2,
    y: ty * TILE + TILE / 2,
    hp: def.hp,
    maxHp: def.hp,
  };
  sim.structures.push(s);
  return s;
}

/** Nearest structure matching a predicate, or null. */
export function nearestStructure(sim, x, y, pred) {
  let best = null;
  let bestD = Infinity;
  for (const s of sim.structures) {
    if (!pred(s)) continue;
    const d = Math.hypot(s.x - x, s.y - y);
    if (d < bestD) {
      bestD = d;
      best = s;
    }
  }
  return best ? { s: best, d: bestD } : null;
}

/** Light radius of a source after weather: fires shrug off rain, torches don't. */
export function lightRadius(sim, s) {
  const def = STRUCTURES[s.type];
  if (!def.light) return 0;
  const torchMul = sim.weatherFx.torchMul;
  return def.fire ? def.light * Math.max(0.8, torchMul) : def.light * torchMul;
}

/** Is this point inside any light? Predators of the dark care about this. */
export function isLit(sim, x, y) {
  for (const s of sim.structures) {
    const r = lightRadius(sim, s);
    if (r > 0 && Math.hypot(s.x - x, s.y - y) < r) return true;
  }
  // The survivor's own torch.
  if (sim.player.torchLit) {
    const r = 120 * sim.weatherFx.torchMul;
    if (Math.hypot(sim.player.x - x, sim.player.y - y) < r) return true;
  }
  return false;
}
