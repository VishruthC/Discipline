/**
 * Guard: no raw platform errors or vendor jargon in anything a person reads.
 *
 * Usage: npm run verify:copy
 *
 * Scans src/ (comments stripped, so developer notes are not flagged) for:
 *   1. an error's own `.message` being interpolated into anything user-facing;
 *   2. platform vocabulary — Firestore, firebase, permission-denied, SDK error
 *      codes, or shell commands — appearing in rendered text.
 *
 * Console logging is allowed: that is the developer console, not the screen.
 */
import { readdirSync, readFileSync, statSync } from 'fs';
import { join, relative, sep } from 'path';

const ROOT = 'src';
const EXTENSIONS = ['.ts', '.tsx'];

function walk(dir: string): string[] {
  return readdirSync(dir).flatMap((entry) => {
    const full = join(dir, entry);
    if (statSync(full).isDirectory()) return walk(full);
    return EXTENSIONS.some((ext) => entry.endsWith(ext)) ? [full] : [];
  });
}

/** Remove comments and string-free code so only real source text is scanned. */
function stripComments(source: string): string {
  return source
    .replace(/\/\*[\s\S]*?\*\//g, ' ')
    .replace(/(^|[^:])\/\/[^\n]*/g, '$1');
}

// 1. raw error text reaching a template literal or JSX expression
const RAW_ERROR_PATTERNS: { label: string; pattern: RegExp }[] = [
  { label: 'error .message inside a template literal', pattern: /`[^`]*\$\{[^}]*\b(?:err|error|e)\w*\.message\b[^`]*`/ },
  { label: 'error .message concatenated into user text', pattern: /['"][^'"]*['"]\s*\+\s*(?:err|error|e)\w*\.message\b/ },
  { label: 'error .message passed straight to a setter', pattern: /set[A-Z]\w*\(\s*(?:err|error|e)\w*\.message\b/ },
  { label: 'raw error rendered in JSX', pattern: /\{\s*(?:err|error|e)\w*\.message\s*\}/ },
];

// 2. platform vocabulary that must never reach a screen
const FORBIDDEN_WORDS = [
  /\bfirestore\b/i,
  /\bfirebase\b/i,
  /\bpermission-denied\b/i,
  /\bunauthenticated\b/i,
  /\bauth\/[a-z-]+\b/i,
  /\bnpx\s+/,
  /\bnpm run\s+/,
  /\bfirebase-tools\b/i,
  /deploy --only/,
  /\.rules\b/,
];

const findings: string[] = [];
let scanned = 0;

/**
 * Files where platform vocabulary is legitimate or unavoidable:
 *  • lib/errorMessages.ts — the module that maps those codes to plain English.
 *  • Legal pages — privacy terms must name the processors by name.
 */
const VOCABULARY_ALLOWLIST = [
  'src/lib/errorMessages.ts',
  'src/pages/PrivacyPolicy.tsx',
  'src/pages/TermsOfUse.tsx',
];

for (const file of walk(ROOT)) {
  const relativePath = relative('.', file).split(sep).join('/');
  const original = readFileSync(file, 'utf8');
  const source = stripComments(original);
  scanned++;

  const lines = source.split('\n');

  lines.forEach((line, index) => {
    const lineNo = index + 1;
    const trimmed = line.trim();
    if (trimmed.startsWith('//') || trimmed.startsWith('*')) return;
    // Developer console output is explicitly allowed — it is never rendered.
    if (/^\s*console\./.test(line)) return;

    for (const { label, pattern } of RAW_ERROR_PATTERNS) {
      if (pattern.test(line)) {
        findings.push(`${relativePath}:${lineNo}  ${label}\n      ${trimmed}`);
      }
    }

    // Vocabulary is only a problem inside quoted/JSX text, not in imports,
    // code identifiers, or a comparison against a literal (which decides
    // wording, never renders it). Legal copy is exempt — it names processors.
    const isComparison = /[!=]==?\s*['"`]/.test(line);
    const looksLikeText =
      /['"`]/.test(line) &&
      !isComparison &&
      !/^\s*(import|export|from|const|let|var|function|return|\/\/)/.test(line);
    if (looksLikeText && !VOCABULARY_ALLOWLIST.includes(relativePath)) {
      for (const word of FORBIDDEN_WORDS) {
        if (word.test(line)) {
          findings.push(
            `${relativePath}:${lineNo}  platform wording in user-facing text\n      ${trimmed}`
          );
        }
      }
    }
  });
}

console.log(`Scanned ${scanned} source files under ${ROOT}/.`);

if (findings.length === 0) {
  console.log('\nPASS — no raw platform errors and no vendor jargon in user-facing text.');
  process.exit(0);
}

console.log(`\nFAIL — ${findings.length} problem(s):\n`);
findings.forEach((f) => console.log(`  ${f}\n`));
process.exit(1);