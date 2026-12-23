// VOLCANO POST GP hand-in. Water the vines, grow the shortcut: eight
// karts, three laps, twelve seed rows and three drift tiers, copied out exactly as built so
// the dossier the judge reads is byte-identical on every run.
import { cpSync, mkdirSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';
const shotDir = join(here, 'screenshots');
const shots = readdirSync(shotDir).filter((name) => /\.(png|jpe?g)$/i.test(name)).sort();

if (shots.length < 3 || shots.length > 4) {
  throw new Error(`need 3 or 4 screenshots, found ${shots.length}`);
}
for (const name of shots) {
  const bytes = statSync(join(shotDir, name)).size;
  if (bytes > 262144) throw new Error(`${name} is ${bytes} bytes, over the 256 KiB cap`);
}

mkdirSync(out, { recursive: true });
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
cpSync(shotDir, join(out, 'screenshots'), { recursive: true });

const dossier = buildDossier(out, {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
});
if (Buffer.byteLength(dossier) > 1572864) {
  throw new Error(`dossier is ${Buffer.byteLength(dossier)} bytes, over the 1.5 MiB cap`);
}
writeFileSync(join(out, 'dossier.json'), dossier);
console.log(
  `volcano dossier written: ${dossier.length} bytes, ${shots.length} screenshots, ` +
    '8 karts, 3 laps, 12 mail rows, 3 drift tiers',
);
