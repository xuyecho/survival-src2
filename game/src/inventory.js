// inventory.js — the survivor's pack: stacked items in first-found order.

export function createInventory() {
  return { counts: new Map(), order: [] };
}

export function countItem(inv, id) {
  return inv.counts.get(id) ?? 0;
}

export function addItem(inv, id, n) {
  if (n <= 0) return;
  if (!inv.counts.has(id)) inv.order.push(id);
  inv.counts.set(id, countItem(inv, id) + n);
}

/** Remove n of an item; returns false (and changes nothing) if short. */
export function removeItem(inv, id, n) {
  if (countItem(inv, id) < n) return false;
  const left = countItem(inv, id) - n;
  if (left === 0) {
    inv.counts.delete(id);
    inv.order = inv.order.filter((x) => x !== id);
  } else {
    inv.counts.set(id, left);
  }
  return true;
}

/** True when every entry of a {itemId: n} cost is in the pack. */
export function canAfford(inv, cost) {
  return Object.entries(cost).every(([id, n]) => countItem(inv, id) >= n);
}

/** Deduct a {itemId: n} cost; caller checks canAfford first. */
export function payCost(inv, cost) {
  for (const [id, n] of Object.entries(cost)) removeItem(inv, id, n);
}

/** [{id, n}] in display order — what the HUD inventory bar draws. */
export function slots(inv) {
  return inv.order.map((id) => ({ id, n: inv.counts.get(id) }));
}

export function totalItems(inv) {
  let total = 0;
  for (const n of inv.counts.values()) total += n;
  return total;
}
