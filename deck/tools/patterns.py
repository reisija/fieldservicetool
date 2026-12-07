"""Layout patterns from deck/SLIDE.md, as measurable blocks of native shapes.

A pattern turns one parsed slide (mdparse) into candidate lists of blocks. Each block can report its height for
a font configuration and a width, and draw itself. build_v2.py picks the first candidate and configuration that fit.
Patterns only arrange the Markdown's text; they never add claims of their own.
"""
import re
from pptx.enum.shapes import MSO_SHAPE
from pptx.enum.text import MSO_ANCHOR
from render_v2 import *
import mdparse
from slides_v2 import DIAGRAMS

def lh(size): return size * LH / 72
CP = 0.16          # card padding
RULE = 0.06        # accent rule on cards and tiles
SLACK = 0.04       # measuring slack per text box

class Cfg:
    """One font configuration: body, table, footnote sizes, and table row padding level."""
    def __init__(self, body, tbl, small, pad):
        self.body, self.tbl, self.small, self.pad = body, tbl, small, pad
    def __repr__(self): return f'Cfg({self.body},{self.tbl},{self.small},{self.pad})'

def split_lead(t):
    """'**Intent:** a page' -> ('Intent', 'A page'). A bold lead-in ending in ':' or '.' becomes a heading."""
    m = re.match(r'^\*\*(.+?)\*\*\s*(.*)$', t)
    if not m: return None, t
    head, rest = m.group(1).strip(), m.group(2).strip()
    if rest.startswith(':'): rest = rest[1:].strip()
    elif head.endswith(':'): head = head[:-1]
    elif not head.endswith('.'): return None, t
    if rest and rest[0].islower() and not rest.startswith('e.g.'): rest = rest[0].upper() + rest[1:]
    return head, rest

# ------------------------------------------------------------------ blocks
class Block:
    pin_bottom = False
    def h(self, cfg, w): raise NotImplementedError
    def draw(self, s, cfg, x, y, w): raise NotImplementedError

class Para(Block):
    def __init__(self, text, color=TEXT): self.text, self.color = text, color
    def h(self, cfg, w): return paras_h([{'text': self.text, 'size': cfg.body}], cfg.body, w, 0) + SLACK
    def draw(self, s, cfg, x, y, w):
        textbox(s, x, y, w, self.h(cfg, w), [{'text': self.text, 'size': cfg.body, 'color': self.color, 'after': 0}], cfg.body)

class Footnote(Block):
    pin_bottom = True
    def __init__(self, text): self.text = text
    def h(self, cfg, w): return paras_h([{'text': self.text, 'size': cfg.small, 'after': 0}], cfg.small, w, 0) + SLACK
    def draw(self, s, cfg, x, y, w):
        seg(s, x, y - 0.06, x + 1.2, y - 0.06, arrow=False, color=BORDER, w=1)
        textbox(s, x, y, w, self.h(cfg, w), [{'text': self.text, 'size': cfg.small, 'color': TEXT2, 'after': 0}], cfg.small)

class Bullets(Block):
    def __init__(self, items): self.items = items
    def _paras(self, size): return [{'text': it, 'bullet': True, 'size': size, 'after': 8} for it in self.items]
    def h(self, cfg, w): return paras_h(self._paras(cfg.body), cfg.body, w, 8) + SLACK
    def draw(self, s, cfg, x, y, w): textbox(s, x, y, w, self.h(cfg, w), self._paras(cfg.body), cfg.body)

class Claim(Block):
    """statement: the claim large, Accent bar, Surface fill. A claim joined by ' · ' breaks there, not mid-word."""
    def __init__(self, text, bump=6): self.text, self.bump = text.replace(' · ', ' ·\n'), bump
    def size(self, cfg): return min(TYPE['claim'], cfg.body + self.bump)
    def h(self, cfg, w):
        sz = self.size(cfg)
        return n_lines(self.text, sz, w - 0.55, bold=True) * lh(sz) + 0.34
    def draw(self, s, cfg, x, y, w):
        h = self.h(cfg, w); sz = self.size(cfg)
        rect(s, x, y, w, h, SURFACE, None)
        rect(s, x, y, 0.08, h, ACCENT, None)
        textbox(s, x + 0.3, y, w - 0.45, h, [{'text': t, 'size': sz, 'color': PRIMARY, 'bold': True, 'after': 0}
                                             for t in self.text.split('\n')], sz, anchor=MSO_ANCHOR.MIDDLE)

class Code(Block):
    def __init__(self, lines): self.lines = lines
    def h(self, cfg, w): return len(self.lines) * 14 * 1.25 / 72 + 0.3
    def draw(self, s, cfg, x, y, w):
        h = self.h(cfg, w)
        r = rect(s, x, y, w, h, SURFACE, BORDER, MSO_SHAPE.ROUNDED_RECTANGLE); r.adjustments[0] = 0.05
        tf = r.text_frame; tf.word_wrap = True; tf.vertical_anchor = MSO_ANCHOR.MIDDLE
        tf.margin_left = tf.margin_right = Inches(0.25)
        for i, l in enumerate(self.lines):
            p = tf.paragraphs[0] if i == 0 else tf.add_paragraph(); p.alignment = PP_ALIGN.LEFT
            key, sep, val = l.partition(':')
            r1 = p.add_run(); r1.text = key + sep; r1.font.name = MONO; r1.font.size = Pt(14); r1.font.color.rgb = rgb(ACCENT); r1.font.bold = True
            r2 = p.add_run(); r2.text = val; r2.font.name = MONO; r2.font.size = Pt(14); r2.font.color.rgb = rgb(TEXT)

class Table(Block):
    def __init__(self, rows): self.rows = rows
    def _set(self, cfg): PAD.update(PADS[cfg.pad])
    def h(self, cfg, w): self._set(cfg); return sum(table_layout(self.rows, w, cfg.tbl)[1])
    def draw(self, s, cfg, x, y, w): self._set(cfg); table(s, x, y, w, self.rows, cfg.tbl)

PADS = [{'y': 0.035, 'extra': 0.04, 'x': 0.09}, {'y': 0.022, 'extra': 0.02, 'x': 0.08}, {'y': 0.012, 'extra': 0.01, 'x': 0.06}]

class Diagram(Block):
    def __init__(self, src): self.src = src; self.key = mdparse.signature(src)
    def h(self, cfg, w): return DIAGRAMS[self.key][0]
    def draw(self, s, cfg, x, y, w): DIAGRAMS[self.key][1](s, mdparse.mermaid(self.src), x, y, w)

# ---- cards
def _card_text_h(head, body, size, w):
    iw = w - 2 * CP; h = 0
    if head: h += n_lines(head, size + 1, iw, bold=True) * lh(size + 1) + (0.06 if body else 0)
    if body: h += n_lines(body, size, iw) * lh(size)
    return h

def _card(s, x, y, w, h, head, body, size, rule=ACCENT):
    rect(s, x, y, w, h, SURFACE, BORDER)
    if rule: rect(s, x, y, w, RULE, rule, None)
    paras = []
    if head: paras.append({'text': head, 'size': size + 1, 'bold': True, 'color': PRIMARY, 'after': 4 if body else 0})
    if body: paras.append({'text': body, 'size': size, 'after': 0})
    textbox(s, x + CP, y + CP + RULE * 0.5, w - 2 * CP, h - 2 * CP, paras, size)

PREF = {1: [1], 2: [2], 3: [3], 4: [2, 4], 5: [3], 6: [3, 2], 7: [4, 2], 8: [4, 2]}

class Cards(Block):
    """card-grid: items [(head, body)] in a grid; the last row stretches to the full width."""
    def __init__(self, items, cols=None, size_delta=0):
        self.items, self.cols, self.d = items, cols, size_delta
    def size(self, cfg): return max(cfg.body + self.d, 13)
    def _rows(self, cols):
        return [self.items[k:k + cols] for k in range(0, len(self.items), cols)]
    def _grid_h(self, cfg, w, cols):
        sz = self.size(cfg); hs = []
        for row in self._rows(cols):
            cw_ = (w - GUT * (len(row) - 1)) / len(row)
            hs.append(max(_card_text_h(hd, bd, sz, cw_) for hd, bd in row) + 2 * CP + RULE + SLACK)
        return sum(hs) + GUT * (len(hs) - 1), hs
    def _choose(self, cfg, w):
        if self.cols: return self.cols
        cands = PREF.get(len(self.items), [3])
        hs = {c: self._grid_h(cfg, w, c)[0] for c in cands}
        best = min(hs.values())
        for c in cands:
            if hs[c] <= best * 1.2: return c
    def h(self, cfg, w): return self._grid_h(cfg, w, self._choose(cfg, w))[0]
    def draw(self, s, cfg, x, y, w):
        cols = self._choose(cfg, w); _, hs = self._grid_h(cfg, w, cols); sz = self.size(cfg)
        for row, rh in zip(self._rows(cols), hs):
            cw_ = (w - GUT * (len(row) - 1)) / len(row)
            for k, (hd, bd) in enumerate(row):
                _card(s, x + k * (cw_ + GUT), y, cw_, rh, hd, bd, sz)
            y += rh + GUT

class Steps(Block):
    """step-flow: numbered circles joined left to right, a card under each."""
    D = 0.5
    def __init__(self, items): self.items = items
    def size(self, cfg): return max(cfg.body, 13)
    def _cw(self, w): n = len(self.items); return (w - GUT * (n - 1)) / n
    def _card_h(self, cfg, w):
        cw_ = self._cw(w) - 0.1   # cards leave 0.1 in for the arrow
        return max(_card_text_h(hd, bd, self.size(cfg), cw_) for hd, bd in self.items) + 2 * CP + SLACK
    def h(self, cfg, w): return self.D + 0.14 + self._card_h(cfg, w)
    def draw(self, s, cfg, x, y, w):
        cw_ = self._cw(w); ch = self._card_h(cfg, w); n = len(self.items)
        cy = y + self.D / 2
        seg(s, x + cw_ / 2, cy, x + (n - 1) * (cw_ + GUT) + cw_ / 2, cy, arrow=False, color=BORDER, w=1.5)
        for k, (hd, bd) in enumerate(self.items):
            cx = x + k * (cw_ + GUT)
            c = rect(s, cx + cw_ / 2 - self.D / 2, y, self.D, self.D, ACCENT, WHITE, MSO_SHAPE.OVAL, 2)
            shape_text(c, [str(k + 1)], 18, WHITE, all_bold=True, margin=0)
            if k < n - 1:
                ax = cx + cw_ - 0.05
                seg(s, ax, y + self.D + 0.07 + ch / 2, ax + GUT + 0.1, y + self.D + 0.07 + ch / 2, arrow=True, color=ACCENT, w=1.75)
            _card(s, cx, y + self.D + 0.14, cw_ - (0.1 if k < n - 1 else 0), ch, hd, bd, self.size(cfg), rule=None)

class Kpis(Block):
    """kpi-row: tiles with label, big value, note."""
    def __init__(self, tiles, per_row=None, tile_h=None): self.tiles, self.per, self.fixed = tiles, per_row, tile_h
    def _per(self): return self.per or (len(self.tiles) if len(self.tiles) <= 4 else 3)
    def _rows(self): p = self._per(); return [self.tiles[k:k + p] for k in range(0, len(self.tiles), p)]
    def _tw(self, w, n): return (w - GUT * (n - 1)) / n
    def _vsize(self, value, tw):
        sz = TYPE['kpi_value']
        while sz > 22 and text_w(plain(value), sz, bold=True) > tw - 0.4: sz -= 2
        return sz
    def _tile_h(self, cfg, tw, t, vs):
        lab, val, note = t; ls = max(cfg.small - 1, 13)
        h = 0.18 + n_lines(lab, ls, tw - 0.4, bold=True) * lh(ls) + 0.06
        h += n_lines(plain(val), vs, tw - 0.4, bold=True) * lh(vs) * 0.95
        if note: h += 0.06 + n_lines(note, ls, tw - 0.4) * lh(ls)
        return h + 0.18 + SLACK
    def _row_hs(self, cfg, w):
        out = []
        for row in self._rows():
            tw = self._tw(w, self._per() if len(self._rows()) > 1 else len(row))
            vs = min(self._vsize(t[1], tw) for t in row)
            out.append((tw, vs, max(self._tile_h(cfg, tw, t, vs) for t in row)))
        return out
    def h(self, cfg, w): rs = self._row_hs(cfg, w); return sum(r[2] for r in rs) + GUT * (len(rs) - 1)
    def draw(self, s, cfg, x, y, w):
        ls = max(cfg.small - 1, 13)
        for row, (tw, vs, th) in zip(self._rows(), self._row_hs(cfg, w)):
            for k, (lab, val, note) in enumerate(row):
                tx = x + k * (tw + GUT)
                rect(s, tx, y, tw, th, WHITE, BORDER)
                rect(s, tx, y, RULE, th, ACCENT, None)
                paras = [{'text': lab, 'size': ls, 'color': TEXT2, 'bold': True, 'after': 4},
                         {'text': plain(val), 'size': vs, 'color': PRIMARY, 'bold': True, 'after': 4 if note else 0}]
                if note: paras.append({'text': note, 'size': ls, 'color': TEXT2, 'after': 0})
                textbox(s, tx + 0.22, y + 0.16, tw - 0.36, th - 0.3, paras, ls)
            y += th + GUT

class Pairs(Block):
    """paired-rows: left box -> arrow -> right box, with the header cells as column labels."""
    def __init__(self, header, rows, frac=0.34): self.header, self.rows, self.frac = header, rows, frac
    def _w(self, w): lw = w * self.frac; return lw, w - lw - 0.55
    def _rh(self, cfg, w, l, r):
        lw, rw = self._w(w); sz = cfg.tbl
        return max(n_lines(l, sz, lw - 0.3, bold=True), n_lines(r, sz, rw - 0.3)) * lh(sz) + 0.2 + SLACK
    def _lab_h(self, cfg): return lh(max(cfg.small - 1, 13)) + 0.08 if self.header else 0
    def h(self, cfg, w):
        return self._lab_h(cfg) + sum(self._rh(cfg, w, l, r) for l, r in self.rows) + 0.1 * (len(self.rows) - 1)
    def draw(self, s, cfg, x, y, w):
        lw, rw = self._w(w); sz = cfg.tbl; ls = max(cfg.small - 1, 13)
        if self.header:
            label(s, x, y, lw, self.header[0], ls, TEXT2, 'l', bold=True, italic=False)
            label(s, x + lw + 0.55, y, rw, self.header[1], ls, TEXT2, 'l', bold=True, italic=False)
            y += self._lab_h(cfg)
        for l, r in self.rows:
            rh = self._rh(cfg, w, l, r)
            b = rect(s, x, y, lw, rh, HDR, None)
            shape_text(b, [l], sz, PRIMARY, all_bold=True, align='l', margin=0.15)
            seg(s, x + lw + 0.08, y + rh / 2, x + lw + 0.47, y + rh / 2, arrow=True, color=ACCENT, w=2)
            c = rect(s, x + lw + 0.55, y, rw, rh, WHITE, BORDER)
            shape_text(c, [r], sz, TEXT, bold_first=False, align='l', margin=0.15)
            y += rh + 0.1

class Phases(Block):
    """timeline: one column per phase behind a chevron band, with labelled sections."""
    BAND = 0.62
    def __init__(self, header, rows): self.header, self.rows = header, rows
    def _cw(self, w): n = len(self.rows); return (w - 0.12 * (n - 1)) / n
    def _body_h(self, cfg, w):
        cw_ = self._cw(w) - 2 * CP; sz = max(cfg.body - 1, 13); ls = max(cfg.small - 2, 13)
        best = 0
        for r in self.rows:
            h = 0
            for k, cell in enumerate(r[1:], 1):
                if not cell: continue
                h += n_lines(self.header[k], ls, cw_, bold=True) * lh(ls) + 0.03 + n_lines(cell, sz, cw_) * lh(sz) + 0.14
            best = max(best, h)
        return best + 2 * CP + SLACK
    def h(self, cfg, w): return self.BAND + 0.08 + self._body_h(cfg, w)
    def draw(self, s, cfg, x, y, w):
        cw_ = self._cw(w); bh = self._body_h(cfg, w); sz = max(cfg.body - 1, 13); ls = max(cfg.small - 2, 13)
        for i, r in enumerate(self.rows):
            cx = x + i * (cw_ + 0.12)
            shp = MSO_SHAPE.PENTAGON if i == 0 else MSO_SHAPE.CHEVRON
            band = rect(s, cx, y, cw_ + (0.12 if i < len(self.rows) - 1 else 0), self.BAND,
                        PRIMARY if i == 0 else HDR, PRIMARY, shp, 1)
            band.adjustments[0] = 0.22
            shape_text(band, [r[0]], min(cfg.body, 17), WHITE if i == 0 else PRIMARY, all_bold=True, margin=0.3)
            by = y + self.BAND + 0.08
            rect(s, cx, by, cw_, bh, SURFACE, BORDER)
            paras = []
            for k, cell in enumerate(r[1:], 1):
                if not cell: continue
                paras.append({'text': self.header[k], 'size': ls, 'color': ACCENT, 'bold': True, 'after': 2})
                paras.append({'text': cell, 'size': sz, 'after': 10})
            textbox(s, cx + CP, by + CP, cw_ - 2 * CP, bh - 2 * CP, paras, sz)

class Stairs(Block):
    """staircase: columns rising left to right."""
    RISE, BAND = 0.36, 0.55
    def __init__(self, header, rows): self.header, self.rows = header, rows
    def _cw(self, w): n = len(self.rows); return (w - 0.12 * (n - 1)) / n
    def _content_h(self, cfg, w, r):
        cw_ = self._cw(w) - 2 * CP; sz = max(cfg.body - 1, 13); ls = max(cfg.small - 2, 13); h = 0
        for k, cell in enumerate(r[1:], 1):
            h += n_lines(self.header[k], ls, cw_, bold=True) * lh(ls) + 0.03 + n_lines(cell, sz, cw_) * lh(sz) + 0.14
        return h + 2 * CP + SLACK
    def h(self, cfg, w):   # column i starts RISE*(n-1-i) lower, so it has that much less room
        n = len(self.rows)
        return max(self.RISE * (n - 1 - i) + self.BAND + self._content_h(cfg, w, r) for i, r in enumerate(self.rows))
    def draw(self, s, cfg, x, y, w):
        n = len(self.rows); cw_ = self._cw(w); bot = y + self.h(cfg, w)
        sz = max(cfg.body - 1, 13); ls = max(cfg.small - 2, 13)
        for i, r in enumerate(self.rows):
            cx = x + i * (cw_ + 0.12); top = y + self.RISE * (n - 1 - i)
            band = rect(s, cx, top, cw_, self.BAND, PRIMARY if i == 0 else ACCENT, None)
            shape_text(band, [r[0]], min(cfg.body, 17), WHITE, all_bold=True, align='l', margin=0.16)
            rect(s, cx, top + self.BAND, cw_, bot - top - self.BAND, SURFACE, BORDER)
            paras = []
            for k, cell in enumerate(r[1:], 1):
                paras.append({'text': self.header[k], 'size': ls, 'color': ACCENT, 'bold': True, 'after': 2})
                paras.append({'text': cell, 'size': sz, 'after': 10})
            textbox(s, cx + CP, top + self.BAND + CP, cw_ - 2 * CP, bot - top - self.BAND - 2 * CP, paras, sz)

class Compare(Block):
    """compare: two columns with header bands and ruled lists."""
    BAND = 0.62
    def __init__(self, header, cols, fills=(SUCCESS, HDR)): self.header, self.cols, self.fills = header, cols, fills
    def _cw(self, w): return (w - 0.3) / 2
    def _items_h(self, cfg, w, items):
        iw = self._cw(w) - 0.5; sz = cfg.body
        return sum(n_lines(it, sz, iw) * lh(sz) + 0.2 for it in items)
    def _band(self, cfg, w):
        hs = min(cfg.body, 17)
        return max(n_lines(h, hs, self._cw(w) - 0.4, bold=True) for h in self.header) * lh(hs) + 0.26
    def h(self, cfg, w): return self._band(cfg, w) + 0.06 + max(self._items_h(cfg, w, c) for c in self.cols) + SLACK
    def draw(self, s, cfg, x, y, w):
        cw_ = self._cw(w); sz = cfg.body; band = self._band(cfg, w)
        for i, (head, items) in enumerate(zip(self.header, self.cols)):
            cx = x + i * (cw_ + 0.3); fill = self.fills[i]
            b = rect(s, cx, y, cw_, band, fill, None)
            shape_text(b, [head], min(cfg.body, 17), WHITE if fill != HDR else PRIMARY, all_bold=True, align='l', margin=0.18)
            yy = y + band + 0.06
            for it in items:
                ih = n_lines(it, sz, cw_ - 0.5) * lh(sz) + 0.2
                dot = rect(s, cx + 0.12, yy + 0.1 + lh(sz) / 2 - 0.06, 0.12, 0.12, fill if fill != HDR else TEXT2, None, MSO_SHAPE.OVAL)
                textbox(s, cx + 0.4, yy + 0.1, cw_ - 0.5, ih - 0.1, [{'text': it, 'size': sz, 'after': 0}], sz)
                yy += ih
                seg(s, cx, yy, cx + cw_, yy, arrow=False, color=BORDER, w=0.75)

class Row(Block):
    """Children side by side: [(block, fraction)]."""
    def __init__(self, parts, gap=0.35): self.parts, self.gap = parts, gap
    def _ws(self, w):
        tot = w - self.gap * (len(self.parts) - 1); return [tot * f for _, f in self.parts]
    def h(self, cfg, w): return max(b.h(cfg, cw_) for (b, _), cw_ in zip(self.parts, self._ws(w)))
    def draw(self, s, cfg, x, y, w):
        for (b, _), cw_ in zip(self.parts, self._ws(w)):
            b.draw(s, cfg, x, y, cw_); x += cw_ + self.gap

# ------------------------------------------------------------------ slide -> blocks
def _blocks(sl, kinds):
    return [b for b in sl['blocks'] if b['kind'] in kinds]

def generic(b, cards_for_bullets=False):
    k = b['kind']
    if k == 'bullets':
        if cards_for_bullets: return Cards([split_lead(t) for t in b['items']])
        return Bullets(b['items'])
    if k == 'para': return Para(b['text'])
    if k == 'small': return Footnote(b['text'])
    if k == 'quote': return Claim(b['text'])
    if k == 'code': return Code(b['lines'])
    if k == 'table': return Table(b['rows'])
    if k == 'mermaid': return Diagram(b['src'])
    raise ValueError(k)

def _short_bullets(b, n=4, chars=170):
    return b['kind'] == 'bullets' and len(b['items']) <= n and all(len(plain(t)) <= chars for t in b['items'])

def p_table(sl):
    """table: tables as is; up to 3 bullets with lead-ins become cards (first candidate), else bullets."""
    def conv(cards):
        out = []
        for b in sl['blocks']:
            c = cards and b['kind'] == 'bullets' and len(b['items']) <= 3 and all(split_lead(t)[0] for t in b['items'])
            out.append(generic(b, c))
        return out
    return [conv(True), conv(False)]

def p_card_grid(sl):
    out = []
    for b in sl['blocks']:
        if b['kind'] == 'bullets': out.append(Cards([split_lead(t) for t in b['items']]))
        else: out.append(generic(b))
    # a claim reads as the conclusion: put it after the cards, before any footnote
    claims = [b for b in out if isinstance(b, Claim)]
    rest = [b for b in out if not isinstance(b, Claim)]
    if claims:
        k = len([b for b in rest if not b.pin_bottom])
        rest[k:k] = claims
    return [rest, [generic(b) for b in sl['blocks']]]

def p_statement(sl):
    claim = [Claim(b['text'], bump=8) for b in _blocks(sl, ('quote',))]
    other = [Cards([split_lead(t) for t in b['items']]) if b['kind'] == 'bullets' else generic(b)
             for b in sl['blocks'] if b['kind'] != 'quote']
    return [claim + other]

def _steps_from(sl):
    for b in sl['blocks']:
        if b['kind'] == 'bullets': return [split_lead(t) for t in b['items']]
        if b['kind'] == 'table': return [(r[0].replace('**', ''), ' '.join(r[1:])) for r in b['rows'][1:]]

def p_step_flow(sl):
    steps = Steps(_steps_from(sl)); used = False; out = []
    for b in sl['blocks']:
        if b['kind'] in ('bullets', 'table') and not used: out.append(steps); used = True
        else: out.append(generic(b))
    return [out]

def p_diagram(sl):
    def conv(cards):
        return [Cards([split_lead(t) for t in b['items']], cols=len(b['items']))
                if cards and _short_bullets(b) else generic(b) for b in sl['blocks']]
    return [conv(True), conv(False)]

def p_layer_stack(sl): return [[generic(b) for b in sl['blocks']]]

def _value_note(cell):
    t = plain(cell).strip()
    if t.count('(') == 1 and t.endswith(')'):
        v, _, n = t.partition(' (')
        return v.strip(), n[:-1].strip()
    return t, None

def p_kpi_row(sl):
    out = []; tables = _blocks(sl, ('table',)); paras = _blocks(sl, ('para',))
    if tables:
        rows = tables[0]['rows']; hdr = rows[0]
        tiles = []
        for r in rows[1:]:
            v, note = _value_note(r[1])
            if len(r) > 2: note = f'{hdr[2]}: {plain(r[2])}' + (f' · {note}' if note else '')
            tiles.append((plain(r[0]), v, note))
        claim_at = len(paras) - 1
        for b in sl['blocks']:
            if b['kind'] == 'table': out.append(Kpis(tiles, per_row=len(tiles) if len(tiles) <= 4 else 3))
            elif b['kind'] == 'para':
                out.append(Claim(b['text'], bump=2) if paras.index(b) == claim_at else Para(b['text']))
            else: out.append(generic(b))
        return [out]
    # from bullets: each bold run with a digit becomes a tile; the other bullets become cards
    tiles, rest = [], []
    for b in sl['blocks']:
        if b['kind'] != 'bullets': continue
        for t in b['items']:
            runs_ = re.findall(r'\*\*([^*]*\d[^*]*)\*\*', t)
            if runs_:
                for r in runs_:
                    m = re.match(r'^(\S+)\s*(.*)$', r); tiles.append((m.group(2), m.group(1), None))
                left = re.sub(r'\*\*[^*]*\d[^*]*\*\*', '', t)
                if len(re.sub(r'\b(and|run|on|it|of|the)\b', '', left).strip(' .,')) > 20: rest.append(t)
            else: rest.append(t)
    # tiles are label/value pairs: show value first
    tiles = [(lab, val, None) for lab, val, _ in tiles]
    kp = Kpis(tiles, per_row=1)
    cards = Cards([split_lead(t) for t in rest], cols=2)
    out = [Row([(kp, 0.28), (cards, 0.72)], gap=GUT)]
    out += [generic(b) for b in sl['blocks'] if b['kind'] != 'bullets']
    return [out]

def p_timeline(sl):
    out = []
    for b in sl['blocks']:
        if b['kind'] == 'table': out.append(Phases(b['rows'][0], [[c.replace('**', '') if i == 0 else c for i, c in enumerate(r)] for r in b['rows'][1:]]))
        elif b['kind'] == 'bullets' and all(split_lead(t)[0] for t in b['items']) and len(b['items']) <= 3:
            out.append(Cards([split_lead(t) for t in b['items']]))
        else: out.append(generic(b))
    return [out, [Phases(b['rows'][0], b['rows'][1:]) if b['kind'] == 'table' else generic(b) for b in sl['blocks']]]

def p_staircase(sl):
    out = []
    for b in sl['blocks']:
        if b['kind'] == 'table': out.append(Stairs(b['rows'][0], [[c.replace('**', '') if i == 0 else c for i, c in enumerate(r)] for r in b['rows'][1:]]))
        elif b['kind'] == 'bullets': out.append(Claim(b['items'][0], bump=0) if len(b['items']) == 1 else Bullets(b['items']))
        else: out.append(generic(b))
    return [out]

def p_compare(sl):
    out = []
    for b in sl['blocks']:
        if b['kind'] == 'table':
            hdr = b['rows'][0]; cols = [[r[i] for r in b['rows'][1:] if r[i]] for i in range(2)]
            out.append(Compare(hdr, cols))
        else: out.append(generic(b))
    return [out]

def p_paired_rows(sl):
    out = []
    for b in sl['blocks']:
        if b['kind'] == 'table':
            out.append(Pairs(b['rows'][0], [(r[0].replace('**', ''), r[1]) for r in b['rows'][1:]]))
        elif b['kind'] == 'bullets' and len(b['items']) <= 3: out.append(Cards([split_lead(t) for t in b['items']]))
        else: out.append(generic(b))
    return [out]

def p_appendix_table(sl): return [[generic(b) for b in sl['blocks']]]

PATTERNS = {'table': p_table, 'card-grid': p_card_grid, 'statement': p_statement, 'step-flow': p_step_flow,
            'diagram': p_diagram, 'layer-stack': p_layer_stack, 'kpi-row': p_kpi_row, 'timeline': p_timeline,
            'staircase': p_staircase, 'compare': p_compare, 'paired-rows': p_paired_rows,
            'appendix-table': p_appendix_table}
LEAD_PATTERNS = ('cover', 'section-divider')
