"""Flag text running off the slide, into the footer, or overlapping other text, in the rendered PDF."""
import pymupdf, sys
doc = pymupdf.open('pdfout/v2.pdf')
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
    for i in range(len(lines)):
        for j in range(i + 1, len(lines)):
            a, b = lines[i][0], lines[j][0]
            ix = a & b
            if not ix.is_empty and ix.height > 3 and ix.width > 3:
                print(f'{pno}: overlap "{lines[i][1][:30]}" / "{lines[j][1][:30]}"'); bad += 1
print('issues:', bad)
