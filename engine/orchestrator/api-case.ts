// Spec-time check `api-case` (company-os/domain/api-conventions.md `api.case`): API JSON keys are camelCase.
// Deterministic heuristics over the spec writer's acceptance tests and delta specs. DB columns and analytics
// event properties are snake_case by design, so DB and event contexts are excluded, not flagged.

export interface ApiCaseHit { source: string; line: number; key: string; text: string }

const SNAKE = '[a-z][a-z0-9]*(?:_[a-z0-9]+)+';
const IS_SNAKE = new RegExp(`^${SNAKE}$`);
/** SQL and DB-schema contexts: column names are snake_case there. */
const DB_LINE = /\b(select|insert|update|create|alter|where|delete|drop|references)\b|information_schema|\bpg_|column_name|changed_fields|_idx\b|\.rows\b|\.query\s*[<(]|schema_migrations|migrat/i;
/** Analytics event contexts: event properties are snake_case by design (event-taxonomy.md). */
const EVENT_LINE = /\bevents?\b|onEvent|\bemit\s*\(|events\.ts|\w+_KEYS\b/;
/** Lines that plainly read an HTTP response body; DB/event taint never hides these. */
const API_LINE = /\.json\b|\bjson\s*\(|JSON\.parse\(/;

const stripComment = (l: string) => (/^\s*(\/\/|\*|\/\*)/.test(l) ? '' : l.replace(/\s\/\/.*$/, ''));
/** Blank out string-literal contents so rules on identifiers ignore text like 'public.audit_log'. */
const stripStrings = (l: string) => l.replace(/'(?:[^'\\]|\\.)*'|"(?:[^"\\]|\\.)*"|`(?:[^`\\]|\\.)*`/g, "''");

function declared(line: string): string[] {
  const out: string[] = [];
  for (const m of line.matchAll(/\b(?:const|let|var)\s+([A-Za-z_$][\w$]*)/g)) out.push(m[1]);
  for (const m of line.matchAll(/\b(?:const|let|var)\s*[[{]([^\]}]*)[\]}]/g)) {
    for (const id of m[1].split(',')) { const n = id.split(':').at(-1)!.trim().replace(/^\.\.\./, ''); if (/^[A-Za-z_$][\w$]*$/.test(n)) out.push(n); }
  }
  return out;
}
const indent = (l: string) => /^\s*/.exec(l)![0].length;
const mentions = (line: string, names: Set<string>) => [...names].some((n) => new RegExp(`(^|[^\\w$.])${n.replace(/\$/g, '\\$')}\\b`).test(line));

/** Snake_case JSON keys used as request/response properties in one test file. */
export function scanTestCode(code: string, source: string): ApiCaseHit[] {
  const lines = code.split('\n').map(stripComment);
  const excluded = new Array(lines.length).fill(false);
  const tainted = new Set<string>();
  // Fixpoint: lines in DB/event context taint the variables they declare; lines using a tainted variable are excluded.
  for (let pass = 0; pass < 5; pass++) {
    const before = tainted.size;
    lines.forEach((l, i) => {
      const direct = DB_LINE.test(l) || EVENT_LINE.test(l);
      const viaTaint = !API_LINE.test(l) && mentions(l, tainted);
      if (!direct && !viaTaint) return;
      excluded[i] = true;
      declared(l).forEach((n) => tainted.add(n));
      for (const m of l.matchAll(/([A-Za-z_$][\w$]*)\.(?:push|unshift)\(/g)) tainted.add(m[1]);   // seen.push(e) inside onEvent
      // `for (const r of rows)` binds r for the block below only (same name may be an HTTP item elsewhere).
      const loop = /\bfor\s*\(\s*(?:const|let|var)\s+([A-Za-z_$][\w$]*)\s+of\b/.exec(l);
      if (loop) {
        tainted.delete(loop[1]);
        const re = new RegExp(`(^|[^\\w$.])${loop[1]}\\b`);
        for (let j = i + 1; j < lines.length && (lines[j].trim() === '' || indent(lines[j]) > indent(l)); j++) if (re.test(lines[j])) excluded[j] = true;
      }
    });
    if (tainted.size === before) break;
  }
  // In a file that handles events, a quoted key list counts only on a line that plainly reads an HTTP body.
  const eventFile = /onEvent|\bemit\s*\(|events\.ts/.test(code);
  const hits: ApiCaseHit[] = [];
  const add = (i: number, key: string) => { if (!hits.some((h) => h.line === i + 1 && h.key === key)) hits.push({ source, line: i + 1, key, text: lines[i].trim().slice(0, 160) }); };
  lines.forEach((raw, i) => {
    if (excluded[i] || !raw.trim() || /^\s*import\b/.test(raw)) return;
    const l = stripStrings(raw);
    for (const m of l.matchAll(new RegExp(`(?<!\\.\\.)\\.(${SNAKE})\\b(?!\\s*\\()`, 'g'))) add(i, m[1]);            // r.franchisor_id
    for (const m of l.matchAll(new RegExp(`(?:^|[{,(\\s])(${SNAKE})\\s*:(?!:)`, 'g'))) add(i, m[1]);                      // { franchisor_id: x }
    for (const m of raw.matchAll(new RegExp(`[{,]\\s*['"](${SNAKE})['"]\\s*:`, 'g'))) add(i, m[1]);                      // { 'franchisor_id': x }
    if (/\bkeys\b|hasOwn|hasOwnProperty/.test(raw) && (!eventFile || API_LINE.test(raw))) {                                                                      // Object.keys(x) vs ['a_b', ...]
      for (const list of raw.matchAll(/\[([^\[\]]*)\]/g)) for (const m of list[1].matchAll(new RegExp(`['"](${SNAKE})['"]`, 'g'))) add(i, m[1]);
    }
  });
  return hits;
}

/** `{a_b, c}` / `{"a_b": 1}` key lists in spec prose. */
export function scanSpecText(text: string, source: string): ApiCaseHit[] {
  const hits: ApiCaseHit[] = [];
  text.split('\n').forEach((line, i) => {
    if (DB_LINE.test(line) || EVENT_LINE.test(line) || /\b(column|table|index)s?\b/i.test(line)) return;
    for (const g of line.matchAll(/\{([^{}]*)\}/g)) {
      for (const part of g[1].split(',')) {
        const key = part.split(':')[0].trim().replace(/^[`'"]+|[`'"]+$/g, '');
        for (const k of key.split('|').map((s) => s.trim())) if (IS_SNAKE.test(k) && !hits.some((h) => h.line === i + 1 && h.key === k)) hits.push({ source, line: i + 1, key: k, text: line.trim().slice(0, 160) });
      }
    }
  });
  return hits;
}

/** Readiness gap lines, one per distinct key and source. */
export function apiCaseGaps(out: { acceptanceChecks?: { testCode: string }[]; specs?: { capability: string; delta: string }[] }): { hits: ApiCaseHit[]; gaps: string[] } {
  const hits = [
    ...(out.acceptanceChecks ?? []).flatMap((a, i) => scanTestCode(a.testCode ?? '', `test ${i + 1}`)),
    ...(out.specs ?? []).flatMap((s) => scanSpecText(s.delta ?? '', `spec ${s.capability}`)),
  ];
  const seen = new Set<string>();
  const gaps: string[] = [];
  for (const h of hits) {
    const k = `${h.source}\u0000${h.key}`;
    if (seen.has(k)) continue;
    seen.add(k);
    gaps.push(`api.case: snake_case JSON key '${h.key}' in ${h.source} (line ${h.line}); use camelCase (company-os/domain/api-conventions.md)`);
  }
  return { hits, gaps };
}
