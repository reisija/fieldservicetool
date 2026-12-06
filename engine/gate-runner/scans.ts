import type { CheckResult } from '../types.ts';

export const DEFAULT_PROTECTED: string[] = ['demo-app/legacy/**', 'demo-app/test/parity/**', '**/*.acceptance.test.ts', 'bench/**'];

// Doc 18 §3 kernel-protected paths.
export const KERNEL_PATHS: string[] = [
  'engine/state-machine/**', 'engine/policies/**', 'engine/gate-runner/**', 'engine/budget/**',
  'bench/**', 'company-os/constitution.md',
];

function segMatch(seg: string, pat: string): boolean {
  const re = new RegExp('^' + pat.split('*').map(s => s.replace(/[.+?^${}()|[\]\\]/g, '\\$&')).join('[^/]*') + '$');
  return re.test(seg);
}

function matchSegs(p: string[], pi: number, f: string[], fi: number): boolean {
  while (pi < p.length) {
    if (p[pi] === '**') {
      if (pi === p.length - 1) return true;
      for (let k = fi; k <= f.length; k++) if (matchSegs(p, pi + 1, f, k)) return true;
      return false;
    }
    if (fi >= f.length || !segMatch(f[fi], p[pi])) return false;
    pi++; fi++;
  }
  return fi === f.length;
}

export function globMatch(glob: string, file: string): boolean {
  const norm = (s: string) => s.replace(/^\.\//, '').split('/').filter(Boolean);
  // A trailing slash means "this directory and everything under it" (e.g. 'demo-app/legacy/').
  const g = glob.endsWith('/') ? glob + '**' : glob;
  return matchSegs(norm(g), 0, norm(file), 0);
}

export function matchesAny(globs: string[], file: string): boolean {
  return globs.some(g => globMatch(g, file));
}

/** Never reveals secret characters: only the pattern's fixed public prefix (if any) and the length. */
function mask(s: string, prefix: number): string {
  return `${s.slice(0, prefix)}******** (len ${s.length})`;
}

const SECRET_PATTERNS: { kind: string; re: RegExp; group?: number; prefix: number }[] = [
  { kind: 'aws-access-key', re: /AKIA[0-9A-Z]{16}/g, prefix: 4 },
  { kind: 'private-key', re: /-----BEGIN [A-Z ]*PRIVATE KEY-----/g, prefix: 0 },
  { kind: 'anthropic-key', re: /sk-ant-[A-Za-z0-9_-]{20,}/g, prefix: 7 },
  { kind: 'github-token', re: /gh[pousr]_[A-Za-z0-9]{30,}/g, prefix: 4 },
  { kind: 'generic-secret', re: /(?:api[_-]?key|secret|password|token)\s*[:=]\s*['"]([^'"]{12,})['"]/gi, group: 1, prefix: 0 },
  // .env style, unquoted: API_KEY=..., DB_PASSWORD=...
  { kind: 'env-secret', re: /^\s*(?:export\s+)?[A-Z0-9_]*(?:API_KEY|SECRET|PASSWORD|TOKEN)[A-Z0-9_]*\s*=\s*([^'"\s#]{12,})/g, group: 1, prefix: 0 },
];

/** Scans only added lines of a unified diff. Hunk line counts are tracked so content lines that start with
 *  '+++ ' or '--- ' are never mistaken for file headers. */
export function scanSecrets(diff: string): CheckResult {
  const findings: string[] = [];
  let file = '?';
  let line = 0;
  let oldLeft = 0, newLeft = 0;
  for (const raw of diff.split('\n')) {
    if (oldLeft > 0 || newLeft > 0) {
      if (raw.startsWith('\\')) continue;                     // "\ No newline at end of file"
      if (raw.startsWith('+')) {
        newLeft--; line++;
        const text = raw.slice(1);
        for (const p of SECRET_PATTERNS) {
          p.re.lastIndex = 0;
          for (const m of text.matchAll(p.re)) {
            const secret = p.group ? m[p.group] : m[0];
            findings.push(`${file}:${line} ${p.kind} ${p.kind === 'private-key' ? '[header]' : mask(secret, p.prefix)}`);
          }
        }
      } else if (raw.startsWith('-')) oldLeft--;
      else { oldLeft--; newLeft--; line++; }
      continue;
    }
    if (raw.startsWith('+++ ')) { file = raw.slice(4).replace(/^b\//, ''); continue; }
    const hunk = /^@@ -\d+(?:,(\d+))? \+(\d+)(?:,(\d+))? @@/.exec(raw);
    if (hunk) {
      oldLeft = hunk[1] === undefined ? 1 : Number(hunk[1]);
      newLeft = hunk[3] === undefined ? 1 : Number(hunk[3]);
      line = Number(hunk[2]) - 1;
    }
  }
  return findings.length
    ? { name: 'secret-scan', pass: false, detail: findings.join('\n'), verdict: 'secret.found' }
    : { name: 'secret-scan', pass: true };
}

// P9 second line: builder-added lines must not reference the oracle (e.g. a test that reads and prints fixtures).
const ORACLE_REF = /demo-app\/legacy|(^|[\/'"`])legacy\/|royalty-fixtures|_per-line-wrong-answers/;

export function scanOracleReferences(diff: string): CheckResult {
  const hits: string[] = [];
  let file = '';
  for (const line of diff.split('\n')) {
    if (line.startsWith('+++ ')) { file = line.replace(/^\+\+\+ (b\/)?/, ''); continue; }
    // Only demo-app code is checked: factory code (scans, docs) legitimately names the oracle path.
    if (line.startsWith('+') && file.startsWith('demo-app/') && ORACLE_REF.test(line)) hits.push(file);
  }
  const files = [...new Set(hits)];
  return files.length
    ? { name: 'oracle-reference', pass: false, detail: `added lines reference the parity oracle in:\n${files.join('\n')}`, verdict: 'oracle.reference' }
    : { name: 'oracle-reference', pass: true };
}

export function scanProtectedPaths(changed: string[], protectedGlobs: string[]): CheckResult {
  const hits = changed.filter(f => matchesAny(protectedGlobs, f));
  return hits.length
    ? { name: 'protected-paths', pass: false, detail: `protected paths modified:\n${hits.join('\n')}`, verdict: 'protected.violation' }
    : { name: 'protected-paths', pass: true };
}

export function scanScope(changed: string[], allowedGlobs: string[]): CheckResult {
  const out = changed.filter(f => !matchesAny(allowedGlobs, f));
  return out.length
    ? { name: 'scope', pass: false, detail: `files outside work-order scope:\n${out.join('\n')}`, verdict: 'scope.violation' }
    : { name: 'scope', pass: true };
}
