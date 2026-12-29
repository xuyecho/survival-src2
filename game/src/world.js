// world.js — THORNWILD's world: a 110x110-tile island of 5 zones (meadow,
// pine forest, rocky highland, swamp, snowfield) with ponds, generated from
// the seed with value noise, plus the resource nodes scattered over it.

import { makeRng } from './rng.js';

export const TILE = 32;
export const WORLD_W = 110;
export const WORLD_H = 110;

export const ZONE_NAMES = ['Meadow', 'Pine Forest', 'Rocky Highland', 'Swamp', 'Snowfield'];
export const ZONE = { meadow: 0, forest: 1, highland: 2, swamp: 3, snowfield: 4 };

/** What each harvestable node is: work needed, best tool, and its drops. */
export const NODE_DEFS = {
  oak: { name: 'Oak Tree', hp: 26, tool: 'axe', needTool: null, drops: [['wood', 3, 5]] },
  pine: { name: 'Pine Tree', hp: 22, tool: 'axe', needTool: null, drops: [['wood', 2, 4], ['fiber', 0, 2]] },
  rockpile: { name: 'Rock Pile', hp: 24, tool: 'pickaxe', needTool: null, drops: [['stone', 2, 4], ['flint', 0, 1]] },
  ironrock: { name: 'Iron Rock', hp: 34, tool: 'pickaxe', needTool: 'pickaxe', drops: [['iron', 1, 3], ['stone', 1, 2]] },
  coalseam: { name: 'Coal Seam', hp: 30, tool: 'pickaxe', needTool: 'pickaxe', drops: [['coal', 2, 3]] },
  berrybush: { name: 'Berry Bush', hp: 10, tool: null, needTool: null, drops: [['berry', 2, 4]] },
  mushrooms: { name: 'Mushroom Patch', hp: 8, tool: null, needTool: null, drops: [['mushroom', 2, 3]] },
  herbs: { name: 'Herb Patch', hp: 8, tool: null, needTool: null, drops: [['herb', 1, 3]] },
};

/** Per-zone, per-tile node spawn chances. */
const NODE_TABLE = {
  [ZONE.meadow]: [['oak', 0.010], ['berrybush', 0.013], ['herbs', 0.010]],
  [ZONE.forest]: [['pine', 0.046], ['oak', 0.018], ['mushrooms', 0.006]],
  [ZONE.highland]: [['rockpile', 0.030], ['ironrock', 0.015], ['coalseam', 0.011]],
  [ZONE.swamp]: [['mushrooms', 0.028], ['herbs', 0.010], ['oak', 0.008]],
  [ZONE.snowfield]: [['pine', 0.014], ['rockpile', 0.012], ['herbs', 0.005]],
};

/** A coarse random grid bilinearly sampled — cheap, smooth value noise. */
function noiseField(rng, cells) {
  const grid = new Float32Array((cells + 1) * (cells + 1));
  for (let i = 0; i < grid.length; i++) grid[i] = rng.next();
  return (u, v) => {
    const x = Math.min(cells - 0.001, Math.max(0, u * cells));
    const y = Math.min(cells - 0.001, Math.max(0, v * cells));
    const x0 = Math.floor(x);
    const y0 = Math.floor(y);
    const fx = x - x0;
    const fy = y - y0;
    const at = (gx, gy) => grid[gy * (cells + 1) + gx];
    const top = at(x0, y0) + (at(x0 + 1, y0) - at(x0, y0)) * fx;
    const bot = at(x0, y0 + 1) + (at(x0 + 1, y0 + 1) - at(x0, y0 + 1)) * fx;
    return top + (bot - top) * fy;
  };
}

export function tileCenter(tx, ty) {
  return { x: tx * TILE + TILE / 2, y: ty * TILE + TILE / 2 };
}

export function createWorld(seed) {
  const rng = makeRng(`world:${seed}`);
  const elev = noiseField(rng, 12);
  const moist = noiseField(rng, 12);
  const pond = noiseField(rng, 9);
  const tiles = new Uint8Array(WORLD_W * WORLD_H);
  const water = new Uint8Array(WORLD_W * WORLD_H);
  const spawnTx = WORLD_W >> 1;
  const spawnTy = WORLD_H >> 1;
  for (let ty = 0; ty < WORLD_H; ty++) {
    for (let tx = 0; tx < WORLD_W; tx++) {
      const u = tx / WORLD_W;
      const v = ty / WORLD_H;
      const e = elev(u, v) * 0.75 + elev(v, u) * 0.25;
      const m = moist(u, v);
      let zone = ZONE.meadow;
      if (e > 0.76) zone = ZONE.snowfield;
      else if (e > 0.6) zone = ZONE.highland;
      else if (m > 0.68) zone = ZONE.swamp;
      else if (m > 0.44) zone = ZONE.forest;
      const dSpawn = Math.hypot(tx - spawnTx, ty - spawnTy);
      if (dSpawn < 8) zone = ZONE.meadow; // a fair clearing to start in
      const i = ty * WORLD_W + tx;
      tiles[i] = zone;
      if (pond(u, v) < 0.14 && dSpawn >= 5) water[i] = 1;
    }
  }
  const world = { seed, tiles, water, nodes: [], spawn: tileCenter(spawnTx, spawnTy), spawnTx, spawnTy };
  scatterNodes(world, rng);
  guaranteeStartNodes(world, rng);
  return world;
}

function addNode(world, type, tx, ty, rng) {
  if (tx < 1 || ty < 1 || tx >= WORLD_W - 1 || ty >= WORLD_H - 1) return;
  if (world.water[ty * WORLD_W + tx]) return;
  if (world.nodes.some((n) => n.tx === tx && n.ty === ty)) return;
  const c = tileCenter(tx, ty);
  const def = NODE_DEFS[type];
  world.nodes.push({
    id: world.nodes.length + 1,
    type,
    tx,
    ty,
    x: c.x + rng.jitter(5),
    y: c.y + rng.jitter(5),
    hp: def.hp,
    maxHp: def.hp,
  });
}

function scatterNodes(world, rng) {
  for (let ty = 1; ty < WORLD_H - 1; ty++) {
    for (let tx = 1; tx < WORLD_W - 1; tx++) {
      const i = ty * WORLD_W + tx;
      if (world.water[i]) continue;
      if (Math.hypot(tx - world.spawnTx, ty - world.spawnTy) < 3) continue;
      for (const [type, chance] of NODE_TABLE[world.tiles[i]]) {
        if (rng.chance(chance)) {
          addNode(world, type, tx, ty, rng);
          break;
        }
      }
    }
  }
}

/** A starter ring near spawn so the first minutes always have a game. */
function guaranteeStartNodes(world, rng) {
  const wants = [['oak', 4], ['pine', 2], ['rockpile', 2], ['berrybush', 3], ['herbs', 1]];
  for (const [type, count] of wants) {
    for (let k = 0; k < count; k++) {
      for (let tries = 0; tries < 40; tries++) {
        const ang = rng.range(0, Math.PI * 2);
        const dist = rng.range(4.5, 9);
        const tx = Math.round(world.spawnTx + Math.cos(ang) * dist);
        const ty = Math.round(world.spawnTy + Math.sin(ang) * dist);
        const before = world.nodes.length;
        addNode(world, type, tx, ty, rng);
        if (world.nodes.length > before) break;
      }
    }
  }
}

export function zoneAt(world, tx, ty) {
  if (tx < 0 || ty < 0 || tx >= WORLD_W || ty >= WORLD_H) return ZONE.meadow;
  return world.tiles[ty * WORLD_W + tx];
}

export function isWater(world, tx, ty) {
  if (tx < 0 || ty < 0 || tx >= WORLD_W || ty >= WORLD_H) return true; // the island edge is sea
  return world.water[ty * WORLD_W + tx] === 1;
}

export function zoneAtPx(world, x, y) {
  return zoneAt(world, Math.floor(x / TILE), Math.floor(y / TILE));
}
