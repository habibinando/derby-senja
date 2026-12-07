// Derby Senja — the entry program (Node 22, standard library only).
//
// It hands the game in: copies game/ and screenshots/ from beside this
// file into the output directory and writes /output/dossier.json, the
// summary the judge reads, using the vendored make.fun library.
//
// The grader runs it twice and both runs must write the same bytes; a
// local run is where you check that first:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
//   mkdir -p out2 && MAKEFUN_OUTPUT_DIR=out2 node main.ts && diff -r out out2

import { cpSync, existsSync, mkdirSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  DossierError,
  buildDossier,
  type DossierCaps,
} from './vendor/makefun-game.ts';

// The repository root (this file's directory) and where the entry goes.
const repoRoot = fileURLToPath(new URL('.', import.meta.url));
const outputDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The gate's own caps, as the kit's reference/gate.json states them.
const CAPS: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

/** Walk a tree and count its plain files and their bytes. */
function walkTree(dir: string): { files: number; bytes: number; paths: string[] } {
  let files = 0;
  let bytes = 0;
  const paths: string[] = [];
  const stack = [dir];
  while (stack.length > 0) {
    const current = stack.pop()!;
    for (const entry of readdirSync(current, { withFileTypes: true })) {
      const full = join(current, entry.name);
      if (entry.isDirectory()) stack.push(full);
      else if (entry.isFile()) {
        files++;
        bytes += statSync(full).size;
        paths.push(full.slice(dir.length + 1));
      }
    }
  }
  return { files, bytes, paths };
}

/** A short, human-readable summary of what is about to be handed in. */
function entrySummary(): string {
  const game = walkTree(join(repoRoot, 'game'));
  const shotsDir = join(repoRoot, 'screenshots');
  const shots = existsSync(shotsDir)
    ? readdirSync(shotsDir).filter((name) => !name.startsWith('.')).sort()
    : [];
  const shotBytes = shots.reduce((sum, name) => sum + statSync(join(shotsDir, name)).size, 0);
  return [
    `game/: ${game.files} files, ${game.bytes.toLocaleString('en-US')} bytes`,
    `screenshots/: ${shots.length} files (${shots.join(', ') || 'none'}), ${shotBytes.toLocaleString('en-US')} bytes`,
    `caps: ${CAPS.game_max_files} game files, ${CAPS.game_max_bytes.toLocaleString('en-US')} game bytes, ${CAPS.screenshots.max} screenshots of ${CAPS.screenshots.max_bytes.toLocaleString('en-US')} bytes each`,
  ].join('\n');
}

/** Copy the entry's files into the output directory. */
function copyEntryFiles(): void {
  mkdirSync(outputDir, { recursive: true });
  cpSync(join(repoRoot, 'game'), join(outputDir, 'game'), { recursive: true });
  mkdirSync(join(outputDir, 'screenshots'), { recursive: true });
  if (existsSync(join(repoRoot, 'screenshots'))) {
    cpSync(join(repoRoot, 'screenshots'), join(outputDir, 'screenshots'), { recursive: true });
  }
}

copyEntryFiles();

try {
  writeFileSync(join(outputDir, 'dossier.json'), buildDossier(outputDir, CAPS));
  console.log(`Derby Senja: dossier written to ${join(outputDir, 'dossier.json')}`);
  console.log(entrySummary());
} catch (error) {
  if (!(error instanceof DossierError)) throw error;
  // buildDossier stops at its first refusal; print what it met, plus the
  // entry's own shape, so the fix is visible without re-running the gate.
  console.error('Derby Senja: no dossier.json written — buildDossier refused the entry:');
  console.error(`  ${error.message}`);
  console.error(entrySummary().split('\n').map((line) => `  ${line}`).join('\n'));
  process.exitCode = 1;
}
