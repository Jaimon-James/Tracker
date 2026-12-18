// Starts Vitest with the project folder's drive letter in upper case.
//
// On Windows, Vitest 5.1 loads itself twice when it is started from a folder spelled
// with a lower-case drive letter ("d:\…", as VS Code opens folders): it was loaded from
// "d:\…", but test files import it as "D:\…", and Node.js treats the two as different
// modules. Every test then fails with "Cannot read properties of undefined (reading
// 'config')". Starting it from "D:\…" avoids that. Elsewhere this simply runs Vitest.
import { spawnSync } from 'node:child_process';
import { join } from 'node:path';

const cwd = process.cwd().replace(/^[a-z]:/, (drive) => drive.toUpperCase());
const cli = join(cwd, 'node_modules', 'vitest', 'vitest.mjs');
const { status, error } = spawnSync(process.execPath, [cli, ...process.argv.slice(2)], { cwd, stdio: 'inherit' });
if (error) throw error;
process.exit(status ?? 1);
