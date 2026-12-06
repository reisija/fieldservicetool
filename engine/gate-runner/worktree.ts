import { execFileSync } from 'node:child_process';
import { join } from 'node:path';

const GIT_ID = ['-c', 'user.name=factory', '-c', 'user.email=factory@localhost'];

function git(cwd: string, args: string[], opts: { id?: boolean } = {}): string {
  return execFileSync('git', [...(opts.id ? GIT_ID : []), ...args], {
    cwd, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024, stdio: ['ignore', 'pipe', 'pipe'],
  });
}

export function createWorktree(repo: string, changeId: string, baseRef = 'HEAD'): { path: string; branch: string; baseRef: string } {
  const sha = git(repo, ['rev-parse', '--verify', `${baseRef}^{commit}`]).trim();
  const branch = `change/${changeId}`;
  const path = join(repo, '.worktrees', changeId);
  git(repo, ['worktree', 'add', '-b', branch, path, sha]);
  return { path, branch, baseRef: sha };
}

export function removeWorktree(repo: string, changeId: string): void {
  const path = join(repo, '.worktrees', changeId);
  try { git(repo, ['worktree', 'remove', '--force', path]); } catch { /* already gone */ }
  try { git(repo, ['worktree', 'prune']); } catch { /* ignore */ }
  try { git(repo, ['branch', '-D', `change/${changeId}`]); } catch { /* ignore */ }
}

export function changedFiles(worktree: string, baseRef: string): string[] {
  const set = new Set<string>();
  const add = (out: string) => { for (const l of out.split('\0')) if (l) set.add(l); };
  // Committed + staged + unstaged vs baseRef, incl. deletions. --no-renames lists BOTH sides of a rename,
  // so moving a protected file out of a protected path is still caught. -z keeps odd file names verbatim.
  add(git(worktree, ['diff', '--name-only', '--no-renames', '--no-ext-diff', '-z', baseRef]));
  add(git(worktree, ['ls-files', '--others', '--exclude-standard', '-z']));
  return [...set].sort();
}

export function diffText(worktree: string, baseRef: string): string {
  // intent-to-add so untracked files show up in the diff
  const untracked = git(worktree, ['ls-files', '--others', '--exclude-standard', '-z']).split('\0').filter(Boolean);
  if (untracked.length) git(worktree, ['add', '-N', '--', ...untracked]);
  // Pin the output format so user git config (noprefix, external diff, color) cannot break the secret-scan parser.
  return git(worktree, ['diff', '--no-color', '--no-ext-diff', '-M', '--src-prefix=a/', '--dst-prefix=b/', baseRef]);
}

export function commitAll(worktree: string, message: string): string {
  git(worktree, ['add', '-A']);
  git(worktree, ['commit', '--allow-empty', '-m', message], { id: true });
  return git(worktree, ['rev-parse', 'HEAD']).trim();
}
