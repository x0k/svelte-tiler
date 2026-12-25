#!/usr/bin/env node
import { spawnSync } from 'node:child_process';
import { createRequire } from 'node:module';
import path from 'node:path';

const require = createRequire(import.meta.url);
const packagePath = require.resolve('@typescript/native/package.json');
const { bin } = require(packagePath);
const tsc = path.resolve(path.dirname(packagePath), bin.tsc);
const result = spawnSync(
  process.execPath,
  [tsc, '--runExternalCode', ...process.argv.slice(2)],
  { stdio: 'inherit' }
);
if (result.error) {
  throw result.error;
}
process.exit(result.status ?? 1);
