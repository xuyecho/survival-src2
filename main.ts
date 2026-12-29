// THORNWILD — main.ts (Node 22 entrypoint).
//
// Two jobs, both deterministic:
//   1. Prove the game plays itself: the autopilot survivor runs 3 full
//      day/night cycles on 3 seeds, twice each, and must reach the identical
//      state hash both times — gathered, crafted, built and still alive.
//   2. Write the entry dossier (game/ + screenshots/) exactly as the
//      scorer's own copy of vendor/makefun-game.ts would build it.

import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';
import { createSim, step, stateHash } from './game/src/sim.js';
import { decide } from './game/src/autopilot.js';

const entryDir = dirname(fileURLToPath(import.meta.url));
const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? join(entryDir, 'out');

function playGame(seed, ticks) {
  const sim = createSim(seed);
  for (let i = 0; i < ticks; i++) step(sim, decide(sim));
  return sim;
}

let failures = 0;
try {
  for (const seed of [7, 42, 1234]) {
    const a = playGame(seed, 7200); // 3 full day/night cycles
    const b = playGame(seed, 7200);
    const hashA = stateHash(a);
    const hashB = stateHash(b);
    const craftedKinds = Object.keys(a.stats.crafted).length;
    const checks = [
      ['deterministic (identical state hash)', hashA === hashB],
      ['survivor alive after 3 days', !a.player.dead],
      ['gathered at least 40 resources', a.stats.gathered >= 40],
      ['crafted at least 3 recipes', craftedKinds >= 3],
      ['built at least 3 structures', a.stats.built >= 3],
      ['cooked at least 3 meals', a.stats.cooked >= 3],
    ];
    for (const [name, ok] of checks) {
      if (!ok) failures++;
      console.log(`seed ${seed}: ${ok ? 'pass' : 'FAIL'} — ${name}`);
    }
    console.log(
      `seed ${seed}: hash ${hashA}, hp ${Math.round(a.player.hp)}, hunger ${Math.round(a.player.hunger)}, ` +
        `gathered ${a.stats.gathered}, crafted ${craftedKinds} kinds, built ${a.stats.built}, kills ${a.stats.kills}, cooked ${a.stats.cooked}`,
    );
  }
} catch (err) {
  failures++;
  console.error(`selftest error: ${err instanceof Error ? err.message : String(err)}`);
}
console.log(failures === 0 ? 'SELFTEST PASS — THORNWILD plays itself deterministically' : `SELFTEST FAIL — ${failures} check(s) failed`);

mkdirSync(outDir, { recursive: true });
const dossier = buildDossier(entryDir, {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
});
writeFileSync(join(outDir, 'dossier.json'), dossier);
console.log(`dossier.json written to ${outDir} (${dossier.length} bytes)`);
