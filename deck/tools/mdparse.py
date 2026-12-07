"""Parse deck/intent-to-ship.md (Marp) into a list of slide dicts.

slide = {n, lead, pattern, title, level, subtitle, here:{act, layers:[(name, active)]}, blocks:[...], notes}
pattern comes from a `<!-- pattern: name -->` comment (names are defined in deck/SLIDE.md).
block kinds: bullets(items), table(rows), mermaid(src), code(lang, lines), quote(text), small(text), para(text)
"""
import re

def _cells(line):
    s = line.strip()
    if s.startswith('|'): s = s[1:]
    if s.endswith('|'): s = s[:-1]
    return [c.strip() for c in s.split('|')]

def clean_inline(t):
    return t.replace('&nbsp;', ' ').strip()

def parse(path):
    src = open(path, encoding='utf-8').read()
    # drop frontmatter
    assert src.startswith('---\n')
    end = src.index('\n---\n', 4)
    body = src[end + 5:]
    chunks = re.split(r'\n---\n', body)
    slides = []
    for ch in chunks:
        lines = ch.strip('\n').split('\n')
        sl = {'n': len(slides) + 1, 'lead': False, 'pattern': None, 'title': None, 'level': None, 'subtitle': None,
              'here': None, 'blocks': [], 'notes': None}
        i = 0
        while i < len(lines):
            ln = lines[i]
            st = ln.strip()
            if not st:
                i += 1; continue
            if st == '<!-- _class: lead -->':
                sl['lead'] = True; i += 1; continue
            m = re.fullmatch(r'<!--\s*pattern:\s*([a-z0-9-]+)\s*-->', st)
            if m:
                sl['pattern'] = m.group(1); i += 1; continue
            if st.startswith('<!--'):
                buf = [st[4:]]
                while '-->' not in buf[-1]:
                    i += 1; buf.append(lines[i])
                buf[-1] = buf[-1][:buf[-1].index('-->')]
                sl['notes'] = '\n'.join(b.strip() for b in buf).strip()
                i += 1; continue
            m = re.match(r'^(#{1,3}) (.*)$', st)
            if m:
                lvl = len(m.group(1))
                if lvl == 3: sl['subtitle'] = m.group(2)
                else: sl['title'] = m.group(2); sl['level'] = lvl
                i += 1; continue
            if st.startswith('```'):
                lang = st[3:].strip(); body_ = []
                i += 1
                while not lines[i].strip().startswith('```'):
                    body_.append(lines[i]); i += 1
                i += 1
                if lang == 'mermaid': sl['blocks'].append({'kind': 'mermaid', 'src': '\n'.join(body_)})
                else: sl['blocks'].append({'kind': 'code', 'lang': lang, 'lines': body_})
                continue
            if st.startswith('|'):
                rows = []
                while i < len(lines) and lines[i].strip().startswith('|'):
                    c = _cells(lines[i])
                    if not all(re.fullmatch(r':?-{3,}:?', x) for x in c): rows.append(c)
                    i += 1
                sl['blocks'].append({'kind': 'table', 'rows': rows}); continue
            if st.startswith('- '):
                items = []
                while i < len(lines) and lines[i].strip().startswith('- '):
                    items.append(lines[i].strip()[2:]); i += 1
                sl['blocks'].append({'kind': 'bullets', 'items': items}); continue
            if st.startswith('> '):
                sl['blocks'].append({'kind': 'quote', 'text': st[2:]}); i += 1; continue
            m = re.fullmatch(r'<span class="here">(.*)</span>', st)
            if m:
                txt = clean_inline(m.group(1))
                act, _, rest = txt.partition('|')
                layers = []
                for part in rest.split('›'):
                    part = part.strip()
                    mb = re.fullmatch(r'<b>(.*)</b>', part)
                    layers.append((mb.group(1) if mb else part, bool(mb)))
                assert len(layers) == 7, (sl['n'], layers)
                sl['here'] = {'act': act.strip(), 'layers': layers}
                i += 1; continue
            m = re.fullmatch(r'<span class="small">(.*)</span>', st)
            if m:
                sl['blocks'].append({'kind': 'small', 'text': clean_inline(m.group(1))}); i += 1; continue
            sl['blocks'].append({'kind': 'para', 'text': clean_inline(st)}); i += 1
        slides.append(sl)
    return slides

# ---------------------------------------------------------------- mermaid
_NODE = re.compile(r'^([A-Za-z0-9_]+)\s*(?:\[\"(.*?)\"\]|\{\{\"(.*?)\"\}\})?$')
_ARROW = re.compile(r'\s*(?:--\s*"([^"]*)"\s*-->|-->)\s*')

def signature(src):
    """Stable key for a Mermaid block: its node ids in order of first use."""
    return ','.join(mermaid(src)[2])

def mermaid(src):
    """Return (direction, nodes{id:(label, shape)}, edges[(a,b,label)])."""
    lines = [l.strip() for l in src.split('\n') if l.strip()]
    direction = lines[0].split()[1]
    nodes, order, edges = {}, [], []
    def ref(tok):
        m = _NODE.match(tok.strip())
        assert m, tok
        nid = m.group(1)
        if m.group(2) is not None: nodes[nid] = (m.group(2).replace('<br/>', '\n'), 'box')
        elif m.group(3) is not None: nodes[nid] = (m.group(3).replace('<br/>', '\n'), 'gate')
        if nid not in order: order.append(nid)
        return nid
    for l in lines[1:]:
        parts = _ARROW.split(l)
        # split yields: node, label|None, node, label|None, node ...
        toks = parts[0::2]; labels = parts[1::2]
        ids = [ref(t) for t in toks]
        for k in range(len(ids) - 1):
            edges.append((ids[k], ids[k + 1], labels[k]))
    return direction, nodes, order, edges
