// JSON Schemas for K0 seats. Every schema carries optional `abstain` (P11).
const str = { type: 'string' };
const strs = { type: 'array', items: str };
const abstain = {
  type: 'object', required: ['reason', 'question'], additionalProperties: false,
  properties: { reason: str, question: str },
};
const obj = (required: string[], properties: Record<string, unknown>) => ({
  type: 'object', required, additionalProperties: false, properties: { ...properties, abstain },
});

export const LABELS = ['money', 'tenancy', 'mobile', 'data-migration', 'integration', 'legacy', 'pii', 'security', 'ui', 'perf'];

export const triage = obj(['labels', 'complexity', 'summary', 'forecastUsd'], {
  labels: { type: 'array', items: { type: 'string', enum: LABELS } },
  complexity: { type: 'string', enum: ['low', 'medium', 'high', 'critical'] },
  summary: str,
  forecastUsd: obj(['expected', 'max'], { expected: { type: 'number' }, max: { type: 'number' } }),
});
// nested forecastUsd should not itself carry abstain
(triage.properties as any).forecastUsd = {
  type: 'object', required: ['expected', 'max'], additionalProperties: false,
  properties: { expected: { type: 'number' }, max: { type: 'number' } },
};

export const council = obj(['position', 'concerns', 'proposals', 'objections', 'confidence'], {
  position: str,
  concerns: strs,
  proposals: strs,
  objections: {
    type: 'array',
    items: { type: 'object', required: ['id', 'text', 'options'], additionalProperties: false,
      properties: { id: str, text: str, options: strs } },
  },
  confidence: { type: 'number', minimum: 0, maximum: 1 },
});

// Each agreed item says whether the intent asked for it or the council added it (scope guard at G2).
// Council logs written before this hold plain strings; readers use normalizeAgreed (engine/orchestrator/stages.ts).
export const AGREED_ORIGINS = ['intent', 'added'];
export const synthesis = obj(['agreed', 'open'], {
  agreed: { type: 'array', items: { type: 'object', required: ['text', 'origin'], additionalProperties: false,
    properties: { text: str, origin: { type: 'string', enum: AGREED_ORIGINS }, costHint: str } } },
  open: {
    type: 'array',
    items: { type: 'object', required: ['id', 'question', 'options'], additionalProperties: false,
      properties: {
        id: str, question: str,
        options: { type: 'array', items: { type: 'object', required: ['label', 'heldBy', 'argument'], additionalProperties: false,
          properties: { label: str, heldBy: strs, argument: str } } },
      } },
  },
});

export const specWriter = obj(
  ['changeName', 'proposal', 'specs', 'design', 'workOrders', 'acceptanceChecks', 'readiness'], {
    changeName: str,
    proposal: str,
    specs: { type: 'array', items: { type: 'object', required: ['capability', 'delta'], additionalProperties: false,
      properties: { capability: str, delta: str } } },
    design: str,
    workOrders: { type: 'array', items: { type: 'object', required: ['id', 'title', 'allowedPaths', 'acceptance'], additionalProperties: false,
      properties: { id: str, title: str, allowedPaths: strs, acceptance: strs } } },
    acceptanceChecks: { type: 'array', items: { type: 'object', required: ['scenario', 'testFile', 'testCode'], additionalProperties: false,
      properties: { scenario: str, testFile: str, testCode: str } } },
    readiness: { type: 'object', required: ['score', 'gaps'], additionalProperties: false,
      // contractRisks (optional): API shape changes, frozen/protected test impact, cross-change conflicts. Shown first at G3.
      properties: { score: { type: 'number', minimum: 0, maximum: 100 }, gaps: strs, contractRisks: strs } },
  });

// Builder handoff mirrors templates/handoff.md (doc 14 §3): the engine compares `commands` with its own gate re-run.
export const builder = obj(['summary', 'filesChanged', 'handoff'], {
  summary: str,
  filesChanged: strs,
  handoff: { type: 'object', additionalProperties: false,
    required: ['workOrders', 'commands', 'discovered', 'assumptions', 'procedure', 'deviations', 'uncheckable'],
    properties: {
      workOrders: { type: 'array', items: { type: 'object', required: ['id', 'status'], additionalProperties: false,
        properties: { id: str, status: { type: 'string', enum: ['done', 'partial', 'not-started'] } } } },
      commands: { type: 'array', items: { type: 'object', required: ['command', 'exitCode'], additionalProperties: false,
        properties: { command: str, exitCode: { type: 'integer' } } } },
      discovered: strs,
      assumptions: strs,
      procedure: { type: 'string', enum: ['followed', 'deviated'] },
      deviations: strs,
      uncheckable: { type: 'array', items: { type: 'object', required: ['check', 'reason', 'needed'], additionalProperties: false,
        properties: { check: str, reason: str, needed: str } } },
    } },
});

export const reviewer = obj(['findings', 'verdict'], {
  findings: { type: 'array', items: { type: 'object', required: ['severity', 'file', 'issue', 'evidence'], additionalProperties: false,
    properties: { severity: { type: 'string', enum: ['blocking', 'non-blocking'] }, file: str, line: { type: 'integer' }, issue: str, evidence: str } } },
  verdict: { type: 'string', enum: ['pass', 'blocking'] },
});

// Twin seat (P28): a prediction of one person's gate decision. Advisory only; never applied as a decision.
export const TWIN_DECISIONS = ['approve', 'revise', 'reject', 'decided', 'accept', 'reject_to_build', 'reject_to_spec'];
export const twin = obj(['predictedDecision', 'choices', 'rationale', 'confidence', 'basedOn', 'caveats'], {
  predictedDecision: { type: 'string', enum: TWIN_DECISIONS },
  choices: { type: 'array', items: { type: 'object', required: ['item', 'option'], additionalProperties: false, properties: { item: str, option: str } } },
  rationale: str,
  confidence: { type: 'number', minimum: 0, maximum: 1 },
  basedOn: strs,
  caveats: strs,
});

export const SEAT_SCHEMAS: Record<string, object> = {
  triage, pm: council, architect: council, skeptic: council, privacy: council, security: council,
  ux: council, analytics: council, nfr: council, money: council, synthesis,
  'spec-writer': specWriter, builder, reviewer, twin,
};
export { council as pm, council as architect, council as skeptic };
