# Deck generator

Builds `deck/intent-to-ship.pptx` from `deck/intent-to-ship.md`, slide for slide, as native editable shapes (no pictures). The look comes from [deck/SLIDE.md](../SLIDE.md).

```bash
python3 -m venv .venv && .venv/bin/pip install python-pptx pyyaml pillow pymupdf
.venv/bin/python deck/tools/build_v2.py                       # writes deck/intent-to-ship.pptx, prints a fit report
sh deck/tools/render.sh deck/intent-to-ship.pptx /tmp/deck    # PDF + PNGs via LibreOffice and poppler, outside the repo
.venv/bin/python deck/tools/contact.py /tmp/deck/png          # contact sheets (sheet-NN.png) in /tmp/deck
.venv/bin/python deck/tools/check_pdf.py /tmp/deck/pdf/intent-to-ship.pdf   # off-slide, spill, overlap, tiny text
```

Keep rendered PNGs and PDFs out of the repo.

## How SLIDE.md and the patterns drive the build

| Piece | Role |
|---|---|
| `deck/intent-to-ship.md` | The content and speaker notes (Marp). Each slide names its layout in a comment: `<!-- pattern: card-grid -->`. |
| `deck/SLIDE.md` | The design spec: colors, type, layout, frame, components, Do / Don't, and the 14 patterns. Its `slide_spec` YAML block holds the tokens and the list of allowed pattern names. |
| `render_v2.py` | Loads the tokens from SLIDE.md. Native-shape primitives (text boxes, cards, connectors, tables) and text measuring with real Arial metrics when the font files are present. |
| `patterns.py` | One function per pattern. It turns a parsed slide into candidate layouts made of measurable blocks (cards, steps, KPI tiles, paired rows, phases, staircase, compare columns, tables, diagrams, claims, footnotes). Patterns arrange the Markdown's text and never add claims. |
| `slides_v2.py` | Positions for each Mermaid diagram, keyed by the diagram's node ids, so inserting slides never breaks the mapping. |
| `mdparse.py` | Splits the Markdown into slides and blocks, and reads the pattern comment and the "you are here" strip. |
| `build_v2.py` | Draws the frame (title, strip, page number), then tries each candidate layout at each font step (body 20 down to 14; appendix to 12) and keeps the best fit. It fails on an unknown pattern or a slide without notes, and reports slides that shrank or overflow. |

To change the look, edit SLIDE.md and rebuild. To change a slide's layout, change its pattern comment. To add a pattern, add it to SLIDE.md (catalogue and `patterns` list) and to `PATTERNS` in `patterns.py`.

## Credit

The SLIDE.md format (a design system kept apart from layout patterns) and the upstream pattern names listed in SLIDE.md come from [sho-ai-magic/slide.md](https://github.com/sho-ai-magic/slide.md), MIT License, Copyright (c) 2026 sho-ai-magic. Upstream hands its spec to an AI design tool; here a deterministic generator renders it instead. Only the format and the pattern ideas were adapted, in English. No upstream text, fonts, or sample content are included.
