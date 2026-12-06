---
type: brand-overlay
franchisor: sample-brand
extends: demo-app/DESIGN.md@1
version: 1
owner: Alex ze PM
source:
  - demo-app/DESIGN.md
  - docs/08-demo-app-and-backlog.md §1.1
  - https://getserviceminder.com/use-cases/franchisors
reviewBy: 2027-03-01
status: draft
confidence: hypothesis
---
# Brand overlay: Sample Brand (synthetic)

**Synthetic franchisor for the demo.** Not a real brand. It shows the overlay format that backlog A7 (brand templates pushed to locations) builds on. Brand consistency across locations is a franchisor need named on /use-cases/franchisors.

An overlay may set only the tokens that [demo-app/DESIGN.md](../../demo-app/DESIGN.md) lists as `overridable`: `--color-brand-*` and `--font-*`. Anything else fails the `accessibility.overlay` check (company-os/policies/accessibility.md).

## Colors
| Token | Light | Dark | Contrast vs `--color-bg` (light / dark) |
|---|---|---|---|
| `--color-brand-primary` | #7A1F3D | #F4A6BF | 10.0 / 9.7 |
| `--color-brand-on-primary` | #FFFFFF | #0F141A | 10.0 / 9.7 (against primary) |
| `--color-brand-accent` | #8A4B00 | #F5B971 | 6.8 / 10.6 |

## Typography
- `--font-body`: "Source Sans 3", system-ui, Arial, sans-serif
- `--font-heading`: "Source Sans 3", system-ui, Arial, sans-serif

Contrast values were computed with the WCAG 2.x relative-luminance formula. The check recomputes them on every change and never trusts this table.

URLs above are paths on https://getserviceminder.com.
