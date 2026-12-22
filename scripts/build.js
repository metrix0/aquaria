import { copyFile, cp, mkdir, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { buildVersion } from './build-version.js';

const root = new URL('../', import.meta.url);
const outputPath = process.env.AQUARIA_BUILD_OUT_DIR;
if (outputPath && !path.isAbsolute(outputPath)) {
  throw new Error('AQUARIA_BUILD_OUT_DIR must be an absolute path to a new directory.');
}
const dist = outputPath ? pathToFileURL(path.resolve(outputPath) + path.sep) : new URL('dist/', root);
const pkg = JSON.parse(await readFile(new URL('package.json', root), 'utf8'));

console.log('Checking JavaScript and loot metadata...');
const syntax = spawnSync(process.execPath, [
  '--experimental-vm-modules', '--no-warnings', 'scripts/check-syntax.js',
], { cwd: root, stdio: 'inherit' });
if (syntax.status !== 0) process.exit(syntax.status ?? 1);

// Reject invalid loot metadata before publishing a build.
const { createLootCatalog } = await import('../src/loot-catalog.js');
createLootCatalog();

const config = {
  url: process.env.AQUARIA_SUPABASE_URL ?? '',
  publishableKey: process.env.AQUARIA_SUPABASE_PUBLISHABLE_KEY ?? '',
};
if (config.publishableKey && !config.publishableKey.startsWith('sb_publishable_')) {
  throw new Error('Aquaria builds accept only a Supabase publishable key.');
}
const version = await buildVersion(pkg.version, root);
console.log('Copying game files...');
if (outputPath) {
  // A dev snapshot must be new so a failed build cannot alter the live one.
  await mkdir(dist);
} else {
  await rm(dist, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 });
}
await mkdir(new URL('vendor/', dist), { recursive: true });
const files = ['index.html', 'style.css', 'src', 'assets', 'manifest.webmanifest', 'start', 'todo'];
async function copyTree(from, to) {
  await mkdir(to, { recursive: true });
  const entries = await readdir(from, { withFileTypes: true });
  await Promise.all(entries.map(entry => {
    const source = path.join(from, entry.name);
    const destination = path.join(to, entry.name);
    if (entry.isDirectory()) return copyTree(source, destination);
    if (entry.isFile()) return copyFile(source, destination);
    return cp(source, destination, { recursive: true });
  }));
}
const inputDir = fileURLToPath(root);
const outputDir = fileURLToPath(dist);
const directories = new Set(['src', 'assets', 'start', 'todo']);
await Promise.all(files.map(file => {
  const source = path.join(inputDir, file);
  const destination = path.join(outputDir, file);
  return directories.has(file) ? copyTree(source, destination) : copyFile(source, destination);
}));
await cp(new URL('node_modules/@supabase/supabase-js/dist/umd/supabase.js', root), new URL('vendor/supabase.js', dist));
await writeFile(new URL('src/build-info.js', dist), 'export const version = ' + JSON.stringify(version) + ';\n');
await writeFile(new URL('src/config.js', dist), 'export const config = ' + JSON.stringify(config) + ';\n');
await writeFile(new URL('deploy-info.json', dist), JSON.stringify({ builtAt: Date.now() }));
