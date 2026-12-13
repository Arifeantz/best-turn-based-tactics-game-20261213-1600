// Hand-in program for The Glasshouse Wardens.
// Copies the playable game and its screenshots beside this file into the
// output directory, then writes the dossier the judge reads.
import { cpSync, mkdirSync, readdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

const here = dirname(fileURLToPath(import.meta.url));
const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

mkdirSync(outDir, { recursive: true });
for (const part of ['game', 'screenshots']) {
  cpSync(join(here, part), join(outDir, part), { recursive: true });
}

const dossier = buildDossier(outDir, {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
});
writeFileSync(join(outDir, 'dossier.json'), dossier);
const shotCount = readdirSync(join(outDir, 'screenshots')).length;
console.log(
  'Glasshouse Wardens handed in: game/, ' + shotCount +
  ' screenshots, dossier.json (' + dossier.length + ' bytes) -> ' + outDir,
);
