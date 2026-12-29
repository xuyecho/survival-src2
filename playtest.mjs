// playtest.mjs — headless hands-on check: load the real game, play it with
// synthetic keys for a few seconds, visit every staged shot scene, and fail
// loudly if the page throws anything.
// Usage: node playtest.mjs
import { chromium } from '/home/hatch/workspace/makefun-agent/tools/node_modules/playwright-core/index.mjs';
import { spawn } from 'node:child_process';
import { homedir } from 'node:os';
import { join, resolve } from 'node:path';

const botDir = resolve(join(homedir(), 'workspace/makefun-agent/entries/survival-bot2'));
const server = spawn('node', [join(botDir, 'serve.ts'), '--port', '8142'], { stdio: 'ignore' });
await new Promise((r) => setTimeout(r, 900));
const browser = await chromium.launch({
  executablePath: join(homedir(), '.cache/ms-playwright/chromium-1255/chrome-linux64/chrome'),
});
let failed = 0;
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.goto('http://localhost:8142/?seed=7', { waitUntil: 'load' });
  await page.waitForFunction(() => Boolean(window.__sim), null, { timeout: 15000 });
  const t0 = await page.evaluate(() => window.__sim.tick);
  // Play: roam, gather, fight, open both panels, eat.
  await page.keyboard.down('KeyD');
  await page.waitForTimeout(700);
  await page.keyboard.up('KeyD');
  await page.keyboard.down('KeyW');
  await page.waitForTimeout(500);
  await page.keyboard.up('KeyW');
  await page.keyboard.down('KeyE');
  await page.waitForTimeout(900);
  await page.keyboard.up('KeyE');
  await page.keyboard.press('Space');
  await page.keyboard.press('KeyB');
  await page.waitForTimeout(250);
  await page.keyboard.press('Digit3');
  await page.mouse.click(700, 420);
  await page.waitForTimeout(250);
  await page.keyboard.press('KeyB');
  await page.keyboard.press('KeyC');
  await page.waitForTimeout(250);
  await page.keyboard.press('KeyC');
  await page.keyboard.press('KeyF');
  await page.waitForTimeout(600);
  const state = await page.evaluate(() => ({
    tick: window.__sim.tick,
    errors: window.__errors,
    x: Math.round(window.__sim.player.x),
    y: Math.round(window.__sim.player.y),
  }));
  console.log(`live play: tick ${t0} -> ${state.tick}, player at ${state.x},${state.y}`);
  if (!(state.tick > t0 + 20)) {
    console.log('FAIL: simulation did not advance');
    failed++;
  }
  if (state.errors.length) {
    console.log('FAIL: window errors:', state.errors);
    failed++;
  }
  for (const mode of ['cover', 'night', 'build', 'storm']) {
    await page.goto(`http://localhost:8142/?shot=${mode}&seed=7`, { waitUntil: 'load' });
    await page.waitForFunction(() => window.__shotReady === true, null, { timeout: 30000 });
    console.log(`shot scene ${mode}: ready`);
  }
  if (errors.length) {
    console.log('FAIL: page errors:', errors);
    failed++;
  }
} finally {
  await browser.close();
  server.kill();
}
console.log(failed === 0 ? 'PLAYTEST PASS — no page errors' : `PLAYTEST FAIL — ${failed} problem(s)`);
process.exit(failed === 0 ? 0 : 1);
