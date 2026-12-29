// autopilot.js — a deterministic survivor policy: gather, craft, build, hunt,
// cook, and camp by the fire at night. It plays the real game through the
// same commands a human sends, which is what the Node selftest exercises.

import { countItem, canAfford } from './inventory.js';
import { phaseAt } from './daynight.js';
import { TILE } from './world.js';
import { nearestNode, GATHER_RANGE } from './gathering.js';
import { nearestStructure, canPlace } from './building.js';
import { CREATURE_DEFS } from './creatures.js';

export function decide(sim) {
  const p = sim.player;
  const inv = (id) => countItem(sim.inv, id);
  const cmd = { mx: 0, my: 0, act: null };
  if (p.dead) return cmd;
  const phase = phaseAt(sim.tick);
  const home = sim.home;
  const has = (t) => sim.structures.some((s) => s.type === t);
  const countStruct = (t) => sim.structures.filter((s) => s.type === t).length;

  const goTo = (x, y, arrive = 12) => {
    const dx = x - p.x;
    const dy = y - p.y;
    const d = Math.hypot(dx, dy);
    if (d > arrive) {
      cmd.mx = dx / d;
      cmd.my = dy / d;
      cmd.sprint = d > 280 && p.hunger > 55;
      return false;
    }
    return true;
  };
  const gatherTypes = (types) => {
    const found = nearestNode(sim, p.x, p.y, (n) => types.includes(n.type));
    if (!found) return false;
    if (found.d > GATHER_RANGE - 8) {
      goTo(found.node.x, found.node.y);
      return true;
    }
    cmd.act = 'gather';
    cmd.targetId = found.node.id;
    return true;
  };
  const craftGear = (id, cost) => {
    if (cost && !canAfford(sim.inv, cost)) return false;
    cmd.act = 'craft';
    cmd.recipeId = id;
    return true;
  };
  const buildNearHome = (structure) => {
    const htx = Math.floor(home.x / TILE);
    const hty = Math.floor(home.y / TILE);
    for (let rad = 1; rad <= 3; rad++) {
      for (let dx = -rad; dx <= rad; dx++) {
        for (let dy = -rad; dy <= rad; dy++) {
          if (canPlace(sim, htx + dx, hty + dy)) {
            cmd.act = 'build';
            cmd.structure = structure;
            cmd.tx = htx + dx;
            cmd.ty = hty + dy;
            return true;
          }
        }
      }
    }
    return false;
  };
  const hunt = (types, range = 900) => {
    let best = null;
    let bd = Infinity;
    for (const c of sim.creatures) {
      if (c.dead || !types.includes(c.type)) continue;
      const d = Math.hypot(c.x - p.x, c.y - p.y);
      if (d < bd) {
        bd = d;
        best = c;
      }
    }
    if (!best || bd > range) return false;
    if (bd > 42) {
      goTo(best.x, best.y);
      cmd.sprint = bd > 240 && p.hunger > 55;
      return true;
    }
    cmd.act = 'attack';
    cmd.faceX = best.x;
    return true;
  };
  const nearestFoe = (range) => {
    let best = null;
    let bd = Infinity;
    for (const c of sim.creatures) {
      if (c.dead || CREATURE_DEFS[c.type].temper === 'grazer') continue;
      const d = Math.hypot(c.x - p.x, c.y - p.y);
      if (d < bd) {
        bd = d;
        best = c;
      }
    }
    return best && bd <= range ? { c: best, d: bd } : null;
  };

  // --- Survival reflexes, day or night.
  if (p.hp < 38 && inv('bandage') > 0) {
    cmd.act = 'use';
    return cmd;
  }
  if (p.hunger < 42 && inv('cookedmeat') + inv('berry') + inv('mushroom') + inv('rawmeat') > 0) {
    cmd.act = 'eat';
    return cmd;
  }
  const foeNow = nearestFoe(52);
  if (foeNow && p.hp > 30) {
    cmd.act = 'attack';
    cmd.faceX = foeNow.c.x;
    return cmd;
  }

  // --- Night: get a fire going, then hold the light and cook.
  if (phase.isNight || phase.t > 1380) {
    if (!has('campfire')) {
      if (canAfford(sim.inv, { wood: 5, stone: 3 })) {
        buildNearHome('campfire');
        return cmd;
      }
      if (inv('wood') < 5) {
        gatherTypes(['oak', 'pine']);
        return cmd;
      }
      if (inv('stone') < 3) {
        gatherTypes(['rockpile']);
        return cmd;
      }
      buildNearHome('campfire');
      return cmd;
    }
    const fire = nearestStructure(sim, p.x, p.y, (s) => s.type === 'campfire' || s.type === 'cookingrack');
    if (fire && fire.d > 55) {
      goTo(fire.s.x, fire.s.y);
      return cmd;
    }
    if (inv('rawmeat') > 0 && fire && fire.d < 95) {
      cmd.act = 'cook';
      return cmd;
    }
    return cmd; // hold position in the light
  }

  // --- Day plan, in dependency order.
  if (!inv('axe')) {
    if (inv('wood') < 2) { gatherTypes(['oak', 'pine']); return cmd; }
    if (inv('stone') < 3) { gatherTypes(['rockpile']); return cmd; }
    if (inv('fiber') < 2) { gatherTypes(['pine']); return cmd; }
    craftGear('axe');
    return cmd;
  }
  if (!inv('pickaxe')) {
    if (inv('wood') < 2) { gatherTypes(['oak', 'pine']); return cmd; }
    if (inv('stone') < 3) { gatherTypes(['rockpile']); return cmd; }
    craftGear('pickaxe');
    return cmd;
  }
  if (!inv('torch')) {
    if (inv('fiber') < 2) { gatherTypes(['pine']); return cmd; }
    if (inv('wood') < 1) { gatherTypes(['oak', 'pine']); return cmd; }
    craftGear('torch');
    return cmd;
  }
  if (!has('campfire')) {
    if (inv('wood') < 5) { gatherTypes(['oak', 'pine']); return cmd; }
    if (inv('stone') < 3) { gatherTypes(['rockpile']); return cmd; }
    buildNearHome('campfire');
    return cmd;
  }
  if (!inv('spear')) {
    if (inv('wood') < 3) { gatherTypes(['oak', 'pine']); return cmd; }
    if (inv('flint') < 1) { gatherTypes(['rockpile']); return cmd; }
    if (inv('fiber') < 1) { gatherTypes(['pine']); return cmd; }
    craftGear('spear');
    return cmd;
  }
  if (inv('cookedmeat') + inv('rawmeat') < 2 && inv('berry') < 3) {
    if (gatherTypes(['berrybush'])) return cmd;
    hunt(['deer']);
    return cmd;
  }
  if (inv('rawmeat') > 0) {
    const fire = nearestStructure(sim, p.x, p.y, (s) => s.type === 'campfire' || s.type === 'cookingrack');
    if (fire) {
      if (fire.d < 95) {
        cmd.act = 'cook';
        return cmd;
      }
      goTo(fire.s.x, fire.s.y);
      return cmd;
    }
  }
  if (!has('torchpost')) {
    if (inv('wood') < 2) { gatherTypes(['oak', 'pine']); return cmd; }
    if (inv('fiber') < 1) { gatherTypes(['pine']); return cmd; }
    buildNearHome('torchpost');
    return cmd;
  }
  if (!has('workbench')) {
    if (inv('wood') < 8) { gatherTypes(['oak', 'pine']); return cmd; }
    if (inv('stone') < 4) { gatherTypes(['rockpile']); return cmd; }
    buildNearHome('workbench');
    return cmd;
  }
  if (countStruct('woodwall') < 3) {
    if (inv('wood') < 4) { gatherTypes(['oak', 'pine']); return cmd; }
    buildNearHome('woodwall');
    return cmd;
  }
  if (!has('cookingrack')) {
    if (inv('wood') < 4) { gatherTypes(['oak', 'pine']); return cmd; }
    if (inv('stone') < 2) { gatherTypes(['rockpile']); return cmd; }
    buildNearHome('cookingrack');
    return cmd;
  }
  if (inv('hide') < 6) {
    if (hunt(['deer', 'boar'])) return cmd;
    gatherTypes(['oak', 'pine']);
    return cmd;
  }
  if (!has('shelter')) {
    if (inv('wood') < 12) { gatherTypes(['oak', 'pine']); return cmd; }
    if (inv('fiber') < 6) { gatherTypes(['pine']); return cmd; }
    buildNearHome('shelter');
    return cmd;
  }
  if (!inv('furarmor')) {
    if (inv('fiber') < 4) { gatherTypes(['pine']); return cmd; }
    const wb = nearestStructure(sim, p.x, p.y, (s) => s.type === 'workbench');
    if (wb && wb.d > 110) {
      goTo(wb.s.x, wb.s.y);
      return cmd;
    }
    craftGear('furarmor');
    return cmd;
  }
  if (inv('bandage') < 1) {
    if (inv('herb') < 2) { gatherTypes(['herbs']); return cmd; }
    if (inv('fiber') < 3) { gatherTypes(['pine']); return cmd; }
    craftGear('bandage');
    return cmd;
  }
  // Free time: stockpile the highland tier.
  gatherTypes(['ironrock', 'coalseam', 'oak', 'rockpile', 'pine']);
  return cmd;
}
