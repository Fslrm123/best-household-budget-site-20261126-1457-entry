// Hand-in program for the HEARTH & LEDGER household budget site entry.
//
// The site lives in app/ beside this file: plain static files a browser opens
// at app/index.html, with no build step and no network request. This program
// copies app/ and screenshots/ into /output and writes /output/dossier.json
// with the vendored make.fun dossier library, which the scorer rebuilds and
// compares byte for byte, so vendor/makefun-frontend.ts stays untouched.
//
// Run it outside the grader with:  mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
// Serve the site locally with:     node serve.ts   (then open http://localhost:8080)

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-frontend.ts';

const repoDir = fileURLToPath(new URL('.', import.meta.url));
const outputDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// Copy the site and its screenshots into the output directory.
mkdirSync(outputDir, { recursive: true });
cpSync(join(repoDir, 'app'), join(outputDir, 'app'), { recursive: true });
mkdirSync(join(outputDir, 'screenshots'), { recursive: true });
if (existsSync(join(repoDir, 'screenshots'))) {
  cpSync(join(repoDir, 'screenshots'), join(outputDir, 'screenshots'), { recursive: true });
}

// Build the dossier the judge reads. The caps mirror the scorer's own:
// at most 4 screenshots of 256 KiB each, at most 993 files and 16 MiB in app/.
const dossier = buildDossier(outputDir, {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  app_max_files: 993,
  app_max_bytes: 16777216,
});
writeFileSync(join(outputDir, 'dossier.json'), dossier);
