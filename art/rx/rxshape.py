"""From clay to car (plain Python with numpy): what the real rallycross cars share in their design.py. The shapes themselves stay in ../rx_clay, one file per car, as they were approved."""
from claykit import *

# what the colours of the clay become: material, and where a material has several, which of its plain colours
REAL = dict(chrome='metal_bright/chrome', metal='metal_bright/silver', metal_dark='metal_dark', trim='trim', dark='underbody', strap='interior/tan', red='caliper', white='lamp_reverse', amber='lamp_indicator', taillamp='lamp_tail', eye='lamp_glass', lampbed='lamp_reflector', gold='metal_bright/gold', rim='rim', card='interior/card', wood='interior/wood', fan='metal_bright/gold', wing='paint', root='interior/cream', crown='interior/three', leaf='interior/green')
W4N = ('FL', 'FR', 'RL', 'RR')


def real(bits, change=None):
    """bits(add) of the clay -> {'node/material/colour': solids}, without its wheels; change: other words for some keys 'node/material', or for a node wherever it stands"""
    P, out = {}, {}; bits(lambda k, *m: P.setdefault(k, []).extend(m))
    for key, ms in P.items():
        if key.startswith('wheel_'): continue
        node, mat = (change or {}).get(key, key).split('/', 1); node = (change or {}).get(node, node); mat = REAL.get(mat, mat); node = 'lamps_glass' if mat == 'lamp_glass' and node == 'lamps' else node; out.setdefault(node + '/' + mat, []).extend(map(outward, ms))
    return out


def rubber(lo, hi): return dict(tris=min(900, 60 + 125 * 2 * float(sum(np.subtract(hi, lo)))), fold=0)      # the rubber round a window: triangles by the length of its edge, or the long band along the sills takes them all
FREE_EDGES = True                                                           # ../shell/body.py
def four(**k): return {'%s_%s' % (n, t): v for n, v in k.items() for t in W4N}
def nodes(*own, but=()): return [n for n in [*own, 'glass', 'lamps', 'lamps_glass', 'interior', 'steering_wheel', 'hands', 'needle_rpm', 'needle_speed', *['wheel_' + t for t in W4N], *['caliper_' + t for t in W4N], *['flap_' + t for t in W4N], 'wiper_L', 'wiper_R', 'underbody', 'crew_driver'] if n not in but]
def shares(own1, own2):
    """which part of the triangles of the simpler models goes to which node"""
    return {'_lod1': dict(glass=2.0, lamps=5, lamps_glass=1.0, interior=9, steering_wheel=1.4, hands=.6, needle_rpm=.05, needle_speed=.05, wiper_L=.35, wiper_R=.35, underbody=5, crew_driver=4, **four(wheel=5.7, caliper=.4, flap=.2), **own1),
            '_lod2': dict(glass=2.0, lamps=4, lamps_glass=.8, interior=4, steering_wheel=.8, hands=.15, needle_rpm=.05, needle_speed=.05, wiper_L=.2, wiper_R=.2, underbody=4, crew_driver=3.6, **four(wheel=4.4, caliper=.15, flap=.15), **own2)}
