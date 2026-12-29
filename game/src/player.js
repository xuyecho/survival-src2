// player.js — the survivor: body, hunger, warmth, wounds. Health is lost to
// teeth, hunger and the cold dark; it comes back from food, bandages and
// resting fed beside a fire.

import { FOODS } from './crafting.js';
import { countItem, removeItem } from './inventory.js';
import { isLit, nearestStructure } from './building.js';

export function createPlayer(x, y) {
  return {
    x,
    y,
    r: 12,
    hp: 100,
    maxHp: 100,
    hunger: 100,
    maxHunger: 100,
    facing: 1,
    swingT: 0,
    hurtT: 0,
    cookT: 0,
    torchLit: false,
    sprinting: false,
    dead: false,
    speed: 2.25,
  };
}

export function eatFood(sim, id) {
  const food = FOODS[id];
  if (!food || !removeItem(sim.inv, id, 1)) return false;
  const p = sim.player;
  p.hunger = Math.min(p.maxHunger, p.hunger + food.hunger);
  p.hp = Math.min(p.maxHp, p.hp + food.hp);
  sim.popups.push({ x: p.x, y: p.y - 26, text: `Ate ${id === 'cookedmeat' ? 'Cooked Meat' : id}`, color: '#ffd98a', t: 0 });
  return true;
}

/** Eat the most filling food in the pack. */
export function eatBest(sim) {
  const order = ['cookedmeat', 'berry', 'mushroom', 'rawmeat'];
  for (const id of order) {
    if (countItem(sim.inv, id) > 0) return eatFood(sim, id);
  }
  return false;
}

export function useBandage(sim) {
  const p = sim.player;
  if (p.hp >= p.maxHp || !removeItem(sim.inv, 'bandage', 1)) return false;
  p.hp = Math.min(p.maxHp, p.hp + 30);
  sim.popups.push({ x: p.x, y: p.y - 26, text: '+30 Health', color: '#a0f2b8', t: 0 });
  return true;
}

export function damagePlayer(sim, amount, fromX, fromY) {
  const p = sim.player;
  if (p.dead) return;
  const armor = countItem(sim.inv, 'furarmor') > 0 ? 0.7 : 1;
  p.hp -= amount * armor;
  p.hurtT = 10;
  const d = Math.max(1, Math.hypot(p.x - fromX, p.y - fromY));
  p.x += ((p.x - fromX) / d) * 6;
  p.y += ((p.y - fromY) / d) * 6;
  sim.fx.push({ kind: 'hurt', x: p.x, y: p.y, t: 0 });
  if (p.hp <= 0) {
    p.hp = 0;
    p.dead = true;
  }
}

/** Per-tick hunger, cold, starvation and fire-side recovery. */
export function updateVitals(sim, phase) {
  const p = sim.player;
  if (p.dead) return;
  const drain = 0.036 * sim.weatherFx.hungerMul * (p.sprinting ? 1.6 : 1);
  p.hunger = Math.max(0, p.hunger - drain);
  if (p.hunger <= 0) {
    p.hp -= 0.055; // starving
  }
  if (phase.isNight && !isLit(sim, p.x, p.y)) {
    const nearShelter = nearestStructure(sim, p.x, p.y, (s) => s.type === 'shelter');
    const warm = countItem(sim.inv, 'furarmor') > 0 || (nearShelter && nearShelter.d < 90);
    if (!warm) p.hp -= 0.03; // the cold dark bites
  }
  if (p.hunger > 55) {
    const fire = nearestStructure(sim, p.x, p.y, (s) => s.type === 'campfire' || s.type === 'cookingrack');
    if (fire && fire.d < 210 && p.hp < p.maxHp) p.hp = Math.min(p.maxHp, p.hp + 0.045);
  }
  if (p.hp <= 0) {
    p.hp = 0;
    p.dead = true;
  }
}
