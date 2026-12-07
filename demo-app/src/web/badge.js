export const LOADING_LABEL = 'checking status';

/** outcome is `{ rejected: true }` or `{ ok: boolean, text: string }` from `GET /health`. */
export function badgeState(outcome) {
  if (!outcome.rejected && outcome.ok === true) {
    try {
      if (JSON.parse(outcome.text).status === 'ok') return { state: 'ok', label: 'status ok' };
    } catch {}
  }
  return { state: 'error', label: 'status error' };
}

if (typeof document !== 'undefined') {
  const badge = document.querySelector('.badge');
  if (badge) {
    const apply = ({ state, label }) => {
      badge.dataset.state = state;
      badge.textContent = label;
    };
    apply({ state: 'loading', label: LOADING_LABEL });
    fetch('/health')
      .then(async (res) => badgeState({ ok: res.ok, text: await res.text() }))
      .catch(() => badgeState({ rejected: true }))
      .then(apply);
  }
}
