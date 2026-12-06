#!/bin/sh
# render v2.pptx -> png/s-NN.png
cd "$(dirname "$0")"
rm -rf png pdfout; mkdir -p png pdfout
soffice --headless --convert-to pdf --outdir pdfout v2.pptx >/dev/null 2>&1
pdftoppm -r 80 -png pdfout/v2.pdf png/s
ls png | wc -l
