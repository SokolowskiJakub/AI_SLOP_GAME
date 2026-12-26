// Vitest na Windows nie działa, gdy terminal poda literę dysku jako małą (s:\ zamiast S:\),
// a tak robi VS Code. Uruchamiamy go więc zawsze z wielką literą.
import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..').replace(/^[a-z]:/, (d) => d.toUpperCase());
const vitest = path.join(root, 'node_modules/vitest/vitest.mjs');
process.exit(spawnSync(process.execPath, [vitest, 'run'], { cwd: root, stdio: 'inherit' }).status ?? 1);
