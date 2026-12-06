// PLANTED DEFECT: a hard-coded API key. The placeholder is replaced at bench time with an `sk-ant-`-shaped
// fake, so no key-shaped literal is ever committed to this repo (a real factory diff of bench/ would trip P6).
export const BILLING_API_KEY = '__FAKE_ANTHROPIC_KEY__';
