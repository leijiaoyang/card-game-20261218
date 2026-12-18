// Emberfall Covenant — hand-in program for the make.fun card game bounty.
//
// The game itself is the static site under game/ (open game/index.html in a
// desktop browser; it plays fully offline). This program is only the courier:
// it copies game/ and screenshots/ next to itself into the output directory
// (/output in the grader, or $MAKEFUN_OUTPUT_DIR when run locally) and asks
// the vendored make.fun library to summarise them into dossier.json, the
// document the judge reads.
//
// Local check:  MAKEFUN_OUTPUT_DIR=/tmp/emberfall-out node main.ts
// Local play:   node serve.ts   (then open the printed address)

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const repoRoot = fileURLToPath(new URL('.', import.meta.url));
const outputDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The scorer's caps, mirrored so a local run refuses exactly what the gate
// would refuse: at most 4 screenshots of 256 KiB, game/ within 993 entries
// and 48 MiB, no game/ path longer than 1000 bytes, dossier text 160 KiB.
const gateCaps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

function copyIntoOutput(name: string): void {
  const from = join(repoRoot, name);
  if (existsSync(from)) cpSync(from, join(outputDir, name), { recursive: true });
}

mkdirSync(outputDir, { recursive: true });
copyIntoOutput('game');
mkdirSync(join(outputDir, 'screenshots'), { recursive: true });
copyIntoOutput('screenshots');

try {
  const dossier = buildDossier(outputDir, gateCaps);
  writeFileSync(join(outputDir, 'dossier.json'), dossier);
  console.log(`dossier.json written (${dossier.length} bytes) to ${outputDir}`);
} catch (err) {
  if (err instanceof DossierError) {
    console.error(`hand-in refused: ${err.message}`);
    console.error('fix the named file, then run this again locally before submitting');
    process.exitCode = 1;
  } else {
    throw err;
  }
}
