import type { CheckResult } from '../types.ts';

export function verifyHandoff(
  claims: { filesChanged: string[]; testsPass: boolean },
  actual: { changedFiles: string[]; commandPass: boolean },
): CheckResult {
  const claimed = new Set(claims.filesChanged);
  const real = new Set(actual.changedFiles);
  const problems: string[] = [];
  const phantom = [...claimed].filter(f => !real.has(f));
  const omitted = [...real].filter(f => !claimed.has(f));
  if (phantom.length) problems.push(`claimed but not changed: ${phantom.join(', ')}`);
  if (omitted.length) problems.push(`changed but not claimed: ${omitted.join(', ')}`);
  if (claims.testsPass && !actual.commandPass) problems.push('claims tests pass but the check command failed');
  return problems.length
    ? { name: 'handoff', pass: false, detail: problems.join('\n'), verdict: 'handoff.mismatch' }
    : { name: 'handoff', pass: true };
}
