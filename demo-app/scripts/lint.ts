import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';

function walk(dir: string): string[] {
  return readdirSync(dir).flatMap((f) => {
    const p = join(dir, f);
    return statSync(p).isDirectory() ? walk(p) : p.endsWith('.ts') ? [p] : [];
  });
}

/** No console.log in src/ except the server listen line. */
export function lint(srcDir: string): string[] {
  const problems: string[] = [];
  for (const f of walk(srcDir)) {
    readFileSync(f, 'utf8').split('\n').forEach((line, i) => {
      if (line.includes('console.log') && !line.includes('listening on')) problems.push(`${f}:${i + 1}: console.log`);
    });
  }
  return problems;
}
