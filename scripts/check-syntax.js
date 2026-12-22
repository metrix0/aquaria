import { readFile, readdir } from 'node:fs/promises';
import path from 'node:path';
import { SourceTextModule } from 'node:vm';

// All src JavaScript is ESM. Parse in one Node process without executing modules.
const source = new URL('../src/', import.meta.url);
for (const file of await readdir(source, { recursive: true })) {
  if (!file.endsWith('.js')) continue;
  const identifier = path.join('src', file);
  try {
    const url = new URL(file.replaceAll('\\', '/'), source);
    new SourceTextModule(await readFile(url, 'utf8'), { identifier });
  } catch (error) {
    console.error(identifier + ': ' + error.message);
    process.exitCode = 1;
  }
}
