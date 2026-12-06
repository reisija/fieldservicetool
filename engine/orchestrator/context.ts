// Context pack (doc 03 §4): constitution first (stable prefix for prompt caching), then PRODUCT.md,
// the intent, and only the prior artifacts the stage needs. P9: demo-app/legacy/ is never packed.
import { existsSync, readFileSync } from 'node:fs';
import { join, relative, resolve, sep } from 'node:path';
import { renderSeatPrompt } from '../../seats/render.ts';

export interface PackSection { title: string; path?: string; text?: string }

export interface ContextPack {
  constitution: string;
  context: string;          // PRODUCT.md + stage context
  intent: string;
  priorArtifacts: string;
  sources: string[];        // absolute paths that were read
}

export class OracleLeakError extends Error {
  readonly code = 'P9';
  constructor(path: string) { super(`P9: context pack may not include demo-app/legacy/ (${path})`); this.name = 'OracleLeakError'; }
}

/** P9 guard: throws if a path points into demo-app/legacy/. */
export function assertNotLegacy(path: string): void {
  const norm = resolve(path).split(sep).join('/');
  if (/(^|\/)demo-app\/legacy(\/|$)/.test(norm)) throw new OracleLeakError(path);
}

/** company-os file from the target repo if present, else from the factory home. */
export function companyOsPath(home: string, repo: string | undefined, file: string): string {
  if (repo) {
    const p = join(repo, 'company-os', file);
    if (existsSync(p)) return p;
  }
  return join(home, 'company-os', file);
}

function readSection(s: PackSection, sources: string[]): string {
  if (s.path) {
    assertNotLegacy(s.path);
    sources.push(resolve(s.path));
    return existsSync(s.path) ? readFileSync(s.path, 'utf8') : `(missing: ${s.path})`;
  }
  return s.text ?? '';
}

export function buildContextPack(opts: {
  home: string; repo?: string; intentPath: string; context?: PackSection[]; prior?: PackSection[];
}): ContextPack {
  const sources: string[] = [];
  const constitution = readSection({ title: 'constitution', path: companyOsPath(opts.home, opts.repo, 'constitution.md') }, sources);
  const product = readSection({ title: 'PRODUCT.md', path: companyOsPath(opts.home, opts.repo, 'PRODUCT.md') }, sources);
  const intent = readSection({ title: 'intent', path: opts.intentPath }, sources);
  const fmt = (list: PackSection[] = []) =>
    list.map((s) => `### ${s.title}\n${readSection(s, sources).trim()}`).join('\n\n');
  const extra = fmt(opts.context);
  return {
    constitution,
    context: `### PRODUCT.md\n${product.trim()}${extra ? `\n\n${extra}` : ''}`,
    intent,
    priorArtifacts: fmt(opts.prior) || '(none)',
    sources,
  };
}

/** Constitution first (cache-friendly prefix), then the rendered seat prompt. */
export function renderPrompt(home: string, seat: string, pack: ContextPack, vars: Record<string, string> = {}): string {
  const seatFile = seat === 'synthesis' ? 'pm' : seat;
  const body = renderSeatPrompt(home, seatFile, {
    intent: pack.intent, context: pack.context, priorArtifacts: pack.priorArtifacts, workOrder: '(none)', ...vars,
  });
  const prompt = `# Constitution\n${pack.constitution.trim()}\n\n---\n\n${body}`;
  if (/demo-app\/legacy\//.test(pack.sources.map((s) => s.split(sep).join('/')).join('\n'))) throw new OracleLeakError('pack');
  return prompt;
}

export const rel = (from: string, p: string) => relative(from, p).split(sep).join('/');
