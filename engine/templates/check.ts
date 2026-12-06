import { readFileSync } from 'node:fs';

export interface TemplateField { key: string; required?: boolean; [k: string]: unknown }
export interface Template { meta: Record<string, unknown>; fields: TemplateField[]; requiredSections: string[] }

/** Split on `sep` at depth 0, outside quotes. */
function splitTop(s: string, sep: string): string[] {
  const out: string[] = [];
  let depth = 0, quote = '', cur = '';
  for (const ch of s) {
    if (quote) { cur += ch; if (ch === quote) quote = ''; continue; }
    if (ch === '"' || ch === "'") { quote = ch; cur += ch; continue; }
    if (ch === '{' || ch === '[') depth++;
    if (ch === '}' || ch === ']') depth--;
    if (ch === sep && depth === 0) { out.push(cur); cur = ''; } else cur += ch;
  }
  if (cur.trim()) out.push(cur);
  return out;
}

function scalar(v: string): unknown {
  v = v.trim();
  if (v.startsWith('[') && v.endsWith(']')) return splitTop(v.slice(1, -1), ',').map(scalar);
  if (v.startsWith('{') && v.endsWith('}')) return inlineMap(v);
  if ((v.startsWith('"') && v.endsWith('"')) || (v.startsWith("'") && v.endsWith("'"))) return v.slice(1, -1);
  if (v === 'true') return true;
  if (v === 'false') return false;
  if (v !== '' && !isNaN(Number(v))) return Number(v);
  return v;
}

function inlineMap(v: string): Record<string, unknown> {
  const o: Record<string, unknown> = {};
  for (const part of splitTop(v.trim().slice(1, -1), ',')) {
    const i = part.indexOf(':');
    if (i < 0) continue;
    o[part.slice(0, i).trim()] = scalar(part.slice(i + 1));
  }
  return o;
}

export function parseTemplate(text: string): Template {
  const m = text.match(/^---\n([\s\S]*?)\n---/);
  if (!m) throw new Error('no frontmatter');
  const meta: Record<string, unknown> = {};
  const fields: TemplateField[] = [];
  let inFields = false;
  for (const line of m[1].split('\n')) {
    if (inFields && /^\s+-\s*\{/.test(line)) {
      fields.push(inlineMap(line.replace(/^\s+-\s*/, '')) as TemplateField);
      continue;
    }
    const kv = line.match(/^([A-Za-z_][\w.-]*):\s*(.*)$/);
    if (kv && !line.startsWith(' ')) {
      inFields = kv[1] === 'fields';
      if (!inFields) meta[kv[1]] = kv[2] === '' ? null : scalar(kv[2]);
    }
  }
  const rs = meta.requiredSections;
  return { meta, fields, requiredSections: Array.isArray(rs) ? rs.map(String) : [] };
}

export function checkArtifact(templatePath: string, artifactMarkdown: string, values?: Record<string, unknown>):
  { ok: boolean; missingSections: string[]; missingFields: string[] } {
  const t = parseTemplate(readFileSync(templatePath, 'utf8'));
  const headings = new Set<string>();
  for (const l of artifactMarkdown.split('\n')) {
    const h = l.match(/^##\s+(.+?)\s*$/);
    if (h) headings.add(h[1].toLowerCase());
  }
  const missingSections = t.requiredSections.filter((s) => !headings.has(s.toLowerCase()));
  const missingFields: string[] = [];
  if (values) {
    for (const f of t.fields) {
      if (f.required !== true) continue;
      const v = values[f.key];
      if (v === undefined || v === null || (typeof v === 'string' && v.trim() === '') || (Array.isArray(v) && v.length === 0)) {
        missingFields.push(f.key);
      }
    }
  }
  return { ok: missingSections.length === 0 && missingFields.length === 0, missingSections, missingFields };
}
