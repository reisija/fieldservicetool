#!/bin/sh
# Render a deck to PDF and PNGs with LibreOffice and poppler, outside the repo.
# usage: sh deck/tools/render.sh [deck.pptx] [outdir]
#   defaults: deck/intent-to-ship.pptx, $TMPDIR/deck-render
set -e
HERE="$(cd "$(dirname "$0")" && pwd)"
PPTX="${1:-$HERE/../intent-to-ship.pptx}"
OUT="${2:-${TMPDIR:-/tmp}/deck-render}"
NAME="$(basename "$PPTX" .pptx)"
rm -rf "$OUT/png" "$OUT/pdf"; mkdir -p "$OUT/png" "$OUT/pdf"
# a private LibreOffice profile, so a running LibreOffice window does not block the headless run
PROFILE="${SOFFICE_PROFILE:-${TMPDIR:-/tmp}/deck-soffice-profile}"
# DECK_FONT_DIR: extra .ttf files (e.g. Open Sans for the Aqua deck) loaded into that profile, for when
# LibreOffice cannot see the system's user fonts (sandboxed shells)
if [ -n "$DECK_FONT_DIR" ]; then mkdir -p "$PROFILE/user/fonts"; cp "$DECK_FONT_DIR"/*.ttf "$PROFILE/user/fonts/"; fi
soffice -env:UserInstallation="file://$PROFILE" --headless --convert-to pdf --outdir "$OUT/pdf" "$PPTX" >/dev/null 2>&1
pdftoppm -r 80 -png "$OUT/pdf/$NAME.pdf" "$OUT/png/s"
echo "$(ls "$OUT/png" | wc -l | tr -d ' ') pages -> $OUT/png ($OUT/pdf/$NAME.pdf)"
