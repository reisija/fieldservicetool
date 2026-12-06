// CLI smoke test. Never runs a real `claude`: `run` is only invoked with --dry-run or against a non-git dir.
import test from 'node:test';
import assert from 'node:assert/strict';
import { loadChange } from '../store/store.ts';
import { main, parseArgs } from '../cli.ts';
import { makeSandbox } from './helpers.test-util.ts';

test('parseArgs: flags, repeated --choice', () => {
  const a = parseArgs(['gate', 'x', 'G2', 'decided', '--by', 'martalorenc', '--choice', 'O1=a b', '--choice', 'O2=c', '--dry-run']);
  assert.deepEqual(a._, ['gate', 'x', 'G2', 'decided']);
  assert.equal(a.flags.by, 'martalorenc');
  assert.equal(a.flags['dry-run'], true);
  assert.deepEqual(a.choices, { O1: 'a b', O2: 'c' });
});

test('cli: new → submit → run refusals → dry-run → status → verify-audit', async () => {
  const sb = makeSandbox();
  const out: string[] = [];
  const io = { log: (s: string) => out.push(s), cwd: sb.root };
  try {
    assert.equal(await main(['new', sb.intent], io), 0);
    assert.equal(loadChange(sb.root, 'T1-tenancy').state, 'draft');
    await assert.rejects(main(['submit', 'T1-tenancy'], io), /--by/);
    assert.equal(await main(['submit', 'T1-tenancy', '--by', 'martalorenc'], io), 0);
    assert.equal(loadChange(sb.root, 'T1-tenancy').state, 'intake');

    // the factory root is not a git repo → run refuses before any seat call
    assert.equal(await main(['run', 'T1-tenancy'], io), 2);
    assert.match(out.at(-1)!, /not a git repository/);

    // dry run: isolated sandbox, canned $0 outputs, real change untouched
    assert.equal(await main(['run', 'T1-tenancy', '--dry-run', '--repo', sb.repo], io), 0);
    assert.ok(out.some((l) => /T1-tenancy: G1_framing/.test(l)), out.join('\n'));
    assert.ok(out.some((l) => /== G1 Framing for T1-tenancy/.test(l)));
    assert.equal(loadChange(sb.root, 'T1-tenancy').state, 'intake');

    // humans cannot move a non-gate state
    assert.equal(await main(['gate', 'T1-tenancy', 'G1', 'approve', '--by', 'martalorenc'], io), 1);
    assert.match(out.at(-1)!, /refused/);

    out.length = 0;
    assert.equal(await main(['status'], io), 0);
    const rows = out[0].split('\n');
    assert.match(rows[0], /^id\s+state/);
    assert.match(rows[1], /^T1-tenancy\s+intake\s+0\/0\/0\s+\$0\.00\/\$3\.75/);
    assert.equal(await main(['verify-audit', 'T1-tenancy'], io), 0);
    assert.match(out.at(-1)!, /audit chain OK/);
  } finally { sb.cleanup(); }
});
