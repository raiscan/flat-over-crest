"""Who stands at the road, and what they wear in the three kinds of weather. 4, 10 and 14 are the children (the game makes them small),
3 and 12 carry flags, 8 and 15 air horns, 16 and 17 are marshals, 18 and 19 photographers."""
# Every face is built with the mouth at rest; the game opens it (pose.ts) as far as CHEER goes.
GRIN = {'mouth-corner-puller': .85, 'mouth-part-later': .22, 'mouth-elevation': .35, 'eye-left-slit': .30, 'eye-right-slit': .30, 'eyebrows-left-inner-up': .3, 'eyebrows-right-inner-up': .3}
SOFT = {'mouth-corner-puller': .70, 'mouth-elevation': .15, 'eye-left-slit': .20, 'eye-right-slit': .20, 'eyebrows-left-inner-up': .25, 'eyebrows-right-inner-up': .25}
KEEN = {'mouth-corner-puller': .35, 'eyebrows-left-extern-up': .35, 'eyebrows-right-extern-up': .35, 'eyebrows-left-inner-up': .3, 'eyebrows-right-inner-up': .3, 'eye-left-slit': .05, 'eye-right-slit': .05}
WRY = {'mouth-corner-puller': .45, 'mouth-compression': .30, 'eye-left-slit': .30, 'eye-right-slit': .15, 'eyebrows-left-extern-up': .3}
CHEER = {'mouth-open': .40, 'mouth-part-later': .30, 'mouth-elevation': .20}

A, B, C = (1, 0, 0), (0, 1, 0), (0, 0, 1)


def p(gender, age, weight, muscle, tall, skin, eye, hair, face, race=A, extra=None, curl=None, **o):
    return dict(gender=gender, age=age, weight=weight, muscle=muscle, tall=tall, skin=skin, eye=eye, hair=hair, face=face, race=race, extra=extra or {}, curl=curl, **o)


def both(name, k):
    return {name.replace('*', 'l'): k, name.replace('*', 'r'): k}


CAST = {
    0: p(1, .56, .55, .55, 1.79, 'm3', 'blue', 'hair:short1', SOFT, extra={'nose/nose-hump-incr': .4, 'chin/chin-width-incr': .5}),
    1: p(0, .52, .42, .5, 1.68, 'f2', 'brown', 'hair:bob1', GRIN, extra={'head/head-oval': .5}),
    2: p(1, .68, .92, .45, 1.76, 'm3', 'brown', 'hair:short5', SOFT, extra={'neck/neck-double-incr': .5, 'head/head-round': .6, 'nose/nose-volume-incr': .6}),
    3: p(1, .50, .45, .6, 1.82, 'm1', 'green', 'hair:short6', KEEN, extra={'nose/nose-point-up': .3, 'head/head-rectangular': .4}, fist=.95),
    4: p(.8, .19, .5, .5, 1.75, 'f1', 'blue', 'hair:short2', GRIN),
    5: p(0, .62, .85, .4, 1.66, 'f3', 'green', 'hair:bob1', SOFT, extra={'head/head-round': .6, 'neck/neck-double-incr': .3}),
    6: p(1, .86, .55, .35, 1.74, 'm4', 'blue', 'hair:short4', WRY, extra={'nose/nose-hump-incr': .5, 'nose/nose-scale-vert-incr': .4}),
    7: p(0, .50, .38, .5, 1.63, 'f6', 'brown', 'hair:bob3', SOFT, race=C),
    8: p(1, .53, .5, .65, 1.83, 'm5', 'brown', 'hair:short3', GRIN, race=B, extra={'chin/chin-prominent-incr': .3}, fist=.95),
    9: p(0, .80, .62, .4, 1.62, 'f4', 'grey', 'hair:short4', SOFT),
    10: p(.2, .17, .45, .5, 1.75, 'f1', 'blue', 'hair:tail1', KEEN),
    11: p(1, .60, .6, .5, 1.74, 'm6', 'brown', 'hair:short3', KEEN, race=C, extra={'head/head-square': .4}),
    12: p(0, .55, .5, .55, 1.71, 'f1', 'green', 'hair:tail2', SOFT, extra={'nose/nose-curve-convex': .3}, fist=.95),
    13: p(1, .58, .25, .45, 1.88, 'm2', 'brown', 'hair:short1', WRY, extra={'head/head-diamond': .4, 'nose/nose-scale-depth-incr': .5, 'neck/neck-scale-vert-incr': .2}),
    14: p(.5, .21, .5, .5, 1.75, 'f5', 'brown', 'hair:short3', GRIN, race=B),
    15: p(1, .49, .8, .5, 1.77, 'm2', 'green', 'hair:short6', SOFT, extra={'head/head-round': .5}, fist=.95),
    16: p(1, .62, .6, .5, 1.78, 'm3', 'blue', 'hair:short5', WRY, extra={'chin/chin-jaw-drop-incr': .3}, fist=.95),
    17: p(0, .56, .5, .5, 1.69, 'f2', 'brown', 'hair:tail2', SOFT, fist=.95),
    18: p(1, .57, .6, .5, 1.80, 'm1', 'green', 'hair:short1', KEEN, curl=.24),
    19: p(0, .53, .45, .5, 1.70, 'f3', 'blue', 'hair:tail2', KEEN, curl=.24),
}
for k_ in (3, 8, 13, 15):  # a free fist to cheer with
    CAST[k_]['left'] = 1.3
for k_ in (8, 15):  # the can of the air horn is thicker than a pole
    CAST[k_]['fist'] = .66
for k_, s_ in CAST.items():  # no two pairs of hands alike
    s_['curl'] = s_['curl'] or .05 + .025 * (k_ * 5 % 7)
TONE = {'m5': 'm5', 'f5': 'm5'}

WET = {0: 'field jeansM brogue', 1: 'rain jeansF welly:navy beanie scarf', 2: 'field cords welly:green newsboy', 3: 'rain2 jeansD hiker cap', 4: 'rain jeansF welly:red beanie2 pompom',
       5: 'rain2 jeansD welly:navy scarf', 6: 'field wool hiker newsboy', 7: 'rain jeansF ankle beanie2 pompom', 8: 'rain outdoor hiker beanie', 9: 'rain2 wool ankle beanie2 pompom scarf',
       10: 'rain jeansM welly:red scarf', 11: 'field jeansD hiker cap', 12: 'rain jeansD welly:green', 13: 'rain2 outdoor hiker', 14: 'rain2 jeansM trainer beanie2 pompom', 15: 'sweater jeansM trainer beanie',
       16: 'rain outdoor hiker cap vest', 17: 'rain wool hiker beanie vest', 18: 'field outdoor hiker cap', 19: 'rain2 outdoor hiker beanie'}
WARM = {0: 'shirt jeansM brogue', 1: 'teeF jeansF trainer', 2: 'polo cords brogue cap', 3: 'teeM jeansD trainer cap', 4: 'teeM jeansC trainer cap', 5: 'blouse cordsC trainer sunhat', 6: 'shirt cords brogue sunhat',
        7: 'teeF wool trainer', 8: 'polo jeansM trainer', 9: 'blouse cords ankle sunhat', 10: 'teeF jeansC trainer', 11: 'shirt outdoor hiker', 12: 'teeF jeansD trainer', 13: 'teeM outdoor hiker', 14: 'teeM cordsC trainer', 15: 'teeM jeansM trainer cap',
        16: 'shirt outdoor hiker cap vest', 17: 'polo wool hiker vest', 18: 'shirt outdoor hiker cap', 19: 'polo outdoor hiker'}
SNOW = {0: 'parka jeansM hiker beanie', 1: 'puffer jeansF ankle beanie2 pompom scarf', 2: 'parka cords hiker newsboy scarf', 3: 'puffer jeansD hiker beanie', 4: 'puffer jeansF welly:red beanie2 pompom', 5: 'puffer jeansD ankle beanie scarf', 6: 'parka wool hiker beanie',
        7: 'puffer wool ankle beanie2 pompom', 8: 'puffer outdoor hiker beanie', 9: 'parka wool ankle beanie scarf', 10: 'puffer jeansM welly:red beanie scarf', 11: 'parka jeansD hiker beanie', 12: 'puffer jeansD hiker beanie2 pompom', 13: 'parka outdoor hiker beanie2',
        14: 'puffer jeansM hiker beanie2 pompom', 15: 'parka jeansM hiker beanie', 16: 'parka outdoor hiker beanie vest', 17: 'puffer wool hiker beanie vest', 18: 'parka outdoor hiker beanie', 19: 'puffer outdoor hiker beanie2'}

HOODS = (3, 5, 10, 12, 13, 16)  # with a waterproof that has nothing big on top; the game puts them up when it rains


def outfit(spec, look):
    k = next(i for i, s in CAST.items() if s is spec)
    worn = dict(wet=WET, warm=WARM, snow=SNOW)[look][k].split()
    tone = TONE.get(spec['skin'], 'm1')
    out = ['face:' + spec['skin'], 'eye:' + spec['eye'], 'teeth', 'mouth', spec['hair']]
    if look == 'snow':
        out.append('glove:wool' if k % 3 else 'glove:dark')
    else:
        out.append('arm:' + tone)
    if 'jeansC' in worn or 'cordsC' in worn:  # three-quarter trousers
        out.append('shin:' + tone)
    if 'field' in worn:
        out.append('fieldshirt')
    if k < 16:
        out.append('gear:phone')
    if k < 16 and k not in (3, 8, 12, 15):
        out.append('gear:cup')
    if look == 'wet' and k in HOODS:
        out.append('hoodup')
    out += {3: ['gear:pole', 'gear:flag'], 12: ['gear:pole', 'gear:flag'], 8: ['gear:horn'], 15: ['gear:horn'], 16: ['gear:board'], 17: ['gear:board'], 18: ['gear:camera'], 19: ['gear:camera']}.get(k, [])
    if k in (2, 9, 11, 17):
        out.append('gear:glasses')
    if (k in (3, 7, 12) and look == 'warm') or (k in (8, 12) and look == 'snow'):
        out.append('gear:shades')
    if k in (6, 11, 13) or (k == 7 and look != 'snow') or k in (18, 19):
        out.append('bag:dark' if k in (11, 18, 19) else 'bag')
    return out + worn
