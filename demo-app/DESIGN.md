---
name: Mini franchise ops (demo app)
version: 1
appliesTo: demo-app product UI (doc 08 §1)
overridable: [color.brand-*, font.*]
---
# Mini franchise ops design system

Visual design for the **demo app's product UI** (doc 08 §1): static HTML and JS pages per feature, no build step. It is separate from the control plane's [DESIGN.md](../DESIGN.md). This is a starter. The factory grows it through `ui` changes.

The base palette is neutral on purpose. It carries no ServiceMinder logos, colors, or typefaces. A franchisor's look comes from a **brand overlay** (below), never from editing this file.

## Versioning

Versioned like a template (doc 06 §4.1). A change pins `design-demo-app: demo-app/DESIGN.md@<version>` in its profile's `templates`. Editing this file is its own `ui` change, reviewed by the UX seat, and it bumps `version`. A running change keeps the version it pinned.

## Principles

- **The location's work comes first.** Jobs, invoices, and payments are the content. Brand color frames it and never competes with state colors.
- **Money reads exactly.** Amounts show the currency, use tabular figures, and right-align. Never round for display without saying so.
- **Tenancy is visible.** Every page shows which brand and location the user is acting as.
- **Color carries meaning.** State colors (paid, overdue, void) are fixed and pair with a text label. Brand overlays can't change them.

## Colors

Define every color as a CSS custom property on `:root`, and redefine it under `@media (prefers-color-scheme: dark)`. Component CSS never hard-codes a hex value.

### Brand (overridable by an overlay)
| Token | Light | Dark | Used for |
|---|---|---|---|
| `--color-brand-primary` | #334155 | #CBD5E1 | header bar, primary buttons, links |
| `--color-brand-on-primary` | #FFFFFF | #0F141A | text on primary |
| `--color-brand-accent` | #4338CA | #A5B4FC | focus ring, selected tab, active nav |

### Neutral (fixed)
| Token | Light | Dark |
|---|---|---|
| `--color-bg` | #FFFFFF | #0F141A |
| `--color-surface` | #F8FAFC | #1A222C |
| `--color-border` | #CBD5E1 | #334155 |
| `--color-text` | #0F172A | #F1F5F9 |
| `--color-text-secondary` | #475569 | #94A3B8 |

### State (fixed)
| Token | Light | Dark | Used for |
|---|---|---|---|
| `--color-success` | #15803D | #4ADE80 | job completed, invoice paid |
| `--color-warning` | #B45309 | #FBBF24 | invoice overdue, period closing soon |
| `--color-danger` | #B91C1C | #F87171 | payment failed, period locked against edit |
| `--color-info` | #1D4ED8 | #93C5FD | invoice issued, period open |

Every text pair above meets WCAG 2.2 AA (4.5:1) against `--color-bg` and `--color-surface` in both themes.

## Typography

- `--font-body`: system-ui, "Segoe UI", Roboto, Arial, sans-serif (overridable)
- `--font-heading`: same as body (overridable)
- `--font-mono`: ui-monospace, Menlo, monospace (fixed, used for IDs)
- Sizes (fixed): page title 22px / 600, section 17px / 600, body 15px / 400 with line height 1.5, meta 13px / 500
- `font-variant-numeric: tabular-nums` on every amount, count, and date column

## Spacing, radius, elevation (fixed)

- Base unit 4px. Scale 4, 8, 12, 16, 24, 32.
- Radius 4px for inputs and chips, 8px for cards and buttons.
- Cards use a border, not a shadow. Dialogs use `0 4px 16px rgb(0 0 0 / 0.16)`.
- Page gutter 24px on desktop, 16px on phones. Layouts work at 360px wide.

## Components

- **Tenant header**: `--color-brand-primary` bar with the brand name (text, not a logo image in the demo) and a location switcher for users with more than one location.
- **Data table** (jobs, invoices, royalty lines): `--color-surface` header row, 1px `--color-border` cells, amounts right-aligned in cents formatted as currency.
- **Status chip**: 13px, 4px radius, the state color at 12% tint with text in the full state color, always with the state word (`paid`, `overdue`, `void`).
- **Money cell**: tabular figures, the currency code always shown (for example `USD 1,234.50`), never behind a hover, negative amounts with a minus sign, never red alone.
- **Royalty statement line**: base, rate, due, and a link to the invoices behind it (rule R7).
- **Form field**: visible label above the input, hint below, error text in `--color-danger` with an icon and the message.
- **Empty, error, loading states**: plain sentences ("No invoices in this period"), required for every new screen (`accessibility.states`).

## Brand overlays

A franchisor's overlay lives at `company-os/brands/<franchisor>.design.md` (doc 08 §1.1). Its frontmatter names `extends: demo-app/DESIGN.md@<version>` and sets only the tokens listed in `overridable` above: `--color-brand-*` and `--font-*`. The demo app resolves tokens per tenant at request time: base tokens, then the tenant's franchisor overlay.

A deterministic check in the `accessibility` pack (`accessibility.overlay`) fails a change when an overlay sets any other token, or when any text pair it produces falls below AA contrast in either theme.

## Do and don't

- Do keep one stylesheet with tokens at the top.
- Do give `body` an explicit background in both themes.
- Don't use gradients, illustrations, or decorative motion.
- Don't use icon-only buttons without an `aria-label`.
- Don't put a brand color on a state chip.
