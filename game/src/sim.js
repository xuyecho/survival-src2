// sim.js — THORNWILD's deterministic core: one seeded world, one survivor,
// and step() advancing the whole game a tick at a time. The browser drives it
// with keyboard input, Node drives it with the autopilot, and both get the
// identical game — that is what makes the selftest in main.ts mean anything.

import { makeRng, fnvHex } from './rng.js';
import { createWorld, TILE, WORLD_W, WORLD_H, isWater, zoneAtPx, ZONE } from './world.js';
import { phaseAt, isNightfall, isDaybreak } from './daynight.js';
import { createWeather, updateWeather, weatherById } from './weather.js';
import { createInventory, addItem, removeItem, countItem, canAfford, payCost } from './inventory.js';
import { RECIPES, recipeById, attackDamage } from './crafting.js';
import { STRUCTURES, canPlace, placeStructure, structureAt, nearestStructure } from './building.js';
import { createPlayer, updateVitals, eatBest, useBandage } from './player.js';
import { gatherTick } from './gathering.js';
import { spawnInitial, spawnNightPack, despawnNight, maintainAmbient, updateCreatures, damageCreature, spawnCreature } from './creatures.js';

export function pushMessage(sim, text) {
  sim.messages.push({ text, t: 0 });
  if (sim.messages.length > 3) sim.messages.shift();
}

export function pushPopup(sim, x, y, text, color) {
  sim.popups.push({ x, y, text, color, t: 0 });
}

export function createSim(seed) {
  const world = createWorld(seed);
  const sim = {
    seed,
    tick: 0,
    world,
    rng: makeRng(`sim:${seed}`),
    player: createPlayer(world.spawn.x, world.spawn.y),
    inv: createInventory(),
    creatures: [],
    structures: [],
    popups: [],
    messages: [],
    fx: [],
    weather: createWeather(),
    weatherFx: weatherById('clear'),
    stats: { gathered: 0, crafted: {}, built: 0, kills: 0, cooked: 0 },
    home: { x: world.spawn.x, y: world.spawn.y },
    over: false,
  };
  spawnInitial(sim);
  pushMessage(sim, 'Day 1 — gather, craft, build. Night is coming.');
  return sim;
}

/** Circle-vs-world collision: water and blocking structures stop movement. */
function blockedAt(sim, x, y, r) {
  if (x < r || y < r || x > WORLD_W * TILE - r || y > WORLD_H * TILE - r) return true;
  const minTx = Math.floor((x - r) / TILE);
  const maxTx = Math.floor((x + r) / TILE);
  const minTy = Math.floor((y - r) / TILE);
  const maxTy = Math.floor((y + r) / TILE);
  for (let ty = minTy; ty <= maxTy; ty++) {
    for (let tx = minTx; tx <= maxTx; tx++) {
      if (isWater(sim.world, tx, ty)) return true;
      const s = structureAt(sim, tx, ty);
      if (s && STRUCTURES[s.type].blocks) return true;
    }
  }
  return false;
}

export function moveEntity(sim, e, dx, dy) {
  if (dx !== 0 && !blockedAt(sim, e.x + dx, e.y, e.r)) e.x += dx;
  if (dy !== 0 && !blockedAt(sim, e.x, e.y + dy, e.r)) e.y += dy;
}

function doAttack(sim, cmd) {
  const p = sim.player;
  if (cmd.faceX !== undefined) p.facing = cmd.faceX >= p.x ? 1 : -1;
  if (p.swingT > 0) return;
  p.swingT = 26;
  const dmg = attackDamage((id) => countItem(sim.inv, id));
  sim.fx.push({ kind: 'swing', x: p.x + p.facing * 22, y: p.y, t: 0 });
  for (const c of sim.creatures) {
    if (c.dead) continue;
    const d = Math.hypot(c.x - p.x, c.y - p.y);
    if (d > 56) continue;
    const toward = (c.x - p.x) * p.facing;
    if (d < 34 || toward > 0) damageCreature(sim, c, dmg, p.x, p.y);
  }
}

function doCook(sim) {
  const p = sim.player;
  const fire = nearestStructure(sim, p.x, p.y, (s) => STRUCTURES[s.type].fire);
  if (!fire || fire.d > 95) {
    if (sim.tick % 60 === 0) pushPopup(sim, p.x, p.y - 26, 'Needs a campfire', '#ff9a8a');
    p.cookT = 0;
    return;
  }
  if (countItem(sim.inv, 'rawmeat') === 0) {
    if (sim.tick % 60 === 0) pushPopup(sim, p.x, p.y - 26, 'No raw meat', '#ff9a8a');
    p.cookT = 0;
    return;
  }
  p.cookT++;
  const needed = fire.s.type === 'cookingrack' ? 30 : 45;
  if (p.cookT >= needed) {
    p.cookT = 0;
    removeItem(sim.inv, 'rawmeat', 1);
    addItem(sim.inv, 'cookedmeat', 1);
    sim.stats.cooked++;
    pushPopup(sim, p.x, p.y - 26, '+1 Cooked Meat', '#ffd98a');
  }
}

function stationOk(sim, recipe) {
  if (!recipe.station) return true;
  const wb = nearestStructure(sim, sim.player.x, sim.player.y, (s) => s.type === recipe.station);
  return wb !== null && wb.d < 150;
}

function doCraft(sim, recipeId) {
  const recipe = recipeById(recipeId);
  if (!recipe || recipe.kind !== 'gear') return;
  if (!stationOk(sim, recipe)) {
    if (sim.tick % 60 === 0) pushPopup(sim, sim.player.x, sim.player.y - 26, 'Needs a Workbench', '#ff9a8a');
    return;
  }
  if (!canAfford(sim.inv, recipe.cost)) return;
  payCost(sim.inv, recipe.cost);
  addItem(sim.inv, recipe.item, 1);
  sim.stats.crafted[recipe.id] = (sim.stats.crafted[recipe.id] ?? 0) + 1;
  pushPopup(sim, sim.player.x, sim.player.y - 26, `Crafted ${recipe.name}`, '#a0d8f2');
}

function doBuild(sim, cmd) {
  const recipe = RECIPES.find((r) => r.structure === cmd.structure);
  if (!recipe) return;
  if (!stationOk(sim, recipe)) {
    if (sim.tick % 60 === 0) pushPopup(sim, sim.player.x, sim.player.y - 26, 'Needs a Workbench', '#ff9a8a');
    return;
  }
  if (!canPlace(sim, cmd.tx, cmd.ty)) return;
  if (!canAfford(sim.inv, recipe.cost)) return;
  payCost(sim.inv, recipe.cost);
  placeStructure(sim, recipe.structure, cmd.tx, cmd.ty);
  sim.stats.built++;
  pushPopup(sim, cmd.tx * TILE + 16, cmd.ty * TILE, `Built ${recipe.name}`, '#a0d8f2');
}

/** Advance the whole game one tick under cmd {mx, my, sprint, act, ...}. */
export function step(sim, cmd = {}) {
  const p = sim.player;
  if (p.dead) {
    sim.over = true;
    return;
  }
  sim.tick++;
  const phase = phaseAt(sim.tick);
  if (isNightfall(sim.tick)) {
    pushMessage(sim, 'Night falls — predators hunt. Stay in the light.');
    spawnNightPack(sim);
  }
  if (isDaybreak(sim.tick)) {
    pushMessage(sim, `Day ${phase.day} — the wilds quiet down.`);
    despawnNight(sim);
  }
  updateWeather(sim);
  sim.weatherFx = weatherById(sim.weather.kind);

  // Movement.
  let mx = cmd.mx ?? 0;
  let my = cmd.my ?? 0;
  const len = Math.hypot(mx, my);
  if (len > 1) {
    mx /= len;
    my /= len;
  }
  p.sprinting = Boolean(cmd.sprint) && p.hunger > 5 && (mx !== 0 || my !== 0);
  const zoneMul = zoneAtPx(sim.world, p.x, p.y) === ZONE.swamp ? 0.85 : 1;
  const sp = p.speed * (p.sprinting ? 1.5 : 1) * sim.weatherFx.moveMul * zoneMul;
  moveEntity(sim, p, mx * sp, my * sp);
  if (mx !== 0) p.facing = mx > 0 ? 1 : -1;
  p.torchLit = countItem(sim.inv, 'torch') > 0 && phase.light < 0.65;
  if (p.swingT > 0) p.swingT--;
  if (p.hurtT > 0) p.hurtT--;

  // Actions.
  p.working = false;
  switch (cmd.act) {
    case 'gather':
      p.working = gatherTick(sim, cmd);
      break;
    case 'attack':
      doAttack(sim, cmd);
      break;
    case 'cook':
      doCook(sim);
      break;
    case 'eat':
      eatBest(sim);
      break;
    case 'use':
      useBandage(sim);
      break;
    case 'craft':
      doCraft(sim, cmd.recipeId);
      break;
    case 'build':
      doBuild(sim, cmd);
      break;
    default:
      break;
  }
  if (cmd.act !== 'cook') p.cookT = 0;

  updateCreatures(sim);
  if (sim.tick % 50 === 0) maintainAmbient(sim);
  updateVitals(sim, phase);

  for (const pop of sim.popups) pop.t++;
  sim.popups = sim.popups.filter((pop) => pop.t < 55);
  for (const m of sim.messages) m.t++;
  sim.messages = sim.messages.filter((m) => m.t < 300);
  for (const f of sim.fx) f.t++;
  sim.fx = sim.fx.filter((f) => f.t < 24);
  if (p.dead) sim.over = true;
}

/** A short deterministic fingerprint of the whole simulation state. */
export function stateHash(sim) {
  const p = sim.player;
  const invPart = [...sim.inv.counts.entries()].sort().map(([k, v]) => `${k}:${v}`).join(',');
  const creaturePart = sim.creatures.map((c) => `${c.type}@${Math.round(c.x)},${Math.round(c.y)}:${Math.round(c.hp)}`).join(';');
  const structPart = sim.structures.map((s) => `${s.type}@${s.tx},${s.ty}`).join(';');
  return fnvHex([
    sim.tick,
    Math.round(p.x),
    Math.round(p.y),
    Math.round(p.hp * 10),
    Math.round(p.hunger * 10),
    invPart,
    creaturePart,
    structPart,
    sim.world.nodes.length,
    sim.stats.gathered,
    sim.stats.kills,
    sim.stats.built,
  ].join('|'));
}

// --- Staging helpers (shot scenes, tests): direct, cost-free manipulation.

export function setTick(sim, tick) {
  sim.tick = tick;
}

export function grant(sim, items) {
  for (const [id, n] of Object.entries(items)) addItem(sim.inv, id, n);
}

export function forcePlace(sim, type, tx, ty) {
  return placeStructure(sim, type, tx, ty);
}

export { spawnCreature };
