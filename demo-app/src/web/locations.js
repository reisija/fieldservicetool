import { CONTACT_FIELDS, isSelfFranchisee, isTenantId, isUnsupportedList, splitFieldErrors } from '/locations-view.js';

// Demo only: the pasted acting tenant lives in JS memory, never in storage or the URL.
let actingTenantId = null;
// Bumped on every tenant switch; list responses from an older generation are dropped.
let generation = 0;
let openPanel = null; // { row, toggle, panelRow }
let pendingClear = null; // { row, button, status }

const $ = (id) => document.getElementById(id);
const tenantForm = $('tenant-form');
const tenantInput = $('acting-tenant');
const tenantStatus = $('tenant-status');
const actingSlot = $('acting-as-slot');
const listSection = $('list-section');
const listStatus = $('list-status');
const retry = $('retry');
const tbody = $('locations-body');
const addSection = $('add-section');
const addForm = $('add-form');
const addName = $('add-name');
const addSubmit = $('add-submit');
const addStatus = $('add-status');
const template = $('contact-form-template');
const dialog = $('clear-dialog');
const clearQuestion = $('clear-question');
const clearConfirm = $('clear-confirm');
const clearCancel = $('clear-cancel');

const headers = () => ({ 'x-tenant-id': actingTenantId, 'content-type': 'application/json' });

async function readJson(res) {
  try {
    return await res.json();
  } catch {
    return null;
  }
}

function setActingSlot(kind) {
  actingSlot.replaceChildren();
  if (!actingTenantId) {
    actingSlot.textContent = 'Choose a tenant to act as.';
    return;
  }
  const id = document.createElement('span');
  id.className = 'mono';
  id.textContent = actingTenantId;
  actingSlot.append(id, kind ? ` (${kind})` : '');
}

function closePanel({ refocus } = { refocus: false }) {
  if (!openPanel) return;
  const { toggle, panelRow } = openPanel;
  panelRow.remove();
  toggle.setAttribute('aria-expanded', 'false');
  openPanel = null;
  if (refocus) toggle.focus();
}

function renderRow(row) {
  const tr = document.createElement('tr');
  const name = document.createElement('td');
  name.textContent = row.name;
  const actions = document.createElement('td');
  const toggle = document.createElement('button');
  toggle.type = 'button';
  toggle.setAttribute('aria-expanded', 'false');
  toggle.textContent = `Edit contact for ${row.name}`;
  toggle.addEventListener('click', () => toggleContact(row, tr, toggle));
  actions.append(toggle);
  tr.append(name, actions);
  tbody.append(tr);
}

function showList(rows) {
  tbody.replaceChildren();
  listStatus.textContent = '';
  addStatus.textContent = '';
  if (isUnsupportedList(rows, actingTenantId)) {
    addSection.hidden = true;
    setActingSlot('');
    listStatus.textContent = 'This page supports franchisor or location ids only';
    return;
  }
  if (isSelfFranchisee(rows, actingTenantId)) {
    addSection.hidden = true;
    setActingSlot('location');
    listStatus.textContent = 'Locations are added by your franchisor.';
  } else {
    addSection.hidden = false;
    setActingSlot('franchisor');
    if (rows.length === 0) listStatus.textContent = 'No locations to show for this id.';
  }
  for (const row of rows) renderRow(row);
}

async function loadList() {
  const gen = ++generation;
  closePanel();
  tbody.replaceChildren();
  addSection.hidden = true;
  retry.hidden = true;
  listSection.setAttribute('aria-busy', 'true');
  listStatus.textContent = 'Loading locations…';
  let rows = null;
  try {
    const res = await fetch('/franchisees', { headers: headers() });
    if (res.ok) rows = await readJson(res);
  } catch {
    rows = null;
  }
  if (gen !== generation) return;
  listSection.setAttribute('aria-busy', 'false');
  if (!Array.isArray(rows)) {
    listStatus.textContent = "Couldn't load locations. Try again.";
    retry.hidden = false;
    return;
  }
  showList(rows);
}

tenantForm.addEventListener('submit', (e) => {
  e.preventDefault();
  const value = tenantInput.value.trim();
  if (!isTenantId(value)) {
    tenantStatus.textContent = 'Enter a valid tenant id.';
    return;
  }
  tenantStatus.textContent = '';
  actingTenantId = value;
  setActingSlot('');
  loadList();
});

retry.addEventListener('click', () => loadList());

addForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  if (addSubmit.disabled) return;
  const name = addName.value.trim();
  if (!name) return;
  const gen = generation;
  addSubmit.disabled = true;
  addSubmit.textContent = 'Saving…';
  addStatus.textContent = '';
  try {
    const res = await fetch('/franchisees', {
      method: 'POST',
      headers: headers(),
      body: JSON.stringify({ franchisorId: actingTenantId, name }),
    });
    const body = await readJson(res);
    if (gen !== generation) return;
    if (res.status === 201 && body) {
      if (tbody.childElementCount === 0) listStatus.textContent = '';
      renderRow(body);
      addName.value = '';
      addStatus.textContent = 'Location added.';
    } else if (res.status === 404) {
      addStatus.textContent = "This id can't add locations.";
    } else {
      addStatus.textContent = "Couldn't save. Your changes are still in the form.";
    }
  } catch {
    if (gen === generation) addStatus.textContent = "Couldn't save. Your changes are still in the form.";
  } finally {
    addSubmit.disabled = false;
    addSubmit.textContent = 'Add location';
  }
});

function fillContact(form, row) {
  const c = row.contact ?? {};
  form.elements.namedItem('phone').value = c.phone ?? '';
  const a = c.address ?? {};
  for (const field of CONTACT_FIELDS) {
    if (!field.startsWith('address.')) continue;
    form.elements.namedItem(field).value = a[field.slice('address.'.length)] ?? '';
  }
}

function contactBody(form) {
  const value = (field) => form.elements.namedItem(field).value.trim();
  const body = {};
  if (value('phone')) body.phone = value('phone');
  const addressFields = CONTACT_FIELDS.filter((f) => f.startsWith('address.'));
  if (addressFields.some((f) => value(f))) {
    body.address = {};
    for (const f of addressFields) {
      const key = f.slice('address.'.length);
      const v = value(f);
      body.address[key] = v === '' && key === 'line2' ? null : v;
    }
  }
  return body;
}

function clearFieldErrors(form) {
  for (const input of form.querySelectorAll('input')) {
    input.removeAttribute('aria-invalid');
    input.nextElementSibling.textContent = '';
  }
}

function showFieldErrors(form, status, errors) {
  const { byField, formLevel } = splitFieldErrors(errors, CONTACT_FIELDS);
  for (const [field, message] of Object.entries(byField)) {
    const input = form.elements.namedItem(field);
    input.setAttribute('aria-invalid', 'true');
    input.nextElementSibling.textContent = message;
  }
  status.textContent = formLevel.join(' ');
}

function buildPanel(row, toggle, panelRow) {
  const fragment = template.content.cloneNode(true);
  const form = fragment.querySelector('form');
  const status = form.querySelector('.contact-status');
  const save = form.querySelector('.contact-save');
  const clear = form.querySelector('.contact-clear');
  const cancel = form.querySelector('.contact-cancel');
  const slug = row.id;
  for (const label of form.querySelectorAll('label[data-for]')) {
    const field = label.dataset.for;
    const input = form.elements.namedItem(field);
    const error = input.nextElementSibling;
    input.id = `${field}-${slug}`;
    error.id = `${field}-${slug}-error`;
    input.setAttribute('aria-describedby', error.id);
    input.setAttribute('aria-label', `${label.textContent} for ${row.name}`);
    label.htmlFor = input.id;
  }
  clear.textContent = `Clear phone and address for ${row.name}`;

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (save.disabled) return;
    clearFieldErrors(form);
    status.textContent = '';
    save.disabled = true;
    save.textContent = 'Saving…';
    try {
      const res = await fetch(`/franchisees/${row.id}/contact`, {
        method: 'PATCH',
        headers: headers(),
        body: JSON.stringify(contactBody(form)),
      });
      const body = await readJson(res);
      if (res.ok) {
        await refreshContact(row, form, status);
        status.textContent = `Contact details saved for ${row.name}.`;
      } else if (body && Array.isArray(body.errors)) {
        showFieldErrors(form, status, body.errors);
      } else {
        status.textContent = body && body.error === 'not_found' ? `${row.name} was not found.` : "Couldn't save. Your changes are still in the form.";
      }
    } catch {
      status.textContent = "Couldn't save. Your changes are still in the form.";
    } finally {
      save.disabled = false;
      save.textContent = 'Save';
    }
  });

  clear.addEventListener('click', () => {
    pendingClear = { row, button: clear, status, form };
    clearQuestion.textContent = `Clear phone and address for ${row.name}? This can't be undone.`;
    dialog.showModal();
    clearCancel.focus();
  });

  cancel.addEventListener('click', () => closePanel({ refocus: true }));
  form.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') closePanel({ refocus: true });
  });

  const td = document.createElement('td');
  td.colSpan = 2;
  td.className = 'contact-panel';
  td.append(form);
  panelRow.replaceChildren(td);
  return { form, status };
}

async function refreshContact(row, form, status) {
  const res = await fetch(`/franchisees/${row.id}`, { headers: headers() });
  if (!res.ok) {
    status.textContent = "Couldn't load locations. Try again.";
    return false;
  }
  const full = await readJson(res);
  if (full) fillContact(form, full);
  return true;
}

async function toggleContact(row, tr, toggle) {
  if (openPanel && openPanel.toggle === toggle) {
    closePanel({ refocus: true });
    return;
  }
  closePanel();
  const panelRow = document.createElement('tr');
  const loading = document.createElement('td');
  loading.colSpan = 2;
  loading.setAttribute('role', 'status');
  loading.textContent = 'Loading contact details…';
  panelRow.append(loading);
  tr.after(panelRow);
  toggle.setAttribute('aria-expanded', 'true');
  openPanel = { row, toggle, panelRow };
  const gen = generation;
  try {
    const res = await fetch(`/franchisees/${row.id}`, { headers: headers() });
    const full = await readJson(res);
    if (gen !== generation || !openPanel || openPanel.panelRow !== panelRow) return;
    if (!res.ok || !full) {
      loading.textContent = "Couldn't load locations. Try again.";
      return;
    }
    const { form } = buildPanel(row, toggle, panelRow);
    fillContact(form, full);
    form.elements.namedItem('phone').focus();
  } catch {
    if (openPanel && openPanel.panelRow === panelRow) loading.textContent = "Couldn't load locations. Try again.";
  }
}

clearCancel.addEventListener('click', () => {
  dialog.close();
  if (pendingClear) pendingClear.button.focus();
  pendingClear = null;
});

clearConfirm.addEventListener('click', async () => {
  if (!pendingClear || clearConfirm.disabled) return;
  const { row, button, status, form } = pendingClear;
  clearConfirm.disabled = true;
  clearConfirm.textContent = 'Clearing…';
  try {
    const res = await fetch(`/franchisees/${row.id}/contact`, { method: 'DELETE', headers: headers() });
    if (res.ok) {
      clearFieldErrors(form);
      await refreshContact(row, form, status);
      status.textContent = `Contact details cleared for ${row.name}.`;
    } else {
      const body = await readJson(res);
      status.textContent = body && body.error === 'not_found' ? `${row.name} was not found.` : "Couldn't save. Your changes are still in the form.";
    }
  } catch {
    status.textContent = "Couldn't save. Your changes are still in the form.";
  } finally {
    clearConfirm.disabled = false;
    clearConfirm.textContent = 'Clear';
    dialog.close();
    button.focus();
    pendingClear = null;
  }
});

dialog.addEventListener('cancel', () => {
  if (pendingClear) pendingClear.button.focus();
  pendingClear = null;
});

setActingSlot('');
