"""Build deck/intent-to-ship-aqua.pptx: the same 59 slides as deck/intent-to-ship.md, in the look of the Aqua
Business Plan template. A visual alternative to deck/intent-to-ship.pptx (build_v2.py), which stays as it is.

The template is not in the repo. Pass its path, or set AQUA_TEMPLATE; the default is ~/Downloads/02-Aqua Business Plan.pptx.

usage: v/bin/python build_aqua.py [--template path.pptx] [out.pptx]
       v/bin/python build_aqua.py --overwrite

How it works
- Fonts are the template's own: Open Sans Light for headlines and large numbers, Open Sans for everything else
  (bold runs: Open Sans Bold), Courier New for code. Text is measured with the Open Sans files, which must be installed.
- Tokens come from aqua-spec.yaml (theme colours of the template) instead of SLIDE.md; render_v2 reads it through
  DECK_SPEC and draws the usual 13.333 x 7.5 in grid at scale 2, the template's EMU size.
- The template is opened as is. Its 70 example slides are removed (relationship and part), its master, layouts and
  theme are kept, and its branding text ("Business Plan" footer, author, company) is replaced or cleared.
- Content slides use the "Default Slide" layout: headline in the title placeholder, the act name in the subtitle
  placeholder, the template footer (rule, slide number in a circle). The "you are here" strip sits on the footer rule.
- Cover, act dividers and the closing slide use "Blank Slide" with the template's cover gradient and corner brackets.
- patterns.py lays out every slide as before; this file restyles its blocks (cards, step rings, graded bands, tiles,
  claim band, tables) in the template's visual language. Text is never changed, only boxes and sizes.
"""
import sys, os, copy, re, json
HERE = os.path.dirname(os.path.abspath(__file__))
os.environ['DECK_SPEC'] = os.path.join(HERE, 'aqua-spec.yaml')
sys.path.insert(0, HERE)

args = sys.argv[1:]
TEMPLATE = os.environ.get('AQUA_TEMPLATE', os.path.expanduser('~/Downloads/02-Aqua Business Plan.pptx'))
if '--template' in args:
    k = args.index('--template'); TEMPLATE = args[k + 1]; del args[k:k + 2]
OVERWRITE = '--overwrite' in args
if OVERWRITE: args.remove('--overwrite')
REPO = os.path.abspath(os.path.join(HERE, '..', '..'))
MD = f'{REPO}/deck/intent-to-ship.md'
DEFAULT_OUT = f'{REPO}/deck/intent-to-ship-aqua.pptx'
OUT = args[0] if args else DEFAULT_OUT
if os.path.realpath(OUT) == os.path.realpath(DEFAULT_OUT) and os.path.exists(OUT) and not OVERWRITE:
    raise SystemExit('Refusing to overwrite the manually formatted Aqua deck. Use --overwrite only for a clean rebuild.')
sys.argv = sys.argv[:1]          # build_v2 reads sys.argv at import

from pptx import Presentation
from pptx.oxml.ns import qn
from lxml import etree
import mdparse
import render_v2 as rv
from render_v2 import *
import patterns as P
from patterns import CP, RULE, SLACK, lh, _card_text_h
import build_v2 as B

assert rv.SCALE == 2, 'aqua-spec.yaml must set layout.scale: 2'
assert rv.METRICS and 'light' in rv._PIL, ('Open Sans metrics not found: install OpenSans-Regular/Bold/Light.ttf '
                                           '(fonts.google.com/specimen/Open+Sans) or set DECK_FONT_DIR')
LIGHT = TYPE['light']
AQ = SPEC['aqua']
INK = AQ['ink']; RAMP = AQ['ramp']
ACTS = SPEC['acts']
report = {'patterns': {}, 'shrunk': {}, 'overflow': {}}

def mix(a, b, t):
    a, b = [int(a[i:i + 2], 16) for i in (0, 2, 4)], [int(b[i:i + 2], 16) for i in (0, 2, 4)]
    return ''.join(f'{round(x + (y - x) * t):02X}' for x, y in zip(a, b))

def bands(n):
    """Graded blues for n bands, light to dark, all dark enough for white bold text."""
    return [mix(AQ['band_from'], AQ['band_to'], k / max(n - 1, 1)) for k in range(n)]

# ------------------------------------------------------------- template
A = 'http://schemas.openxmlformats.org/drawingml/2006/main'

def open_template(path):
    prs = Presentation(path)
    lst = prs.slides._sldIdLst
    for sid in list(lst):                       # drop each example slide: its relationship, then its id
        prs.part.drop_rel(sid.rId); lst.remove(sid)
    for lay in list(prs.slide_layouts) + [prs.slide_masters[0]]:
        for el in lay.element.iter():
            # the template's own Open Sans Light stays; its Roboto body levels become Open Sans; no letter spacing
            if el.tag in (qn('a:latin'), qn('a:ea'), qn('a:cs')) and el.get('typeface') == 'Roboto':
                el.set('typeface', FONT); el.attrib.pop('panose', None)
            if el.tag in (qn('a:defRPr'), qn('a:rPr')) and el.get('spc') == '100': el.set('spc', '0')
        for t in lay.element.iter(qn('a:t')):  # the footer brand "Business Plan" becomes the deck name, same two tones
            if t.text == 'Business ': t.text = 'Intent-to-'
            elif t.text == 'Plan': t.text = 'Ship'
    for part in prs.part.package.iter_parts():  # extended properties still list the 70 example titles and the vendor
        if str(part.partname).startswith('/ppt/theme/'):
            b = part.blob.replace(b'name="02-Business Plan"', b'name="Aqua"')   # colour scheme name
            # theme fonts (Calibri Light / Calibri) become the template's actual faces
            b = re.sub(rb'<a:latin typeface="Calibri Light"[^>]*/>', b'<a:latin typeface="Open Sans Light"/>', b)
            b = re.sub(rb'<a:latin typeface="Calibri"[^>]*/>', b'<a:latin typeface="Open Sans"/>', b)
            part._blob = b
        if str(part.partname) == '/docProps/app.xml':
            part._blob = (b'<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<Properties xmlns="http://schemas.'
                          b'openxmlformats.org/officeDocument/2006/extended-properties"><Application>python-pptx'
                          b'</Application><PresentationFormat>Custom</PresentationFormat></Properties>')
    cp = prs.core_properties
    cp.title = 'Intent-to-Ship (Aqua)'; cp.author = 'Intent-to-Ship proposal'; cp.last_modified_by = 'build_aqua.py'
    cp.revision = 1
    return prs

def layout(prs, name):
    for l in prs.slide_layouts:
        if l.name == name: return l
    raise KeyError(name)

# ------------------------------------------------------------- shared decoration
def gradient(shape, stops, ang=2700000):
    """Linear gradient fill from (pos 0..1, theme accent name or hex) stops, like the template's cover."""
    spPr = shape._element.spPr
    for tag in ('a:solidFill', 'a:noFill', 'a:gradFill'):
        for e in spPr.findall(qn(tag)): spPr.remove(e)
    g = etree.Element(qn('a:gradFill')); g.set('rotWithShape', '1')
    gl = etree.SubElement(g, qn('a:gsLst'))
    for pos, col in stops:
        gs = etree.SubElement(gl, qn('a:gs')); gs.set('pos', str(int(pos * 100000)))
        if col.startswith('accent'): c = etree.SubElement(gs, qn('a:schemeClr'))
        else: c = etree.SubElement(gs, qn('a:srgbClr'))
        c.set('val', col)
    lin = etree.SubElement(g, qn('a:lin')); lin.set('ang', str(ang)); lin.set('scaled', '1')
    geom = spPr.find(qn('a:prstGeom'))
    geom.addnext(g)

COVER_STOPS = [(0, 'accent2'), (0.4, 'accent4'), (1, 'accent6')]

def backdrop(s):
    r = rect(s, 0, 0, SW, SH, WHITE, None)
    gradient(r, COVER_STOPS)
    return r

def bracket(s, x0, y0, x1, y1, arm=1.6, leg=0.7, color=WHITE, w=1.25):
    """The template's frame: an open corner at top left and one at bottom right."""
    seg(s, x0, y0, x0 + arm, y0, arrow=False, color=color, w=w); seg(s, x0, y0, x0, y0 + leg, arrow=False, color=color, w=w)
    seg(s, x1 - arm, y1, x1, y1, arrow=False, color=color, w=w); seg(s, x1, y1 - leg, x1, y1, arrow=False, color=color, w=w)

def page_badge(s, n, fill=WHITE, color=ACCENT):
    """The template's slide number circle, for slides on the blank layout."""
    c = rect(s, 12.085, 6.84, 0.372, 0.372, fill, None, MSO_SHAPE.OVAL)
    shape_text(c, [str(n)], 11, color, all_bold=True, margin=0)

# ------------------------------------------------------------- restyled blocks
def card(s, x, y, w, h, head, body, size, rule=ACCENT):
    """Template cards are flat tints with no outline; a blue band on top."""
    rect(s, x, y, w, h, SURFACE, None)
    if rule: rect(s, x, y, w, RULE, rule, None)
    paras = []
    if head: paras.append({'text': head, 'size': size + 1, 'bold': True, 'color': PRIMARY, 'after': 4 if body else 0})
    if body: paras.append({'text': body, 'size': size, 'after': 0})
    textbox(s, x + CP, y + CP + RULE * 0.5, w - 2 * CP, h - 2 * CP, paras, size)
P._card = card

def steps_draw(self, s, cfg, x, y, w):
    """Business Process (template slide 7): numbered rings on one blue track, a card under each."""
    cw_ = self._cw(w); ch = self._card_h(cfg, w); n = len(self.items); D = self.D
    rect(s, x, y + D / 2 - 0.035, w, 0.07, RAMP[2], None)
    for k, (hd, bd) in enumerate(self.items):
        cx = x + k * (cw_ + GUT)
        c = rect(s, cx + cw_ / 2 - D / 2, y, D, D, WHITE, ACCENT, MSO_SHAPE.OVAL, 3)
        shape_text(c, [f'{k + 1:02d}'], 15, ACCENT, all_bold=True, margin=0)
        card(s, cx, y + D + 0.14, cw_, ch, hd, bd, self.size(cfg), rule=None)
P.Steps.draw = steps_draw

def kpis_draw(self, s, cfg, x, y, w):
    ls = max(cfg.small - 1, 13)
    for row, (tw, vs, th) in zip(self._rows(), self._row_hs(cfg, w)):
        for k, (lab, val, note) in enumerate(row):
            tx = x + k * (tw + GUT)
            rect(s, tx, y, tw, th, SURFACE, None)
            rect(s, tx, y, RULE, th, ACCENT, None)
            paras = [{'text': lab, 'size': ls, 'color': TEXT2, 'bold': True, 'after': 4},
                     {'text': plain(val), 'size': vs, 'color': ACCENT, 'font': LIGHT, 'after': 4 if note else 0}]
            if note: paras.append({'text': note, 'size': ls, 'color': TEXT2, 'after': 0})
            textbox(s, tx + 0.22, y + 0.16, tw - 0.36, th - 0.3, paras, ls)
        y += th + GUT
P.Kpis.draw = kpis_draw

def claim_draw(self, s, cfg, x, y, w):
    """The claim on a blue gradient band, white text (the template's quote slide)."""
    h = self.h(cfg, w); sz = self.size(cfg)
    r = rect(s, x, y, w, h, ACCENT, None)
    gradient(r, [(0, 'accent4'), (1, 'accent6')], ang=0)
    textbox(s, x + 0.3, y, w - 0.45, h, [{'text': t, 'size': sz, 'color': WHITE, 'bold': True, 'after': 0}
                                         for t in self.text.split('\n')], sz, anchor=MSO_ANCHOR.MIDDLE)
P.Claim.draw = claim_draw

def pairs_draw(self, s, cfg, x, y, w):
    """Problems vs Solutions: tinted name box, a blue badge with an arrow, the answer in an outlined box."""
    lw, rw = self._w(w); sz = cfg.tbl; ls = max(cfg.small - 1, 13)
    if self.header:
        label(s, x, y, lw, self.header[0], ls, ACCENT, 'l', bold=True, italic=False)
        label(s, x + lw + 0.55, y, rw, self.header[1], ls, ACCENT, 'l', bold=True, italic=False)
        y += self._lab_h(cfg)
    for l, r in self.rows:
        rh = self._rh(cfg, w, l, r)
        b = rect(s, x, y, lw, rh, HDR, None)
        shape_text(b, [l], sz, PRIMARY, all_bold=True, align='l', margin=0.15)
        d = min(0.36, rh - 0.06)
        o = rect(s, x + lw + 0.275 - d / 2, y + rh / 2 - d / 2, d, d, ACCENT, None, MSO_SHAPE.OVAL)
        seg(s, x + lw + 0.275 - d * 0.25, y + rh / 2, x + lw + 0.275 + d * 0.28, y + rh / 2, arrow=True, color=WHITE, w=1.5)
        c = rect(s, x + lw + 0.55, y, rw, rh, WHITE, BORDER)
        shape_text(c, [r], sz, TEXT, bold_first=False, align='l', margin=0.15)
        y += rh + 0.1
P.Pairs.draw = pairs_draw

def phases_draw(self, s, cfg, x, y, w):
    """Company Timeline: one arrow band in graded blues, tinted columns under it."""
    cw_ = self._cw(w); bh = self._body_h(cfg, w); sz = max(cfg.body - 1, 13); ls = max(cfg.small - 2, 13)
    cols = bands(len(self.rows))
    for i, r in enumerate(self.rows):
        cx = x + i * (cw_ + 0.12)
        shp = MSO_SHAPE.PENTAGON if i == 0 else MSO_SHAPE.CHEVRON
        band = rect(s, cx, y, cw_ + (0.12 if i < len(self.rows) - 1 else 0), self.BAND, cols[i], None, shp)
        band.adjustments[0] = 0.22
        shape_text(band, [r[0]], min(cfg.body, 17), WHITE, all_bold=True, margin=0.3)
        by = y + self.BAND + 0.08
        rect(s, cx, by, cw_, bh, SURFACE, None)
        paras = []
        for k, cell in enumerate(r[1:], 1):
            if not cell: continue
            paras.append({'text': self.header[k], 'size': ls, 'color': ACCENT, 'bold': True, 'after': 2})
            paras.append({'text': cell, 'size': sz, 'after': 10})
        textbox(s, cx + CP, by + CP, cw_ - 2 * CP, bh - 2 * CP, paras, sz)
P.Phases.draw = phases_draw

def stairs_draw(self, s, cfg, x, y, w):
    n = len(self.rows); cw_ = self._cw(w); bot = y + self.h(cfg, w)
    sz = max(cfg.body - 1, 13); ls = max(cfg.small - 2, 13); cols = bands(n)
    for i, r in enumerate(self.rows):
        cx = x + i * (cw_ + 0.12); top = y + self.RISE * (n - 1 - i)
        band = rect(s, cx, top, cw_, self.BAND, cols[i], None)
        shape_text(band, [r[0]], min(cfg.body, 17), WHITE, all_bold=True, align='l', margin=0.16)
        rect(s, cx, top + self.BAND, cw_, bot - top - self.BAND, SURFACE, None)
        paras = []
        for k, cell in enumerate(r[1:], 1):
            paras.append({'text': self.header[k], 'size': ls, 'color': ACCENT, 'bold': True, 'after': 2})
            paras.append({'text': cell, 'size': sz, 'after': 10})
        textbox(s, cx + CP, top + self.BAND + CP, cw_ - 2 * CP, bot - top - self.BAND - 2 * CP, paras, sz)
P.Stairs.draw = stairs_draw

_table = rv.table
def aqua_table(s, x, y, w, rows, size=14, widths=None, first_col_bold=False):
    """Template tables (Gantt): a blue header row with white text, light blue rules, tinted every other row."""
    h = _table(s, x, y, w, rows, size, widths, first_col_bold)
    t = s.shapes[-1].table
    for ri in range(len(rows)):
        for ci in range(len(rows[0])):
            c = t.cell(ri, ci)
            if ri == 0:
                c.fill.solid(); c.fill.fore_color.rgb = rgb(ACCENT)
                for p in c.text_frame.paragraphs:
                    for r_ in p.runs: r_.font.color.rgb = rgb(WHITE)
            elif ri % 2 == 0:
                c.fill.solid(); c.fill.fore_color.rgb = rgb(SURFACE)
    return h
P.table = aqua_table

import slides_v2
_node = rv.node
def aqua_node(s, x, y, w, h, label, kind='box', size=14):
    """Diagram boxes keep their positions; Open Sans is about 7% wider than Arial, so node text is one point smaller."""
    return _node(s, x, y, w, h, label, kind, size - 1)
slides_v2.node = aqua_node

# ------------------------------------------------------------- frame
TITLE_PT, SUB_PT = TYPE['title'], TYPE['subtitle']

def strip(s, here):
    """You are here: seven pills sitting on the template's footer rule. Covered layers are filled blue."""
    x0, x1, h = 2.33, 11.83, 0.25
    y = 7.025 - h / 2; n = len(here['layers']); gap = 0.09
    pw = (x1 - x0 - gap * (n - 1)) / n
    for k, (name, on) in enumerate(here['layers']):
        r = rect(s, x0 + k * (pw + gap), y, pw, h, ACCENT if on else WHITE, ACCENT if on else BORDER, MSO_SHAPE.ROUNDED_RECTANGLE, 0.75)
        r.adjustments[0] = 0.5
        shape_text(r, [name], TYPE['strip'], WHITE if on else TEXT2, all_bold=on, margin=0.02)

# Frame variants, tried in order until the content fits: (title size, title top, gap above the content)
FRAMES = [(TITLE_PT, 0.32, 0.24), (TITLE_PT, 0.24, 0.12), (TITLE_PT - 2, 0.22, 0.1)]

def frame_top(sl, fr):
    size, ty, gap = fr
    return ty + n_lines(sl['title'], size, CW, face='light') * size * LH / 72 + 0.05 + 0.06 + 0.26 + gap

def frame(s, sl, kicker, fr):
    size, ty, gap = fr
    t = s.shapes.title
    lines = n_lines(sl['title'], size, CW, face='light')
    th = lines * size * LH / 72 + 0.05
    t.left, t.top, t.width, t.height = Inches(LM), Inches(ty), Inches(CW), Inches(th)
    tf = t.text_frame; tf.word_wrap = True; tf.vertical_anchor = MSO_ANCHOR.TOP
    tf.margin_left = tf.margin_right = tf.margin_top = tf.margin_bottom = 0
    p = tf.paragraphs[0]; p.alignment = PP_ALIGN.CENTER; leading(p, size)
    runs(p, sl['title'], size, INK, font=LIGHT)
    sub = [ph for ph in s.placeholders if ph.placeholder_format.idx == 10][0]
    sy = ty + th + 0.06
    sub.left, sub.top, sub.width, sub.height = Inches(LM), Inches(sy), Inches(CW), Inches(0.26)
    stf = sub.text_frame; stf.word_wrap = True
    sp = stf.paragraphs[0]; sp.alignment = PP_ALIGN.CENTER
    runs(sp, kicker, SUB_PT, ACCENT, bold=True)
    if sl['here']: strip(s, sl['here'])
    return sy + 0.26 + gap

def content(prs, sl, kicker):
    s = prs.slides.add_slide(layout(prs, 'Default Slide'))
    n = sl['n']
    cfgs = B.APPX if sl['pattern'] == 'appendix-table' else B.MAIN
    for fr in FRAMES:   # keep the roomy frame unless the content would overflow or drop below the smallest body step
        cands = P.PATTERNS[sl['pattern']](sl)
        (blocks, cfg, gap), over = B.fit(cands, BOT - frame_top(sl, fr), cfgs)
        if not over and cfg is not cfgs[-1]: break
    if fr is not FRAMES[0]: report.setdefault('compact_frame', {})[n] = fr
    top = frame(s, sl, kicker, fr)
    if over: report['overflow'][n] = over
    if cfg is not cfgs[0] or gap != B.GAPS[0]:
        report['shrunk'][n] = f'body {cfg.body} table {cfg.tbl} footnote {cfg.small} gap {gap}'
    flow = [b for b in blocks if not b.pin_bottom]; pinned = [b for b in blocks if b.pin_bottom]
    y = top
    if sl['pattern'] in B.CENTERED:
        y += min(max(BOT - top - B.total_h(blocks, cfg, gap), 0) / 3, 0.7)
    for b in flow:
        b.draw(s, cfg, LM, y, CW); y += b.h(cfg, CW) + gap
    yb = BOT - sum(b.h(cfg, CW) for b in pinned) - gap * max(len(pinned) - 1, 0)
    for b in pinned:
        b.draw(s, cfg, LM, yb, CW); yb += b.h(cfg, CW) + gap
    return s

# ------------------------------------------------------------- lead slides
def para_h(text, size, w, bold=False, light=False):
    return n_lines(text, size, w, bold, face='light' if light else None) * size * LH / 72

def centered(s, text, y, size, color=WHITE, w=11.0, bold=False, light=False):
    h = para_h(text, size, w, bold, light) + 0.08
    textbox(s, (SW - w) / 2, y, w, h, [{'text': text, 'size': size, 'color': color, 'bold': bold, 'after': 0, 'align': 'c',
                                        'font': LIGHT if light else FONT}], size)
    return h

def span(text, size, w, light=False):
    """Width of the widest line of a centred text block, for a bracket that hugs it."""
    face = 'light' if light else None
    return min(w, text_w(plain(text), size, face=face)) if n_lines(text, size, w, face=face) == 1 else w

def cover(prs, sl):
    """Cover and closing: the template's gradient, the title inside corner brackets, the body on a white card."""
    s = prs.slides.add_slide(layout(prs, 'Blank Slide')); backdrop(s)
    first = sl['n'] == 1
    size = TYPE['cover_title'] if first else TYPE['divider_title']
    w = 10.6; x = (SW - w) / 2
    y = 0.95 if first else 1.35
    th = centered(s, sl['title'], y, size, w=w, light=True)
    yy = y + th
    if sl['subtitle']:
        yy += 0.12; yy += centered(s, sl['subtitle'], yy, 24, w=w - 0.6)
    bw = max(span(sl['title'], size, w, True), span(sl['subtitle'] or '', 24, w - 0.6)) + 1.2
    bracket(s, (SW - bw) / 2, y - 0.3, (SW + bw) / 2, yy + 0.25)
    yy += 0.75
    smalls = [b for b in sl['blocks'] if b['kind'] == 'small']
    body = [{'text': b['text'], 'size': 20, 'after': 6} for b in sl['blocks'] if b['kind'] == 'para']
    if not first: body[1:1] = [{'text': b['text'], 'size': 16, 'color': TEXT2, 'after': 6} for b in smalls]
    cw_ = 10.0; pad = 0.3
    ch = sum(para_h(p['text'], p['size'], cw_ - 2 * pad, False) + p['after'] / 72 for p in body) + 2 * pad
    r = rect(s, (SW - cw_) / 2, yy, cw_, ch, WHITE, None, MSO_SHAPE.ROUNDED_RECTANGLE); r.adjustments[0] = 0.08
    for p in body: p['align'] = 'c'
    textbox(s, (SW - cw_) / 2 + pad, yy + pad, cw_ - 2 * pad, ch - 2 * pad, body, 20, anchor=MSO_ANCHOR.MIDDLE)
    if first:
        for b in smalls:
            centered(s, b['text'], 6.55, 14, w=11.5)
    else:
        page_badge(s, sl['n'])
    return s

def divider(prs, sl):
    """Act divider (the template's "Who We Are?" slide): gradient, act number, bracketed title, the act rail."""
    s = prs.slides.add_slide(layout(prs, 'Blank Slide')); backdrop(s)
    title = sl['title']; act = None
    if title.startswith('Act ') and ' · ' in title:
        head, name = title.split(' · ', 1); act = int(head.split()[1]); title = name
    w = 10.0; x = (SW - w) / 2
    paras = [b['text'] for b in sl['blocks'] if b['kind'] in ('para', 'small')]
    th = para_h(title, TYPE['divider_title'], w, light=True) + 0.08
    ph = sum(para_h(t, 22, w) + 0.12 for t in paras)
    num_h = TYPE['divider_number'] * LH / 72 if act else 0
    total = num_h + th + (0.25 + ph if paras else 0)
    y = (SH - total) / 2 - (0.35 if act else 0)
    if act:
        centered(s, f'{act:02d}', y, TYPE['divider_number'], w=4, light=True); y += num_h
    ty = y
    y += centered(s, title, y, TYPE['divider_title'], w=w, light=True)
    bw = max(span(title, TYPE['divider_title'], w, True), 3.2) + 1.4
    bracket(s, (SW - bw) / 2, ty - 0.2, (SW + bw) / 2, y + 0.12, arm=1.2, leg=0.55)
    y += 0.4
    for t in paras:
        y += centered(s, t, y, 22, w=w) + 0.04
    if act:
        n = len(ACTS); ry, rh = 6.1, 0.5; gap = 0.12; rx = 0.9; rw = (SW - 2 * rx - gap * (n - 1)) / n
        for k, name in enumerate(ACTS):
            on = k + 1 == act
            r = rect(s, rx + k * (rw + gap), ry, rw, rh, WHITE if on else None, WHITE, MSO_SHAPE.ROUNDED_RECTANGLE, 1)
            r.adjustments[0] = 0.5
            shape_text(r, [f'{k + 1} · {name}'], 12, ACCENT if on else WHITE, all_bold=True, margin=0.04)
    page_badge(s, sl['n'])
    return s

def main():
    slides = mdparse.parse(MD)
    known = set(SPEC['patterns'])
    prs = open_template(TEMPLATE)
    act = None
    for sl in slides:
        assert sl['title'] and sl['notes'], f"slide {sl['n']}: missing title or notes"
        pat = sl['pattern']
        assert pat in known, f"slide {sl['n']}: pattern {pat!r} is not in the spec"
        report['patterns'].setdefault(pat, []).append(sl['n'])
        if pat == 'section-divider': act = sl['title']; s = divider(prs, sl)
        elif pat == 'cover': s = cover(prs, sl)
        else:
            kicker = sl['here']['act'] if sl['here'] else re.sub(r'^Act ', '', act or '')
            s = content(prs, sl, kicker)
        s.notes_slide.notes_text_frame.text = sl['notes']
    prs.save(OUT)
    print('saved', OUT, len(slides), 'slides')
    print(json.dumps(report, indent=1))

if __name__ == '__main__':
    main()
