"""Flag text running off the slide, into the footer, out of its card or box, overlapping other text, or below 10.5 pt, in a rendered PDF.

usage: check_pdf.py <deck.pdf>   (render.sh prints the PDF path)
"""
import pymupdf, sys
doc = pymupdf.open(sys.argv[1])
bad = 0
for pno, page in enumerate(doc, 1):
    W, H = page.rect.width, page.rect.height
    lines = []
    for b in page.get_text('dict')['blocks']:
        for l in b.get('lines', []):
            txt = ''.join(s['text'] for s in l['spans']).strip()
            if txt: lines.append((pymupdf.Rect(l['bbox']), txt, max(s['size'] for s in l['spans'])))
    for r, t, sz in lines:
        if t == str(pno): continue
        if r.y1 > H - 0.33 * 72 or r.x1 > W - 0.3 * 72 or r.x0 < 0:
            print(f'{pno}: off/footer y1={r.y1/72:.2f}in x1={r.x1/72:.2f}: {t[:50]}'); bad += 1
        if sz < 10.5: print(f'{pno}: small {sz:.1f}pt: {t[:40]}')
    # spill: a line that starts inside a box must also end inside it
    boxes = [d['rect'] for d in page.get_drawings() if d['rect'].width > 36 and d['rect'].height > 18]
    for r, t, sz in lines:
        home = [b for b in boxes if b.contains(pymupdf.Point(r.x0 + 1, r.y0 + 1))]
        if home:
            b = min(home, key=lambda q: q.width * q.height)
            if r.y1 > b.y1 + 2 or r.x1 > b.x1 + 2:
                print(f'{pno}: spills out of its box: {t[:50]}'); bad += 1
    for i in range(len(lines)):
        for j in range(i + 1, len(lines)):
            a, b = lines[i][0], lines[j][0]
            ix = a & b
            # tall faces (Open Sans) set at exact 1.2 em leading have line boxes that touch by ~0.16 em; ignore that
            tol = max(3, 0.25 * min(lines[i][2], lines[j][2]))
            if not ix.is_empty and ix.height > tol and ix.width > 3:
                print(f'{pno}: overlap "{lines[i][1][:30]}" / "{lines[j][1][:30]}"'); bad += 1
print('issues:', bad)
