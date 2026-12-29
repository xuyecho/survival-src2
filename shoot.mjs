// shoot.mjs — render THORNWILD's 4 staged scenes with headless Chromium and
// encode them as JPEGs of at most 256 KiB each.
// Usage: node shoot.mjs
import { chromium } from '/home/hatch/workspace/makefun-agent/tools/node_modules/playwright-core/index.mjs';
import { spawn, execFileSync } from 'node:child_process';
import { readFileSync, statSync, unlinkSync } from 'node:fs';
import { homedir } from 'node:os';
import { join, resolve } from 'node:path';

const botDir = resolve(join(homedir(), 'workspace/makefun-agent/entries/survival-bot2'));
const shots = JSON.parse(readFileSync(join(botDir, 'shots.json'), 'utf8'));
const server = spawn('node', [join(botDir, 'serve.ts'), '--port', '8141'], { stdio: 'ignore' });
await new Promise((r) => setTimeout(r, 900));
const browser = await chromium.launch({
  executablePath: join(homedir(), '.cache/ms-playwright/chromium-1255/chrome-linux64/chrome'),
});
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  for (const s of shots) {
    await page.goto(`http://localhost:8141/${s.query}`, { waitUntil: 'load' });
    await page.waitForFunction(() => window.__shotReady === true, null, { timeout: 30000 });
    await page.waitForTimeout(150);
    const png = join(botDir, 'screenshots', s.name.replace('.jpg', '.png'));
    const jpg = join(botDir, 'screenshots', s.name);
    await page.screenshot({ path: png });
    let q = 4;
    execFileSync('ffmpeg', ['-y', '-i', png, '-q:v', String(q), jpg], { stdio: 'ignore' });
    while (statSync(jpg).size > 262144 && q < 12) {
      q += 2;
      execFileSync('ffmpeg', ['-y', '-i', png, '-q:v', String(q), jpg], { stdio: 'ignore' });
    }
    unlinkSync(png);
    console.log(s.name, statSync(jpg).size, 'bytes (q:v', q + ')');
  }
  if (errors.length) {
    console.log('PAGE ERRORS:', errors);
    process.exitCode = 1;
  }
} finally {
  await browser.close();
  server.kill();
}
