import fs from 'node:fs';
import path from 'node:path';

export const repoRoot = path.resolve(import.meta.dirname, '..');

const skippedFolders = new Set([
  '.git',
  'node_modules',
  'vendor',
  'test-results',
  'playwright-report',
]);

export function sourceFiles(extensions, folder = repoRoot) {
  const found = [];
  for (const entry of fs.readdirSync(folder, { withFileTypes: true })) {
    const fullPath = path.join(folder, entry.name);
    if (entry.isDirectory()) {
      if (!skippedFolders.has(entry.name)) found.push(...sourceFiles(extensions, fullPath));
    } else if (extensions.includes(path.extname(entry.name))) {
      found.push(path.relative(repoRoot, fullPath).split(path.sep).join('/'));
    }
  }
  return found.sort();
}
