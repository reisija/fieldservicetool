// Scripted fake Executor: never spawns `claude`, costs whatever the script says (default $0).
// Used by orchestrator tests and by `factory run --dry-run`.
import type { Executor } from '../types.ts';

export type FakeSeat = 'triage' | 'pm' | 'architect' | 'skeptic' | 'synthesis' | 'spec-writer' | 'builder' | 'reviewer' | 'twin';

export interface FakeCall { seat: FakeSeat; model: string; cwd: string; prompt: string; args: string[]; n: number }
export interface FakeReply { output?: unknown; usd?: number; model?: string; exitCode?: number; isError?: boolean; stderr?: string }
export type FakeScript = Partial<Record<FakeSeat, (call: FakeCall) => FakeReply | Promise<FakeReply>>>;

/** Which seat is this call for? Schema shape first, then the seat heading in the prompt. */
export function detectSeat(args: string[], prompt: string): FakeSeat {
  const i = args.indexOf('--json-schema');
  const req: string[] = i >= 0 ? (JSON.parse(args[i + 1]).required ?? []) : [];
  if (req.includes('labels')) return 'triage';
  if (req.includes('agreed')) return 'synthesis';
  if (req.includes('changeName')) return 'spec-writer';
  if (req.includes('handoff')) return 'builder';
  if (req.includes('verdict')) return 'reviewer';
  if (req.includes('predictedDecision')) return 'twin';
  if (/# Seat: Architect/.test(prompt)) return 'architect';
  if (/# Seat: Skeptic/.test(prompt)) return 'skeptic';
  return 'pm';
}

export const CANNED: Record<FakeSeat, (c: FakeCall) => unknown> = {
  triage: () => ({ labels: [], complexity: 'medium', summary: 'Dry-run stub triage. No model was called.', forecastUsd: { expected: 0, max: 0 } }),
  pm: () => ({ position: 'stub', concerns: [], proposals: [], objections: [], confidence: 0.5 }),
  architect: () => ({ position: 'stub', concerns: [], proposals: [], objections: [], confidence: 0.5 }),
  skeptic: () => ({ position: 'stub', concerns: [], proposals: [], objections: [], confidence: 0.5 }),
  synthesis: () => ({ agreed: ['stub'], open: [] }),
  'spec-writer': () => ({
    changeName: 'dry-run-stub',
    proposal: '## Why\nThis is a dry-run stub proposal. No model was called to write it.\n\n## What Changes\n- Nothing real.\n',
    specs: [{ capability: 'dry-run', delta: '## ADDED Requirements\n### Requirement: Stub\nThe system SHALL do nothing in a dry run.\n\n#### Scenario: Stub\n- **WHEN** a dry run executes\n- **THEN** nothing changes\n' }],
    design: '# Design\nStub.\n',
    workOrders: [{ id: 'WO-1', title: 'Stub work order', allowedPaths: ['**'], acceptance: ['stub'] }],
    acceptanceChecks: [{ scenario: 'Stub', testFile: 'stub.test.ts', testCode: "import test from 'node:test';\ntest('stub', () => { throw new Error('dry-run: not implemented'); });\n" }],
    readiness: { score: 100, gaps: [] },
  }),
  builder: () => ({
    summary: 'Dry-run stub: no files changed.', filesChanged: [],
    handoff: { workOrders: [], commands: [], discovered: [], assumptions: [], procedure: 'followed', deviations: [], uncheckable: [] },
  }),
  reviewer: () => ({ findings: [], verdict: 'pass' }),
  twin: () => ({ predictedDecision: 'approve', choices: [], rationale: 'Dry-run stub twin. No model was called.', confidence: 0.5, basedOn: [], caveats: ['stub'] }),
};

export function makeFakeExecutor(script: FakeScript = {}, opts: { defaultUsd?: number } = {}) {
  const calls: FakeCall[] = [];
  const counts: Record<string, number> = {};
  const executor: Executor = async (args, o) => {
    const seat = detectSeat(args, o.input);
    const model = args[args.indexOf('--model') + 1];
    counts[seat] = (counts[seat] ?? 0) + 1;
    const call: FakeCall = { seat, model, cwd: o.cwd, prompt: o.input, args, n: counts[seat] };
    calls.push(call);
    const reply: FakeReply = (await script[seat]?.(call)) ?? {};
    const output = reply.output ?? CANNED[seat](call);
    const usd = reply.usd ?? opts.defaultUsd ?? 0;
    const m = reply.model ?? `claude-${model}-fake`;
    const body = {
      type: 'result', is_error: !!reply.isError, total_cost_usd: usd, duration_ms: 1,
      usage: { input_tokens: 10, output_tokens: 10 }, modelUsage: { [m]: { costUSD: usd } },
      structured_output: reply.isError ? undefined : output, result: reply.isError ? 'fake error' : '',
    };
    return { exitCode: reply.exitCode ?? 0, stdout: JSON.stringify(body), stderr: reply.stderr ?? '' };
  };
  return { executor, calls };
}
