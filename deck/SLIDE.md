# SLIDE.md

The slide design spec for the Intent-to-Ship pitch deck (`deck/intent-to-ship.md` → `deck/intent-to-ship.pptx`). It follows the SLIDE.md format from [sho-ai-magic/slide.md](https://github.com/sho-ai-magic/slide.md) (MIT), translated and cut down: one design system (Colors, Typography, Layout, Slide Frame, Component Style, Do / Don't) plus a small catalogue of layout patterns.

Unlike upstream, this spec is not handed to an AI design tool. `deck/tools/build_v2.py` reads the token block at the end of this file and draws every pattern itself, as native editable PowerPoint shapes. Each slide in the Markdown names its pattern in a comment, `<!-- pattern: card-grid -->`, so the Markdown stays the single source of the content and this file stays the single source of the look.

This spec is deck-only. It derives its tokens from [DESIGN.md](../DESIGN.md) `DESIGN.md@1` (the control plane) so slides and screenshots look like one product. It is not a pinned design system in the doc 06 §4.1 sense: no change pins it.

## Overview

**Reference source:** `DESIGN.md@1` tokens (light theme). A neutral proposal look.
**Matching scenes:** a 30–40 minute proposal walk-through for product and engineering leads, read on a projector or shared screen, then re-read as a PDF.
**Not:** a ServiceMinder template. No ServiceMinder logos, colors, typefaces, or brand marks.

## Colors

| Role | Token | Hex | Used for |
|---|---|---|---|
| Primary | `primary` | #0B3D5C | titles, headings, dark nodes, divider band |
| Accent | `accent` | #0B7A75 | the "you are here" highlight, step numbers, card top rules, gates |
| Background | `background` | #FFFFFF | slide background |
| Surface | `surface` | #F4F6F8 | cards, code panels, inactive strip chevrons |
| Header fill | `header` | #E8EEF3 | table headers, light diagram nodes, phase bands |
| Border | `border` | #C9D3DB | card outlines, table rules, dividers |
| Text | `text` | #1A1A1A | body text |
| Text secondary | `text2` | #555555 | footnotes, labels, page number |
| On primary | `white` | #FFFFFF | text on Primary or Accent fills |
| Success | `success` | #1F7A3A | built, caught, passed |
| Warning | `warning` | #A15C00 | forecasts, budget near cap |
| Danger | `danger` | #B42318 | failure paths, rollback |
| Unverified | `unverified` | #6B4FA0 | no executed evidence |
| To fill | `todo` | #8A4B00 | author placeholders (`<span class="todo">`) |

**Gradient:** none. Flat fills only.
**Rule:** color carries meaning. Every non-neutral color maps to a state, a severity, or the current position. Never use color alone; pair it with a word.

## Typography

One family: **Arial** (Helvetica on macOS viewers). Monospace: Courier New. No web fonts, so the file renders the same everywhere.

| Role | Size (pt) | Size (px at 1920) | Weight | Color |
|---|---|---|---|---|
| Cover title | 54 | 108 | Bold | Primary |
| Divider number | 96 | 192 | Bold | Accent |
| Divider title | 48 | 96 | Bold | Primary |
| Slide title (H2) | 28 | 56 | Bold | Primary |
| Claim (statement) | 24 | 48 | Bold | Primary |
| KPI value | 40 | 80 | Bold | Primary |
| Card heading | body + 1 | | Bold | Primary |
| Body | 18 (up to 20 on a sparse slide, down to 14 to fit) | 36 | Regular | Text |
| Table | 18 (down to 14; appendix 12) | 36 | Regular | Text |
| Footnote | 16 (down to 14) | 32 | Regular | Text secondary |
| Strip, page number | 11 | 22 | Regular | Text secondary |

Text shrinks only in these steps, and never below 14 pt in the main deck or 12 pt in the appendix. If a slide still does not fit, the build reports an overflow; fix the content, not the font.

## Layout

- **Slide size:** 16:9, 13.333 × 7.5 in (1920 × 1080 px)
- **Side margins:** 0.6 in (86 px). Content width 12.13 in.
- **Top:** strip at 0.2 in; title at 0.66 in with a strip, 0.36 in without
- **Bottom:** content ends at 7.12 in; page number sits below it
- **Grid:** columns of equal width with a 0.25 in gutter; cards use 2, 3, or 4 columns
- **Vertical rhythm:** 0.2 in between blocks (0.14 in when tight)
- **Alignment:** left. Center only inside tiles, step circles, and diagram nodes.

## Slide Frame

| Element | Rule |
|---|---|
| Title area | Top left, full content width, one or two lines, no underline or bar |
| "You are here" strip | Top row on main-deck slides from Act 2 on: the act name on the left, then the seven factory layers as chevrons. Layers the slide covers are filled Accent with white bold text; the rest are Surface with secondary text. |
| Page number | Bottom right, 11 pt, Text secondary, the slide's number only |
| Brand footer | None |
| Footnote zone | Sources, caveats, and "forecast, not a result" lines sit at the bottom of the content area, in footnote size |
| Section bar | Lead slides (cover, dividers, closing) carry a Primary band 0.28 in wide on the left edge with a 0.07 in Accent line beside it |
| Background accent | None |

## Component Style

| Component | Style |
|---|---|
| Card | Surface fill, 0.75 pt Border outline, square corners, 0.06 in Accent rule on top. Optional bold heading (Primary) above the body. 0.16 in padding. |
| Step | Accent circle 0.5 in across with a white number, a 1.5 pt Border line joining the circles, and a card under each circle |
| KPI tile | White fill, Border outline, 0.06 in Accent rule on the left. Label in secondary text, the value large and bold in Primary, an optional note under it |
| Claim | 0.08 in Accent bar on the left, Surface fill, the claim in bold Primary at claim size |
| Paired row | Left box in Header fill with bold Primary text, an Accent arrow, right box in white with a Border outline |
| Phase column | Header-fill chevron band with the phase name, then labelled sections (label in secondary text, body below) |
| Compare column | A header band (Success for what is built, Header fill for what is only designed), then a ruled list |
| Table | Header row in Header fill with bold Primary text; horizontal Border rules only; first column bold when the Markdown says so |
| Diagram node | Rounded rectangle, Header fill and Primary outline; engine-like nodes in Primary with white text; gates as Accent hexagons; failure paths in Danger |
| Code panel | Surface fill, rounded corners, Courier New 14 pt, keys in bold Accent |
| Chip / inline code | Courier New, one point smaller than the surrounding text |
| Bullet | Accent "•" with a 0.3 in hanging indent |

## Do / Don't

**Do**
- One message per slide. The title is the message, written as a sentence.
- Use the pattern that shows the shape of the content: parallel points become cards, sequences become steps, numbers become tiles, pairs become rows.
- Keep the numbers honest: label forecasts and targets as such, and keep the footnote that says so.
- Keep every slide's speaker notes.
- Keep every shape native and editable. No pictures of text or diagrams.

**Don't**
- No ServiceMinder logos, colors, or typefaces, and nothing that implies endorsement.
- No gradients, shadows, stock icons, illustrations, or emoji.
- No text below 14 pt in the main deck (12 pt in the appendix tables).
- No bullet walls where a pattern fits. More than six parallel points means the slide should split.
- No new content in the renderer. Patterns arrange the Markdown; they never write their own claims.

## Patterns

Fourteen patterns, chosen from the 127 in the upstream catalogue and renamed. The "upstream" column names the slide.md pattern each one adapts. Patterns describe only the content area; the frame above applies to all of them.

| Pattern | Upstream | Shape | Suited for | Reads from the slide |
|---|---|---|---|---|
| `cover` | cover-minimal-disclaimer, closing-slide | Section bar, large title, subtitle, Accent rule, then text and a disclaimer | Opening and closing slides | title, `###` subtitle, paragraphs, small |
| `section-divider` | section-divider | Section bar, a large Accent act number, the act title, one line under it, and a rail of the six acts with the current one filled | One per act, and the appendix | `# Act N · Name`, one paragraph |
| `statement` | key-message-single | The claim large in a Claim box, supporting points as cards under it | A slide whose point is one sentence | quote (the claim), bullets |
| `card-grid` | three-column-icon-card, four-card-2x2, six-card-2x3-grid | 2–8 cards in 2, 3, or 4 columns; a bold lead-in becomes the card heading | Parallel points of similar weight | bullets, optional quote, code, small |
| `step-flow` | four-step-flow, circle-node-step-flow | Numbered circles joined left to right, a card under each | An ordered sequence of 3–5 steps | bullets or a two-column table |
| `diagram` | three-stage-process-with-annotations | A native flow diagram drawn from the Mermaid block, then cards or a table | Flows and architectures | mermaid, then bullets, table, small |
| `layer-stack` | staircase-roadmap-layered, three-tier-segment-list | Numbered layers stacked bottom up, each with a one-line role | The seven factory layers | mermaid (`L1`…`L7`) |
| `staircase` | staircase-roadmap | Columns that rise left to right, each a level with labelled sections | Levels earned in order | table, bullets |
| `table` | comparison-table-with-highlight | A clean ruled table, then bullets and a footnote | Dense facts with three or more attributes | tables, bullets, small |
| `kpi-row` | three-kpi-big-number, feature-metrics-four-cells | Tiles with a big value, a label, and a note, plus any remaining points as cards | Real numbers, targets, scale facts | table (label, value, note) or bullets with bold numbers |
| `timeline` | arrow-timeline-four-phase, phase-banner-three-column | Phase columns behind chevron bands, each with labelled sections | Day parts, 30-60-90 plans | table (phase, then sections) |
| `compare` | two-col-icon-list-comparison, before-after-two-col | Two columns with colored header bands and ruled lists | Built vs designed, before vs after | a two-column table |
| `paired-rows` | problem-solution, two-step-comparison-with-recommendation | Rows of left box → arrow → right box | Risk and counter, defect and catcher | a two-column table, bullets |
| `appendix-table` | attribute-table-with-summary-row | The table pattern without the strip, allowed down to 12 pt | Reference tables in the appendix | tables, paragraphs |

### Pattern rules

- **cover.** Title 54 pt. Subtitle 26 pt Primary. Disclaimer in footnote size. The closing slide uses the same pattern, so the deck ends the way it starts.
- **section-divider.** The act number is two digits ("01"). The line under the title is at most 100 characters. The act rail shows all six acts and fills the current one in Accent. The appendix divider has no number and no rail.
- **statement.** The claim is at most two lines at claim size. Supporting cards follow the card-grid rules.
- **card-grid.** 2–3 items take one row; 4 take a 2 × 2 or 4 × 1 grid; 5–6 take three columns; 7–8 take two or four columns. All cards in a row share one height. A card heading comes only from a bold lead-in already in the Markdown (`**Intent:** …`); cards without one have no heading.
- **step-flow.** 3–5 steps. Step names come from bold lead-ins or the first table column. The circles carry only the step number.
- **diagram.** Node text and edges come from the Mermaid block; the build decides only positions. Up to four short bullets after a diagram become a row of cards.
- **kpi-row.** A value is the leading part of a cell up to a parenthesis; the parenthesis becomes the note. From bullets, each bold run that contains a digit becomes a tile ("**55+ brands**" → value "55+", label "brands"), and the rest of the bullets become cards.
- **timeline.** One column per table row. The first cell names the phase; the other cells become sections labelled with their column headers.
- **compare and paired-rows.** Header cells become the column labels. Keep a row's left side short: it is a name, not a sentence.
- **Footnotes.** `<span class="small">` lines always sit at the bottom of the content area.

## Tokens

The build reads this block. Change a value here, rebuild, and every slide follows.

```yaml
slide_spec:
  version: 1
  colors:
    primary: "0B3D5C"
    accent: "0B7A75"
    background: "FFFFFF"
    surface: "F4F6F8"
    header: "E8EEF3"
    border: "C9D3DB"
    text: "1A1A1A"
    text2: "555555"
    white: "FFFFFF"
    success: "1F7A3A"
    warning: "A15C00"
    danger: "B42318"
    unverified: "6B4FA0"
    todo: "8A4B00"
  typography:
    font: "Arial"
    mono: "Courier New"
    cover_title: 54
    divider_number: 96
    divider_title: 48
    title: 28
    claim: 24
    kpi_value: 40
    body: 18
    body_max: 20
    body_min: 14
    appendix_min: 12
    footnote: 16
    strip: 11
  layout:
    width_in: 13.333
    height_in: 7.5
    margin_in: 0.6
    content_bottom_in: 7.12
    gutter_in: 0.25
    block_gap_in: 0.2
  patterns:
    - cover
    - section-divider
    - statement
    - card-grid
    - step-flow
    - diagram
    - layer-stack
    - staircase
    - table
    - kpi-row
    - timeline
    - compare
    - paired-rows
    - appendix-table
  acts:
    - The problem
    - The idea
    - Why you can trust it
    - How the PM runs the work
    - Beyond code
    - Proof and plan
```

## Credit

The SLIDE.md format, the idea of separating the design system from layout patterns, and the pattern names marked "upstream" come from [sho-ai-magic/slide.md](https://github.com/sho-ai-magic/slide.md), MIT License, Copyright (c) 2026 sho-ai-magic. This file is an English adaptation; it copies no upstream sample content.
