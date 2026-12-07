// Acceptance check (protected after G3, P10/P16). Scenario: Field errors are placed next to matching inputs
// Requested path: demo-app/test/acceptance/add-locations-page.15.acceptance.test.ts
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

const WEB = join(import.meta.dirname, '../../src/web');
const A9_FIELDS = ['phone', 'address.line1', 'address.line2', 'address.city', 'address.region', 'address.postalCode', 'address.country'];

test('contact inputs are named by A9 field and errors split by field vs form level', async () => {
  const view = await import(pathToFileURL(join(WEB, 'locations-view.js')).href);
  assert.deepEqual([...view.CONTACT_FIELDS], A9_FIELDS);
  const html = readFileSync(join(WEB, 'locations.html'), 'utf8');
  const tpl = html.match(/<template id="contact-form-template">([\s\S]*?)<\/template>/);
  assert.ok(tpl, 'contact form template');
  const names = [...tpl[1].matchAll(/<input\b[^>]*\sname="([^"]+)"/g)].map((m) => m[1]);
  assert.deepEqual(names, A9_FIELDS);
  for (const code of ['required', 'e164', 'required_with_address', 'too_long', 'iso_alpha2']) {
    const msg = view.fieldErrorMessage(code);
    assert.equal(typeof msg, 'string');
    assert.ok(msg.length > 0 && msg !== code, code);
  }
  const out = view.splitFieldErrors([{ field: 'phone', code: 'e164' }, { field: 'address.country', code: 'iso_alpha2' }, { field: 'contact', code: 'required' }], view.CONTACT_FIELDS);
  assert.deepEqual(Object.keys(out.byField).sort(), ['address.country', 'phone']);
  assert.equal(out.byField.phone, view.fieldErrorMessage('e164'));
  assert.deepEqual(out.formLevel, [view.fieldErrorMessage('required')]);
});

