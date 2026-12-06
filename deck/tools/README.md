# Deck generator

Builds `deck/intent-to-ship.pptx` from `deck/intent-to-ship.md`, slide for slide, as native editable shapes.

```bash
python3 -m venv .venv && .venv/bin/pip install python-pptx
.venv/bin/python deck/tools/build_v2.py            # writes deck/intent-to-ship.pptx
sh deck/tools/render.sh                              # optional: PDF/PNG check via LibreOffice
```
