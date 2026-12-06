// Intent intake: parse an intent markdown file (templates/intent.md), validate it, create the change in draft.
import { readFileSync } from 'node:fs';
import { basename, join } from 'node:path';
import type { Actor, ChangeState, Profile, Target } from '../types.ts';
import { createChange, loadChange } from '../store/store.ts';
import { resolveProfile } from '../profiles/resolve.ts';
import type { DeepPartial } from '../profiles/resolve.ts';
import { deepMerge } from '../profiles/resolve.ts';
import { checkArtifact, parseTemplate } from '../templates/check.ts';
import { putArtifact } from './stages.ts';

export interface ParsedIntent {
  meta: Record<string, unknown>;
  title: string;
  sections: Record<string, string>;   // lower-cased heading -> body
  body: string;
}

export function parseIntent(text: string): ParsedIntent {
  let meta: Record<string, unknown> = {};
  let body = text;
  if (text.startsWith('---\n')) {
    meta = parseTemplate(text).meta;
    body = text.replace(/^---\n[\s\S]*?\n---\n?/, '');
  }
  const title = body.match(/^#\s+(.+?)\s*$/m)?.[1] ?? '';
  const sections: Record<string, string> = {};
  const parts = body.split(/^##\s+/m).slice(1);
  for (const p of parts) {
    const nl = p.indexOf('\n');
    const head = (nl < 0 ? p : p.slice(0, nl)).trim().toLowerCase();
    sections[head] = (nl < 0 ? '' : p.slice(nl + 1)).trim();
  }
  return { meta, title, sections, body };
}

// The frontmatter parser keeps JSON-style quotes on inline-map keys ("budget"); strip them.
function unquoteKeys(v: unknown): unknown {
  if (!v || typeof v !== 'object' || Array.isArray(v)) return v;
  return Object.fromEntries(Object.entries(v).map(([k, x]) => [k.replace(/^(['"])(.*)\1$/, '$2'), unquoteKeys(x)]));
}

export function parseOverrides(v: unknown): DeepPartial<Profile> {
  if (!v) return {};
  if (typeof v === 'object') return unquoteKeys(v) as DeepPartial<Profile>;
  try { return JSON.parse(String(v)); } catch { throw new Error(`intent overrides must be an inline map or JSON, got: ${String(v)}`); }
}

export interface NewChangeResult { change: ChangeState; warnings: string[] }

export function newChange(root: string, home: string, intentFile: string, opts: { id?: string; actor?: Actor } = {}): NewChangeResult {
  const text = readFileSync(intentFile, 'utf8');
  const p = parseIntent(text);
  const values = {
    title: p.title, problem: p.sections['problem'], who: p.sections['who is affected'],
    evidence: p.sections['evidence'], outOfScope: p.sections['out of scope'],
  };
  const chk = checkArtifact(join(home, 'templates', 'intent.md'), p.body, values);
  if (!chk.ok) {
    throw new Error(`intent fails templates/intent.md: missing sections [${chk.missingSections.join(', ')}] fields [${chk.missingFields.join(', ')}]`);
  }
  const id = opts.id ?? basename(intentFile).replace(/\.md$/, '');
  if (!/^[\w.-]+$/.test(id)) throw new Error(`invalid change id '${id}'`);
  const target = String(p.meta.target ?? 'demo-app') as Target;
  if (target !== 'demo-app' && target !== 'factory') throw new Error(`target must be demo-app or factory, got '${target}'`);
  const profileId = String(p.meta.profile ?? 'standard');
  const labels = Array.isArray(p.meta.labels) ? p.meta.labels.map(String) : [];
  const warnings: string[] = [];
  // K0: there is no learn seat, so learn is forced off (released → done).
  const overrides = deepMerge(parseOverrides(p.meta.overrides), { learn: { enabled: false } }) as DeepPartial<Profile>;
  warnings.push('K0: profile.learn.enabled forced to false (no learn seat yet)');
  const profile = resolveProfile(home, profileId, overrides);
  createChange(root, { id, title: p.title, target, profile, labels, actor: opts.actor });
  putArtifact(root, id, 'intent', 'intent.md', text);
  putArtifact(root, id, 'intent-meta', 'intent-meta.json', {
    source: intentFile, profile: profileId, overrides, labels, target, k0LearnDisabled: true,
  });
  return { change: loadChange(root, id), warnings };
}
