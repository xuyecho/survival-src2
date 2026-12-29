// creatures.js — the 6 creatures of THORNWILD: what they are, how they hunt,
// flee, guard and die. Deer feed you; boars and cave bears guard their ground;
// wolves and shadow wraiths own the night; swamp lurkers ambush in the mud.

import { ZONE, zoneAtPx, TILE, WORLD_W, WORLD_H } from './world.js';
import { isLit } from './building.js';
import { damagePlayer } from './player.js';
import { addItem } from './inventory.js';

export const CREATURE_DEFS = {
  deer: { name: 'Deer', hp: 24, speed: 2.7, damage: 0, radius: 13, temper: 'grazer', drops: { rawmeat: [1, 3], hide: [1, 2] } },
  boar: { name: 'Boar', hp: 42, speed: 2.15, damage: 8, radius: 14, temper: 'territorial', drops: { rawmeat: [2, 3], hide: [1, 2] } },
  wolf: { name: 'Wolf', hp: 30, speed: 2.75, damage: 7, radius: 13, temper: 'hunter', night: true, drops: { rawmeat: [1, 2], hide: [1, 1] } },
  wraith: { name: 'Shadow Wraith', hp: 36, speed: 2.3, damage: 11, radius: 13, temper: 'hunter', night: true, fearsLight: true, drops: { coal: [1, 2] } },
  bear: { name: 'Cave Bear', hp: 130, speed: 1.95, damage: 16, radius: 17, temper: 'territorial', zone: ZONE.highland, drops: { rawmeat: [3, 5], hide: [3, 4] } },
  lurker: { name: 'Swamp Lurker', hp: 48, speed: 2.45, damage: 9, radius: 14, temper: 'hunter', zone: ZONE.swamp, drops: { rawmeat: [2, 3], hide: [1, 2] } },
};

let nextId = 1;

export function spawnCreature(sim, type, x, y) {
  const def = CREATURE_DEFS[type];
  const c = {
    id: nextId++,
    type,
    x,
    y,
    r: def.radius,
    hp: def.hp,
    maxHp: def.hp,
    tx: x,
    ty: y,
    waitT: sim.rng.int(0, 60),
    atkT: 0,
    flashT: 0,
    dead: false,
  };
  sim.creatures.push(c);
  return c;
}

/** A random walkable point on a ring around (x, y), optionally in one zone. */
function ringPoint(sim, x, y, minD, maxD, zone) {
  for (let tries = 0; tries < 24; tries++) {
    const ang = sim.rng.range(0, Math.PI * 2);
    const d = sim.rng.range(minD, maxD);
    const px = Math.min(WORLD_W * TILE - 40, Math.max(40, x + Math.cos(ang) * d));
    const py = Math.min(WORLD_H * TILE - 40, Math.max(40, y + Math.sin(ang) * d));
    if (sim.world.water[Math.floor(py / TILE) * WORLD_W + Math.floor(px / TILE)]) continue;
    if (zone !== undefined && zoneAtPx(sim.world, px, py) !== zone) continue;
    return { x: px, y: py };
  }
  return null;
}

/** The calm daytime population around the survivor's island. */
export function spawnInitial(sim) {
  const { x, y } = sim.world.spawn;
  for (let i = 0; i < 6; i++) {
    const p = ringPoint(sim, x, y, 300, 900);
    if (p) spawnCreature(sim, 'deer', p.x, p.y);
  }
  for (let i = 0; i < 4; i++) {
    const p = ringPoint(sim, x, y, 400, 1000);
    if (p) spawnCreature(sim, 'boar', p.x, p.y);
  }
  for (let i = 0; i < 2; i++) {
    const p = ringPoint(sim, x, y, 600, 1500, ZONE.highland);
    if (p) spawnCreature(sim, 'bear', p.x, p.y);
  }
  for (let i = 0; i < 3; i++) {
    const p = ringPoint(sim, x, y, 600, 1500, ZONE.swamp);
    if (p) spawnCreature(sim, 'lurker', p.x, p.y);
  }
}

/** Keep the wilds stocked as creatures are hunted out. */
export function maintainAmbient(sim) {
  const count = (t) => sim.creatures.filter((c) => c.type === t && !c.dead).length;
  const { x, y } = sim.player;
  if (count('deer') < 6 && sim.rng.chance(0.5)) {
    const p = ringPoint(sim, x, y, 600, 1000);
    if (p) spawnCreature(sim, 'deer', p.x, p.y);
  }
  if (count('boar') < 4 && sim.rng.chance(0.4)) {
    const p = ringPoint(sim, x, y, 600, 1100);
    if (p) spawnCreature(sim, 'boar', p.x, p.y);
  }
  if (count('bear') < 2 && sim.rng.chance(0.3)) {
    const p = ringPoint(sim, x, y, 700, 1600, ZONE.highland);
    if (p) spawnCreature(sim, 'bear', p.x, p.y);
  }
  if (count('lurker') < 3 && sim.rng.chance(0.3)) {
    const p = ringPoint(sim, x, y, 700, 1600, ZONE.swamp);
    if (p) spawnCreature(sim, 'lurker', p.x, p.y);
  }
}

/** Nightfall: a wolf pack and the wraiths close in from the dark. */
export function spawnNightPack(sim) {
  const { x, y } = sim.player;
  const wolves = sim.rng.int(2, 4);
  for (let i = 0; i < wolves; i++) {
    const p = ringPoint(sim, x, y, 430, 540);
    if (p) spawnCreature(sim, 'wolf', p.x, p.y);
  }
  const wraiths = sim.rng.int(1, 2);
  for (let i = 0; i < wraiths; i++) {
    const p = ringPoint(sim, x, y, 460, 580);
    if (p) spawnCreature(sim, 'wraith', p.x, p.y);
  }
}

/** Daybreak: night hunters melt away. */
export function despawnNight(sim) {
  for (const c of sim.creatures) {
    if (CREATURE_DEFS[c.type].night) c.dead = true;
  }
  sim.creatures = sim.creatures.filter((c) => !c.dead);
}

export function damageCreature(sim, c, dmg, fromX, fromY) {
  c.hp -= dmg;
  c.flashT = 6;
  const d = Math.max(1, Math.hypot(c.x - fromX, c.y - fromY));
  c.x += ((c.x - fromX) / d) * 7;
  c.y += ((c.y - fromY) / d) * 7;
  sim.fx.push({ kind: 'hit', x: c.x, y: c.y, t: 0 });
  if (c.hp <= 0 && !c.dead) {
    c.dead = true;
    sim.stats.kills++;
    const def = CREATURE_DEFS[c.type];
    for (const [item, [min, max]] of Object.entries(def.drops)) {
      const n = sim.rng.int(min, max);
      if (n > 0) {
        addItem(sim.inv, item, n);
        sim.popups.push({ x: c.x, y: c.y - 14, text: `+${n} ${item === 'rawmeat' ? 'Raw Meat' : item === 'hide' ? 'Hide' : 'Coal'}`, color: '#ffd98a', t: 0 });
      }
    }
    sim.popups.push({ x: c.x, y: c.y, text: `${def.name} down`, color: '#ff9a8a', t: 0 });
  }
}

function moveCreature(sim, c, dx, dy) {
  // Creatures slide along water and walls rather than crossing them.
  const tryMove = (nx, ny) => {
    const tx = Math.floor(nx / TILE);
    const ty = Math.floor(ny / TILE);
    if (sim.world.water[ty * WORLD_W + tx]) return false;
    const s = sim.structures.find((st) => st.tx === tx && st.ty === ty);
    if (s && s.type !== 'campfire' && s.type !== 'torchpost' && s.type !== 'cookingrack' && s.type !== 'workbench') return false;
    if (s && (s.type === 'woodwall' || s.type === 'stonewall' || s.type === 'shelter')) return false;
    c.x = nx;
    c.y = ny;
    return true;
  };
  if (!tryMove(c.x + dx, c.y)) tryMove(c.x, c.y + dy);
}

export function updateCreatures(sim) {
  const p = sim.player;
  for (const c of sim.creatures) {
    if (c.dead) continue;
    const def = CREATURE_DEFS[c.type];
    if (c.flashT > 0) c.flashT--;
    if (c.atkT > 0) c.atkT--;
    const dx = p.x - c.x;
    const dy = p.y - c.y;
    const dist = Math.hypot(dx, dy) || 1;
    let vx = 0;
    let vy = 0;
    let speed = def.speed;
    if (c.type === 'lurker' && zoneAtPx(sim.world, c.x, c.y) !== ZONE.swamp) speed *= 0.55;

    if (def.temper === 'grazer') {
      if (dist < 95) {
        vx = (-dx / dist) * speed; // deer bolt from the survivor
        vy = (-dy / dist) * speed;
      } else {
        wander(sim, c, 0.7);
        vx = c.vx ?? 0;
        vy = c.vy ?? 0;
      }
    } else if (def.temper === 'territorial') {
      const guard = c.type === 'bear' ? 135 : 110;
      if (dist < guard) {
        vx = (dx / dist) * speed;
        vy = (dy / dist) * speed;
        bite(sim, c, def, dist);
      } else {
        wander(sim, c, 0.5);
        vx = c.vx ?? 0;
        vy = c.vy ?? 0;
      }
    } else {
      // Hunters.
      if (def.fearsLight && isLit(sim, c.x, c.y)) {
        vx = (-dx / dist) * speed; // wraiths will not cross into the light
        vy = (-dy / dist) * speed;
      } else if (dist < 380) {
        vx = (dx / dist) * speed;
        vy = (dy / dist) * speed;
        bite(sim, c, def, dist);
      } else {
        wander(sim, c, 0.8);
        vx = c.vx ?? 0;
        vy = c.vy ?? 0;
      }
    }
    moveCreature(sim, c, vx, vy);
  }
  // Pack animals keep a little personal space.
  const alive = sim.creatures.filter((c) => !c.dead);
  for (let i = 0; i < alive.length; i++) {
    for (let j = i + 1; j < alive.length; j++) {
      const a = alive[i];
      const b = alive[j];
      const d = Math.hypot(a.x - b.x, a.y - b.y);
      if (d > 0 && d < 22) {
        const push = ((22 - d) / 22) * 1.2;
        const ux = (a.x - b.x) / d;
        const uy = (a.y - b.y) / d;
        a.x += ux * push;
        a.y += uy * push;
        b.x -= ux * push;
        b.y -= uy * push;
      }
    }
  }
  sim.creatures = sim.creatures.filter((c) => !c.dead);
}

function wander(sim, c, speedMul) {
  if (c.waitT > 0) {
    c.waitT--;
    c.vx = 0;
    c.vy = 0;
    return;
  }
  if (Math.hypot(c.tx - c.x, c.ty - c.y) < 8 || c.tx === 0) {
    const p = ringPoint(sim, c.x, c.y, 40, 170, CREATURE_DEFS[c.type].zone);
    if (p) {
      c.tx = p.x;
      c.ty = p.y;
    }
    if (sim.rng.chance(0.4)) c.waitT = sim.rng.int(30, 120);
  }
  const d = Math.max(1, Math.hypot(c.tx - c.x, c.ty - c.y));
  const sp = CREATURE_DEFS[c.type].speed * speedMul;
  c.vx = ((c.tx - c.x) / d) * sp;
  c.vy = ((c.ty - c.y) / d) * sp;
}

function bite(sim, c, def, dist) {
  if (dist < def.radius + sim.player.r + 6 && c.atkT <= 0) {
    c.atkT = 48;
    damagePlayer(sim, def.damage, c.x, c.y);
  }
}
