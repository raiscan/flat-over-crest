"""The figures of all machines in the terms of src/sim/shed/bikes.ts, src/shared/bikes.ts, src/sim/tuning.ts and CAR_SPEC, written into README.md between its two marks. What the models know (wheelbase, wheels, rake, grips, eyes, size) comes from them, the rest from machines.json.
python3 figures.py    after the shapes have been built"""
import json, os
import numpy as np
HERE = os.path.dirname(os.path.abspath(__file__)); M = json.load(open(HERE + '/machines.json')); g = 9.81; RIDER = 75
f = lambda v, n=3: ('%.*f' % (n, v)).rstrip('0').rstrip('.').replace('0.', '.', 1) if abs(v) < 1 else ('%.*f' % (n, v)).rstrip('0').rstrip('.') if '.' in '%.*f' % (n, v) else '%d' % round(v)
A, B, C, D = [], [], [], []
for k, m in M.items():
    b = m.get('bike'); q = json.load(open(HERE + '/work/%s.facts.json' % k)) if b else None
    curve = np.array(m['torque'], float); kw = max(t * r / 9549 for r, t in curve); mass = m['kerb'] + (RIDER if b else 200); drag = m['drag']; v = np.linspace(5, 100, 4000); top = v[np.argmin(np.abs(kw * 900 - (mass * g * m.get('roll', .015) + drag * v * v) * v))] * 3.6; print('%-12s %.1f kW, by the air %.0f km/h, last gear %d, %.0f W/kg' % (k, kw, top, m['speeds'][-1], kw * 1000 / mass))
    if not b:
        t = m['truck']; droop = t['travel'] * .40; D.append('| %s | %s, %s | %s, %s | %d | %s | %s | %d, %d, %d | %d | %s, %s | %s | %d | %s | %s |' % (m['name'].split(' ', 1)[1], f(t['wheelbase']), f(t['track']), f(t['wheel'][0]), f(t['wheel'][1]), mass, f(t['front']), f(t['cg']), mass * (t['long'] ** 2 + 6) / 12, mass * (t['long'] ** 2 + 9) / 12, mass * 1.1, round(mass * g / (4 * droop * .92), -3), f(droop), f(t['travel'] - droop), f(drag, 1), round(mass * 7.5, -2), f(t['rearShare']), ', '.join('%d' % x for x in m['speeds']))); continue
    wb, tr = q['wheelbase'], sum(b['travel']) / 2; droop = tr * .34; spring = mass * g / (4 * droop * .92) if tr > .05 else mass * g / (4 * .012); c = np.sqrt(spring * mass / 4); s = b.get('step', 1000); n = int(np.ceil(m['limit'] / s)) + 1; T = np.interp(np.arange(n) * s, np.r_[0, curve[:, 0]] if curve[0, 0] else curve[:, 0], np.r_[curve[0, 1] * .62, curve[:, 1]] if curve[0, 0] else curve[:, 1])
    A.append('| %s | %s | %d | %s | %s | %s | %d, %d, %d | %d, %d, %d | %s, %s | %s | %d, %s | %s | %d |' % (m['name'].split(' ', 1)[1], b['after'], mass, f(b['front']), f(b['cg']), f(b['belly']), .155 * mass * wb ** 2, .192 * mass * wb ** 2, .36 * mass * b['cg'] ** 2, spring, .857 * c, 1.294 * c, f(droop), f(tr - droop), f(drag), round(mass * b['brake'], -1), f(b['bias']), f(b['lock']), b['lean']))
    B.append('| %s | %d | %s | %s | %s |' % (m['name'].split(' ', 1)[1], m['limit'], ', '.join('%d' % x for x in m['revs']), ', '.join('%d' % x for x in m['speeds']), ', '.join(f(t, 1 if T.max() < 60 else 0) for t in T)))
    C.append('| %s | %s | [%s, %s] | [%s, %s, %s] | %s | %s, %s | [%s, %s] | [%s] | [0, %s, %s] | %s |' % (m['name'].split(' ', 1)[1], f(q['rake']), *map(f, b['pivot']), f(q['hand'][0]), f(q['hand'][2]), f(-q['hand'][1]), f(wb), f(q['radius']), f(b['tyres'][0] / 2), f(q['rear']), f(b['tyres'][1] / 2), ', '.join(f(x, 2) for x in (q['size'][0], q['size'][2], q['size'][1])), f(q['eye'][2], 2), f(-q['eye'][1], 2), f(q['trail'])))
text = '''**Weight and springs** (`chassis`, `steering`; `mass` with a rider of 75 kg; inertias and dampers are theirs, scaled by weight and size)

| | After | mass | front | cg | belly | yaw, pitch, roll inertia | spring, compression, rebound | droop, bump | drag | brake, frontBias | lock | leans to, degrees |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
%s

**Engine** (`drive`; `speeds` begins with reverse, as theirs do: the bikes that have none are pushed with the feet)

| | limit | idle, launch, shiftDown, shiftUp, resume | speeds | torque, every 1000 rpm from 0 |
|---|---|---|---|---|
%s

**Shape** (`FRAME` and `CAR_SPEC`; heights and places behind the middle, as in their files)

| | rake | pivot | grip | wheelbase | radius, tyre | rear | size | eye | trail |
|---|---|---|---|---|---|---|---|---|---|
%s

**The trucks** (`CAR_SPEC` and `tuning.ts`; `mass` with a crew of two and their tools; `diesel: true`; idle, launch, shiftDown, shiftUp, resume and the limit stand in `machines.json`)

| | wheelbase, track | radius, tyre | mass | front | cg | yaw, pitch, roll inertia | spring | droop, bump | drag | brake | rearShare | speeds |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
%s
''' % tuple('\n'.join(x) for x in (A, B, C, D))
P = HERE + '/README.md'; s = open(P, encoding='utf8').read(); a, e = '<!-- figures -->\n', '<!-- end of figures -->'
if a in s: i, j = s.index(a) + len(a), s.index(e); open(P, 'w', encoding='utf8', newline='\n').write(s[:i] + '\n' + text + '\n' + s[j:])
