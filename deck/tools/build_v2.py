"""Build deck/intent-to-ship.pptx from deck/intent-to-ship.md, driven by deck/SLIDE.md. Every element is a native shape.

Each slide names its pattern in a `<!-- pattern: name -->` comment. The pattern (patterns.py) turns the slide's
blocks into candidate layouts; this file draws the frame, picks the first layout and font step that fit, and
reports any slide that had to shrink or still overflows.

usage: v/bin/python build_v2.py [out.pptx]
"""
import sys, os, json
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import mdparse
from render_v2 import *
from patterns import PATTERNS, LEAD_PATTERNS, Cfg, Claim

REPO = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..'))
MD = f'{REPO}/deck/intent-to-ship.md'
OUT = sys.argv[1] if len(sys.argv) > 1 else f'{REPO}/deck/intent-to-ship.pptx'

TITLE_PT = TYPE['title']
GAPS = (SPEC['layout']['block_gap_in'], 0.14)
B0, BMAX = TYPE['body'], TYPE['body_max']
# font steps, largest first: body, table, footnote, table row padding level
MAIN = [Cfg(BMAX, B0, 16, 0), Cfg(BMAX - 1, B0, 16, 0), Cfg(B0, B0, 16, 0), Cfg(B0, 16, 16, 0), Cfg(17, 16, 15, 0), Cfg(16, 15, 15, 0), Cfg(16, 14, 14, 0),
        Cfg(15, 14, 14, 1), Cfg(14, 14, 14, 1), Cfg(14, 14, 14, 2)]
APPX = MAIN + [Cfg(14, 13, 13, 2), Cfg(13, 12, 12, 2), Cfg(12, 12, 12, 2)]
ACTS = SPEC['acts']
CENTERED = ('statement', 'card-grid', 'step-flow', 'kpi-row', 'paired-rows', 'compare', 'timeline', 'staircase')

report = {'patterns': {}, 'shrunk': {}, 'overflow': {}}

def page_number(s, n):
    b = s.shapes.add_textbox(Inches(SW - LM - 1.0), Inches(7.19), Inches(1.0), Inches(0.24))
    p = b.text_frame.paragraphs[0]; p.alignment = PP_ALIGN.RIGHT; b.text_frame.margin_right = 0
    runs(p, str(n), TYPE['strip'], TEXT2)

def strip(s, here):
    y, h = 0.2, 0.3
    textbox(s, LM, y, 3.2, h, [{'text': here['act'], 'size': TYPE['strip'] + 1, 'color': TEXT2, 'after': 0}], anchor=MSO_ANCHOR.MIDDLE)
    x0, x1 = 3.95, SW - LM
    n = len(here['layers']); ov = 0.1
    cw_ = (x1 - x0 + ov * (n - 1)) / n
    for k, (name, on) in enumerate(here['layers']):
        shp = MSO_SHAPE.PENTAGON if k == 0 else MSO_SHAPE.CHEVRON
        r = rect(s, x0 + k * (cw_ - ov), y, cw_, h, ACCENT if on else SURFACE, ACCENT if on else BORDER, shp, 0.75)
        r.adjustments[0] = 0.35
        shape_text(r, [name], TYPE['strip'], WHITE if on else TEXT2, all_bold=on, margin=0.02)

def chrome(s, sl):
    title_y = 0.66 if sl['here'] else 0.36
    t = s.shapes.title
    lines = n_lines(sl['title'], TITLE_PT, CW, bold=True)
    th = lines * TITLE_PT * LH / 72 + 0.05
    t.left, t.top, t.width, t.height = Inches(LM), Inches(title_y), Inches(CW), Inches(th)
    tf = t.text_frame; tf.word_wrap = True; tf.vertical_anchor = MSO_ANCHOR.TOP
    tf.margin_left = tf.margin_right = tf.margin_top = tf.margin_bottom = 0
    p = tf.paragraphs[0]; p.alignment = PP_ALIGN.LEFT; p.line_spacing = LH * 0.83
    runs(p, sl['title'], TITLE_PT, PRIMARY, bold=True)
    if sl['here']: strip(s, sl['here'])
    page_number(s, sl['n'])
    return title_y + th + (0.26 if sl['here'] else 0.22)

def total_h(blocks, cfg, gap):
    return sum(b.h(cfg, CW) for b in blocks) + gap * (len(blocks) - 1) + (0.12 if blocks and blocks[-1].pin_bottom else 0)

def fit(cands, avail, cfgs):
    """Pick (blocks, cfg, gap). Score = font step + 4 per fallback candidate; lowest wins."""
    best = None
    for ci, blocks in enumerate(cands):
        for gi, gap in enumerate(GAPS):
            for k, cfg in enumerate(cfgs):
                if cfg.pad and gi == 0: continue
                if total_h(blocks, cfg, gap) <= avail + 1e-6:
                    score = k + gi + 4 * ci
                    if best is None or score < best[0]: best = (score, blocks, cfg, gap)
                    break
    if best: return best[1:], None
    blocks, cfg, gap = cands[0], cfgs[-1], GAPS[-1]
    return (blocks, cfg, gap), round(total_h(blocks, cfg, gap) - avail, 2)

def content(prs, sl):
    s = prs.slides.add_slide(prs.slide_layouts[5])
    top = chrome(s, sl); n = sl['n']
    cands = PATTERNS[sl['pattern']](sl)
    cfgs = APPX if sl['pattern'] == 'appendix-table' else MAIN
    (blocks, cfg, gap), over = fit(cands, BOT - top, cfgs)
    if over: report['overflow'][n] = over
    if cfg is not cfgs[0] or gap != GAPS[0]:
        report['shrunk'][n] = f'body {cfg.body} table {cfg.tbl} footnote {cfg.small} gap {gap}'
    flow = [b for b in blocks if not b.pin_bottom]; pinned = [b for b in blocks if b.pin_bottom]
    y = top
    if sl['pattern'] in CENTERED:   # sparse slides: move the content toward the middle of the free space
        y += min(max(BOT - top - total_h(blocks, cfg, gap), 0) / 3, 0.7)
    for b in flow:
        b.draw(s, cfg, LM, y, CW); y += b.h(cfg, CW) + gap
    yb = BOT - sum(b.h(cfg, CW) for b in pinned) - gap * max(len(pinned) - 1, 0)
    for b in pinned:
        b.draw(s, cfg, LM, yb, CW); yb += b.h(cfg, CW) + gap
    return s

# ------------------------------------------------------------- lead patterns
def section_bar(s):
    rect(s, 0, 0, 0.28, SH, PRIMARY, None)
    rect(s, 0.28, 0, 0.07, SH, ACCENT, None)

def set_title(s, text, x, y, w, size, color=PRIMARY):
    t = s.shapes.title
    t.left, t.top, t.width, t.height = Inches(x), Inches(y), Inches(w), Inches(n_lines(text, size, w, True) * size * LH / 72 + 0.1)
    tf = t.text_frame; tf.word_wrap = True; tf.vertical_anchor = MSO_ANCHOR.TOP
    tf.margin_left = tf.margin_right = tf.margin_top = tf.margin_bottom = 0
    p = tf.paragraphs[0]; p.alignment = PP_ALIGN.LEFT; p.line_spacing = LH * 0.83
    runs(p, text, size, color, bold=True)
    return n_lines(text, size, w, True) * size * LH / 72

def cover(prs, sl):
    """cover: opening and closing slides."""
    s = prs.slides.add_slide(prs.slide_layouts[5]); section_bar(s)
    first = sl['n'] == 1
    x, w = 1.0, 10.8
    y = 1.7 if first else 2.2
    y += set_title(s, sl['title'], x, y, 11.3, TYPE['cover_title'] if first else TYPE['divider_title']) + 0.3
    if sl['subtitle']:
        h = paras_h([{'text': sl['subtitle'], 'size': 26, 'after': 0}], 26, w, 0)
        textbox(s, x, y, w, h, [{'text': sl['subtitle'], 'size': 26, 'color': PRIMARY, 'after': 0}]); y += h + 0.35
    rect(s, x, y, 1.2, 0.05, ACCENT, None); y += 0.35
    paras = [b for b in sl['blocks'] if b['kind'] == 'para']
    smalls = [b for b in sl['blocks'] if b['kind'] == 'small']
    for b in sl['blocks']:
        if b['kind'] != 'para': continue
        h = paras_h([{'text': b['text'], 'size': 20, 'after': 0}], 20, w, 0) + 0.05
        textbox(s, x, y, w, h, [{'text': b['text'], 'size': 20, 'after': 0}], 20); y += h + 0.25
    for b in smalls:
        if first:   # the disclaimer sits low on the cover, like a legal line
            h = paras_h([{'text': b['text'], 'size': 14, 'after': 0}], 14, w, 0)
            textbox(s, x, 6.55, w, h, [{'text': b['text'], 'size': 14, 'color': TEXT2, 'after': 0}], 14)
        else:
            h = paras_h([{'text': b['text'], 'size': 16, 'after': 0}], 16, w, 0)
            textbox(s, x, y, w, h, [{'text': b['text'], 'size': 16, 'color': TEXT2, 'after': 0}], 16); y += h + 0.25
    if not first: page_number(s, sl['n'])
    return s

def section_divider(prs, sl):
    s = prs.slides.add_slide(prs.slide_layouts[5]); section_bar(s)
    title = sl['title']; act = None
    if title.startswith('Act ') and ' · ' in title:
        head, name = title.split(' · ', 1); act = int(head.split()[1]); title = name
    x, w = 1.2, 10.6
    y = 1.55
    if act:
        textbox(s, x, y, 3, 1.5, [{'text': f'{act:02d}', 'size': TYPE['divider_number'], 'color': ACCENT, 'bold': True, 'after': 0}])
        y += TYPE['divider_number'] * LH / 72 + 0.1
    else:
        y = 2.9
    y += set_title(s, title, x, y, w, TYPE['divider_title']) + 0.25
    for b in sl['blocks']:
        if b['kind'] in ('para', 'small'):
            h = paras_h([{'text': b['text'], 'size': 24, 'after': 0}], 24, w, 0)
            textbox(s, x, y, w, h, [{'text': b['text'], 'size': 24, 'color': TEXT2, 'after': 0}], 24); y += h + 0.2
    if act:   # the act rail: all six acts, the current one filled
        n = len(ACTS); ry, rh = 6.3, 0.52; gap = 0.08; rw = (SW - x - LM - gap * (n - 1)) / n
        for k, name in enumerate(ACTS):
            on = k + 1 == act
            r = rect(s, x + k * (rw + gap), ry, rw, rh, ACCENT if on else SURFACE, ACCENT if on else BORDER)
            shape_text(r, [f'{k + 1} · {name}'], 12, WHITE if on else TEXT2, all_bold=on, margin=0.04)
    page_number(s, sl['n'])
    return s

LEADS = {'cover': cover, 'section-divider': section_divider}

def main():
    slides = mdparse.parse(MD)
    known = set(SPEC['patterns'])
    prs = new_prs()
    for sl in slides:
        assert sl['title'] and sl['notes'], f"slide {sl['n']}: missing title or notes"
        pat = sl['pattern']
        assert pat in known, f"slide {sl['n']}: pattern {pat!r} is not in SLIDE.md"
        report['patterns'].setdefault(pat, []).append(sl['n'])
        s = LEADS[pat](prs, sl) if pat in LEAD_PATTERNS else content(prs, sl)
        s.notes_slide.notes_text_frame.text = sl['notes']
    prs.core_properties.title = 'Intent-to-Ship'
    prs.core_properties.author = 'Intent-to-Ship proposal'
    prs.save(OUT)
    print('saved', OUT, len(slides), 'slides')
    print(json.dumps(report, indent=1))

if __name__ == '__main__':
    main()
