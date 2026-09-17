import { readFileSync, writeFileSync } from 'node:fs';
const pkg = JSON.parse(readFileSync('package.json', 'utf8'));
const lock = JSON.parse(readFileSync('package-lock.json', 'utf8'));
writeFileSync('dist/release-manifest.json', JSON.stringify({
  name: pkg.name, version: pkg.version, builtAt: new Date().toISOString(),
  node: process.version, platform: process.platform, architecture: process.arch,
  status: 'development-foundation-not-for-trading',
  dependencies: Object.fromEntries(Object.entries(lock.packages).filter(([key]) => key).map(([key, value]) => [key, value.version])),
}, null, 2) + '\n');
