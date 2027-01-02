import fs from 'node:fs';
import path from 'node:path';
import { Linter } from 'eslint';
import { isAllowedComment, moneroPlugin } from './no-comments.mjs';
import { repoRoot, sourceFiles } from './source-files.mjs';

const inlineScriptLinter = new Linter();
const inlineScriptConfig = [
  {
    plugins: { monero: moneroPlugin },
    languageOptions: { ecmaVersion: 'latest', sourceType: 'script' },
    rules: { 'monero/no-comments': 'error' },
  },
];

function lineOf(text, offset) {
  return text.slice(0, offset).split('\n').length;
}

function findCssComments(css, cssOffset, html) {
  const found = [];
  let quote = null;
  for (let i = 0; i < css.length; i++) {
    const char = css[i];
    if (quote) {
      if (char === '\\') i++;
      else if (char === quote) quote = null;
    } else if (char === '"' || char === "'") {
      quote = char;
    } else if (char === '/' && css[i + 1] === '*') {
      const end = css.indexOf('*/', i + 2);
      const text = css.slice(i + 2, end === -1 ? css.length : end);
      found.push({ text, line: lineOf(html, cssOffset + i) });
      i = end === -1 ? css.length : end + 1;
    }
  }
  return found;
}

function findProblems(html) {
  const problems = [];
  const rawTextBlocks = [];
  const blockPattern = /<(style|script)\b[^>]*>([\s\S]*?)<\/\1>/gi;
  for (const match of html.matchAll(blockPattern)) {
    const contentOffset = match.index + match[0].indexOf('>') + 1;
    rawTextBlocks.push([match.index, match.index + match[0].length]);
    if (match[1].toLowerCase() === 'style') {
      findCssComments(match[2], contentOffset, html).forEach(({ text, line }, index) => {
        if (!isAllowedComment(text, { isFirstComment: index === 0, isTestFile: false })) {
          problems.push({ line, kind: 'CSS comment' });
        }
      });
    } else {
      const startLine = lineOf(html, contentOffset);
      inlineScriptLinter.verify(match[2], inlineScriptConfig).forEach((message) => {
        problems.push({ line: startLine + message.line - 1, kind: 'script comment' });
      });
    }
  }
  const insideRawText = (offset) =>
    rawTextBlocks.some(([start, end]) => offset > start && offset < end);
  let isFirstHtmlComment = true;
  for (const match of html.matchAll(/<!--([\s\S]*?)-->/g)) {
    if (insideRawText(match.index)) continue;
    if (!isAllowedComment(match[1], { isFirstComment: isFirstHtmlComment, isTestFile: false })) {
      problems.push({ line: lineOf(html, match.index), kind: 'HTML comment' });
    }
    isFirstHtmlComment = false;
  }
  return problems.sort((a, b) => a.line - b.line);
}

function findCssFileProblems(css) {
  return findCssComments(css, 0, css)
    .filter(
      ({ text }, index) =>
        !isAllowedComment(text, { isFirstComment: index === 0, isTestFile: false }),
    )
    .map(({ line }) => ({ line, kind: 'CSS comment' }));
}

let problemCount = 0;
for (const file of sourceFiles(['.html', '.css'])) {
  const text = fs.readFileSync(path.join(repoRoot, file), 'utf8');
  const problems = file.endsWith('.css') ? findCssFileProblems(text) : findProblems(text);
  for (const { line, kind } of problems) {
    console.error(`${file}:${line}  ${kind}: rename or simplify instead (see AGENTS.md)`);
    problemCount++;
  }
}
if (problemCount) {
  console.error(`\n${problemCount} comment(s) found in HTML or CSS.`);
  process.exit(1);
}
