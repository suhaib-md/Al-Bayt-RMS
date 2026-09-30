import { readFileSync, writeFileSync, mkdirSync, copyFileSync, existsSync, readdirSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { APP_VERSION } from '../dist/server/src/shared/contracts.js';
import { schemaVersion } from '../dist/server/src/server/db/database.js';
const pkg = JSON.parse(readFileSync('package.json', 'utf8'));
const lock = JSON.parse(readFileSync('package-lock.json', 'utf8'));
if (APP_VERSION !== pkg.version) throw new Error('Package and application versions differ.');
const dependencies = Object.fromEntries(Object.entries(lock.packages).filter(([key]) => key).map(([key, value]) => {
  const installed = existsSync(`${key}/package.json`);
  const metadata = installed ? JSON.parse(readFileSync(`${key}/package.json`, 'utf8')) : {};
  const license = value.license ?? metadata.license ?? metadata.licenses?.map(entry => entry.type).join(' OR ') ?? 'REVIEW REQUIRED';
  const notices = [];
  if (installed) for (const entry of readdirSync(key, { withFileTypes: true })) {
    if (!entry.isFile() || !/^(licen[sc]e|copying|notice)(\.|$)/i.test(entry.name)) continue;
    const destination = `dist/licenses/packages/${key.replaceAll('/', '__')}`;
    mkdirSync(destination, { recursive: true });
    copyFileSync(`${key}/${entry.name}`, `${destination}/${entry.name}`);
    notices.push(entry.name);
  }
  return [key, { version: value.version, license, installed, notices, developmentOnly: Boolean(value.dev), integrity: value.integrity ?? null }];
}));
mkdirSync('dist/licenses', { recursive: true });
for (const name of ['Inter-OFL.txt', 'Playfair-Display-OFL.txt']) copyFileSync(`design-system/assets/fonts/${name}`, `dist/licenses/${name}`);
writeFileSync('dist/licenses/dependencies.json', JSON.stringify(dependencies, null, 2) + '\n');
writeFileSync('dist/release-manifest.json', JSON.stringify({
  name: pkg.name, version: pkg.version, builtAt: new Date().toISOString(),
  node: process.version, platform: process.platform, architecture: process.arch,
  status: 'development-foundation-not-for-trading',
  schemaVersion,
  lockfileSha256: createHash('sha256').update(readFileSync('package-lock.json')).digest('hex'),
  dependencies,
}, null, 2) + '\n');
