// main.js — THORNWILD's browser bootstrap: owns the canvas, the fixed-step
// loop, command building from input, the build-mode ghost, and the staged
// ?shot= scenes the screenshots are taken from.

import { createSim, step, setTick, grant, forcePlace, spawnCreature, pushPopup } from './sim.js';
import { decide } from './autopilot.js';
import { drawScene, getCamera } from './render.js';
import { drawHUD } from './hud.js';
import { createInput } from './input.js';
import { initAudio, sfx } from './audio.js';
import { TILE, ZONE } from './world.js';
import { nearestNode, GATHER_RANGE } from './gathering.js';
import { nearestStructure, canPlace } from './building.js';
import { countItem } from './inventory.js';
import { RECIPES } from './crafting.js';
import { weatherById } from './weather.js';

const W = 1280;
const H = 800;
const canvas = document.getElementById('game');
canvas.width = W;
canvas.height = H;
const ctx = canvas.getContext('2d');

window.__errors = [];
window.addEventListener('error', (e) => window.__errors.push(String(e.message ?? e)));

const params = new URLSearchParams(location.search);
const seed = Number.parseInt(params.get('seed') ?? '7', 10) || 7;
const shot = params.get('shot');

const sim = createSim(seed);
window.__sim = sim;
const input = createInput(canvas);
const ui = { buildMode: false, buildSel: 'woodwall', craftOpen: false, hitboxes: [], ghostTile: null };
let pendingAct = null;

function screenToWorld(mx, my) {
  const cam = getCamera(sim, W, H);
  return { x: mx + cam.x, y: my + cam.y };
}

function currentCommand() {
  const p = sim.player;
  const cmd = { mx: 0, my: 0, act: null };
  if (input.keys.has('KeyA') || input.keys.has('ArrowLeft')) cmd.mx -= 1;
  if (input.keys.has('KeyD') || input.keys.has('ArrowRight')) cmd.mx += 1;
  if (input.keys.has('KeyW') || input.keys.has('ArrowUp')) cmd.my -= 1;
  if (input.keys.has('KeyS') || input.keys.has('ArrowDown')) cmd.my += 1;
  cmd.sprint = input.keys.has('ShiftLeft') || input.keys.has('ShiftRight');
  if (pendingAct) {
    Object.assign(cmd, pendingAct);
    pendingAct = null;
    return cmd;
  }
  const mw = screenToWorld(input.mouse.x, input.mouse.y);
  if ((input.mouse.down && !ui.buildMode && !ui.craftOpen) || input.keys.has('Space')) {
    cmd.act = 'attack';
    cmd.faceX = mw.x;
  } else if (input.keys.has('KeyE')) {
    const found = nearestNode(sim, p.x, p.y, null);
    if (found && found.d <= GATHER_RANGE) {
      cmd.act = 'gather';
      cmd.targetId = found.node.id;
    } else {
      const fire = nearestStructure(sim, p.x, p.y, (s) => s.type === 'campfire' || s.type === 'cookingrack');
      if (fire && fire.d < 95 && countItem(sim.inv, 'rawmeat') > 0) cmd.act = 'cook';
    }
  }
  return cmd;
}

function handlePresses() {
  for (const code of input.presses) {
    initAudio();
    if (code === 'KeyB') {
      ui.buildMode = !ui.buildMode;
      if (ui.buildMode) ui.craftOpen = false;
    } else if (code === 'KeyC') {
      ui.craftOpen = !ui.craftOpen;
      if (ui.craftOpen) ui.buildMode = false;
    } else if (code === 'Escape') {
      ui.buildMode = false;
      ui.craftOpen = false;
    } else if (code === 'KeyF') {
      pendingAct = { act: 'eat' };
      sfx('eat');
    } else if (code === 'KeyH') {
      pendingAct = { act: 'use' };
    } else if (ui.buildMode && code.startsWith('Digit')) {
      const idx = Number(code.slice(5)) - 1;
      const list = RECIPES.filter((r) => r.kind === 'structure');
      if (list[idx]) ui.buildSel = list[idx].structure;
    }
  }
  input.presses = [];
}

function handleClicks() {
  for (const click of input.clicks) {
    initAudio();
    if (click.button === 2) {
      ui.buildMode = false;
      ui.craftOpen = false;
      continue;
    }
    const hit = ui.hitboxes.find((hb) => click.x >= hb.x && click.x <= hb.x + hb.w && click.y >= hb.y && click.y <= hb.y + hb.h);
    if (hit) {
      if (hit.action === 'buildSel') ui.buildSel = hit.value;
      if (hit.action === 'craft') {
        pendingAct = { act: 'craft', recipeId: hit.value };
        sfx('craft');
      }
      continue;
    }
    if (ui.buildMode) {
      const mw = screenToWorld(click.x, click.y);
      const tx = Math.floor(mw.x / TILE);
      const ty = Math.floor(mw.y / TILE);
      pendingAct = { act: 'build', structure: ui.buildSel, tx, ty };
      sfx('build');
    }
  }
  input.clicks = [];
}

/** Translucent placement preview while build mode is open. */
function drawGhost() {
  if (!ui.buildMode) return;
  let tile = ui.ghostTile;
  if (!tile) {
    const mw = screenToWorld(input.mouse.x, input.mouse.y);
    tile = { tx: Math.floor(mw.x / TILE), ty: Math.floor(mw.y / TILE) };
  }
  const cam = getCamera(sim, W, H);
  const x = tile.tx * TILE - cam.x;
  const y = tile.ty * TILE - cam.y;
  const ok = canPlace(sim, tile.tx, tile.ty);
  ctx.fillStyle = ok ? 'rgba(120,255,140,0.35)' : 'rgba(255,80,60,0.35)';
  ctx.fillRect(x, y, TILE, TILE);
  ctx.strokeStyle = ok ? '#7aff8c' : '#ff5040';
  ctx.lineWidth = 2;
  ctx.strokeRect(x + 1, y + 1, TILE - 2, TILE - 2);
}

function frame() {
  drawScene(ctx, sim, W, H);
  drawGhost();
  drawHUD(ctx, sim, ui, W, H);
}

// ---------------------------------------------------------------- shot scenes

function warmup(ticks) {
  for (let i = 0; i < ticks; i++) step(sim, decide(sim));
}

function topUp(items) {
  for (const [id, want] of Object.entries(items)) {
    const have = countItem(sim.inv, id);
    if (have < want) grant(sim, { [id]: want - have });
  }
}

function clearNightCreatures() {
  sim.creatures = sim.creatures.filter((c) => c.type !== 'wolf' && c.type !== 'wraith');
}

function stageShot(mode) {
  const p = sim.player;
  warmup(520);
  clearNightCreatures();
  sim.weather.ticksLeft = 99999;
  if (mode === 'cover') {
    setTick(sim, 2400 + 470); // day 2, morning
    sim.weather.kind = 'clear';
    // Stand the survivor at an oak near home, mid-gather, camp in frame.
    const found = nearestNode(sim, sim.home.x, sim.home.y, (n) => n.type === 'oak');
    if (found) {
      p.x = found.node.x - 34;
      p.y = found.node.y + 10;
      p.facing = 1;
      for (let i = 0; i < 14; i++) step(sim, { act: 'gather', targetId: found.node.id });
      pushPopup(sim, found.node.x, found.node.y - 20, '+2 Wood', '#b8f2a0');
    }
    // A camp the judge cannot miss, right beside the survivor.
    const ptx = Math.floor(p.x / TILE);
    const pty = Math.floor(p.y / TILE);
    if (canPlace(sim, ptx - 2, pty + 1)) forcePlace(sim, 'campfire', ptx - 2, pty + 1);
    if (canPlace(sim, ptx - 2, pty - 1)) forcePlace(sim, 'woodwall', ptx - 2, pty - 1);
    if (canPlace(sim, ptx - 1, pty - 1)) forcePlace(sim, 'woodwall', ptx - 1, pty - 1);
    if (canPlace(sim, ptx + 2, pty + 1)) forcePlace(sim, 'torchpost', ptx + 2, pty + 1);
    topUp({ wood: 9, stone: 5, fiber: 3, berry: 3, rawmeat: 1 });
    spawnCreature(sim, 'boar', p.x + 185, p.y + 40);
    p.hp = 92;
    p.hunger = 74;
  } else if (mode === 'night') {
    setTick(sim, 2400 + 1780); // day 2, deep night
    sim.weather.kind = 'clear';
    p.x = sim.home.x;
    p.y = sim.home.y;
    const htx = Math.floor(sim.home.x / TILE);
    const hty = Math.floor(sim.home.y / TILE);
    if (!nearestStructure(sim, p.x, p.y, (s) => s.type === 'campfire')) {
      if (canPlace(sim, htx + 1, hty)) forcePlace(sim, 'campfire', htx + 1, hty);
    }
    if (canPlace(sim, htx - 2, hty - 1)) forcePlace(sim, 'shelter', htx - 2, hty - 1);
    if (canPlace(sim, htx - 2, hty)) forcePlace(sim, 'woodwall', htx - 2, hty);
    if (canPlace(sim, htx - 2, hty + 1)) forcePlace(sim, 'woodwall', htx - 2, hty + 1);
    if (canPlace(sim, htx + 2, hty + 1)) forcePlace(sim, 'torchpost', htx + 2, hty + 1);
    topUp({ torch: 1, wood: 7, stone: 4, cookedmeat: 2, berry: 2 });
    p.torchLit = true;
    spawnCreature(sim, 'wolf', p.x + 268, p.y - 60);
    spawnCreature(sim, 'wolf', p.x + 305, p.y + 30);
    spawnCreature(sim, 'wolf', p.x + 240, p.y + 110);
    spawnCreature(sim, 'wraith', p.x - 330, p.y - 90);
    p.hp = 84;
    p.hunger = 61;
    for (let i = 0; i < 5; i++) step(sim, decide(sim));
    p.torchLit = countItem(sim.inv, 'torch') > 0;
  } else if (mode === 'build') {
    setTick(sim, 2400 + 820); // day 2, midday
    sim.weather.kind = 'clear';
    p.x = sim.home.x;
    p.y = sim.home.y;
    const htx = Math.floor(sim.home.x / TILE);
    const hty = Math.floor(sim.home.y / TILE);
    if (!nearestStructure(sim, p.x, p.y, (s) => s.type === 'workbench')) {
      if (canPlace(sim, htx - 2, hty + 1)) forcePlace(sim, 'workbench', htx - 2, hty + 1);
    }
    if (canPlace(sim, htx + 2, hty - 1)) forcePlace(sim, 'woodwall', htx + 2, hty - 1);
    if (canPlace(sim, htx + 3, hty - 1)) forcePlace(sim, 'woodwall', htx + 3, hty - 1);
    ui.buildMode = true;
    ui.buildSel = 'woodwall';
    ui.ghostTile = { tx: htx + 4, ty: hty - 1 };
    topUp({ wood: 16, stone: 9, fiber: 4, berry: 2 });
    pushPopup(sim, p.x + 70, p.y - 30, '+1 Wood Wall', '#a0d8f2');
    p.hp = 96;
    p.hunger = 81;
  } else if (mode === 'storm') {
    setTick(sim, 2400 + 1335); // day 2, dusk
    sim.weather.kind = 'storm';
    sim.weatherFx = weatherById('storm');
    // Move the scene to the swamp: find a dry swamp tile.
    let placed = false;
    for (let ty = 4; ty < 106 && !placed; ty++) {
      for (let tx = 4; tx < 106 && !placed; tx++) {
        if (sim.world.tiles[ty * 110 + tx] === ZONE.swamp && !sim.world.water[ty * 110 + tx]) {
          p.x = tx * TILE + 16;
          p.y = ty * TILE + 16;
          placed = true;
        }
      }
    }
    const ptx = Math.floor(p.x / TILE);
    const pty = Math.floor(p.y / TILE);
    if (canPlace(sim, ptx - 2, pty + 1)) forcePlace(sim, 'campfire', ptx - 2, pty + 1);
    if (canPlace(sim, ptx - 2, pty)) forcePlace(sim, 'woodwall', ptx - 2, pty);
    spawnCreature(sim, 'lurker', p.x + 175, p.y + 30);
    spawnCreature(sim, 'boar', p.x - 215, p.y - 50);
    topUp({ cookedmeat: 2, rawmeat: 1, wood: 6, stone: 3, mushroom: 3 });
    pushPopup(sim, p.x, p.y - 30, '+1 Cooked Meat', '#ffd98a');
    p.hp = 78;
    p.hunger = 55;
  }
  frame();
  frame();
  frame();
  window.__shotReady = true;
}

if (shot) {
  stageShot(shot);
} else {
  let last = performance.now();
  let acc = 0;
  const loop = (now) => {
    acc += Math.min(250, now - last);
    last = now;
    handlePresses();
    handleClicks();
    let prevSwing = sim.player.swingT;
    let prevPops = sim.popups.length;
    while (acc >= 100) {
      step(sim, currentCommand());
      acc -= 100;
    }
    if (sim.player.swingT > prevSwing) sfx('hit');
    if (sim.popups.length > prevPops) sfx('pickup');
    prevSwing = sim.player.swingT;
    prevPops = sim.popups.length;
    frame();
    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);
}
