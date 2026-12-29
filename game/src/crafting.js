// crafting.js — every item in THORNWILD and the 13 recipes that turn raw
// resources into gear and structures. Eating values live here too.

export const ITEMS = {
  wood: { name: 'Wood', color: '#b07a3f', kind: 'resource' },
  stone: { name: 'Stone', color: '#9a9aa2', kind: 'resource' },
  flint: { name: 'Flint', color: '#6e6e78', kind: 'resource' },
  fiber: { name: 'Fiber', color: '#c9b458', kind: 'resource' },
  berry: { name: 'Berries', color: '#c93b4e', kind: 'food' },
  mushroom: { name: 'Mushroom', color: '#d8c9a3', kind: 'food' },
  rawmeat: { name: 'Raw Meat', color: '#b84a52', kind: 'food' },
  cookedmeat: { name: 'Cooked Meat', color: '#8a5a2b', kind: 'food' },
  hide: { name: 'Hide', color: '#a8834f', kind: 'resource' },
  iron: { name: 'Iron Ore', color: '#c47b4a', kind: 'resource' },
  coal: { name: 'Coal', color: '#3c3c44', kind: 'resource' },
  herb: { name: 'Herbs', color: '#5da24a', kind: 'resource' },
  torch: { name: 'Torch', color: '#f2a541', kind: 'gear' },
  axe: { name: 'Stone Axe', color: '#8a7a5c', kind: 'gear' },
  pickaxe: { name: 'Stone Pickaxe', color: '#7a7f8a', kind: 'gear' },
  spear: { name: 'Wooden Spear', color: '#caa06a', kind: 'gear' },
  bandage: { name: 'Bandage', color: '#e8e2d2', kind: 'gear' },
  furarmor: { name: 'Fur Armor', color: '#96754a', kind: 'gear' },
};

/** What eating an item restores. */
export const FOODS = {
  berry: { hunger: 18, hp: 0 },
  mushroom: { hunger: 12, hp: 2 },
  rawmeat: { hunger: 10, hp: 0 },
  cookedmeat: { hunger: 45, hp: 6 },
};

/** 13 recipes: 6 gear, 7 structures (structure recipes place a building). */
export const RECIPES = [
  { id: 'torch', name: 'Torch', kind: 'gear', item: 'torch', cost: { fiber: 2, wood: 1 }, station: null, desc: 'A light that pushes back the night' },
  { id: 'axe', name: 'Stone Axe', kind: 'gear', item: 'axe', cost: { stone: 3, wood: 2, fiber: 2 }, station: null, desc: 'Fells trees twice as fast' },
  { id: 'pickaxe', name: 'Stone Pickaxe', kind: 'gear', item: 'pickaxe', cost: { stone: 3, wood: 2 }, station: null, desc: 'Cracks rock, iron and coal' },
  { id: 'spear', name: 'Wooden Spear', kind: 'gear', item: 'spear', cost: { wood: 3, flint: 1, fiber: 1 }, station: null, desc: 'Real damage against predators' },
  { id: 'bandage', name: 'Bandage', kind: 'gear', item: 'bandage', cost: { fiber: 3, herb: 2 }, station: null, desc: 'Use to restore 30 health' },
  { id: 'furarmor', name: 'Fur Armor', kind: 'gear', item: 'furarmor', cost: { hide: 6, fiber: 4 }, station: 'workbench', desc: 'Warmth at night, thinner bites' },
  { id: 'campfire', name: 'Campfire', kind: 'structure', structure: 'campfire', cost: { wood: 5, stone: 3 }, station: null, desc: 'Light, warmth and cooking' },
  { id: 'torchpost', name: 'Torch Post', kind: 'structure', structure: 'torchpost', cost: { wood: 2, fiber: 1 }, station: null, desc: 'A standing light for your camp' },
  { id: 'woodwall', name: 'Wood Wall', kind: 'structure', structure: 'woodwall', cost: { wood: 4 }, station: null, desc: 'Blocks predators, cheap and fast' },
  { id: 'stonewall', name: 'Stone Wall', kind: 'structure', structure: 'stonewall', cost: { stone: 5 }, station: 'workbench', desc: 'Blocks predators, hard to break' },
  { id: 'cookingrack', name: 'Cooking Rack', kind: 'structure', structure: 'cookingrack', cost: { wood: 4, stone: 2 }, station: null, desc: 'Cooks meat faster than a bare fire' },
  { id: 'workbench', name: 'Workbench', kind: 'structure', structure: 'workbench', cost: { wood: 8, stone: 4 }, station: null, desc: 'Unlocks stone walls and fur armor' },
  { id: 'shelter', name: 'Shelter Hut', kind: 'structure', structure: 'shelter', cost: { wood: 12, fiber: 6, hide: 4 }, station: null, desc: 'A roof: no cold drains beside it' },
];

export function recipeById(id) {
  return RECIPES.find((r) => r.id === id) ?? null;
}

/** Melee damage and gather speed by the best tool the survivor carries. */
export function attackDamage(inv) {
  if (inv('spear') > 0) return 15;
  if (inv('axe') > 0) return 9;
  if (inv('pickaxe') > 0) return 7;
  return 4;
}
