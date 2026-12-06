"""Build deck/intent-to-ship.pptx from deck/intent-to-ship.md (v2). Every element is a native shape or text box.

usage: v/bin/python build_v2.py [out.pptx]
"""
import sys, os, json
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import mdparse
from render_v2 import *
from slides_v2 import DIAGRAMS

REPO = '/Users/martalorenc/Downloads/serviceminder-pm-poc'
MD = f'{REPO}/deck/intent-to-ship.md'
OUT = sys.argv[1] if len(sys.argv) > 1 else f'{REPO}/deck/intent-to-ship.pptx'

TITLE_PT = 28
GAP = 0.2
# body, table, small -- tried in order until the slide fits
CONFIGS = [(18, 18, 16, 0), (18, 16, 16, 0), (18, 15, 16, 0), (18, 14, 16, 0), (18, 14, 14, 0), (17, 14, 14, 0), (16, 14, 14, 0), (16, 14, 14, 1), (16, 14, 14, 2)]
PADS = [{'y': 0.035, 'extra': 0.04, 'x': 0.09}, {'y': 0.022, 'extra': 0.02, 'x': 0.08}, {'y': 0.012, 'extra': 0.01, 'x': 0.06}]
# per-slide layout hints: 'side': [(i, j, frac)] puts blocks i and j side by side
HINTS = {}

report = {'shrunk': {}, 'overflow': {}, 'twocol': []}

def strip(s, here):
    y, h = 0.2, 0.3
    textbox(s, LM, y, 3.2, h, [{'text': here['act'], 'size': 12, 'color': TEXT2, 'after': 0}], anchor=MSO_ANCHOR.MIDDLE)
    x0, x1 = 3.95, SW - LM
    n = len(here['layers']); ov = 0.1
    cw_ = (x1 - x0 + ov * (n - 1)) / n
    for k, (name, on) in enumerate(here['layers']):
        shp = MSO_SHAPE.PENTAGON if k == 0 else MSO_SHAPE.CHEVRON
        r = rect(s, x0 + k * (cw_ - ov), y, cw_, h, ACCENT if on else SURFACE, ACCENT if on else BORDER, shp, 0.75)
        r.adjustments[0] = 0.35
        shape_text(r, [name], 11, WHITE if on else TEXT2, all_bold=on, margin=0.02)

def chrome(s, sl, title_y):
    t = s.shapes.title
    lines = n_lines(sl['title'], TITLE_PT, CW, bold=True)
    th = lines * TITLE_PT * LH / 72 + 0.05
    t.left, t.top, t.width, t.height = Inches(LM), Inches(title_y), Inches(CW), Inches(th)
    tf = t.text_frame; tf.word_wrap = True; tf.vertical_anchor = MSO_ANCHOR.TOP
    tf.margin_left = tf.margin_right = tf.margin_top = tf.margin_bottom = 0
    p = tf.paragraphs[0]; p.alignment = PP_ALIGN.LEFT; p.line_spacing = LH * 0.83
    runs(p, sl['title'], TITLE_PT, PRIMARY, bold=True)
    if sl['here']: strip(s, sl['here'])
    b = s.shapes.add_textbox(Inches(SW - LM - 1.0), Inches(7.19), Inches(1.0), Inches(0.24))
    _p = b.text_frame.paragraphs[0]; _p.alignment = PP_ALIGN.RIGHT
    b.text_frame.margin_right = 0
    runs(_p, str(sl['n']), 11, TEXT2)
    return title_y + th + (0.22 if sl['here'] else 0.16)

# ------------------------------------------------------------- block measuring and drawing
def bullet_paras(items, size):
    return [{'text': it, 'bullet': True, 'size': size, 'after': 10} for it in items]

def block_h(b, cfg, w, n):
    body, tsz, ssz, pad = cfg
    PAD.update(PADS[pad])
    k = b['kind']
    if k == 'bullets':
        items = b['items']
        if len(items) > 5:
            half = (len(items) + 1) // 2; cw2 = (w - 0.4) / 2
            return max(paras_h(bullet_paras(items[:half], body), body, cw2, 10),
                       paras_h(bullet_paras(items[half:], body), body, cw2, 10))
        return paras_h(bullet_paras(items, body), body, w, 10)
    if k == 'para': return paras_h([{'text': b['text'], 'size': body}], body, w)
    if k == 'small': return paras_h([{'text': b['text'], 'size': ssz, 'after': 0}], ssz, w)
    if k == 'quote': return n_lines(b['text'], body, w - 0.4) * body * LH / 72 + 0.24
    if k == 'code': return len(b['lines']) * 14 * 1.25 / 72 + 0.3
    if k == 'table': return sum(table_layout(b['rows'], w, tsz)[1])
    if k == 'mermaid': return DIAGRAMS[n][0]
    raise ValueError(k)

def draw_block(s, b, cfg, x, y, w, n):
    body, tsz, ssz, pad = cfg
    PAD.update(PADS[pad])
    k = b['kind']; h = block_h(b, cfg, w, n)
    if k == 'bullets':
        items = b['items']
        if len(items) > 5:
            half = (len(items) + 1) // 2; cw2 = (w - 0.4) / 2
            textbox(s, x, y, cw2, h, bullet_paras(items[:half], body), body)
            textbox(s, x + cw2 + 0.4, y, cw2, h, bullet_paras(items[half:], body), body)
            report['twocol'].append(n)
        else:
            textbox(s, x, y, w, h, bullet_paras(items, body), body)
    elif k == 'para':
        textbox(s, x, y, w, h, [{'text': b['text'], 'size': body}], body)
    elif k == 'small':
        textbox(s, x, y, w, h, [{'text': b['text'], 'size': ssz, 'color': TEXT2, 'after': 0}], ssz)
    elif k == 'quote':
        rect(s, x, y, 0.08, h, ACCENT, None)
        bg = rect(s, x + 0.08, y, w - 0.08, h, SURFACE, None)
        textbox(s, x + 0.3, y, w - 0.4, h, [{'text': b['text'], 'size': body, 'color': PRIMARY, 'bold': True, 'after': 0}],
                body, anchor=MSO_ANCHOR.MIDDLE)
    elif k == 'code':
        r = rect(s, x, y, w, h, SURFACE, BORDER, MSO_SHAPE.ROUNDED_RECTANGLE)
        r.adjustments[0] = 0.05
        tf = r.text_frame; tf.word_wrap = True; tf.vertical_anchor = MSO_ANCHOR.MIDDLE
        tf.margin_left = tf.margin_right = Inches(0.25)
        for i, l in enumerate(b['lines']):
            p = tf.paragraphs[0] if i == 0 else tf.add_paragraph(); p.alignment = PP_ALIGN.LEFT
            key, sep, val = l.partition(':')
            r1 = p.add_run(); r1.text = key + sep; r1.font.name = MONO; r1.font.size = Pt(14); r1.font.color.rgb = rgb(ACCENT); r1.font.bold = True
            r2 = p.add_run(); r2.text = val; r2.font.name = MONO; r2.font.size = Pt(14); r2.font.color.rgb = rgb(TEXT)
    elif k == 'table':
        table(s, x, y, w, b['rows'], tsz)
    elif k == 'mermaid':
        g = mdparse.mermaid(b['src'])
        DIAGRAMS[n][1](s, g, x, y, w)
    return h

def content_h(blocks, cfg, n, gap):
    return sum(block_h(b, cfg, CW, n) for b in blocks) + gap * (len(blocks) - 1)

def regular(prs, sl):
    s = prs.slides.add_slide(prs.slide_layouts[5])
    top = chrome(s, sl, 0.66 if sl['here'] else 0.36)
    n = sl['n']; avail = BOT - top
    chosen = None
    for gap in (GAP, 0.14):
        for cfg in CONFIGS:
            if cfg[3] and gap == GAP: continue
            if content_h(sl['blocks'], cfg, n, gap) <= avail + 1e-6:
                chosen = (cfg, gap); break
        if chosen: break
    if not chosen:
        chosen = (CONFIGS[-1], 0.14)
        report['overflow'][n] = round(content_h(sl['blocks'], chosen[0], n, 0.14) - avail, 2)
    cfg, gap = chosen
    if cfg[0] < 18 or cfg[2] < 16 or gap != GAP: report['shrunk'][n] = {'body': cfg[0], 'table': cfg[1], 'small': cfg[2], 'gap': gap, 'row_padding': ['normal', 'reduced', 'compact'][cfg[3]]}
    y = top
    for b in sl['blocks']:
        y += draw_block(s, b, cfg, LM, y, CW, n) + gap
    return s

def lead(prs, sl):
    s = prs.slides.add_slide(prs.slide_layouts[5])
    n = sl['n']
    def title_at(y, size, w=11.3):
        t = s.shapes.title
        t.left, t.top, t.width, t.height = Inches(1.0), Inches(y), Inches(w), Inches(size * LH / 72 + 0.1)
        tf = t.text_frame; tf.word_wrap = True; tf.vertical_anchor = MSO_ANCHOR.TOP
        tf.margin_left = tf.margin_right = tf.margin_top = tf.margin_bottom = 0
        p = tf.paragraphs[0]; p.alignment = PP_ALIGN.LEFT
        runs(p, sl['title'], size, PRIMARY, bold=True)
    rect(s, 0, 0, 0.28, SH, PRIMARY, None)
    rect(s, 0.28, 0, 0.07, SH, ACCENT, None)
    if n == 1:
        y = 1.7
        title_at(y, 54)
        y += 1.25
        textbox(s, 1.0, y, 10.8, 1.0, [{'text': sl['subtitle'], 'size': 26, 'color': PRIMARY, 'after': 0}])
        y += n_lines(sl['subtitle'], 26, 10.8) * 26 * LH / 72 + 0.45
        rect(s, 1.0, y, 1.2, 0.05, ACCENT, None)
        y += 0.3
        for b in sl['blocks']:
            sz, col = (20, TEXT) if b['kind'] == 'para' else (14, TEXT2)
            h = paras_h([{'text': b['text'], 'size': sz}], sz, 10.8)
            textbox(s, 1.0, y, 10.8, h, [{'text': b['text'], 'size': sz, 'color': col}], sz)
            y += h + 0.25
    else:
        if not sl['blocks']:   # section divider
            title_at(3.0, 54)
        else:
            y = 1.9
            title_at(y, 48)
            y += 1.35
            for b in sl['blocks']:
                sz, col = (20, TEXT) if b['kind'] == 'para' else (16, TEXT2)
                h = paras_h([{'text': b['text'], 'size': sz}], sz, 11.0)
                textbox(s, 1.0, y, 11.0, h, [{'text': b['text'], 'size': sz, 'color': col}], sz)
                y += h + 0.3
        b = s.shapes.add_textbox(Inches(SW - LM - 1.0), Inches(7.19), Inches(1.0), Inches(0.24))
        _p = b.text_frame.paragraphs[0]; _p.alignment = PP_ALIGN.RIGHT; b.text_frame.margin_right = 0
        runs(_p, str(n), 11, TEXT2)
    return s

def main():
    slides = mdparse.parse(MD)
    prs = new_prs()
    for sl in slides:
        assert sl['title'] and sl['notes'], sl['n']
        s = lead(prs, sl) if sl['lead'] else regular(prs, sl)
        s.notes_slide.notes_text_frame.text = sl['notes']
    prs.core_properties.title = 'Intent-to-Ship'
    prs.core_properties.author = 'Intent-to-Ship proposal'
    prs.save(OUT)
    print('saved', OUT, len(slides), 'slides')
    print(json.dumps(report, indent=1))

if __name__ == '__main__':
    main()
