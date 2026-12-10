import re, json, subprocess, os, sys, shutil
sys.path.insert(0, '/tmp/loc969w')
import domtool
W = int(sys.argv[1]); F = int(sys.argv[2]); ONLY = sys.argv[3].split(',') if len(sys.argv) > 3 else None
VH = 800 if W == 360 else 915
RUN = '/tmp/loc969w/run%df%d/paper-render-work/html' % (W, F)
OUT = '/tmp/loc969w/frames/%df%d' % (W, F); os.makedirs(OUT, exist_ok=True)
ENV = {**os.environ}
CHROME = ENV['PAPER_RENDER_CHROME']
FLAGS = ['--headless=new', '--no-sandbox', '--disable-gpu', '--hide-scrollbars', '--allow-file-access-from-files', '--disable-dev-shm-usage']
CSS = '<style>html,body{margin:0}#pr-page{min-height:0!important;height:' + str(VH) + 'px!important;overflow:hidden}[data-pr-scroll]{min-height:0!important;overflow:hidden!important;flex:1 1 0%!important}div:has([data-pr-scroll]){min-height:0!important}@@EXTRA@@</style>'
MEAS = '''<script>window.addEventListener('load',function(){var go=function(){var sc=document.querySelector('[data-pr-scroll]'),ct=document.querySelector('[data-pr-scroll-content]');var o={};if(sc&&ct){o.vh=sc.getBoundingClientRect().height;o.ch=ct.getBoundingClientRect().height;}document.querySelectorAll('[data-m]').forEach(function(e){var b=e.getBoundingClientRect();o[e.getAttribute('data-m')]=[Math.round(b.left),Math.round(b.top),Math.round(b.width),Math.round(b.height)];});document.documentElement.setAttribute('data-sc',JSON.stringify(o));};if(document.fonts&&document.fonts.ready)document.fonts.ready.then(function(){setTimeout(go,80)});else go();});</script>'''
def run(args, **kw): return subprocess.run(args, capture_output=True, text=True, timeout=180, **kw)
def read(name): return open('%s/%s.html' % (RUN, name)).read()
def measure(path):
    r = run([CHROME] + FLAGS + ['--window-size=%d,1000' % W, '--virtual-time-budget=6000', '--dump-dom', 'file://' + path])
    m = re.search(r'data-sc="([^"]*)"', r.stdout)
    return json.loads(m.group(1).replace('&quot;', '"')) if m else {}
def shoot(path, out, height=None):
    height = height or VH
    r = run(['node', '/tmp/loc969w/snap.js', str(W), str(height), path, out]); return r.stdout.strip()
def frames(name, html, label, extra_css=''):
    """html: a full page with one scroll container. Returns the list of png paths (one per scroll position)."""
    base = html.replace('</head>', CSS.replace('@@EXTRA@@', extra_css) + '</head>').replace('</body>', MEAS + '</body>')
    p0 = '%s/%s.html' % (OUT, name); open(p0, 'w').write(base)
    m = measure(p0)
    vh, ch = m.get('vh', 0), m.get('ch', 0)
    maxs = max(0, round(ch - vh))
    step = max(120, int(vh - 100))
    offs = [0]
    while offs[-1] < maxs:
        offs.append(min(maxs, offs[-1] + step))
    outs = []
    for k, off in enumerate(offs):
        p = '%s/%s-%d.html' % (OUT, name, k + 1)
        open(p, 'w').write(base.replace('</head>', '<style>[data-pr-scroll-content]{transform:translateY(-%dpx)}</style></head>' % off))
        png = '%s/%s-%d.png' % (OUT, name, k + 1); shoot(p, png); outs.append(png)
    print(name, 'viewport', vh, 'content', ch, 'frames', len(outs), 'offsets', offs)
    return {'pngs': outs, 'vh': vh, 'ch': ch, 'offsets': offs, 'meas': m}
def inner_page(html):
    t = domtool.parse(html); b = [k for k in [k for k in t.kids if k.tag == 'html'][0].kids if k.tag == 'body'][0]
    page = [k for k in b.kids if k.attrs.get('id') == 'pr-page'][0]
    root = page.kids[0]; return html[root.start:root.end]

RESULT = {}
def want(n): return ONLY is None or n in ONLY

# 1. real logger, before
_r = [f for f in os.listdir(RUN) if f.startswith('010-ActiveWorkoutScreen')]
real_html = open('%s/%s' % (RUN, _r[0])).read() if _r else ''
if want('card-before') and real_html: RESULT['card-before'] = frames('card-before', real_html, 'card before')

# 1b. real logger with the new header, the LAST values as targets and the new lower part (spliced from real components)
def build_after():
    t = domtool.parse(real_html)
    sc = [n for n in iter_nodes(t) if n.attrs.get('data-pr-scroll-content')][0]
    focus = sc.kids[0].kids[0]
    assert len(focus.kids) == 5, len(focus.kids)
    header, table, prline, addset, nxt = focus.kids
    hdr = inner_page(read('m-cardHeader')); low = inner_page(read('m-cardLower'))
    tbl = real_html[table.start:table.end]
    pat = re.compile(r"(<div style=\"[^\"]*?)color:#5C6269;font-family:'Inter-Regular'([^\"]*\">)((?:Last )?\d+(?:\.\d+)?[  ]?×[  ]?\d+)</div>")
    n_last = 0
    def sub(m):
        nonlocal n_last; n_last += 1
        return m.group(1) + "color:#191B1E;font-family:'Inter-Medium'" + m.group(2) + '<span style="border-bottom:2px solid #F5A623;padding-bottom:1px">' + m.group(3) + '</span></div>'
    tbl = pat.sub(sub, tbl)
    print('LAST cells restyled:', n_last)
    out = real_html[:header.start] + hdr + tbl + real_html[prline.start:prline.end] + low + real_html[nxt.end:]
    return out
def iter_nodes(n):
    yield n
    for k in n.kids: yield from iter_nodes(k)
if want('card-after') and real_html: RESULT['card-after'] = frames('card-after', build_after(), 'card after')

# 2-4 detail screens
for key, scr in (('guide', 'm-guide'), ('history', 'm-history'), ('history-from-last', 'm-historyFromLast'), ('history-thin', 'm-historyThin'),
                 ('records', 'm-records'), ('records-all', 'm-recordsAll'), ('records-exact', 'm-recordsExact'), ('manage-all', 'm-manageAll'), ('records-since', 'm-recordsSince'), ('manage', 'm-manage')):
    if want(key): RESULT[key] = frames(key, read(scr), key)
# 5 settings
sreal = ([f for f in os.listdir(RUN) if f.startswith('079-SettingsWorkoutScreen')] or [''])[0]
if want('settings-before') and sreal: RESULT['settings-before'] = frames('settings-before', open('%s/%s' % (RUN, sreal)).read(), 'settings before')
if want('settings-after'): RESULT['settings-after'] = frames('settings-after', read('m-settingsAfter'), 'settings after')
json.dump({k: {'pngs': v['pngs'], 'vh': v['vh'], 'ch': v['ch'], 'offsets': v['offsets']} for k, v in RESULT.items()}, open('%s/result.json' % OUT, 'w'), indent=1)
