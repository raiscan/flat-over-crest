"""Big Dripper inside: the machine with two levers, tower of wafers, sauce bottles, tubs in a row; and a small wobbling cone on the dashboard."""
from interior import *
import special
from pk import NODE_ORIGIN

WX = -0.905                                                                  # inside of the left wall
WT = 1.170                                                                   # height of the worktop
ICE = ('pink', 'mint', 'cream', 'choc', 'yellow', 'orange')


def floor(b):
    for y0, y1, w in ((-0.02, -0.91, 0.90), (-0.91, -1.78, 0.55), (-1.78, YB_END, 0.86)):
        cloth(b, [[(x, y, FLOOR + 0.002) for x in np.linspace(-w, w, 5)] for y in np.linspace(y1, y0, 3)], PLANKS, 0.60, UPV)
    for sx in (-1, 1): wheel_box(b, sx, 'interior', IP['white']); long_rail(b, sx)


def tub(b, x, y, z, c, heap):
    b.lathe([(0.060, -0.075), (0.068, -0.002), (0.0715, 0.0), (0.0715, 0.004), (0.066, 0.004), (0.0655, -0.004)], T((x, y, z)), 'metal_bright', segs=22).pal(MP['chrome'])
    rows = [[(x + 0.0655 * k * math.cos(a), y + 0.0655 * k * math.sin(a), z - 0.006 + heap * (1 - k * k) + 0.0045 * math.sin(3 * a + x * 40) * k * (1 - k) * 4) for a in np.linspace(0, 2 * math.pi, 19)] for k in (1.0, 0.72, 0.42, 0.02)]; b.grid(rows, 'interior').orient_last(UPV).pal(EP[c])


def kitchen(b):
    # worktop along the window, cupboards below it
    b.box((0.560, 1.480, 0.024), T((WX + 0.290, -0.900, WT - 0.012)), 'interior', bevel=0.005).pal(IP['white']); b.box((0.500, 1.440, 0.56), T((WX + 0.270, -0.900, 0.86)), 'interior', bevel=0.008).pal(EP['mint']); b.tube([(WX + 0.573, y, WT - 0.012) for y in (-1.640, -0.160)], 1.0, 'metal_bright', segs=6, squash=(0.0125, 0.0040)).pal(MP['chrome'])
    # the machine: a bright box with two levers that looks out of the window
    c = Vector((WX + 0.335, -0.800, WT)); b.box((0.330, 0.430, 0.520), T(c + Vector((0.02, 0, 0.260))), 'metal_bright', bevel=0.022, seg=3).pal(MP['silver']); f = c.x - 0.145
    b.box((0.030, 0.400, 0.130), T((f - 0.010, c.y, WT + 0.420)), 'interior', bevel=0.010).pal(EP['pink']); b.box((0.110, 0.360, 0.018), T((f - 0.055, c.y, WT + 0.045)), 'metal_bright', bevel=0.005).pal(MP['chrome'])
    for k in range(5): b.box((0.004, 0.330, 0.004), T((f - 0.095 + 0.020 * k, c.y, WT + 0.056)), 'interior').pal(IP['dark'])
    for sy, col in ((-1, 'pink'), (1, 'cream')):
        y = c.y + sy * 0.095; b.cyl(0.026, 0.026, 0.075, T((f - 0.030, y, WT + 0.315)) @ Z2X, 'metal_bright', segs=18).pal(MP['chrome']); b.lathe([(0.0005, -0.062), (0.014, -0.060), (0.021, -0.030), (0.027, -0.010), (0.027, 0.012), (0.0005, 0.016)], T((f - 0.050, y, WT + 0.300)), 'metal_bright', segs=18).pal(MP['chrome'])
        a = Vector((f - 0.058, y, WT + 0.330)); e = a + Vector((-0.045, 0, 0.135)); b.tube([a, a.lerp(e, 0.5), e], 0.0070, 'metal_bright', segs=8).pal(MP['chrome']); b.sphere(0.0195, T(e), 'interior', u=16, v=10).pal(EP['choc'] if sy < 0 else IP['red'])
        b.tube(smooth([(f - 0.050, y, WT + 0.236), (f - 0.049, y + 0.002, WT + 0.215), (f - 0.051, y - 0.002, WT + 0.196)], 6), 0.0125, 'interior', segs=10, scale=[1, 0.95, 0.9, 0.75, 0.5, 0.15]).pal(EP[col])                                          # it always drips
    b.box((0.012, 0.150, 0.045), T((f - 0.024, c.y, WT + 0.425)), 'interior', bevel=0.003).pal(IP['white'])
    # wafers stacked into each other: two towers, one leans
    for x, y, lean, n in ((WX + 0.150, -0.330, 0.05, 15), (WX + 0.260, -0.390, -0.09, 11)):
        M = T((x, y, WT + 0.006)) @ RX(lean); b.lathe([(0.046, -0.004), (0.046, 0.0), (0.0005, 0.0)], M, 'metal_bright', segs=18).pal(MP['chrome'])
        for k in range(n):
            z = 0.028 * k; b.lathe([(0.016, z), (0.019, z + 0.004), (0.034, z + 0.088), (0.037, z + 0.092), (0.037, z + 0.112), (0.034, z + 0.112)] if k == n - 1 or k == 0 else [(0.0345, z + 0.088), (0.037, z + 0.092), (0.037, z + 0.112), (0.034, z + 0.112)], M, 'interior', segs=16, uvrect=(0.0, WAFM[1], 0.5, WAFM[3]))
    # sauce bottles with pointed caps
    for k, (cn, cap) in enumerate((('sauce', 'cream'), ('choc', 'cream'), ('yellow', 'cream'))):
        uv = IP['red'] if cn == 'sauce' else EP[cn]; b.lathe([(0.0005, 0.0), (0.028, 0.0), (0.030, 0.006), (0.030, 0.115), (0.026, 0.132), (0.016, 0.140)], T((WX + 0.120, -1.115 - 0.078 * k, WT)), 'interior', segs=18).pal(uv); b.lathe([(0.019, 0.138), (0.019, 0.152), (0.006, 0.188), (0.004, 0.200), (0.0005, 0.201)], T((WX + 0.120, -1.115 - 0.078 * k, WT)), 'interior', segs=14).pal(EP[cap])
    # a row of tubs, let into the top
    for k, cn in enumerate(ICE[:3]): tub(b, WX + 0.110 + 0.0 * k, -1.375 - 0.0 - 0.150 * k if k < 2 else -1.555, WT + 0.060, cn, 0.034) if k < 2 else None
    for k, cn in enumerate(ICE): tub(b, WX + 0.270 + 0.150 * (k % 2), -1.165 - 0.155 * (k // 2), WT + 0.022, cn, 0.030 + 0.006 * (k % 3))
    b.box((0.330, 0.500, 0.050), T((WX + 0.345, -1.320, WT + 0.000)), 'metal_bright', bevel=0.006).pal(MP['silver'])
    # shelf over the machine with cups; a string of paper flags along the top of the window
    b.box((0.180, 1.380, 0.014), T((WX + 0.420, -0.890, 1.800)), 'interior', bevel=0.003).pal(IP['white'])
    for k in range(9):
        y = -0.300 - 0.095 * k; z = 1.807
        for j in range(1 + (k * 2) % 3): b.lathe([(0.026, 0.0), (0.034, 0.070), (0.036, 0.072), (0.036, 0.076)], T((WX + 0.420, y, z + 0.022 * j)), 'interior', segs=14).pal(EP[('pink', 'mint', 'cream')[k % 3]])
    for k in range(12):
        y = -0.270 - 0.105 * k; z = 1.836 - 0.018 * math.sin(math.pi * ((k % 6) + 0.5) / 6); p = [(WX + 0.035, y, z), (WX + 0.035, y - 0.082, z), (WX + 0.037, y - 0.041, z - 0.075)]
        b.quad([p[0], p[1], p[2]], 'interior').orient_last(lambda c: Vector((-1, 0, 0))).pal((EP['pink'], EP['yellow'], EP['mint'], EP['cream'])[k % 4]); b.quad([(q[0] + 0.0015, q[1], q[2]) for q in p], 'interior').orient_last(lambda c: Vector((1, 0, 0))).pal((EP['pink'], EP['yellow'], EP['mint'], EP['cream'])[k % 4])
    # white cupboards on the other side, freezer at the back
    b.box((0.340, 1.150, 0.600), T((0.700, -0.950, 0.860)), 'interior', bevel=0.012).pal(EP['mint']); b.box((0.400, 1.180, 0.026), T((0.680, -0.950, 1.172)), 'interior', bevel=0.006).pal(IP['white']); b.box((1.000, 0.440, 0.560), T((0.0, YB_END + 0.260, 0.860)), 'interior', bevel=0.020).pal(IP['white']); b.box((0.960, 0.400, 0.030), T((0.0, YB_END + 0.260, 1.150)), 'interior', bevel=0.010).pal(EP['steel'])
    for y in (-0.62, -0.95, -1.28): b.box((0.008, 0.120, 0.014), T((0.527, y, 1.080)), 'metal_bright', bevel=0.003).pal(MP['chrome'])
    # a lamp under the shelf: it stays warm inside at night
    b.box((0.050, 0.900, 0.018), T((WX + 0.360, -0.890, 1.783)), 'dash', bevel=0.004).pal(special.LAMP_UV[2])


def shelf(b):
    """on the dashboard: a little brass bell, a sponge, two wafers in a cup"""
    c = Vector((-0.300, 1.190, under_glass(-0.30, 1.190, CR) + 0.001)); b.lathe([(0.038, 0.0), (0.038, 0.006), (0.034, 0.012), (0.030, 0.026), (0.018, 0.038), (0.006, 0.042), (0.005, 0.048), (0.0005, 0.050)], T(c), 'metal_bright', segs=26).pal(MP['gold'])
    c = Vector((-0.560, 1.170, under_glass(-0.56, 1.170, CR) + 0.001)); b.lathe([(0.0005, 0.002), (0.024, 0.0), (0.032, 0.078), (0.033, 0.080), (0.030, 0.080), (0.022, 0.006)], T(c), 'interior', segs=20).pal(EP['mint'])
    for d, r in ((Vector((0.10, 0.08, 1)), 0.4), (Vector((-0.12, 0.02, 1)), 1.2)): M = T(c + Vector((d.x * 0.02, d.y * 0.02, 0.016))) @ align_z(d); b.lathe([(0.0005, 0.0), (0.020, 0.090), (0.022, 0.092), (0.0225, 0.106), (0.020, 0.106), (0.016, 0.090)], M, 'interior', segs=14, uvrect=(0.0, WAFM[1], 0.25, WAFM[3]))


def mini():
    """grandchild of the big one, on a sucker, in the middle of the shelf where both can see it"""
    x, y = 0.030, 1.200; z = under_glass(x, y, CR); O = Vector((x, y, z + 0.012)); b = MB('interior'); b.lathe([(0.030, 0.000), (0.031, 0.002), (0.022, 0.007), (0.014, 0.0115), (0.0005, 0.012)], T((x, y, z)), 'interior', segs=24).pal(EP['mint']); b.done(sharp=40)
    special.cone('wobble_mini', O, 0.150, 'interior', lambda a, v: (a * 0.5, WAFM[1] + (WAFM[3] - WAFM[1]) * (0.03 + 0.94 * min(1, max(0, v)))), lambda i, a: EP['cream'], lambda t: EP['choc'], None, fine=0.55)


def build_all():
    b = MB('interior'); floor(b); kitchen(b); shelf(b); b.done(sharp=40); mini()
