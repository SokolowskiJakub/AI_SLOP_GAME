// Vitest on Windows fails when the terminal gives the drive letter in lower case (s:\ instead of S:\),
// which is what VS Code does. So it is always started with an upper case letter.
// Thousands of dungeons take a while on a busy computer, so a test may run for 30 seconds.
import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..').replace(/^[a-z]:/, (d) => d.toUpperCase());
const vitest = path.join(root, 'node_modules/vitest/vitest.mjs');
process.exit(spawnSync(process.execPath, [vitest, 'run', '--testTimeout=30000', ...process.argv.slice(2)], { cwd: root, stdio: 'inherit' }).status ?? 1);
