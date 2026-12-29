// render.js — draws THORNWILD's world to the canvas: 5 zone palettes, resource
// nodes, structures, 6 distinct creatures, weather, and the night — where the
// only safe places are the rings of firelight and torchlight.

import { TILE, WORLD_W, WORLD_H, ZONE, NODE_DEFS } from './world.js';
import { phaseAt } from './daynight.js';
import { STRUCTURES, lightRadius } from './building.js';
import { CREATURE_DEFS } from './creatures.js';

const ZONE_COLORS = {
  [ZONE.meadow]: ['#69a84f', '#63a047', '#71b356'],
  [ZONE.forest]: ['#3e6f3c', '#396636', '#447a42'],
  [ZONE.highland]: ['#8d8577', '#847c6d', '#968d7d'],
  [ZONE.swamp]: ['#5c6e46', '#55663f', '#647550'],
  [ZONE.snowfield]: ['#dfe8ee', '#d3e0ea', '#e8eff4'],
};

/** Small deterministic per-tile hash for colour variety. */
function tileHash(tx, ty) {
  let h = (tx * 374761393 + ty * 668265263) ^ 0x5bf03635;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

export function getCamera(sim, w, h) {
  const worldW = WORLD_W * TILE;
  const worldH = WORLD_H * TILE;
  const x = worldW <= w ? (worldW - w) / 2 : Math.min(worldW - w, Math.max(0, sim.player.x - w / 2));
  const y = worldH <= h ? (worldH - h) / 2 : Math.min(worldH - h, Math.max(0, sim.player.y - h / 2));
  return { x, y };
}

let lightCanvas = null;

export function drawScene(ctx, sim, w, h) {
  const phase = phaseAt(sim.tick);
  const cam = getCamera(sim, w, h);
  drawTiles(ctx, sim, cam, w, h);
  drawNodes(ctx, sim, cam);
  drawStructures(ctx, sim, cam);
  drawCreatures(ctx, sim, cam);
  drawPlayer(ctx, sim, cam);
  drawFx(ctx, sim, cam);
  drawPopups(ctx, sim, cam);
  drawWeatherFx(ctx, sim, cam, w, h, phase);
  if (phase.light < 0.98) drawNight(ctx, sim, cam, w, h, phase);
  drawThreatArrows(ctx, sim, cam, w, h);
  // Gentle vignette.
  const grad = ctx.createRadialGradient(w / 2, h / 2, h * 0.45, w / 2, h / 2, h * 0.95);
  grad.addColorStop(0, 'rgba(0,0,0,0)');
  grad.addColorStop(1, 'rgba(10,8,4,0.28)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);
}

function drawTiles(ctx, sim, cam, w, h) {
  const x0 = Math.max(0, Math.floor(cam.x / TILE));
  const y0 = Math.max(0, Math.floor(cam.y / TILE));
  const x1 = Math.min(WORLD_W - 1, Math.ceil((cam.x + w) / TILE));
  const y1 = Math.min(WORLD_H - 1, Math.ceil((cam.y + h) / TILE));
  for (let ty = y0; ty <= y1; ty++) {
    for (let tx = x0; tx <= x1; tx++) {
      const i = ty * WORLD_W + tx;
      const sx = tx * TILE - cam.x;
      const sy = ty * TILE - cam.y;
      const v = tileHash(tx, ty);
      if (sim.world.water[i]) {
        ctx.fillStyle = v < 0.5 ? '#3a6ea8' : '#35679e';
        ctx.fillRect(sx, sy, TILE + 1, TILE + 1);
        if (v > 0.72) {
          ctx.fillStyle = 'rgba(255,255,255,0.20)';
          ctx.fillRect(sx + 6 + v * 12, sy + 8 + v * 9, 9, 2);
        }
        continue;
      }
      const zone = sim.world.tiles[i];
      const colors = ZONE_COLORS[zone];
      ctx.fillStyle = colors[Math.floor(v * 3) % 3];
      ctx.fillRect(sx, sy, TILE + 1, TILE + 1);
      // Ground detail, deterministic per tile.
      if (zone === ZONE.meadow && v > 0.8) {
        ctx.fillStyle = v > 0.9 ? '#e8e37a' : '#e88ab0';
        ctx.beginPath();
        ctx.arc(sx + 8 + v * 14, sy + 9 + v * 11, 2, 0, Math.PI * 2);
        ctx.fill();
      } else if (zone === ZONE.forest && v > 0.62) {
        ctx.fillStyle = 'rgba(30,50,26,0.35)';
        ctx.fillRect(sx + 5 + v * 16, sy + 6 + v * 15, 3, 2);
      } else if (zone === ZONE.highland && v > 0.55) {
        ctx.fillStyle = 'rgba(70,64,54,0.4)';
        ctx.beginPath();
        ctx.arc(sx + 7 + v * 13, sy + 8 + v * 12, 2.6, 0, Math.PI * 2);
        ctx.fill();
      } else if (zone === ZONE.swamp && v > 0.6) {
        ctx.fillStyle = 'rgba(38,52,30,0.5)';
        ctx.fillRect(sx + 6 + v * 14, sy + 5 + v * 16, 2, 7);
        ctx.fillRect(sx + 11 + v * 10, sy + 8 + v * 12, 2, 5);
      } else if (zone === ZONE.snowfield && v > 0.78) {
        ctx.fillStyle = 'rgba(255,255,255,0.85)';
        ctx.fillRect(sx + 6 + v * 16, sy + 7 + v * 14, 2, 2);
      }
    }
  }
}

function drawNodes(ctx, sim, cam) {
  for (const n of sim.world.nodes) {
    const x = n.x - cam.x;
    const y = n.y - cam.y;
    if (x < -50 || y < -50 || x > 1330 || y > 850) continue;
    ctx.save();
    ctx.translate(x, y);
    // Soft shadow.
    ctx.fillStyle = 'rgba(0,0,0,0.18)';
    ctx.beginPath();
    ctx.ellipse(0, 8, 13, 5, 0, 0, Math.PI * 2);
    ctx.fill();
    switch (n.type) {
      case 'oak':
        ctx.fillStyle = '#6e4f2a';
        ctx.fillRect(-3, -2, 6, 12);
        ctx.fillStyle = '#2e6b30';
        ctx.beginPath(); ctx.arc(0, -12, 15, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#35803a';
        ctx.beginPath(); ctx.arc(-8, -6, 10, 0, Math.PI * 2); ctx.arc(9, -7, 10, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#c93b4e';
        ctx.beginPath(); ctx.arc(-5, -14, 2, 0, Math.PI * 2); ctx.arc(6, -10, 2, 0, Math.PI * 2); ctx.fill();
        break;
      case 'pine':
        ctx.fillStyle = '#5d4226';
        ctx.fillRect(-2.5, 0, 5, 10);
        ctx.fillStyle = '#24543a';
        for (let k = 0; k < 3; k++) {
          const wdt = 17 - k * 4;
          const yy = -2 - k * 8;
          ctx.beginPath();
          ctx.moveTo(-wdt / 2, yy);
          ctx.lineTo(wdt / 2, yy);
          ctx.lineTo(0, yy - 11);
          ctx.closePath();
          ctx.fill();
        }
        break;
      case 'rockpile':
      case 'ironrock':
      case 'coalseam': {
        ctx.fillStyle = n.type === 'coalseam' ? '#55565e' : '#8f8f98';
        ctx.beginPath(); ctx.arc(-6, 3, 8, 0, Math.PI * 2); ctx.arc(6, 4, 7, 0, Math.PI * 2); ctx.arc(0, -3, 8, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = n.type === 'coalseam' ? '#2c2c33' : '#a8a8b0';
        ctx.beginPath(); ctx.arc(-2, -4, 4, 0, Math.PI * 2); ctx.fill();
        if (n.type === 'ironrock') {
          ctx.strokeStyle = '#c47b4a';
          ctx.lineWidth = 2;
          ctx.beginPath(); ctx.moveTo(-7, 0); ctx.lineTo(0, -6); ctx.lineTo(6, 1); ctx.stroke();
        }
        if (n.type === 'coalseam') {
          ctx.fillStyle = '#17171c';
          ctx.beginPath(); ctx.arc(5, 2, 3, 0, Math.PI * 2); ctx.arc(-6, 4, 2.4, 0, Math.PI * 2); ctx.fill();
        }
        break;
      }
      case 'berrybush':
        ctx.fillStyle = '#3a7a34';
        ctx.beginPath(); ctx.arc(0, 0, 11, 0, Math.PI * 2); ctx.arc(-7, 4, 8, 0, Math.PI * 2); ctx.arc(7, 4, 8, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#d8405a';
        for (const [bx, by] of [[-5, -3], [4, -5], [0, 3], [7, 2], [-8, 1]]) {
          ctx.beginPath(); ctx.arc(bx, by, 2.1, 0, Math.PI * 2); ctx.fill();
        }
        break;
      case 'mushrooms':
        for (const [mx, my, s] of [[-6, 3, 1], [3, 5, 0.8], [7, 0, 0.65]]) {
          ctx.fillStyle = '#e8e0cc';
          ctx.fillRect(mx - 1.2 * s, my - 4 * s, 2.4 * s, 4 * s);
          ctx.fillStyle = '#c94f38';
          ctx.beginPath(); ctx.arc(mx, my - 4 * s, 4.4 * s, Math.PI, 0); ctx.fill();
          ctx.fillStyle = '#fff';
          ctx.beginPath(); ctx.arc(mx - 1.5 * s, my - 5.5 * s, 0.9 * s, 0, Math.PI * 2); ctx.fill();
        }
        break;
      case 'herbs':
        ctx.strokeStyle = '#4d8f3e';
        ctx.lineWidth = 2;
        for (let k = -2; k <= 2; k++) {
          ctx.beginPath();
          ctx.moveTo(k * 4, 6);
          ctx.quadraticCurveTo(k * 5, -2, k * 6, -6 - Math.abs(k));
          ctx.stroke();
        }
        break;
      default:
        break;
    }
    ctx.restore();
    if (n.hp < n.maxHp) drawBar(ctx, x - 13, y - 30, 26, n.hp / n.maxHp, '#d8d84a');
  }
}

function drawBar(ctx, x, y, wdt, frac, color) {
  ctx.fillStyle = 'rgba(10,10,10,0.65)';
  ctx.fillRect(x, y, wdt, 4);
  ctx.fillStyle = color;
  ctx.fillRect(x + 0.5, y + 0.5, (wdt - 1) * Math.max(0, frac), 3);
}

function drawStructures(ctx, sim, cam) {
  for (const s of sim.structures) {
    const x = s.x - cam.x;
    const y = s.y - cam.y;
    if (x < -60 || y < -60 || x > 1340 || y > 860) continue;
    ctx.save();
    ctx.translate(x, y);
    const flick = 1 + Math.sin(sim.tick * 0.35 + s.id * 2.1) * 0.12;
    switch (s.type) {
      case 'campfire':
        ctx.fillStyle = '#8f8f98';
        for (let k = 0; k < 7; k++) {
          const a = (k / 7) * Math.PI * 2;
          ctx.beginPath(); ctx.arc(Math.cos(a) * 11, Math.sin(a) * 8, 3.4, 0, Math.PI * 2); ctx.fill();
        }
        ctx.strokeStyle = '#6e4f2a';
        ctx.lineWidth = 3.4;
        ctx.beginPath(); ctx.moveTo(-8, 4); ctx.lineTo(8, -3); ctx.moveTo(-8, -3); ctx.lineTo(8, 4); ctx.stroke();
        ctx.fillStyle = '#e8641e';
        ctx.beginPath(); ctx.arc(0, -2, 6.4 * flick, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#f7b733';
        ctx.beginPath(); ctx.arc(0, -4, 3.8 * flick, 0, Math.PI * 2); ctx.fill();
        break;
      case 'torchpost':
        ctx.fillStyle = '#6e4f2a';
        ctx.fillRect(-2, -6, 4, 16);
        ctx.fillStyle = '#e8641e';
        ctx.beginPath(); ctx.arc(0, -10, 4.6 * flick, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#ffd98a';
        ctx.beginPath(); ctx.arc(0, -11, 2.2 * flick, 0, Math.PI * 2); ctx.fill();
        break;
      case 'woodwall':
        ctx.fillStyle = '#8a5f33';
        ctx.fillRect(-16, -9, 32, 19);
        ctx.fillStyle = '#9c6f3d';
        ctx.fillRect(-16, -9, 32, 6);
        ctx.fillRect(-16, 3, 32, 6);
        ctx.fillStyle = '#6e4a26';
        ctx.fillRect(-15, -11, 4, 23);
        ctx.fillRect(11, -11, 4, 23);
        break;
      case 'stonewall':
        ctx.fillStyle = '#83838d';
        ctx.fillRect(-16, -10, 32, 21);
        ctx.fillStyle = '#94949e';
        ctx.fillRect(-14, -8, 13, 8);
        ctx.fillRect(1, -8, 13, 8);
        ctx.fillStyle = '#76767f';
        ctx.fillRect(-7, 1, 14, 8);
        break;
      case 'cookingrack':
        ctx.strokeStyle = '#5d4226';
        ctx.lineWidth = 3;
        ctx.beginPath(); ctx.moveTo(-11, 8); ctx.lineTo(-11, -8); ctx.moveTo(11, 8); ctx.lineTo(11, -8); ctx.moveTo(-11, -8); ctx.lineTo(11, -8); ctx.stroke();
        ctx.fillStyle = '#2f2f36';
        ctx.beginPath(); ctx.arc(0, -2, 6, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#e8641e';
        ctx.beginPath(); ctx.arc(0, 7, 3.6 * flick, 0, Math.PI * 2); ctx.fill();
        break;
      case 'workbench':
        ctx.fillStyle = '#7a5a30';
        ctx.fillRect(-15, -4, 30, 6);
        ctx.fillRect(-13, 2, 4, 8);
        ctx.fillRect(9, 2, 4, 8);
        ctx.fillStyle = '#caa06a';
        ctx.fillRect(-6, -9, 9, 4);
        ctx.strokeStyle = '#5d4226';
        ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(5, -6); ctx.lineTo(13, -11); ctx.stroke();
        break;
      case 'shelter':
        ctx.fillStyle = '#7a5a30';
        ctx.fillRect(-17, -4, 34, 15);
        ctx.fillStyle = '#a8834f';
        ctx.beginPath();
        ctx.moveTo(-21, -4);
        ctx.lineTo(0, -19);
        ctx.lineTo(21, -4);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#3a2a16';
        ctx.fillRect(-4, 1, 8, 10);
        ctx.fillStyle = '#ffd98a';
        ctx.fillRect(8, -1, 5, 5);
        break;
      default:
        break;
    }
    ctx.restore();
    if (s.hp < s.maxHp) drawBar(ctx, x - 13, y - 26, 26, s.hp / s.maxHp, '#d8d84a');
  }
}

function drawCreatures(ctx, sim, cam) {
  const sorted = [...sim.creatures].sort((a, b) => a.y - b.y);
  for (const c of sorted) {
    const x = c.x - cam.x;
    const y = c.y - cam.y;
    if (x < -60 || y < -60 || x > 1340 || y > 860) continue;
    const def = CREATURE_DEFS[c.type];
    const bob = Math.sin(sim.tick * 0.12 + c.id * 1.7) * 1.2;
    ctx.save();
    ctx.translate(x, y + bob * 0.4);
    ctx.scale(1.18, 1.18);
    ctx.fillStyle = 'rgba(0,0,0,0.22)';
    ctx.beginPath();
    ctx.ellipse(0, 9, def.radius, 5, 0, 0, Math.PI * 2);
    ctx.fill();
    switch (c.type) {
      case 'deer':
        ctx.fillStyle = '#b08954';
        ctx.beginPath(); ctx.ellipse(0, 0, 14, 9, 0, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.arc(12, -7, 6, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = '#8a6a3e';
        ctx.lineWidth = 1.8;
        ctx.beginPath(); ctx.moveTo(13, -12); ctx.lineTo(16, -18); ctx.moveTo(13, -12); ctx.lineTo(10, -17); ctx.stroke();
        ctx.fillStyle = '#fff';
        ctx.beginPath(); ctx.arc(-13, -2, 2.6, 0, Math.PI * 2); ctx.fill();
        break;
      case 'boar':
        ctx.fillStyle = '#5d4630';
        ctx.beginPath(); ctx.ellipse(0, 0, 15, 10, 0, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.arc(12, -2, 7.5, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = '#3e2f1f';
        ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(-12, -8); ctx.lineTo(6, -10); ctx.stroke();
        ctx.fillStyle = '#f2ead8';
        ctx.beginPath(); ctx.moveTo(16, 2); ctx.lineTo(20, 0); ctx.lineTo(17, 5); ctx.closePath(); ctx.fill();
        break;
      case 'wolf':
        ctx.fillStyle = '#6d6f78';
        ctx.beginPath(); ctx.ellipse(0, 0, 14, 8, 0, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.arc(13, -5, 6, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.moveTo(9, -10); ctx.lineTo(11, -15); ctx.lineTo(14, -10); ctx.closePath(); ctx.fill();
        ctx.strokeStyle = '#6d6f78';
        ctx.lineWidth = 3;
        ctx.beginPath(); ctx.moveTo(-13, -2); ctx.lineTo(-20, -6); ctx.stroke();
        ctx.fillStyle = '#ff4a3c';
        ctx.beginPath(); ctx.arc(15, -6, 1.5, 0, Math.PI * 2); ctx.fill();
        break;
      case 'wraith':
        ctx.globalAlpha = 0.82;
        ctx.fillStyle = '#241b3a';
        ctx.beginPath();
        ctx.moveTo(0, -15);
        ctx.quadraticCurveTo(11, -8, 10, 4);
        ctx.lineTo(6, 12);
        ctx.lineTo(2, 6);
        ctx.lineTo(-2, 12);
        ctx.lineTo(-6, 6);
        ctx.lineTo(-10, 4);
        ctx.quadraticCurveTo(-11, -8, 0, -15);
        ctx.fill();
        ctx.globalAlpha = 1;
        ctx.fillStyle = '#7ae7f2';
        ctx.beginPath(); ctx.arc(-3.4, -6, 1.8, 0, Math.PI * 2); ctx.arc(3.4, -6, 1.8, 0, Math.PI * 2); ctx.fill();
        break;
      case 'bear':
        ctx.fillStyle = '#4e3826';
        ctx.beginPath(); ctx.ellipse(0, 0, 19, 13, 0, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.arc(15, -6, 9, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.arc(9, -14, 3.6, 0, Math.PI * 2); ctx.arc(20, -14, 3.6, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#8a6a48';
        ctx.beginPath(); ctx.arc(19, -3, 4, 0, Math.PI * 2); ctx.fill();
        break;
      case 'lurker':
        ctx.fillStyle = '#5a6e3c';
        ctx.beginPath(); ctx.ellipse(0, 2, 17, 8, 0, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.arc(13, -1, 6.5, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#e8e37a';
        ctx.beginPath(); ctx.arc(11, -7, 2, 0, Math.PI * 2); ctx.arc(16, -7, 2, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#14140f';
        ctx.beginPath(); ctx.arc(11, -7, 1, 0, Math.PI * 2); ctx.arc(16, -7, 1, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = '#5a6e3c';
        ctx.lineWidth = 4;
        ctx.beginPath(); ctx.moveTo(-16, 3); ctx.quadraticCurveTo(-24, 6, -28, 0); ctx.stroke();
        break;
      default:
        break;
    }
    if (c.flashT > 0) {
      ctx.globalAlpha = (c.flashT / 6) * 0.65;
      ctx.fillStyle = '#fff';
      ctx.beginPath();
      ctx.ellipse(0, 0, def.radius + 2, def.radius, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
    }
    ctx.restore();
    if (c.hp < c.maxHp) drawBar(ctx, x - 13, y - 36, 26, c.hp / c.maxHp, '#e84a3c');
    const distP = Math.hypot(c.x - sim.player.x, c.y - sim.player.y);
    if (distP < 300) {
      ctx.font = '600 10px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = 'rgba(0,0,0,0.55)';
      const label = def.name;
      ctx.fillText(label, x + 1, y - 41 + 1);
      ctx.fillStyle = def.temper === 'grazer' ? '#e8f2d8' : '#ffd8d0';
      ctx.fillText(label, x, y - 41);
    }
  }
}

function drawPlayer(ctx, sim, cam) {
  const p = sim.player;
  const x = p.x - cam.x;
  const y = p.y - cam.y;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(1.3, 1.3);
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  ctx.beginPath();
  ctx.ellipse(0, 10, 12, 5, 0, 0, Math.PI * 2);
  ctx.fill();
  // Backpack.
  ctx.fillStyle = '#8a5f33';
  ctx.fillRect(-9, -3, 7, 11);
  // Cloak body.
  ctx.fillStyle = '#2e6f79';
  ctx.beginPath();
  ctx.arc(0, 0, 11, 0, Math.PI * 2);
  ctx.fill();
  // Hood + face.
  ctx.fillStyle = '#24555e';
  ctx.beginPath();
  ctx.arc(0, -5, 7.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#e8c39a';
  ctx.beginPath();
  ctx.arc(p.facing * 2, -4, 4.4, 0, Math.PI * 2);
  ctx.fill();
  // Held tool / torch.
  const hx = p.facing * 12;
  if (p.torchLit) {
    ctx.strokeStyle = '#6e4f2a';
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(hx - p.facing * 3, 4); ctx.lineTo(hx + p.facing * 3, -6); ctx.stroke();
    ctx.fillStyle = '#e8641e';
    ctx.beginPath(); ctx.arc(hx + p.facing * 4, -9, 4.4, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ffd98a';
    ctx.beginPath(); ctx.arc(hx + p.facing * 4, -10, 2, 0, Math.PI * 2); ctx.fill();
  } else {
    const swing = p.working ? Math.sin(sim.tick * 0.55) * 0.7 : 0;
    ctx.save();
    ctx.translate(hx, 0);
    ctx.rotate(swing * p.facing);
    ctx.strokeStyle = '#8a7a5c';
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(0, 5); ctx.lineTo(p.facing * 8, -6); ctx.stroke();
    ctx.fillStyle = '#9a9aa2';
    ctx.beginPath(); ctx.arc(p.facing * 9, -7, 3.4, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }
  if (p.hurtT > 0) {
    ctx.globalAlpha = (p.hurtT / 10) * 0.5;
    ctx.fillStyle = '#e84a3c';
    ctx.beginPath();
    ctx.arc(0, 0, 13, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
  }
  ctx.restore();
}

function drawFx(ctx, sim, cam) {
  for (const f of sim.fx) {
    const x = f.x - cam.x;
    const y = f.y - cam.y;
    const k = f.t / 24;
    if (f.kind === 'chip') {
      ctx.fillStyle = 'rgba(140,110,70,0.9)';
      for (let i = 0; i < 3; i++) {
        const ox = Math.sin(f.t * 1.3 + i * 2.1) * (4 + f.t * 0.7);
        const oy = -f.t * 0.9 + i * 2;
        ctx.fillRect(x + ox, y + oy, 3, 3);
      }
    } else if (f.kind === 'hit') {
      ctx.strokeStyle = `rgba(255,240,200,${1 - k})`;
      ctx.lineWidth = 2;
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * Math.PI * 2 + f.x;
        ctx.beginPath();
        ctx.moveTo(x + Math.cos(a) * 4, y + Math.sin(a) * 4);
        ctx.lineTo(x + Math.cos(a) * (9 + f.t), y + Math.sin(a) * (9 + f.t));
        ctx.stroke();
      }
    } else if (f.kind === 'swing') {
      ctx.strokeStyle = `rgba(255,255,255,${0.75 * (1 - k)})`;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(x, y, 15 + f.t * 0.7, -0.8, 0.8);
      ctx.stroke();
    }
  }
}

function drawPopups(ctx, sim, cam) {
  ctx.font = '700 13px system-ui, sans-serif';
  ctx.textAlign = 'center';
  for (const pop of sim.popups) {
    const x = pop.x - cam.x;
    const y = pop.y - cam.y - pop.t * 0.55;
    const alpha = pop.t < 40 ? 1 : 1 - (pop.t - 40) / 15;
    ctx.globalAlpha = Math.max(0, alpha);
    ctx.fillStyle = 'rgba(0,0,0,0.6)';
    ctx.fillText(pop.text, x + 1, y + 1);
    ctx.fillStyle = pop.color;
    ctx.fillText(pop.text, x, y);
  }
  ctx.globalAlpha = 1;
}

function drawWeatherFx(ctx, sim, cam, w, h, phase) {
  const kind = sim.weather.kind;
  if (kind === 'rain' || kind === 'storm') {
    const n = kind === 'storm' ? 170 : 95;
    const slant = kind === 'storm' ? 7 : 3;
    ctx.strokeStyle = kind === 'storm' ? 'rgba(180,205,235,0.55)' : 'rgba(180,205,235,0.4)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    for (let i = 0; i < n; i++) {
      const rx = ((i * 197.3 + sim.tick * 26) % (w + 80)) - 40;
      const ry = ((i * 131.7 + sim.tick * 34) % (h + 40)) - 20;
      ctx.moveTo(rx, ry);
      ctx.lineTo(rx - slant, ry + 13);
    }
    ctx.stroke();
    ctx.fillStyle = 'rgba(40,60,90,0.13)';
    ctx.fillRect(0, 0, w, h);
    if (kind === 'storm' && sim.tick % 613 < 5) {
      ctx.fillStyle = 'rgba(255,255,240,0.22)';
      ctx.fillRect(0, 0, w, h);
    }
  } else if (kind === 'fog') {
    ctx.fillStyle = 'rgba(225,232,238,0.16)';
    for (let i = 0; i < 7; i++) {
      const fx = ((i * 263 + sim.tick * 0.7) % (w + 300)) - 150;
      const fy = (i * 151) % h;
      ctx.beginPath();
      ctx.ellipse(fx, fy, 150, 42, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  if (phase.name === 'Dawn') {
    ctx.fillStyle = 'rgba(255,170,80,0.08)';
    ctx.fillRect(0, 0, w, h);
  } else if (phase.name === 'Dusk') {
    ctx.fillStyle = 'rgba(255,110,40,0.12)';
    ctx.fillRect(0, 0, w, h);
  }
  // Snowfall when standing in the snowfield.
  const zone = sim.world.tiles[Math.floor(sim.player.y / TILE) * WORLD_W + Math.floor(sim.player.x / TILE)];
  if (zone === ZONE.snowfield) {
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    for (let i = 0; i < 40; i++) {
      const sx = (i * 89.7 + sim.tick * 1.1 + Math.sin(sim.tick * 0.05 + i) * 9) % w;
      const sy = (i * 67.3 + sim.tick * 2.2) % h;
      ctx.fillRect(sx, sy, 2.4, 2.4);
    }
  }
}

function drawNight(ctx, sim, cam, w, h, phase) {
  if (!lightCanvas) lightCanvas = document.createElement('canvas');
  if (lightCanvas.width !== w || lightCanvas.height !== h) {
    lightCanvas.width = w;
    lightCanvas.height = h;
  }
  const lctx = lightCanvas.getContext('2d');
  const alpha = (1 - phase.light) * 0.9;
  lctx.globalCompositeOperation = 'source-over';
  lctx.clearRect(0, 0, w, h);
  lctx.fillStyle = `rgba(5,8,26,${alpha})`;
  lctx.fillRect(0, 0, w, h);
  lctx.globalCompositeOperation = 'destination-out';
  const punch = (x, y, r) => {
    if (x < -r || y < -r || x > w + r || y > h + r) return;
    const g = lctx.createRadialGradient(x, y, r * 0.12, x, y, r);
    g.addColorStop(0, 'rgba(0,0,0,0.93)');
    g.addColorStop(0.7, 'rgba(0,0,0,0.66)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    lctx.fillStyle = g;
    lctx.beginPath();
    lctx.arc(x, y, r, 0, Math.PI * 2);
    lctx.fill();
  };
  for (const s of sim.structures) {
    const r = lightRadius(sim, s);
    if (r > 0) punch(s.x - cam.x, s.y - cam.y, r * (1 + Math.sin(sim.tick * 0.3 + s.id) * 0.03));
  }
  if (sim.player.torchLit) punch(sim.player.x - cam.x, sim.player.y - cam.y, 125 * sim.weatherFx.torchMul);
  punch(sim.player.x - cam.x, sim.player.y - cam.y, 34); // you can always see yourself
  ctx.drawImage(lightCanvas, 0, 0);
  // Warm glow tint inside the light.
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (const s of sim.structures) {
    const r = lightRadius(sim, s);
    if (r <= 0) continue;
    const x = s.x - cam.x;
    const y = s.y - cam.y;
    const g = ctx.createRadialGradient(x, y, 4, x, y, r * 0.55);
    g.addColorStop(0, 'rgba(255,150,50,0.13)');
    g.addColorStop(1, 'rgba(255,150,50,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r * 0.55, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

/** Red edge arrows pointing at off-screen predators. */
function drawThreatArrows(ctx, sim, cam, w, h) {
  for (const c of sim.creatures) {
    const def = CREATURE_DEFS[c.type];
    if (def.temper === 'grazer') continue;
    const sx = c.x - cam.x;
    const sy = c.y - cam.y;
    if (sx > -20 && sx < w + 20 && sy > -20 && sy < h + 20) continue;
    const cx = Math.min(w - 30, Math.max(30, sx));
    const cy = Math.min(h - 30, Math.max(30, sy));
    const ang = Math.atan2(sy - cy, sx - cx);
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(ang);
    ctx.fillStyle = 'rgba(232,74,60,0.9)';
    ctx.beginPath();
    ctx.moveTo(11, 0);
    ctx.lineTo(-6, -7);
    ctx.lineTo(-6, 7);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
}
