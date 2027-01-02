import fs from 'node:fs';
import path from 'node:path';
import { repoRoot, sourceFiles } from './source-files.mjs';

const maxLinesByExtension = { '.html': 300, '.css': 300, '.js': 700, '.cjs': 700, '.mjs': 700 };

const oversizedFilesThatMayOnlyShrink = { 'js/app.js': 1838 };

function countLines(file) {
  const text = fs.readFileSync(path.join(repoRoot, file), 'utf8');
  return { text, lineCount: text.split('\n').length - (text.endsWith('\n') ? 1 : 0) };
}

const problems = [];
for (const file of sourceFiles(Object.keys(maxLinesByExtension))) {
  const { text, lineCount } = countLines(file);
  const allowedLines =
    oversizedFilesThatMayOnlyShrink[file] ?? maxLinesByExtension[path.extname(file)];
  if (lineCount > allowedLines) {
    problems.push(
      `${file} has ${lineCount} lines, over its limit of ${allowedLines}: split it into smaller files by what each part does`,
    );
  }
  if (file.endsWith('.html')) {
    if (/<style\b/i.test(text)) {
      problems.push(`${file} has a <style> block: put the styles in a file under css/`);
    }
    for (const match of text.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/gi)) {
      if (match[1].trim()) {
        problems.push(`${file} has code inside a <script> tag: put it in a file under js/`);
      }
    }
  }
}
for (const [file, allowedLines] of Object.entries(oversizedFilesThatMayOnlyShrink)) {
  if (!fs.existsSync(path.join(repoRoot, file))) continue;
  const { lineCount } = countLines(file);
  if (lineCount < allowedLines) {
    problems.push(
      `${file} shrank to ${lineCount} lines: lower its entry in scripts/check-file-sizes.mjs to ${lineCount}`,
    );
  }
}
if (problems.length) {
  console.error(problems.join('\n'));
  console.error(`\n${problems.length} file size or layout problem(s). See AGENTS.md.`);
  process.exit(1);
}
