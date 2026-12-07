// Scripted fake Executor: never spawns `claude`, costs whatever the script says (default $0).
// Used by orchestrator tests and by `factory run --dry-run`.
import type { Executor } from '../types.ts';

export const FAKE_COUNCIL_SEATS = ['pm', 'architect', 'skeptic', 'ux', 'analytics', 'nfr', 'money', 'privacy', 'security'] as const;
export type FakeCouncilSeat = typeof FAKE_COUNCIL_SEATS[number];
export type FakeSeat = 'triage' | FakeCouncilSeat | 'synthesis' | 'spec-writer' | 'builder' | 'reviewer' | 'twin';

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
  // Council seats share one schema, so the prompt heading (`# Seat: UX`, `# Seat: NFR`, ...) decides.
  const h = /^# Seat: ([A-Za-z-]+)/m.exec(prompt)?.[1].toLowerCase();
  return (FAKE_COUNCIL_SEATS as readonly string[]).includes(h ?? '') ? (h as FakeCouncilSeat) : 'pm';
}

const councilStub = () => ({ position: 'stub', concerns: [], proposals: [], objections: [], confidence: 0.5 });

export const CANNED: Record<FakeSeat, (c: FakeCall) => unknown> = {
  triage: () => ({ labels: [], complexity: 'medium', summary: 'Dry-run stub triage. No model was called.', forecastUsd: { expected: 0, max: 0 } }),
  ...(Object.fromEntries(FAKE_COUNCIL_SEATS.map((s) => [s, councilStub])) as Record<FakeCouncilSeat, () => unknown>),
  synthesis: () => ({ agreed: [{ text: 'stub', origin: 'intent' }], open: [] }),
  'spec-writer': () => ({
    changeName: 'dry-run-stub',
    proposal: '## Why\nThis is a dry-run stub proposal. No model was called to write it.\n\n## What Changes\n- Nothing real.\n',
    specs: [{ capability: 'dry-run', delta: '## ADDED Requirements\n### Requirement: Stub\nThe system SHALL do nothing in a dry run.\n\n#### Scenario: Stub\n- **WHEN** a dry run executes\n- **THEN** nothing changes\n' }],
    design: '# Design\nStub.\n',
    workOrders: [{ id: 'WO-1', title: 'Stub work order', allowedPaths: ['**'], acceptance: ['stub'] }],
    acceptanceChecks: [{ scenario: 'Stub', testFile: 'stub.test.ts', testCode: "import test from 'node:test';\ntest('stub', () => { throw new Error('dry-run: not implemented'); });\n" }],
    readiness: { score: 100, gaps: [], contractRisks: [] },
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
