// Vitest on Windows fails when the terminal gives the drive letter in lower case (s:\ instead of S:\),
// which is what VS Code does. So it is always started with an upper case letter.
import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..').replace(/^[a-z]:/, (d) => d.toUpperCase());
const vitest = path.join(root, 'node_modules/vitest/vitest.mjs');
process.exit(spawnSync(process.execPath, [vitest, 'run'], { cwd: root, stdio: 'inherit' }).status ?? 1);
