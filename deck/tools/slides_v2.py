"""v2 slide specs: native diagram layouts for each Mermaid block in deck/intent-to-ship.md.

Node text and edges come from the md (mdparse.mermaid); this module only decides positions.
Keyed by mdparse.signature (the node ids in order). Each entry: (height_in_inches, draw(s, g, x, y, w)).
"""
from pptx.enum.shapes import MSO_SHAPE
from pptx.enum.text import MSO_ANCHOR
from render_v2 import *

def _lab(g, k): return g[1][k][0]
def _kind(g, k): return g[1][k][1]

# ---- slide 3: a plain linear chain -> chevrons
def d3(s, g, x, y, w):
    ids = g[2]; n = len(ids); h = 0.95
    cw_ = (w + 0.18 * (n - 1)) / n
    for k, nid in enumerate(ids):
        shp = MSO_SHAPE.PENTAGON if k == 0 else MSO_SHAPE.CHEVRON
        last = k == n - 1
        r = rect(s, x + k * (cw_ - 0.18), y, cw_, h, ACCENT if last else HDR, ACCENT if last else PRIMARY, shp, 1)
        r.adjustments[0] = 0.28
        shape_text(r, [_lab(g, nid)], 16, WHITE if last else PRIMARY, all_bold=True, margin=0.05)
        r.text_frame.margin_left = Inches(0.32 if k else 0.12)

# ---- slide 7: seven stacked layers, read bottom up
def d7(s, g, x, y, w):
    ids = g[2]; n = len(ids)
    gap, rh = 0.17, 0.6
    for k, nid in enumerate(ids):           # L1 is drawn at the bottom
        yy = y + (n - 1 - k) * (rh + gap)
        title, desc = _lab(g, nid).split('\n', 1)
        num, _, name = title.partition(' · ')
        bar = rect(s, x, yy, w, rh, SURFACE, BORDER)
        badge = rect(s, x, yy, 0.62, rh, PRIMARY, PRIMARY)
        shape_text(badge, [num], 20, WHITE, all_bold=True)
        tb = textbox(s, x + 0.8, yy, 3.0, rh, [{'text': name, 'size': 18, 'bold': True, 'color': PRIMARY, 'after': 0}],
                     anchor=MSO_ANCHOR.MIDDLE)
        textbox(s, x + 3.85, yy, w - 4.0, rh, [{'text': desc, 'size': 15, 'after': 0}], anchor=MSO_ANCHOR.MIDDLE)
        if k < n - 1:                       # arrow up into the layer above
            cx = x + 0.31
            seg(s, cx, yy, cx, yy - gap, arrow=True, color=ACCENT, w=2)

# ---- slide 8: the flow in two rows, gates as hexagons
def d8(s, g, x, y, w):
    ids = g[2]
    row1, row2 = ids[:6], ids[6:]
    bw, bh, vgap = 1.72, 0.82, 0.5
    gap = (w - 6 * bw) / 5
    boxes = {}
    for k, nid in enumerate(row1):
        boxes[nid] = node(s, x + k * (bw + gap), y, bw, bh, _lab(g, nid), _kind(g, nid), 14)
    y2 = y + bh + vgap
    for k, nid in enumerate(row2):
        boxes[nid] = node(s, x + k * (bw + gap), y2, bw, bh, _lab(g, nid), _kind(g, nid), 14)
    for a, b, _ in g[3]:
        A, Bx = boxes[a], boxes[b]
        if abs(A[1] - Bx[1]) < 0.01: seg(s, *R(A), *L(Bx))
        else:  # wrap from end of row 1 to start of row 2
            p1 = B(A); mid = y + bh + vgap / 2; p4 = T(Bx)
            path(s, [p1, (p1[0], mid), (p4[0], mid), p4])

# ---- slide 14: OS -> SEM -> CP -> R, plus OS -> CP over the top
def d14(s, g, x, y, w):
    ids = g[2]; bw, bh = 2.45, 0.85; top = y + 0.35
    gap = (w - 4 * bw) / 3
    bx = {nid: node(s, x + k * (bw + gap), top, bw, bh, _lab(g, nid), 'dark' if nid == 'R' else 'box', 15)
          for k, nid in enumerate(ids)}
    for a, b, _ in g[3]:
        A, Bx = bx[a], bx[b]
        if (a, b) == ('OS', 'CP'):
            p1 = (A[0] + A[2] * 0.7, A[1]); p4 = (Bx[0] + Bx[2] * 0.3, Bx[1])
            path(s, [p1, (p1[0], y + 0.08), (p4[0], y + 0.08), p4])
        else: seg(s, *R(A), *L(Bx))

# ---- slide 17: work order -> builder -> report -> engine -> reviewer, fail loop underneath
def d17(s, g, x, y, w):
    ws = {'W': 1.95, 'B': 1.95, 'H': 1.85, 'E': 3.2, 'R': 1.25}; bh = 1.15
    gap = (w - sum(ws.values())) / 4
    bx = {}; cx = x
    for nid in g[2]:
        bx[nid] = node(s, cx, y, ws[nid], bh, _lab(g, nid), 'dark' if nid == 'E' else 'box', 14)
        cx += ws[nid] + gap
    for a, b, lab in g[3]:
        A, Bx = bx[a], bx[b]
        if (a, b) == ('E', 'B'):
            low = y + bh + 0.35
            path(s, [B(A), (B(A)[0], low), (B(Bx)[0], low), B(Bx)], color=DANGER)
            label(s, B(Bx)[0] + 0.2, low + 0.02, B(A)[0] - B(Bx)[0] - 0.4, lab, 14, DANGER)
        else:
            seg(s, *R(A), *L(Bx))
            if lab: label(s, A[0] + A[2], y + bh / 2 - 0.34, gap, lab, 13, SUCCESS)

# ---- slide 23: theme -> initiative -> feature, which forks to stories and tasks
def d23(s, g, x, y, w):
    bw, bh = 2.65, 0.82; gap = (w - 4 * bw) / 3; vg = 0.18
    mid = y + (bh + vg / 2) - bh / 2
    bx = {}
    for k, nid in enumerate(['T', 'E', 'F']):
        bx[nid] = node(s, x + k * (bw + gap), mid, bw, bh, _lab(g, nid), 'dark' if nid == 'F' else 'box', 14)
    bx['S'] = node(s, x + 3 * (bw + gap), y, bw, bh, _lab(g, 'S'), 'box', 14)
    bx['W'] = node(s, x + 3 * (bw + gap), y + bh + vg, bw, bh, _lab(g, 'W'), 'box', 14)
    for a, b, _ in g[3]:
        A, Bx = bx[a], bx[b]
        if a == 'F':
            p1 = R(A); jx = p1[0] + gap / 2; p4 = L(Bx)
            path(s, [p1, (jx, p1[1]), (jx, p4[1]), p4])
        else: seg(s, *R(A), *L(Bx))

# ---- slide 28: flag -> test -> few -> all, rollback below "few"
def d28(s, g, x, y, w):
    bw, bh = 2.45, 0.85; gap = (w - 4 * bw) / 3
    bx = {}
    for k, nid in enumerate(['F', 'T', 'N', 'A']):
        bx[nid] = node(s, x + k * (bw + gap), y, bw, bh, _lab(g, nid), 'box', 15)
    nx = bx['N']
    bx['X'] = node(s, nx[0], y + bh + 0.6, bw, bh, _lab(g, 'X'), 'danger', 15)
    for a, b, lab in g[3]:
        A, Bx = bx[a], bx[b]
        if b == 'X':
            seg(s, *B(A), *T(Bx), color=DANGER)
            label(s, A[0] - 3.05, y + bh + 0.13, 2.95, lab, 14, DANGER, align='r')
        else: seg(s, *R(A), *L(Bx))

# ---- appendix C: architecture, top to bottom
def dC(s, g, x, y, w):
    bh, vg = 0.78, 0.36
    cw3 = 3.5; gap3 = (w - 3 * cw3) / 2
    xs3 = [x + k * (cw3 + gap3) for k in range(3)]
    wide = 6.2; xc = x + (w - wide) / 2
    span = xs3[1] + cw3 - xs3[0]
    pos = {
        'CP': (xc, y, wide), 'EN': (xc, y + bh + vg, wide),
        'PM': (xs3[0], y + 2 * (bh + vg), cw3), 'BF': (xs3[1], y + 2 * (bh + vg), cw3), 'GR': (xs3[2], y + 2 * (bh + vg), cw3),
        'RN': (xs3[0], y + 3 * (bh + vg), span), 'CTX': (xs3[0], y + 4 * (bh + vg), span),
    }
    kinds = {'EN': 'dark', 'GR': 'dark'}
    bx = {k: node(s, px, py, pw, bh, _lab(g, k), kinds.get(k, 'box'), 14) for k, (px, py, pw) in pos.items()}
    for a, b, lab in g[3]:
        A, Bx = bx[a], bx[b]
        if abs(A[1] - Bx[1]) < 0.01:
            seg(s, *R(A), *L(Bx))
            if lab: label(s, A[0] + A[2], A[1] + bh / 2 + 0.1, gap3, lab, 13, TEXT2, h=0.45)
        elif a == 'EN':
            p1 = B(A); p4 = T(Bx); mid = A[1] + bh + vg / 2
            if abs(p1[0] - p4[0]) < 0.01: seg(s, *p1, *p4)
            else: path(s, [p1, (p1[0], mid), (p4[0], mid), p4])
        elif b == 'RN':
            seg(s, B(A)[0], B(A)[1], B(A)[0], Bx[1])
        else:
            seg(s, *B(A), *T(Bx))

# keyed by the Mermaid block's node ids in order (mdparse.signature), so inserting slides never breaks the mapping
DIAGRAMS = {'I,S,D,B,Q,R,M': (0.95, d3), 'L1,L2,L3,L4,L5,L6,L7': (7 * 0.6 + 6 * 0.17, d7),
            'I,T,FR,C,TO,S,SF,B,AC,R,OC': (0.82 * 2 + 0.5, d8), 'OS,SEM,CP,R': (1.2, d14),
            'W,B,H,E,R': (1.15 + 0.75, d17), 'T,E,F,S,W': (0.82 * 2 + 0.18, d23), 'F,T,N,A,X': (0.85 * 2 + 0.6, d28),
            'CP,EN,PM,BF,GR,RN,CTX': (0.78 * 5 + 0.36 * 4, dC)}
