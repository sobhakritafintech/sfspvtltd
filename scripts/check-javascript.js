'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

const root = path.resolve(__dirname, '..');
const excluded = new Set(['.git', 'node_modules', 'private-storage', 'review-output', 'sfspvtltd']);
const files = [];

function walk(directory) {
  for (const entry of fs.readdirSync(directory, { withFileTypes: true })) {
    if (entry.isDirectory()) {
      if (!excluded.has(entry.name)) walk(path.join(directory, entry.name));
    } else if (entry.isFile() && entry.name.endsWith('.js')) {
      files.push(path.join(directory, entry.name));
    }
  }
}

walk(root);
let failed = 0;
for (const file of files.sort()) {
  const result = spawnSync(process.execPath, ['--check', file], { encoding: 'utf8' });
  if (result.status !== 0) {
    failed += 1;
    process.stderr.write(`\nSyntax error: ${path.relative(root, file)}\n${result.stderr || result.stdout}`);
  }
}

if (failed) {
  process.stderr.write(`\n${failed} of ${files.length} JavaScript files failed syntax validation.\n`);
  process.exitCode = 1;
} else {
  process.stdout.write(`JavaScript syntax validation passed for ${files.length} files.\n`);
}
