---
name: Intent-to-Ship control plane
version: 1
appliesTo: control plane (doc 07)
---
# Intent-to-Ship Design System

Visual design for the **control plane** (doc 07): a local web app at `localhost:4400`, written in plain HTML, CSS, and JS with no build step. The palette and type match the slide deck (`deck/intent-to-ship.md`), so screenshots and slides look like one product.

This is a neutral proposal look. Don't use ServiceMinder logos, colors, or typefaces.

**Two design systems.** This file styles the control plane. The demo app's product UI has its own system in [demo-app/DESIGN.md](demo-app/DESIGN.md), with per-franchisor brand overlays (doc 08 §1.1).

## Versioning

This file is versioned like a template (doc 06 §4.1). The `version` in the frontmatter is the version a change pins as `design: DESIGN.md@<version>` in its profile's `templates`. Editing this file is its own change with the `ui` label, reviewed by the UX seat, and the edit bumps `version`. A running change keeps the version it pinned. The frontmatter is optional for [designmd.ai](https://designmd.ai/) readers; the rest is plain Markdown.

## Principles

- **A tool for making decisions, not a marketing page.** Make the information dense but calm. The PM should see state, cost, and what needs a decision at a glance.
- **Color carries meaning, never decoration.** Every non-neutral color maps to a state, a label, or a severity. Always pair a color with a text label or an icon, never color alone.
- **Evidence shows its weight.** UNVERIFIED, blocked, and over-budget items stand out visually. A passing item is quiet.
- **Show numbers honestly.** Use tabular figures, show units (`$`, `min`, `%`), and label forecasts as forecasts.

## Colors

Define every color as a CSS custom property on `:root`, and redefine it for dark mode under `@media (prefers-color-scheme: dark)`. Never hard-code a hex value in component CSS.

### Core (light)
- **Primary** (#0B3D5C): headings, primary buttons, active nav, links
- **Accent** (#0B7A75): focus rings, the selected tab, the "current state" highlight on the state strip
- **Background** (#FFFFFF): page background
- **Surface** (#F4F6F8): board columns, code blocks, panels
- **Surface Raised** (#FFFFFF): cards on a surface, with a border
- **Border** (#C9D3DB): card and table borders, dividers
- **Header Fill** (#E8EEF3): table headers, the column header strip
- **Text Primary** (#1A1A1A): body text
- **Text Secondary** (#555555): metadata, timestamps, hints
- **Text On Primary** (#FFFFFF): text on primary buttons

### Core (dark)
- **Primary** (#7CB8DC)
- **Accent** (#4FC1B9)
- **Background** (#0F1720)
- **Surface** (#17212B)
- **Surface Raised** (#1E2A36)
- **Border** (#2E3D4B)
- **Header Fill** (#22313F)
- **Text Primary** (#E6EDF3)
- **Text Secondary** (#9AA8B5)
- **Text On Primary** (#0F1720)

### Semantic
| Token | Light | Dark | Used for |
|---|---|---|---|
| Success | #1F7A3A | #5CC27A | gate passed, scenario verified, `done` |
| Warning | #A15C00 | #E0A04A | budget ≥ 80%, SLA near breach, degraded profile |
| Danger | #B42318 | #F07167 | blocked, gate failed, budget exceeded, SEV1/SEV2 |
| Info | #0B3D5C | #7CB8DC | gate open and waiting on a human |
| Unverified | #6B4FA0 | #B39DDB | a scenario with no executed evidence (doc 14) |

For a chip background, use the semantic color at about 12% opacity (`color-mix(in srgb, var(--danger) 12%, transparent)`) with text in the full semantic color.

### Labels
Risk labels are always visible on cards and must stand out from the state colors.
- **money**: outlined chip, Warning color, `$` glyph
- **tenancy**: outlined chip, Accent color, lock glyph
- Other labels (`mobile`, `data-migration`, `integration`, `legacy`): outlined chip, Text Secondary

## Typography

- **Font family**: Inter, falling back to "Helvetica Neue", Arial, sans-serif. Monospace is ui-monospace, "SF Mono", Menlo, monospace.
- **Page title**: 24px, Semibold 600, Primary
- **Section heading**: 18px, Semibold 600, Primary
- **Card title**: 14px, Semibold 600, Text Primary
- **Body**: 14px, Regular 400, line height 1.5
- **Meta / chip**: 12px, Medium 500, Text Secondary
- **Code / IDs / hashes**: monospace, 13px
- Set `font-variant-numeric: tabular-nums` on costs, durations, counters, and table number columns.
- Use sentence case everywhere. Write state names exactly as the engine does (`G3_spec_freeze`) in monospace, and board column names in plain text.

## Spacing

- **Base unit**: 4px
- **Scale**: 4, 8, 12, 16, 24, 32, 48
- **Card padding**: 12px
- **Gap between cards**: 8px
- **Column width**: 280px fixed, so the board scrolls horizontally inside its own container and the page never does
- **Page gutter**: 24px on desktop, 16px on phones

## Radius and elevation

- **Radius**: 4px for chips and inputs, 8px for cards and buttons, 12px for dialogs
- **Elevation 0**: border only. This is the default for cards on the board.
- **Elevation 1**: `0 1px 2px rgb(0 0 0 / 0.08)`, for a card being hovered or dragged
- **Elevation 2**: `0 4px 16px rgb(0 0 0 / 0.16)`, for dialogs and the gate decision bar
- In dark mode, show depth with Surface Raised and Border instead of shadows.

## Components

- **Buttons**
  - Primary: Primary fill, Text On Primary, 8px radius, 8px × 16px padding, 14px Semibold
  - Secondary: transparent fill, 1px Border, Primary text
  - Destructive: Danger fill, white text. Use it only for Reject.
  - Focus: 2px Accent outline with a 2px offset on every interactive element
- **State chip**: 12px Medium, 4px radius, 2px × 8px padding, monospace state name, with a semantic tint matching the state's kind (agent = neutral, gate = Info, blocked = Danger, done = Success)
- **Gate badge**: `G1`–`G5` in a circle 20px across, Info fill, white text. Shown on cards in the "Needs decision" column.
- **Board card**: Surface Raised, 1px Border, 8px radius, 12px padding. Rows from top to bottom: title, then state chip with labels, then cost bar, then a meta line (profile · loops `s/b/r` · time in state). An SLA breach adds a 3px Danger left border.
- **Cost bar**: 4px tall, Border track. The fill is Accent below 80%, Warning from 80% to 99%, and Danger at 100% or more. Text next to it reads `$3.20 / $10.00`.
- **State strip** (change detail): a horizontal row of state nodes. Visited states are Text Secondary with a check, the current one is filled with Accent, and future ones are outlined. It wraps on narrow screens.
- **Timeline**: a vertical list with 12px dots. An agent call shows its model, tokens, cost, and duration in monospace meta. A gate decision shows the approver, the decision, and notes.
- **G2 trade-off card**: options side by side in equal columns (stacked on phones), each with its seat name, argument, and a radio button, plus a "Custom" option with a textarea.
- **G4 scenario row**: a checkbox, the scenario name, and an evidence link. UNVERIFIED rows use an Unverified tint and keep their checkbox disabled until evidence exists.
- **Decision bar**: sticky to the bottom of a gate page at Elevation 2. It holds the required approver field, notes, and the action buttons, with Approve on the right.
- **Tables**: Header Fill header row, 1px Border cells, 8px × 12px padding, numbers right-aligned
- **Banner** (integrations notice): Surface fill, an Info left border 3px wide, 14px body text

## Guidelines

### Do
- Keep it to one stylesheet, `control-plane/styles.css`, with tokens at the top.
- Make both themes work. Give `body` an explicit background.
- Make layouts work at 360px wide. The board scrolls inside its own container, and gate pages stack.
- Show empty states in plain words ("No changes need a decision").
- Use the words from the docs and GLOSSARY: change, gate, seat, work order, profile.

### Don't
- Don't use gradients, illustrations, emoji in the UI, or animated decoration. Use motion only for live SSE updates (a 150ms highlight fade).
- Don't use icon-only buttons without an `aria-label`.
- Don't hide cost or loop counts behind a hover.
- Don't add a CSS framework or a build step (doc 09 risks).
