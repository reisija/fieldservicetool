// Test fixtures for orchestrator tests: temp git repo skeleton + temp factory root. Never calls `claude`.
import { execFileSync } from 'node:child_process';
import { copyFileSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import type { GateDecision, GateId } from '../types.ts';
import { loadChange } from '../store/store.ts';
import { advance, decideGate, FACTORY_HOME } from './stages.ts';
import type { OrchestratorDeps } from './stages.ts';
import { newChange } from './intent.ts';
import { transition } from '../engine.ts';
import type { FakeScript } from './fake.ts';

const GIT = ['-c', 'user.name=test', '-c', 'user.email=test@localhost', '-c', 'init.defaultBranch=main'];
export const git = (cwd: string, ...args: string[]) =>
  execFileSync('git', [...GIT, ...args], { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });

function put(base: string, rel: string, content: string) {
  const p = join(base, rel);
  mkdirSync(dirname(p), { recursive: true });
  writeFileSync(p, content);
}

export interface Sandbox { root: string; repo: string; intent: string; cleanup: () => void }

export function makeSandbox(opts: { profile?: string; labels?: string[] } = {}): Sandbox {
  const base = mkdtempSync(join(tmpdir(), 'orch-test-'));
  const root = join(base, 'factory');
  const repo = join(base, 'repo');
  mkdirSync(root, { recursive: true });
  mkdirSync(repo, { recursive: true });
  put(repo, 'package.json', JSON.stringify({ name: 'skeleton', private: true, type: 'module' }, null, 2));
  put(repo, 'demo-app/package.json', JSON.stringify({ name: 'demo-app', private: true, type: 'module', scripts: { check: 'node scripts/check.mjs' } }, null, 2));
  put(repo, 'demo-app/scripts/check.mjs', "import { existsSync } from 'node:fs';\nconst ok = existsSync('src/feature.js');\nconsole.log(ok ? 'feature present' : 'feature missing');\nprocess.exit(ok ? 0 : 1);\n");
  put(repo, 'demo-app/legacy/oracle.txt', 'legacy parity oracle\n');
  put(repo, '.gitignore', '.worktrees/\n');
  for (const f of ['constitution.md', 'PRODUCT.md']) {
    mkdirSync(join(repo, 'company-os'), { recursive: true });
    copyFileSync(join(FACTORY_HOME, 'company-os', f), join(repo, 'company-os', f));
  }
  put(repo, 'openspec/specs/.gitkeep', '');
  put(repo, 'openspec/changes/archive/.gitkeep', '');
  git(repo, 'init', '-q');
  git(repo, 'add', '-A');
  git(repo, 'commit', '-q', '-m', 'skeleton');
  const intent = join(base, 'T1-tenancy.md');
  writeFileSync(intent, [
    '---', 'template: intent@1', 'target: demo-app', `profile: ${opts.profile ?? 'fast'}`, `labels: [${(opts.labels ?? ['tenancy']).join(', ')}]`, '---',
    '# Tenant isolation (test)', '', '## Problem', 'Franchisees can read each other\'s rows.', '',
    '## Who is affected', 'franchisee-owner', '', '## Evidence', '- test fixture', '', '## Out of scope', 'Auth.', '',
  ].join('\n'));
  return { root, repo, intent, cleanup: () => rmSync(base, { recursive: true, force: true }) };
}

export const DELTA = '## ADDED Requirements\n### Requirement: Tenant isolation\nThe system SHALL deny cross-tenant reads.\n\n#### Scenario: Cross-tenant read\n- **WHEN** a franchisee reads another franchisee\'s row\n- **THEN** no rows are returned\n';

export const SPEC_OUTPUT = {
  changeName: 'add-tenant-isolation',
  proposal: '## Why\nFranchisees can read each other\'s rows today. That breaks the contract with every brand.\n\n## What Changes\n- Add the feature module.\n',
  specs: [{ capability: 'tenancy', delta: DELTA }],
  design: '# Design\nOne module.\n',
  workOrders: [{ id: 'WO-1', title: 'Add feature module', allowedPaths: ['demo-app/src/**'], acceptance: ['feature exists'] }],
  acceptanceChecks: [{ scenario: 'Cross-tenant read', testFile: 'demo-app/test/acceptance/x.test.ts', testCode: "import test from 'node:test';\nimport assert from 'node:assert/strict';\nimport { feature } from '../../src/feature.js';\ntest('cross-tenant read denied', () => assert.equal(feature, true));\n" }],
  readiness: { score: 90, gaps: [] },
};

export const builderOut = (files: string[], exitCode = 0) => ({
  summary: 'built', filesChanged: files,
  handoff: { workOrders: [{ id: 'WO-1', status: 'done' }], commands: files.length ? [{ command: 'npm run check', exitCode }] : [],
    discovered: [], assumptions: [], procedure: 'followed', deviations: [], uncheckable: [] },
});

/** Happy-path script; tests override single seats. Costs are fixed so totals can be asserted. */
export function baseScript(over: FakeScript = {}): FakeScript {
  return {
    triage: () => ({ usd: 0.01, output: { labels: ['tenancy'], complexity: 'medium', summary: 'Tenancy change.', forecastUsd: { expected: 0.5, max: 1 } } }),
    pm: () => ({ usd: 0.02 }),
    architect: () => ({ usd: 0.02 }),
    skeptic: () => ({ usd: 0.02 }),
    synthesis: () => ({ usd: 0.03, output: { agreed: [{ text: 'RLS on every table', origin: 'intent' }, { text: 'Audit table for tenant reads', origin: 'added', costHint: '+1 table, +2 tests' }], open: [] } }),
    'spec-writer': () => ({ usd: 0.05, output: SPEC_OUTPUT }),
    builder: (c) => {
      mkdirSync(join(c.cwd, 'demo-app/src'), { recursive: true });
      writeFileSync(join(c.cwd, 'demo-app/src/feature.js'), 'export const feature = true;\n');
      return { usd: 0.1, output: builderOut(['demo-app/src/feature.js']) };
    },
    reviewer: () => ({ usd: 0.04, output: { findings: [], verdict: 'pass' } }),
    ...over,
  };
}

export const decision = (gate: GateId, d: GateDecision['decision'], extra: Partial<GateDecision> = {}): GateDecision =>
  ({ gate, decision: d, approver: 'tester', ts: new Date().toISOString(), ...extra });

/** Create + submit a change, then advance and auto-approve G1/G2/G3 until G4, blocked, or done. */
export async function driveToG4(sb: Sandbox, deps: OrchestratorDeps, id = 'T1-tenancy') {
  newChange(sb.root, FACTORY_HOME, sb.intent);
  transition(sb.root, id, 'submit', { actor: { kind: 'engine' } });
  for (let i = 0; i < 20; i++) {
    const r = await advance(sb.root, sb.repo, id, deps);
    const s = loadChange(sb.root, id).state;
    if (s === 'G1_framing') await decideGate(sb.root, sb.repo, id, decision('G1', 'approve'), deps);
    else if (s === 'G2_tradeoffs') await decideGate(sb.root, sb.repo, id, decision('G2', 'decided', { notes: 'go' }), deps);
    else if (s === 'G3_spec_freeze') await decideGate(sb.root, sb.repo, id, decision('G3', 'approve'), deps);
    else return r;
  }
  throw new Error('driveToG4 did not settle');
}
