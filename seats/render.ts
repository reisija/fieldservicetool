import { readFileSync } from 'node:fs';
import { join } from 'node:path';

/** Load seats/<seat>.md and fill {{placeholders}}. A placeholder with no var throws. */
export function renderSeatPrompt(root: string, seat: string, vars: Record<string, string>): string {
  const tpl = readFileSync(join(root, 'seats', `${seat}.md`), 'utf8');
  return tpl.replace(/\{\{\s*([A-Za-z0-9_]+)\s*\}\}/g, (_m, name: string) => {
    if (!(name in vars)) throw new Error(`renderSeatPrompt: missing var '${name}' for seat '${seat}'`);
    return vars[name];
  });
}
