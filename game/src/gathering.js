// gathering.js — working the wilds: chopping, prying and picking resource
// nodes, with the right tool swinging faster and the wrong one bouncing off.

import { NODE_DEFS } from './world.js';
import { ITEMS } from './crafting.js';
import { addItem, countItem } from './inventory.js';

export const GATHER_RANGE = 52;

/** The nearest node matching a predicate, or null. */
export function nearestNode(sim, x, y, pred) {
  let best = null;
  let bestD = Infinity;
  for (const n of sim.world.nodes) {
    if (n.dead) continue;
    if (pred && !pred(n)) continue;
    const d = Math.hypot(n.x - x, n.y - y);
    if (d < bestD) {
      bestD = d;
      best = n;
    }
  }
  return best ? { node: best, d: bestD } : null;
}

/**
 * One tick of gathering against cmd.targetId. Returns true while the player
 * is busy working a node (so the caller can show the swing).
 */
export function gatherTick(sim, cmd) {
  const p = sim.player;
  const node = sim.world.nodes.find((n) => n.id === cmd.targetId && !n.dead);
  if (!node) return false;
  if (Math.hypot(node.x - p.x, node.y - p.y) > GATHER_RANGE) return false;
  const def = NODE_DEFS[node.type];
  p.facing = node.x >= p.x ? 1 : -1;
  if (def.needTool && countItem(sim.inv, def.needTool) === 0) {
    if (sim.tick % 50 === 0) {
      sim.popups.push({ x: p.x, y: p.y - 26, text: `Needs a ${def.needTool === 'pickaxe' ? 'Pickaxe' : def.needTool}`, color: '#ff9a8a', t: 0 });
    }
    return true;
  }
  const hasTool = def.tool && countItem(sim.inv, def.tool) > 0;
  node.hp -= hasTool ? 1.0 : 0.45;
  if (sim.tick % 6 === 0) sim.fx.push({ kind: 'chip', x: node.x, y: node.y, t: 0 });
  if (node.hp > 0) return true;
  node.dead = true;
  sim.world.nodes = sim.world.nodes.filter((n) => !n.dead);
  for (const [item, min, max] of def.drops) {
    const n = sim.rng.int(min, max);
    if (n > 0) {
      addItem(sim.inv, item, n);
      sim.stats.gathered += n;
      sim.popups.push({ x: node.x, y: node.y - 16, text: `+${n} ${ITEMS[item].name}`, color: '#b8f2a0', t: 0 });
    }
  }
  return true;
}
