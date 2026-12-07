"""Native-shape primitives for the v2 deck. Theme and text helpers follow helpers.py (v1)."""
import re
from pptx import Presentation
from pptx.util import Inches as _Inches, Pt as _Pt
from pptx.dml.color import RGBColor
from pptx.enum.shapes import MSO_SHAPE, MSO_CONNECTOR
from pptx.enum.text import PP_ALIGN, MSO_ANCHOR
from pptx.oxml.ns import qn
from lxml import etree

# Tokens come from deck/SLIDE.md (the ```yaml slide_spec block), which derives them from DESIGN.md@1 (light).
import os, yaml
# DECK_SPEC selects another token file (build_aqua.py sets it to aqua-spec.yaml); the default is SLIDE.md.
SPEC_PATH = os.environ.get('DECK_SPEC') or os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'SLIDE.md')

def load_spec(path=SPEC_PATH):
    src = open(path, encoding='utf-8').read()
    if path.endswith(('.yaml', '.yml')): return yaml.safe_load(src)['slide_spec']
    m = re.search(r'```yaml\n(slide_spec:.*?)```', src, re.S)
    assert m, 'no slide_spec yaml block in SLIDE.md'
    return yaml.safe_load(m.group(1))['slide_spec']

SPEC = load_spec()
_c, _t, _l = SPEC['colors'], SPEC['typography'], SPEC['layout']
PRIMARY, ACCENT, SURFACE, BORDER, HDR = _c['primary'], _c['accent'], _c['surface'], _c['border'], _c['header']
TEXT, TEXT2, WHITE, BG = _c['text'], _c['text2'], _c['white'], _c['background']
SUCCESS, WARNING, DANGER, UNVERIFIED = _c['success'], _c['warning'], _c['danger'], _c['unverified']
TODO = _c['todo']
FONT, MONO = _t['font'], _t['mono']
TYPE = _t

rgb = RGBColor.from_string
# Layout is written in a 13.333 x 7.5 in grid. A spec with layout.scale (Aqua: 2) draws the same grid on a larger
# slide: every length and point size is multiplied on the way out, while text measuring stays in grid units.
SCALE = _l.get('scale', 1)
def Inches(v): return _Inches(v * SCALE)
def Pt(v): return _Pt(v * SCALE)
SW, SH = _l['width_in'], _l['height_in']
LM = _l['margin_in']; CW = round(SW - 2 * LM, 3)
BOT = _l['content_bottom_in']
GUT = _l['gutter_in']

def new_prs():
    prs = Presentation()
    prs.slide_width, prs.slide_height = Inches(SW), Inches(SH)
    return prs

# ------------------------------------------------------------- text measuring (Arial metrics, em units)
_W = {}
for c in 'ijl': _W[c] = .222
for c in "ft": _W[c] = .278
for c in ' .,:;!|/\\': _W[c] = .278
_W["'"] = .191; _W['"'] = .355; _W['r'] = .333
for c in '()[]-{}': _W[c] = .333
for c in 'cksvxyz': _W[c] = .5
for c in 'mM': _W[c] = .833
_W['w'] = .722; _W['W'] = .944; _W['I'] = .278; _W['J'] = .5
for c in '0123456789$#?_': _W[c] = .556
_W['%'] = .889; _W['—'] = 1.0; _W['→'] = 1.0; _W['›'] = .333; _W['·'] = .278; _W['–'] = .556
_W['≤'] = .55; _W['≥'] = .55; _W['×'] = .584; _W['÷'] = .584; _W['≠'] = .584; _W['@'] = 1.015
_W['&'] = .667; _W['+'] = .584; _W['='] = .584; _W['<'] = .584; _W['>'] = .584; _W['…'] = 1.0

def cwid(ch):
    if ch in _W: return _W[ch]
    if ch.isupper(): return .667
    if ch.islower(): return .556
    return .6

def plain(t):
    t = re.sub(r'</?b>|<span[^>]*>|</span>', '', t)
    return re.sub(r'\*\*\*|\*\*|`|(?<![\w*])\*(?=\S)|(?<=\S)\*(?![\w*])', '', t)

# Real font metrics when the font files are present (macOS, ~/Library/Fonts, or set DECK_FONT_DIR); the Arial
# table above otherwise. typography.metric_files in the spec names the files per face (default: Arial).
_FILES = _t.get('metric_files', {'regular': 'Arial.ttf', 'bold': 'Arial Bold.ttf'})
_FONT_DIRS = [os.environ.get('DECK_FONT_DIR', ''), '/System/Library/Fonts/Supplemental', '/Library/Fonts',
              os.path.expanduser('~/Library/Fonts'), '/usr/share/fonts/truetype/msttcorefonts']
_PIL = {}
try:
    from PIL import ImageFont
    for _d in _FONT_DIRS:
        if _d and os.path.exists(os.path.join(_d, _FILES['regular'])):
            for _face, _f in _FILES.items():
                _PIL[_face] = ImageFont.truetype(os.path.join(_d, _f), 200)
            _PIL[False], _PIL[True] = _PIL['regular'], _PIL['bold']
            break
except Exception:
    _PIL = {}
METRICS = bool(_PIL)
_WCACHE = {}

def text_w(t, size, bold=False, mono=False, face=None):
    """face: a key of metric_files (e.g. 'light'); otherwise regular or bold."""
    if mono: return len(t) * .6 * size / 72
    if _PIL:
        k = (t, face if face in _PIL else bold)
        if k not in _WCACHE: _WCACHE[k] = _PIL[k[1]].getlength(t) / 200
        return _WCACHE[k] * size / 72 * 1.01
    w = sum(cwid(c) for c in t) * size / 72
    return w * (1.06 if bold else 1.0) * 1.03

def n_lines(text, size, width, bold=False, mono=False, face=None):
    if not bold and ('**' in text or '<b>' in text): width /= 1.03   # inline bold runs are wider
    total = 0
    for para in plain(text).split('\n'):
        words = para.split(' ')
        lines, cur = 1, 0.0
        sp = text_w(' ', size, bold, mono, face)
        for w in words:
            ww = text_w(w, size, bold, mono, face)
            if cur == 0: cur = ww
            elif cur + sp + ww <= width: cur += sp + ww
            else: lines += 1; cur = ww
        total += lines
    return total

LH = 1.2  # line height factor
# Line spacing. By default a multiple (1.0 ≈ 1.2 em in Arial). A face with taller ascenders (Open Sans: 1.36 em
# per single line) would outgrow the measured 1.2 em, so typography.exact_leading sets an exact LH × size instead.
EXACT = _t.get('exact_leading', False)
def leading(p, size):
    p.line_spacing = Pt(size * LH) if EXACT else LH * 0.83

# ------------------------------------------------------------- rich runs
_TOK = re.compile(r'(<span class="todo">.*?</span>|<b>.*?</b>|\*\*\*.+?\*\*\*|\*\*.+?\*\*|`.+?`|(?<![\w*])\*[^*\s][^*]*?\*(?![\w*]))')

def runs(p, text, size, color=TEXT, bold=False, italic=False, font=FONT):
    text = re.sub(r'<span class="[a-z]+">(?!.*todo)', '', text) if 'todo' not in text else text
    for tok in _TOK.split(text):
        if not tok: continue
        b, i, mono, col = bold, italic, False, color
        if tok.startswith('<span class="todo">'): tok = tok[19:-7]; b = True; col = TODO
        elif tok.startswith('<b>'): tok = tok[3:-4]; b = True
        elif tok.startswith('***'): tok = tok[3:-3]; b = True; i = True
        elif tok.startswith('**'): tok = tok[2:-2]; b = True
        elif tok.startswith('`'): tok = tok[1:-1]; mono = True
        elif tok.startswith('*') and tok.endswith('*') and len(tok) > 2: tok = tok[1:-1]; i = True
        tok = tok.replace('</span>', '')
        r = p.add_run(); r.text = tok
        f = r.font; f.size = Pt(size - 1 if mono else size); f.bold = b; f.italic = i
        f.name = MONO if mono else font; f.color.rgb = rgb(col)

def _frame(tf, margin=0.0, anchor=MSO_ANCHOR.TOP):
    tf.word_wrap = True; tf.vertical_anchor = anchor
    tf.margin_left = tf.margin_right = Inches(margin); tf.margin_top = tf.margin_bottom = Inches(0)
    tf.auto_size = None

def bullet_ppr(p, level=0, char='•', color=ACCENT):
    pPr = p._p.get_or_add_pPr()
    ind = 0.3
    pPr.set('marL', str(int(Inches(ind * (level + 1))))); pPr.set('indent', str(int(-Inches(ind))))
    bc_ = etree.SubElement(pPr, qn('a:buClr')); c = etree.SubElement(bc_, qn('a:srgbClr')); c.set('val', color)
    bf = etree.SubElement(pPr, qn('a:buFont')); bf.set('typeface', FONT)
    bc = etree.SubElement(pPr, qn('a:buChar')); bc.set('char', char)

def textbox(s, x, y, w, h, paras, size=18, color=TEXT, anchor=MSO_ANCHOR.TOP, after=8):
    """paras: list of str | dict(text, bullet, size, color, bold, italic, align, after, font)"""
    tb = s.shapes.add_textbox(Inches(x), Inches(y), Inches(w), Inches(h))
    tf = tb.text_frame; _frame(tf, 0, anchor)
    for k, pr in enumerate(paras):
        if isinstance(pr, str): pr = {'text': pr}
        p = tf.paragraphs[0] if k == 0 else tf.add_paragraph()
        runs(p, pr['text'], pr.get('size', size), pr.get('color', color), pr.get('bold', False),
             pr.get('italic', False), pr.get('font', FONT))
        p.space_after = Pt(pr.get('after', after))
        leading(p, pr.get('size', size))
        al = pr.get('align')
        if al == 'c': p.alignment = PP_ALIGN.CENTER
        elif al == 'r': p.alignment = PP_ALIGN.RIGHT
        if pr.get('bullet'): bullet_ppr(p)
    return tb

def paras_h(paras, size, w, after=8):
    h = 0
    for pr in paras:
        if isinstance(pr, str): pr = {'text': pr}
        sz = pr.get('size', size)
        ww = w - (0.3 if pr.get('bullet') else 0)
        h += n_lines(pr['text'], sz, ww, pr.get('bold', False)) * sz * LH / 72 + pr.get('after', after) / 72
    return h

# ------------------------------------------------------------- shapes
def rect(s, x, y, w, h, fill=SURFACE, line=BORDER, shape=MSO_SHAPE.RECTANGLE, lw=0.75):
    r = s.shapes.add_shape(shape, Inches(x), Inches(y), Inches(w), Inches(h))
    if fill: r.fill.solid(); r.fill.fore_color.rgb = rgb(fill)
    else: r.fill.background()
    if line: r.line.color.rgb = rgb(line); r.line.width = Pt(lw)
    else: r.line.fill.background()
    st = r._element.find(qn('p:style'))
    if st is not None: r._element.remove(st)   # no theme shadow or theme colors
    return r

def shape_text(r, lines, size, color, bold_first=True, all_bold=False, align='c', margin=0.08, anchor=MSO_ANCHOR.MIDDLE, sizes=None):
    tf = r.text_frame; _frame(tf, margin, anchor)
    tf.margin_top = tf.margin_bottom = Inches(0.03)
    for k, l in enumerate(lines):
        p = tf.paragraphs[0] if k == 0 else tf.add_paragraph()
        p.alignment = {'c': PP_ALIGN.CENTER, 'l': PP_ALIGN.LEFT}[align]
        sz = sizes[k] if sizes else size
        leading(p, sz)
        runs(p, l, sz, color, bold=all_bold or (bold_first and k == 0))

def node(s, x, y, w, h, label, kind='box', size=14):
    lines = label.split('\n')
    if kind == 'gate':
        r = rect(s, x, y, w, h, ACCENT, ACCENT, MSO_SHAPE.HEXAGON, 1)
        r.adjustments[0] = 0.18
        shape_text(r, lines, size, WHITE, all_bold=True, margin=0.04)
    elif kind == 'danger':
        r = rect(s, x, y, w, h, 'FBE9E7', DANGER, MSO_SHAPE.ROUNDED_RECTANGLE, 1.25)
        r.adjustments[0] = 0.12
        shape_text(r, lines, size, DANGER)
    elif kind == 'dark':
        r = rect(s, x, y, w, h, PRIMARY, PRIMARY, MSO_SHAPE.ROUNDED_RECTANGLE, 1)
        r.adjustments[0] = 0.12
        shape_text(r, lines, size, WHITE)
    else:
        r = rect(s, x, y, w, h, HDR, PRIMARY, MSO_SHAPE.ROUNDED_RECTANGLE, 1)
        r.adjustments[0] = 0.12
        shape_text(r, lines, size, TEXT)
    return (x, y, w, h)

def seg(s, x1, y1, x2, y2, arrow=True, color=PRIMARY, dashed=False, w=1.5):
    c = s.shapes.add_connector(MSO_CONNECTOR.STRAIGHT, Inches(x1), Inches(y1), Inches(x2), Inches(y2))
    c.line.color.rgb = rgb(color); c.line.width = Pt(w)
    st = c._element.find(qn('p:style'))
    if st is not None: c._element.remove(st)
    ln = c.line._get_or_add_ln()
    if dashed:
        d = etree.SubElement(ln, qn('a:prstDash')); d.set('val', 'dash')
    if arrow:
        t = etree.SubElement(ln, qn('a:tailEnd')); t.set('type', 'triangle'); t.set('w', 'med'); t.set('len', 'med')
    return c

def path(s, pts, color=PRIMARY):
    """Polyline with an arrowhead on the last segment."""
    for k in range(len(pts) - 1):
        seg(s, *pts[k], *pts[k + 1], arrow=(k == len(pts) - 2), color=color)

def R(b): return (b[0] + b[2], b[1] + b[3] / 2)
def L(b): return (b[0], b[1] + b[3] / 2)
def T(b): return (b[0] + b[2] / 2, b[1])
def B(b): return (b[0] + b[2] / 2, b[1] + b[3])

def label(s, x, y, w, text, size=14, color=TEXT2, align='c', h=0.3, bold=False, italic=True):
    textbox(s, x, y, w, h, [{'text': text, 'size': size, 'color': color, 'after': 0, 'align': align,
                             'bold': bold, 'italic': italic}], size)

# ------------------------------------------------------------- tables
def set_border(cell, bottom=BORDER, bottom_w=9525, top=None):
    """Horizontal rules only (SLIDE.md: Table). Left and right edges get no line."""
    tcPr = cell._tc.get_or_add_tcPr()
    for tag, col, w in (('a:lnL', None, 0), ('a:lnR', None, 0), ('a:lnT', top, 9525), ('a:lnB', bottom, bottom_w)):
        ln = etree.SubElement(tcPr, qn(tag))
        if col:
            ln.set('w', str(int(w * SCALE)))
            sf = etree.SubElement(ln, qn('a:solidFill')); c = etree.SubElement(sf, qn('a:srgbClr')); c.set('val', col)
        else:
            ln.set('w', '0'); etree.SubElement(ln, qn('a:noFill'))
    fills = [e for e in tcPr if e.tag in (qn('a:solidFill'), qn('a:noFill'))]
    for f in fills: tcPr.remove(f); tcPr.append(f)

PAD = {'y': 0.035, 'extra': 0.04, 'x': 0.09}

def table_layout(rows, total, size):
    """Choose column widths minimising estimated height. Returns (widths, row_heights)."""
    nc = len(rows[0])
    def minw(ci):
        return max(max(text_w(wd, size, ri == 0 or r[ci].startswith('**')) for wd in plain(r[ci]).split(' ') or ['']) for ri, r in enumerate(rows)) + 2 * PAD['x'] + 0.14
    mins = [minw(ci) for ci in range(nc)]
    best = None
    lens = [[text_w(plain(r[ci]), size, ri == 0) for ri, r in enumerate(rows)] for ci in range(nc)]
    for p in (0.4, 0.55, 0.7, 0.85, 1.0):
        for agg in ('max', 'mean'):
            wts = []
            for ci in range(nc):
                v = max(lens[ci]) if agg == 'max' else sum(lens[ci]) / len(lens[ci])
                wts.append(max(v, 0.01) ** p)
            ws = [total * w / sum(wts) for w in wts]
            # enforce minimums
            for _ in range(5):
                short = [ci for ci in range(nc) if ws[ci] < mins[ci]]
                if not short: break
                need = sum(mins[ci] - ws[ci] for ci in short)
                free = [ci for ci in range(nc) if ci not in short]
                fsum = sum(ws[ci] for ci in free) or 1
                for ci in short: ws[ci] = mins[ci]
                for ci in free: ws[ci] -= need * ws[ci] / fsum
            hs = row_heights(rows, ws, size)
            if best is None or sum(hs) < best[0] - 1e-6: best = (sum(hs), ws, hs)
    # local search: shift width between columns while it lowers the total height
    ws = list(best[1]); cur = best[0]
    for _ in range(60):
        improved = False
        for a in range(nc):
            for b in range(nc):
                if a == b or ws[b] - 0.1 < mins[b]: continue
                tw = list(ws); tw[a] += 0.1; tw[b] -= 0.1
                h = sum(row_heights(rows, tw, size))
                if h < cur - 1e-6: ws, cur, improved = tw, h, True
        if not improved: break
    return ws, row_heights(rows, ws, size)

def row_heights(rows, ws, size):
    hs = []
    for ri, r in enumerate(rows):
        n = max(n_lines(c, size, ws[ci] - 2 * PAD['x'] - 0.1, bold=(ri == 0 or c.startswith('**'))) for ci, c in enumerate(r))
        hs.append(n * size * LH / 72 + 2 * PAD['y'] + PAD['extra'])
    return hs

def table(s, x, y, w, rows, size=14, widths=None, first_col_bold=False):
    if widths:
        ws = [w * k / sum(widths) for k in widths]; hs = row_heights(rows, ws, size)
    else:
        ws, hs = table_layout(rows, w, size)
    gf = s.shapes.add_table(len(rows), len(ws), Inches(x), Inches(y), Inches(w), Inches(sum(hs)))
    t = gf.table
    tblPr = t._tbl.tblPr
    for a in ('bandRow', 'firstRow'): tblPr.set(a, '0')
    sid = tblPr.find(qn('a:tableStyleId'))
    if sid is not None: sid.text = '{2D5ABB26-0587-4C30-8999-92F81FD0307C}'
    for ci, cw_ in enumerate(ws): t.columns[ci].width = Inches(cw_)
    for ri, r in enumerate(rows):
        t.rows[ri].height = Inches(hs[ri])
        for ci, txt in enumerate(r):
            c = t.cell(ri, ci)
            c.margin_left = c.margin_right = Inches(PAD['x']); c.margin_top = c.margin_bottom = Inches(PAD['y'])
            c.vertical_anchor = MSO_ANCHOR.MIDDLE
            c.fill.solid(); c.fill.fore_color.rgb = rgb(HDR if ri == 0 else WHITE)
            p = c.text_frame.paragraphs[0]; c.text_frame.word_wrap = True
            leading(p, size)
            runs(p, txt, size, PRIMARY if ri == 0 else TEXT, bold=(ri == 0))
            set_border(c, bottom=PRIMARY if ri == 0 else BORDER, bottom_w=19050 if ri == 0 else 9525,
                       top=BORDER if ri == 0 else None)
    return sum(hs)
