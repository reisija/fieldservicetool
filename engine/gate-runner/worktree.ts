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

/**
 * Bring a change branch up to date with main without changing what the change itself did.
 * newBase = merge(freezeRef, mainRef); the branch's own commits (freezeRef..HEAD) are replayed onto newBase.
 * On any conflict both steps are aborted and the branch is left exactly as it was. Returns the new base.
 */
export function syncBranch(worktree: string, branch: string, freezeRef: string, mainRef: string): { newBase: string; head: string } {
  commitAll(worktree, 'factory: pre-sync snapshot');
  const before = git(worktree, ['rev-parse', 'HEAD']).trim();
  const main = git(worktree, ['rev-parse', '--verify', `${mainRef}^{commit}`]).trim();
  try {
    git(worktree, ['checkout', '-q', '--detach', freezeRef]);
    git(worktree, ['merge', '-q', '--no-edit', '-m', `factory: sync base ${freezeRef.slice(0, 7)} with main ${main.slice(0, 7)}`, main], { id: true });
    const newBase = git(worktree, ['rev-parse', 'HEAD']).trim();
    git(worktree, ['checkout', '-q', branch]);
    git(worktree, ['rebase', '-q', '--onto', newBase, freezeRef, branch], { id: true });
    return { newBase, head: git(worktree, ['rev-parse', 'HEAD']).trim() };
  } catch (e) {
    try { git(worktree, ['merge', '--abort']); } catch { /* not merging */ }
    try { git(worktree, ['rebase', '--abort']); } catch { /* not rebasing */ }
    git(worktree, ['checkout', '-q', '-f', branch]);
    git(worktree, ['reset', '-q', '--hard', before]);
    throw new Error(`sync conflict with main; branch left unchanged: ${(e as Error).message.split('\n')[0]}`);
  }
}
