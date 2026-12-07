// Spec-time check that OpenSpec deltas apply to the base specs (what `openspec archive` will do at G4 accept).
// `openspec validate` only checks a delta's shape, so a MODIFIED header for a requirement that doesn't exist
// passes validation and fails at archive time, after the merge (A10).
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const reqNames = (md: string) => [...md.matchAll(/^### Requirement:\s*(.+?)\s*$/gm)].map((m) => m[1]);

/** Gaps for one capability delta against `<repo>/openspec/specs/<cap>/spec.md`. */
export function deltaGaps(repo: string, cap: string, delta: string): string[] {
  const basePath = join(repo, 'openspec', 'specs', cap, 'spec.md');
  const base = existsSync(basePath) ? new Set(reqNames(readFileSync(basePath, 'utf8'))) : new Set<string>();
  const gaps: string[] = [];
  let section = '';
  for (const line of delta.split('\n')) {
    const h = line.match(/^## (ADDED|MODIFIED|REMOVED|RENAMED) Requirements/);
    if (h) { section = h[1]; continue; }
    const r = line.match(/^### Requirement:\s*(.+?)\s*$/);
    if (!r) continue;
    const name = r[1];
    if ((section === 'MODIFIED' || section === 'REMOVED') && !base.has(name)) {
      gaps.push(`spec.delta: ${section} requirement '${name}' does not exist in openspec/specs/${cap}/spec.md. Use ADDED for a new requirement; MODIFIED only for an existing one, repeating its full updated text.`);
    }
    if (section === 'ADDED' && base.has(name)) {
      gaps.push(`spec.delta: ADDED requirement '${name}' already exists in openspec/specs/${cap}/spec.md. Use MODIFIED with its full updated text.`);
    }
  }
  return gaps;
}
