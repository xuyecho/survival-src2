// hud.js — the survivor's interface, drawn in the world's own materials:
// wood-framed health and hunger bars, a day dial, a weather pill, the pack's
// inventory slots, and the craft / build panels.

import { phaseAt } from './daynight.js';
import { weatherById } from './weather.js';
import { ITEMS, RECIPES } from './crafting.js';
import { STRUCTURES } from './building.js';
import { slots, countItem, canAfford } from './inventory.js';

const WOOD_DARK = 'rgba(32,23,13,0.88)';
const WOOD_EDGE = '#caa06a';
const PARCH = '#f2e6c8';

/** A little picture of an item, drawn in a s×s box at (x, y). */
export function drawItemIcon(ctx, id, x, y, s) {
  const cx = x + s / 2;
  const cy = y + s / 2;
  const u = s / 24; // unit scale: icons are designed on a 24 grid
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(u, u);
  switch (id) {
    case 'wood':
      ctx.fillStyle = '#b07a3f';
      ctx.fillRect(-9, -4, 18, 8);
      ctx.fillStyle = '#d8ab72';
      ctx.beginPath(); ctx.arc(9, 0, 4, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#8a5f33';
      ctx.beginPath(); ctx.arc(9, 0, 2, 0, Math.PI * 2); ctx.stroke();
      break;
    case 'stone':
      ctx.fillStyle = '#9a9aa2';
      ctx.beginPath(); ctx.moveTo(-8, 6); ctx.lineTo(-4, -6); ctx.lineTo(5, -7); ctx.lineTo(9, 3); ctx.lineTo(4, 7); ctx.closePath(); ctx.fill();
      break;
    case 'flint':
      ctx.fillStyle = '#55555f';
      ctx.beginPath(); ctx.moveTo(0, -9); ctx.lineTo(7, 5); ctx.lineTo(-6, 7); ctx.closePath(); ctx.fill();
      break;
    case 'fiber':
      ctx.strokeStyle = '#c9b458';
      ctx.lineWidth = 2;
      for (let k = -2; k <= 2; k++) {
        ctx.beginPath(); ctx.moveTo(k * 3, 8); ctx.quadraticCurveTo(k * 4, 0, k * 2, -8); ctx.stroke();
      }
      break;
    case 'berry':
      ctx.fillStyle = '#c93b4e';
      ctx.beginPath(); ctx.arc(-4, 2, 5, 0, Math.PI * 2); ctx.arc(5, 3, 4.4, 0, Math.PI * 2); ctx.arc(0, -4, 4.6, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#4d8f3e';
      ctx.fillRect(-1, -10, 2, 5);
      break;
    case 'mushroom':
      ctx.fillStyle = '#e8e0cc';
      ctx.fillRect(-2.4, -1, 4.8, 8);
      ctx.fillStyle = '#c94f38';
      ctx.beginPath(); ctx.arc(0, -1, 8, Math.PI, 0); ctx.fill();
      ctx.fillStyle = '#fff';
      ctx.beginPath(); ctx.arc(-3, -5, 1.5, 0, Math.PI * 2); ctx.arc(3.4, -6.4, 1.2, 0, Math.PI * 2); ctx.fill();
      break;
    case 'rawmeat':
    case 'cookedmeat':
      ctx.fillStyle = id === 'rawmeat' ? '#b84a52' : '#8a5a2b';
      ctx.beginPath(); ctx.ellipse(-2, 0, 9, 6.4, -0.4, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#f2e6c8';
      ctx.lineWidth = 2.6;
      ctx.beginPath(); ctx.moveTo(5, 3); ctx.lineTo(10, 7); ctx.stroke();
      ctx.fillStyle = '#f2e6c8';
      ctx.beginPath(); ctx.arc(10, 7, 2.2, 0, Math.PI * 2); ctx.fill();
      break;
    case 'hide':
      ctx.fillStyle = '#a8834f';
      ctx.beginPath(); ctx.moveTo(-8, -6); ctx.lineTo(6, -8); ctx.lineTo(9, 4); ctx.lineTo(0, 8); ctx.lineTo(-9, 3); ctx.closePath(); ctx.fill();
      break;
    case 'iron':
      ctx.fillStyle = '#8f8f98';
      ctx.beginPath(); ctx.moveTo(-8, 6); ctx.lineTo(-3, -7); ctx.lineTo(7, -4); ctx.lineTo(8, 6); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = '#c47b4a';
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(-5, 1); ctx.lineTo(1, -4); ctx.lineTo(6, 0); ctx.stroke();
      break;
    case 'coal':
      ctx.fillStyle = '#26262c';
      ctx.beginPath(); ctx.arc(-4, 3, 5.4, 0, Math.PI * 2); ctx.arc(5, 4, 4.6, 0, Math.PI * 2); ctx.arc(0, -3, 4.8, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#55565e';
      ctx.beginPath(); ctx.arc(-1, -4, 1.6, 0, Math.PI * 2); ctx.fill();
      break;
    case 'herb':
      ctx.strokeStyle = '#5da24a';
      ctx.lineWidth = 2.2;
      for (let k = -2; k <= 2; k++) {
        ctx.beginPath(); ctx.moveTo(k * 3.4, 8); ctx.quadraticCurveTo(k * 4.4, -1, k * 5, -7); ctx.stroke();
      }
      break;
    case 'torch':
      ctx.strokeStyle = '#6e4f2a';
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(-3, 9); ctx.lineTo(2, -3); ctx.stroke();
      ctx.fillStyle = '#e8641e';
      ctx.beginPath(); ctx.arc(3, -6, 5, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#ffd98a';
      ctx.beginPath(); ctx.arc(3, -7, 2.4, 0, Math.PI * 2); ctx.fill();
      break;
    case 'axe':
      ctx.strokeStyle = '#8a6a3e';
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(-5, 9); ctx.lineTo(4, -6); ctx.stroke();
      ctx.fillStyle = '#9a9aa2';
      ctx.beginPath(); ctx.moveTo(2, -9); ctx.lineTo(10, -6); ctx.lineTo(9, 1); ctx.lineTo(1, -2); ctx.closePath(); ctx.fill();
      break;
    case 'pickaxe':
      ctx.strokeStyle = '#8a6a3e';
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(-4, 9); ctx.lineTo(2, -4); ctx.stroke();
      ctx.strokeStyle = '#7a7f8a';
      ctx.beginPath(); ctx.moveTo(-9, -4); ctx.quadraticCurveTo(2, -11, 10, -3); ctx.stroke();
      break;
    case 'spear':
      ctx.strokeStyle = '#caa06a';
      ctx.lineWidth = 2.6;
      ctx.beginPath(); ctx.moveTo(-7, 8); ctx.lineTo(5, -5); ctx.stroke();
      ctx.fillStyle = '#c8c8d0';
      ctx.beginPath(); ctx.moveTo(4, -4); ctx.lineTo(10, -10); ctx.lineTo(9, -2); ctx.closePath(); ctx.fill();
      break;
    case 'bandage':
      ctx.fillStyle = '#e8e2d2';
      ctx.beginPath(); ctx.arc(0, 0, 7.6, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#c93b4e';
      ctx.lineWidth = 2.4;
      ctx.beginPath(); ctx.moveTo(-3.4, 0); ctx.lineTo(3.4, 0); ctx.moveTo(0, -3.4); ctx.lineTo(0, 3.4); ctx.stroke();
      break;
    case 'furarmor':
      ctx.fillStyle = '#96754a';
      ctx.beginPath(); ctx.moveTo(-7, -8); ctx.lineTo(7, -8); ctx.lineTo(9, 2); ctx.lineTo(6, 9); ctx.lineTo(-6, 9); ctx.lineTo(-9, 2); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = '#6e5636';
      ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.moveTo(0, -8); ctx.lineTo(0, 9); ctx.stroke();
      break;
    default:
      ctx.fillStyle = ITEMS[id]?.color ?? '#ccc';
      ctx.fillRect(-6, -6, 12, 12);
      break;
  }
  ctx.restore();
}

function panel(ctx, x, y, w, h) {
  ctx.fillStyle = WOOD_DARK;
  ctx.strokeStyle = WOOD_EDGE;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 8);
  ctx.fill();
  ctx.stroke();
}

function bar(ctx, x, y, w, frac, color, label, value) {
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  ctx.beginPath();
  ctx.roundRect(x, y, w, 15, 4);
  ctx.fill();
  ctx.fillStyle = color;
  if (frac > 0.01) {
    ctx.beginPath();
    ctx.roundRect(x + 1.5, y + 1.5, (w - 3) * Math.max(0, Math.min(1, frac)), 12, 3);
    ctx.fill();
  }
  ctx.font = '700 10.5px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillStyle = 'rgba(0,0,0,0.7)';
  ctx.fillText(`${label} ${value}`, x + 7, y + 12.5);
  ctx.fillStyle = '#fff';
  ctx.fillText(`${label} ${value}`, x + 6, y + 11.5);
}

export function drawHUD(ctx, sim, ui, w, h) {
  const p = sim.player;
  const phase = phaseAt(sim.tick);
  ui.hitboxes = [];

  // --- Vitals, top-left.
  panel(ctx, 14, 14, 218, 64);
  bar(ctx, 26, 24, 194, p.hp / p.maxHp, p.hp < 30 ? '#e84a3c' : '#c93b4e', 'HEALTH', Math.ceil(p.hp));
  bar(ctx, 26, 47, 194, p.hunger / p.maxHunger, '#e8933c', 'HUNGER', Math.ceil(p.hunger));
  if (p.hunger < 20 && sim.tick % 40 < 24) {
    ctx.font = '700 11px system-ui, sans-serif';
    ctx.fillStyle = '#ffb03a';
    ctx.fillText('STARVING — eat something (F)', 26, 92);
  }

  // --- Day dial + weather, top-center.
  const dialW = 196;
  panel(ctx, w / 2 - dialW / 2, 14, dialW, 40);
  ctx.font = '700 14px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = PARCH;
  ctx.fillText(`DAY ${phase.day} · ${phase.name.toUpperCase()}`, w / 2 - 18, 40);
  // Sun / moon disc.
  ctx.fillStyle = phase.isNight ? '#dfe6f2' : '#f7b733';
  ctx.beginPath();
  ctx.arc(w / 2 + dialW / 2 - 24, 34, 9, 0, Math.PI * 2);
  ctx.fill();
  if (phase.isNight) {
    ctx.fillStyle = WOOD_DARK;
    ctx.beginPath();
    ctx.arc(w / 2 + dialW / 2 - 20, 31, 7.6, 0, Math.PI * 2);
    ctx.fill();
  }
  const wName = weatherById(sim.weather.kind).name;
  panel(ctx, w / 2 + dialW / 2 + 10, 14, 108, 40);
  drawWeatherIcon(ctx, sim.weather.kind, w / 2 + dialW / 2 + 34, 34);
  ctx.font = '700 12.5px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillStyle = PARCH;
  ctx.fillText(wName.toUpperCase(), w / 2 + dialW / 2 + 52, 39);

  // --- Toast messages under the dial.
  ctx.textAlign = 'center';
  sim.messages.forEach((m, i) => {
    const alpha = m.t < 240 ? 1 : 1 - (m.t - 240) / 60;
    ctx.globalAlpha = Math.max(0, alpha) * (i === sim.messages.length - 1 ? 1 : 0.55);
    ctx.font = '600 13.5px system-ui, sans-serif';
    ctx.fillStyle = 'rgba(0,0,0,0.65)';
    ctx.fillText(m.text, w / 2 + 1, 77 + i * 19);
    ctx.fillStyle = '#ffe9b8';
    ctx.fillText(m.text, w / 2, 76 + i * 19);
  });
  ctx.globalAlpha = 1;

  // --- Inventory bar, bottom-center.
  const inv = slots(sim.inv);
  const shown = inv.slice(0, 10);
  const slotS = 46;
  const barW = shown.length * (slotS + 5) + 15;
  const bx = w / 2 - barW / 2;
  const by = h - slotS - 16;
  panel(ctx, bx, by, Math.max(barW, 120), slotS + 12);
  ctx.font = '700 9.5px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillStyle = PARCH;
  ctx.fillText('PACK', bx + 8, by + 11);
  shown.forEach((s, i) => {
    const sx = bx + 8 + i * (slotS + 5);
    const sy = by + 6;
    ctx.fillStyle = 'rgba(0,0,0,0.5)';
    ctx.beginPath();
    ctx.roundRect(sx, sy, slotS, slotS, 6);
    ctx.fill();
    ctx.strokeStyle = 'rgba(202,160,106,0.5)';
    ctx.lineWidth = 1;
    ctx.stroke();
    drawItemIcon(ctx, s.id, sx + 4, sy + 2, slotS - 10);
    ctx.font = '700 12px system-ui, sans-serif';
    ctx.textAlign = 'right';
    ctx.fillStyle = '#fff';
    ctx.fillText(String(s.n), sx + slotS - 4, sy + slotS - 5);
    ctx.font = '600 8.5px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(242,230,200,0.85)';
    ctx.fillText(ITEMS[s.id].name.split(' ').pop().toUpperCase(), sx + slotS / 2, sy + slotS - 16);
  });
  if (inv.length > 10) {
    ctx.font = '700 11px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillStyle = PARCH;
    ctx.fillText(`+${inv.length - 10}`, bx + barW + 4, by + 32);
  }
  if (inv.length === 0) {
    ctx.font = '600 12px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(242,230,200,0.7)';
    ctx.fillText('Empty pack — gather something (E)', w / 2, by + 33);
  }

  // --- Gear summary, bottom-right.
  const gear = [];
  if (countItem(sim.inv, 'spear')) gear.push(['spear', 'Spear']);
  else if (countItem(sim.inv, 'axe')) gear.push(['axe', 'Axe']);
  if (countItem(sim.inv, 'pickaxe')) gear.push(['pickaxe', 'Pick']);
  if (countItem(sim.inv, 'furarmor')) gear.push(['furarmor', 'Fur Armor']);
  if (countItem(sim.inv, 'torch')) gear.push(['torch', 'Torch']);
  if (countItem(sim.inv, 'bandage')) gear.push(['bandage', `×${countItem(sim.inv, 'bandage')}`]);
  if (gear.length) {
    const gw = gear.length * 52 + 14;
    panel(ctx, w - gw - 14, h - 72, gw, 58);
    gear.forEach(([id], i) => {
      const gx = w - gw - 14 + 8 + i * 52;
      drawItemIcon(ctx, id, gx, h - 68, 34);
    });
  }

  // --- Controls hint, bottom-left.
  ctx.font = '600 11px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillStyle = 'rgba(255,255,255,0.66)';
  ctx.fillText('WASD move · E gather/cook · SPACE attack · B build · C craft · F eat · H bandage', 16, h - 18);

  // --- Panels.
  if (ui.buildMode) drawBuildPanel(ctx, sim, ui, w, h);
  if (ui.craftOpen) drawCraftPanel(ctx, sim, ui, w, h);

  // --- Low-health pulse.
  if (p.hp < 30 && !p.dead) {
    const a = 0.12 + 0.08 * Math.sin(sim.tick * 0.2);
    ctx.fillStyle = `rgba(200,30,20,${a})`;
    ctx.fillRect(0, 0, w, h);
  }
  if (p.dead) {
    ctx.fillStyle = 'rgba(8,4,4,0.72)';
    ctx.fillRect(0, 0, w, h);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#f2e6c8';
    ctx.font = '800 44px system-ui, sans-serif';
    ctx.fillText('THE WILDS CLAIM YOU', w / 2, h / 2 - 12);
    ctx.font = '600 17px system-ui, sans-serif';
    ctx.fillText(`Survived ${phase.day} day${phase.day > 1 ? 's' : ''} · gathered ${sim.stats.gathered} · built ${sim.stats.built} · kills ${sim.stats.kills}`, w / 2, h / 2 + 26);
  }
}

function drawWeatherIcon(ctx, kind, x, y) {
  ctx.save();
  ctx.translate(x, y);
  if (kind === 'clear') {
    ctx.fillStyle = '#f7b733';
    ctx.beginPath(); ctx.arc(0, 0, 7, 0, Math.PI * 2); ctx.fill();
  } else if (kind === 'fog') {
    ctx.strokeStyle = '#dfe6f2';
    ctx.lineWidth = 2.4;
    for (const dy of [-5, 0, 5]) {
      ctx.beginPath(); ctx.moveTo(-9, dy); ctx.lineTo(9, dy); ctx.stroke();
    }
  } else {
    ctx.fillStyle = '#b9c6d4';
    ctx.beginPath(); ctx.arc(-3, -2, 6, 0, Math.PI * 2); ctx.arc(4, -1, 5, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#7ab5e8';
    ctx.lineWidth = 1.8;
    for (const dx of [-5, 1, 7]) {
      ctx.beginPath(); ctx.moveTo(dx, 4); ctx.lineTo(dx - 2, 9); ctx.stroke();
    }
    if (kind === 'storm') {
      ctx.fillStyle = '#ffd94a';
      ctx.beginPath(); ctx.moveTo(1, 2); ctx.lineTo(-2, 8); ctx.lineTo(1, 8); ctx.lineTo(-1, 13); ctx.lineTo(4, 6); ctx.lineTo(1, 6); ctx.closePath(); ctx.fill();
    }
  }
  ctx.restore();
}

function costText(sim, recipe) {
  return Object.entries(recipe.cost)
    .map(([id, n]) => `${ITEMS[id].name} ${countItem(sim.inv, id)}/${n}`)
    .join(' · ');
}

function drawBuildPanel(ctx, sim, ui, w, h) {
  const list = RECIPES.filter((r) => r.kind === 'structure');
  const pw = 300;
  const ph = 58 + list.length * 40;
  const px = w - pw - 14;
  const py = 120;
  panel(ctx, px, py, pw, ph);
  ctx.font = '800 14px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillStyle = PARCH;
  ctx.fillText('BUILD — click a plot to place', px + 14, py + 24);
  ctx.font = '600 11px system-ui, sans-serif';
  ctx.fillStyle = 'rgba(242,230,200,0.75)';
  ctx.fillText('1–7 select · B or right-click closes', px + 14, py + 42);
  list.forEach((r, i) => {
    const ry = py + 52 + i * 40;
    const afford = canAfford(sim.inv, r.cost);
    const sel = ui.buildSel === r.structure;
    if (sel) {
      ctx.fillStyle = 'rgba(247,183,51,0.22)';
      ctx.beginPath();
      ctx.roundRect(px + 7, ry - 4, pw - 14, 37, 6);
      ctx.fill();
    }
    ctx.font = '700 13px system-ui, sans-serif';
    ctx.fillStyle = afford ? '#ffe9b8' : 'rgba(242,230,200,0.45)';
    ctx.fillText(`${i + 1}. ${STRUCTURES[r.structure].name}`, px + 14, ry + 12);
    ctx.font = '600 10.5px system-ui, sans-serif';
    ctx.fillStyle = afford ? 'rgba(160,242,184,0.9)' : 'rgba(255,154,138,0.9)';
    ctx.fillText(costText(sim, r), px + 14, ry + 27);
    ui.hitboxes.push({ x: px + 7, y: ry - 4, w: pw - 14, h: 37, action: 'buildSel', value: r.structure });
  });
}

function drawCraftPanel(ctx, sim, ui, w, h) {
  const list = RECIPES.filter((r) => r.kind === 'gear');
  const pw = 300;
  const ph = 58 + list.length * 44;
  const px = w - pw - 14;
  const py = 120;
  panel(ctx, px, py, pw, ph);
  ctx.font = '800 14px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillStyle = PARCH;
  ctx.fillText('CRAFT — click to make', px + 14, py + 24);
  ctx.font = '600 11px system-ui, sans-serif';
  ctx.fillStyle = 'rgba(242,230,200,0.75)';
  ctx.fillText('C closes · some need a Workbench nearby', px + 14, py + 42);
  list.forEach((r, i) => {
    const ry = py + 52 + i * 44;
    const afford = canAfford(sim.inv, r.cost);
    drawItemIcon(ctx, r.item, px + 10, ry - 6, 30);
    ctx.font = '700 13px system-ui, sans-serif';
    ctx.fillStyle = afford ? '#ffe9b8' : 'rgba(242,230,200,0.45)';
    ctx.fillText(`${r.name}${countItem(sim.inv, r.item) > 0 ? ` ✓` : ''}`, px + 48, ry + 10);
    ctx.font = '600 10.5px system-ui, sans-serif';
    ctx.fillStyle = afford ? 'rgba(160,242,184,0.9)' : 'rgba(255,154,138,0.9)';
    ctx.fillText(costText(sim, r) + (r.station ? ' · Workbench' : ''), px + 48, ry + 25);
    ui.hitboxes.push({ x: px + 7, y: ry - 6, w: pw - 14, h: 41, action: 'craft', value: r.id });
  });
}
