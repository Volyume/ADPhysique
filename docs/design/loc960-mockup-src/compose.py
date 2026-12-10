import os, json, subprocess, sys
REPO = open('/tmp/loc969w/repo.txt').read().strip()
FR = '/tmp/loc969w/frames'; PDF = '/tmp/loc969w/pdf/out'; OUT = '/tmp/loc969w/final'
FONT = ''.join('@font-face{font-family:"%s";src:url("file://%s/assets/fonts/%s.ttf");font-weight:%d}' % (n, REPO, n, w) for n, w in (('Inter-Regular', 400), ('Inter-Medium', 500), ('Inter-SemiBold', 600)))
CSS = FONT + 'body{margin:0;background:#f4f5f5;font-family:Inter-Regular;color:#191B1E}.row{display:flex;gap:20px;align-items:flex-start;padding:16px}.col{display:flex;flex-direction:column;gap:6px}.cap{font-family:Inter-SemiBold;font-size:13px}.sub{font-size:12px;color:#5C6269}.frame{width:360px;height:800px;border-radius:14px;overflow:hidden;box-shadow:0 0 0 1px #cfd1d3;background:#fff}.frame img{width:360px;height:800px;display:block}.pdf{overflow:hidden;border-radius:14px;box-shadow:0 0 0 1px #cfd1d3;background:#fff}.arrow{align-self:center;font-size:28px;color:#5C6269;padding:0 2px}.mini{width:198px;height:440px;border-radius:10px;overflow:hidden;box-shadow:0 0 0 1px #cfd1d3}.mini img{width:198px;height:440px;display:block}.note{font-size:12px;color:#5C6269;max-width:198px}'
def pdfcrop(page, x0, y0, x1, y1, scale):
    w, h = (x1 - x0), (y1 - y0)
    return '<div class="pdf" style="width:%dpx;height:%dpx"><img src="file://%s/page-0%d.png" style="width:%dpx;margin:-%dpx 0 0 -%dpx;display:block"></div>' % (w * scale, h * scale, PDF, page, 1347 * scale, y0 * scale, x0 * scale)
def phone_pdf(page): return pdfcrop(page, 82, 152, 427, 884, 1.09)
def col(cap, sub, img, mini=False):
    return '<div class="col"><div class="cap">%s</div><div class="sub">%s</div><div class="%s"><img src="file://%s"></div></div>' % (cap, sub, 'mini' if mini else 'frame', img)
def page(name, html, w, h):
    p = '/tmp/loc969w/compose/%s.html' % name
    open(p, 'w').write('<!doctype html><meta charset="utf-8"><style>%s</style><body>%s</body>' % (CSS, html))
    r = subprocess.run(['node', '/tmp/loc969w/snap.js', str(w), str(h), p, '%s/%s.png' % (OUT, name)], capture_output=True, text=True)
    print(name, r.stdout.strip(), r.stderr[-200:])
def f(n, k): return '%s/360f1/%s-%d.png' % (FR, n, k)
def pdfcol(cap, sub, page_no): return '<div class="col"><div class="cap">%s</div><div class="sub">%s</div>%s</div>' % (cap, sub, phone_pdf(page_no))
H = 960
# pairs (360 x 800, device scale 2) : the owner's PDF page beside what the production components draw
page('LOC969r2-S1-pair-card-360', '<div class="row">%s%s%s%s</div>' % (pdfcol('PDF page 02', 'the owner\'s drawing', 2), col('Today, as on main', 'real logger render, opens', f('card-before', 1)), col('Revised, on open', 'real logger + new header, LAST targets', f('card-after', 1)), col('Revised, scrolled 267', 'plan note, rest timer, previous / next', f('card-after', 2))), 376 + 3 * 360 + 4 * 20 + 32, 880)
page('LOC969r2-S2-pair-guide-360', '<div class="row">%s%s</div>' % (pdfcol('PDF page 03', 'the owner\'s drawing', 3), col('Guide, on open', 'content ends inside the viewport', f('guide', 1))), 376 + 360 + 3 * 20 + 16, 880)
page('LOC969r2-S3-pair-history-360', '<div class="row">%s%s%s</div>' % (pdfcol('PDF page 04', 'the owner\'s drawing', 4), col('History, on open', 'last session first', f('history', 1)), col('History, scrolled 391', 'chart, previous sessions, load older', f('history', 2))), 376 + 2 * 360 + 4 * 20 + 16, 880)
page('LOC969r2-S4-pair-records-360', '<div class="row">%s%s%s</div>' % (pdfcol('PDF page 05', 'the owner\'s drawing', 5), col('Records, on open', 'two by two, reps in your range', f('records', 1)), col('Records, scrolled 47', 'best reps by weight, manage records', f('records', 2))), 376 + 2 * 360 + 4 * 20 + 16, 880)
page('LOC969r2-S5-pair-settings-360', '<div class="row">%s%s%s%s</div>' % (pdfcol('PDF page 06', 'the owner\'s drawing', 6), col('Today, as on main', 'real settings render, opens', f('settings-before', 1)), col('Revised, on open', 'session length on one row, Minutes, tab bar kept', f('settings-after', 1)), col('Revised, scrolled 50', 'Manage all records row', f('settings-after', 2))), 376 + 3 * 360 + 4 * 20 + 32, 880)
# journey
j = '<div class="row" style="align-items:flex-start"><div class="col"><div class="cap">PDF page 07</div><div class="sub">the owner\'s journey</div>%s</div>' % pdfcrop(7, 56, 160, 462, 650, 1)
steps = [('1. Active workout', 'tap Guide, History or Records', f('card-after', 1)), ('2. Guide', 'fixed tabs, back "Workout"', f('guide', 1)), ('3. History', 'same screen, tab switch', f('history', 1)), ('4. Records', 'same screen, tab switch', f('records', 1)), ('5. Return to workout', 'footer button, back gesture or system back: same exercise, same inputs and scroll position; the rest timer keeps running in the footer meanwhile', f('card-after', 1))]
for i, (c, s, img) in enumerate(steps):
    j += ('<div class="arrow">→</div>' if i else '<div class="arrow">→</div>') + col(c, s, img, mini=True).replace('<div class="sub">%s</div>' % s, '<div class="note">%s</div>' % s)
j += '</div>'
page('LOC969r2-S6-journey-360', j, 460 + 5 * 290 + 40, 640)
e = '<div class="row" style="align-items:flex-start">'
ents = [('LAST value (set 2)', 'opens History at that exact session; "Use ... for set 2" is a separate button', f('history-from-last', 1)), ('Estimated 1RM', 'opens Records', f('records', 1)), ('PR badge / "A PR if you hit it"', 'opens Records at the record just beaten (state drawn after approval)', f('records', 1)), ('Settings > Manage all records', 'the all-exercises version: back "Workout settings", no workout footer, tab bar kept', f('manage-all', 1))]
for i, (c, s, img) in enumerate(ents):
    e += col(c, s, img, mini=True).replace('<div class="sub">%s</div>' % s, '<div class="note">%s</div>' % s)
e += '</div>'
page('LOC969r2-S6-entry-points-360', e, 4 * 230 + 60, 640)
