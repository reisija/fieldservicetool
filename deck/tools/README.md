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

## Aqua variant (`build_aqua.py`)

`deck/intent-to-ship-aqua.pptx` is a visual alternative: the same Markdown, the same 59 slides, patterns, text and notes, drawn in the look of the "Aqua Business Plan" PowerPoint template. `intent-to-ship.pptx` is unchanged.

```bash
.venv/bin/python deck/tools/build_aqua.py /tmp/intent-to-ship-aqua-clean.pptx # preview a clean build
.venv/bin/python deck/tools/build_aqua.py --template /path/to/aqua.pptx /tmp/aqua-clean.pptx
AQUA_TEMPLATE=/path/to/aqua.pptx .venv/bin/python deck/tools/build_aqua.py /tmp/aqua-clean.pptx
.venv/bin/python deck/tools/build_aqua.py --overwrite                         # replaces the edited canonical deck
```

The template is not in the repo. The build reads it from `--template`, then `AQUA_TEMPLATE`, then `~/Downloads/02-Aqua Business Plan.pptx` (file name "02-Aqua Business Plan.pptx", 16:9, 24384000 × 13716000 EMU, 70 example slides, 16 layouts). Its document properties name JafarDesigns as author and company and carry no licence text, so check the terms where you got it before sharing the template itself. The generated deck keeps the template's master, layouts and theme, and drops its example slides, charts and the stock photo. Two unused layouts ("Our Products in iPhone", "in MacBook") still hold device mockup images; no slide uses them.

The checked-in Aqua deck has additional manual, per-slide PowerPoint formatting. It is the exact visual reference; those edits are not all represented by the generator tokens. A build to the canonical output path therefore refuses to overwrite an existing deck. Use a different output path to preview a clean generated version. `--overwrite` explicitly replaces the canonical deck and discards the manual formatting.

How it maps:

| Template element | Used for |
|---|---|
| Theme colours (accent1 81D2FF … accent6 006AAC, dk2 050A19) | `aqua-spec.yaml`, which replaces the SLIDE.md tokens. Success, warning, danger and to-fill colours stay, since colour carries meaning. |
| "Default Slide" layout: centred title, subtitle, footer rule, slide number in a circle | Every content slide. The headline goes in the title, the act name in the subtitle. The footer brand "Business Plan" becomes "Intent-to-Ship", in the same two tones. |
| Footer rule | The "you are here" strip: seven pill chips on the rule, covered layers filled blue. |
| Cover gradient and open corner brackets (slides 1, 17, 70) | Cover, act dividers and closing slide, on the "Blank Slide" layout. Body text of the cover and closing sits on a white card, so the to-fill colour stays readable. The act rail becomes white pills. The "Full Picture Slide" layout is not used: it holds only a picture placeholder. |
| Business Process rings on a track (slide 7) | `step-flow`: numbered rings "01"… on one blue track, a tinted card under each. |
| Company Timeline arrow band, graded blues (slides 4, 11) | `timeline` chevrons and `staircase` bands, graded from 0096F0 to 005A93 so white text stays readable. |
| Services cards (slides 8, 25): flat tinted boxes, blue band | `card-grid`, `statement` cards, KPI tiles: no outline, a blue rule. |
| Quote slide (49) | `statement` claim: white text on a blue gradient band. |
| Problems vs Solutions badge (42) | `paired-rows`: a blue circle with an arrow between the two boxes. |
| Gantt table header (57) | Tables: blue header row with white text, light rules, every other row tinted. |

Fonts are the template's own. Headlines, cover and divider titles, act numbers and KPI values use **Open Sans Light**. Body text, cards, tables, the strip and the footer use **Open Sans**, with bold runs in Open Sans Bold. Code stays Courier New. The build also switches the template's theme fonts (Calibri) and Roboto body levels to Open Sans. Open Sans is under the SIL Open Font License 1.1, so it can be installed and used freely, but the font files are not in this repo. Google Slides has Open Sans built in. For Keynote, PowerPoint on macOS and LibreOffice, install it from [fonts.google.com/specimen/Open+Sans](https://fonts.google.com/specimen/Open+Sans) or from the static TTFs in [googlefonts/opensans](https://github.com/googlefonts/opensans/tree/main/fonts/ttf) (Light, Regular, SemiBold, Bold and italics), copied into `~/Library/Fonts`. Without them, apps substitute another face and the fit is lost.

The build measures text with the real Open Sans files (`metric_files` in `aqua-spec.yaml`, found in `~/Library/Fonts`, `/Library/Fonts`, or `DECK_FONT_DIR`) and stops if they are missing. Open Sans is about 7% wider than Arial and its lines are 1.36 em tall at single spacing, so the spec sets `exact_leading` (lines fixed at 1.2 em) and diagram boxes get text one point smaller. Open Sans has no "→" glyph, so arrows fall back to a system font. If LibreOffice cannot see the installed fonts (it happens in sandboxed shells), pass the folder to the renderer: `DECK_FONT_DIR=/path/to/opensans sh deck/tools/render.sh deck/intent-to-ship-aqua.pptx /tmp/aqua`, then check with `pdffonts` that the PDF uses OpenSans-*.

The layout grid is the same 13.333 × 7.5 in grid as `build_v2.py`, drawn at scale 2 (`layout.scale` in `aqua-spec.yaml`; `render_v2.py` multiplies lengths and point sizes on the way out). The content area ends higher, above the footer, so on a very full slide (15, 27, 30 today) the build tightens the title spacing before it shrinks body text, and reports it as `compact_frame`.
