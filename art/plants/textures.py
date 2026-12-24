"""Prepare game atlases from CC0 scans and original botanical masks."""
from math import cos, pi, sin, tau
from pathlib import Path
import random
import sys
from PIL import Image, ImageChops, ImageDraw, ImageEnhance, ImageFilter, ImageOps

ROOT = Path(__file__).resolve().parents[2]
CACHE = ROOT / "cache/plants"
TEX = ROOT / "assets/plants/tex"
R = Image.Resampling.LANCZOS


def source(stem, field, size="1k"):
    return Image.open(next(CACHE.glob(f"{stem}_{field}_{size}.*")))


def mask(image):
    if image.mode.startswith("I"):
        return image.convert("I").point(lambda x: x / 257).convert("L")
    return image.convert("L")


def tint(image, factors):
    return Image.merge("RGB", tuple(ch.point(lambda x: min(255, round(x * k))) for ch, k in zip(image.convert("RGB").split(), factors)))


def rebuild_filter(image, width):
    return image.resize((width,width),R).resize(image.size,Image.Resampling.BILINEAR)


def save(name, col, alpha, nrm, rough, trans, ao, bough=False):
    # Retain RGB at zero alpha, including colour-valued gutters for mipmaps.
    packed=Image.merge("RGB",(rough.convert("L"),trans.convert("L"),ao.convert("L")))
    if bough:
        # Low-pass the three maps independently. The colour bleed must stay
        # valid in transparent pixels, including after resampling.
        alpha=rebuild_filter(alpha,1008).point(lambda a:min(255,round(a/17)*17))
        col=rebuild_filter(col,1008)
        nrm=rebuild_filter(nrm,660)
        packed=rebuild_filter(packed,320)
    col.putalpha(alpha)
    layers=(
        (col,"col.webp","WEBP",dict(quality=77 if bough else 83,alpha_quality=81 if bough else 100,
                                  method=5,exact=True)),
        (nrm.convert("RGB"),"nrm.jpg","JPEG",dict(quality=88 if bough else 89,subsampling=0,optimize=True)),
        (packed,"mat.jpg","JPEG",dict(quality=77 if bough else 86,subsampling=0,optimize=True)),
    )
    for layer,suffix,format,settings in layers:
        path=TEX/f"{name}_{suffix}"
        temp=path.with_suffix(path.suffix+".new")
        layer.save(temp,format=format,**settings)
        temp.replace(path)


def bark(name, stem, factors=(1, 1, 1), scan=False):
    if scan:
        diffuse = next((CACHE / stem / "textures").glob("*_diff_1k.jpg"))
        stem = diffuse.name.removesuffix("_diff_1k.jpg")
        col = Image.open(diffuse)
        nrm = Image.open(diffuse.with_name(stem + "_nor_gl_1k.jpg"))
        ao, rough, _ = Image.open(diffuse.with_name(stem + "_arm_1k.jpg")).split()
    else:
        col = source(stem, "diff")
        nrm = source(stem, "nor_gl")
        rough = source(stem, "rough")
        ao = Image.new("L", col.size, 238)
    save(name, tint(col, factors), Image.new("L", col.size, 255), nrm,
         rough.point(lambda x: int(38 + x * 0.64)), Image.new("L", col.size), ao)


def scanned(stem, box, size="1k", outline=None):
    grid = source(stem, "alpha", size)
    coords = tuple(round(x * grid.width / 270) for x in box)
    alpha = mask(grid).crop(coords)
    if outline:
        allowed = Image.new("L", alpha.size)
        ImageDraw.Draw(allowed).polygon(
            [(round((x - box[0]) * grid.width / 270), round((y - box[1]) * grid.width / 270))
             for x, y in outline], fill=255
        )
        alpha = ImageChops.multiply(allowed, alpha)
    bounds = alpha.point(lambda x: 255 if x >= 72 else 0).getbbox()
    if bounds:
        alpha = alpha.crop(bounds)
    fields = [source(stem, k, size).convert(m).crop(coords) for k, m in
              (("diff", "RGB"), ("nor_gl", "RGB"), ("rough", "L"))]
    return (alpha, *(field.crop(bounds) if bounds else field for field in fields))


def empty(size, rgb=(53, 60, 32), rough=152):
    return (Image.new("L", (size, size)), Image.new("RGB", (size, size), rgb),
            Image.new("RGB", (size, size), (128, 128, 255)), Image.new("L", (size, size), rough))


def paste(dst, sprig, xy, width, height, angle=0, factors=(1, 1, 1)):
    sprig = [im.resize((int(width), int(height)), R) for im in sprig]
    sprig[1] = tint(sprig[1], factors)
    if angle:
        sprig = [im.rotate(angle, Image.Resampling.BICUBIC, expand=True) for im in sprig]
    at = (round(xy[0] - sprig[0].width / 2), round(xy[1] - sprig[0].height / 2))
    a = sprig[0]
    # Keep edge colours from the original scans on each sprig and bleed across the cut.
    edge = a.filter(ImageFilter.MaxFilter(5))
    for i in range(1, 4):
        dst[i].paste(sprig[i], at, edge)
    dst[0].paste(Image.new("L", a.size, 255), at, a)


def twig_atlas(name, source_id, zones, pine=False, larch=False, snow=False):
    src = [scanned(source_id, box, "2k", outline) for box, outline in zones]
    s = 1024
    tiles = []
    for k in range(4):
        rng = random.Random(2734 + k)
        tile = empty(s, (44, 49, 28))
        for d in (ImageDraw.Draw(tile[0]), ImageDraw.Draw(tile[1])):
            line = 255 if d.mode == "L" else (70, 56, 37)
            d.line([(s * 0.5, s * .95), (s * .47, s * .66), (s * .51, s * .28), (s * .50, s * .10)],
                   fill=line, width=8)
        for i in range(12 if not pine else 16):
            t = i / (11 if not pine else 15)
            side = [-1, 1][i % 2]
            w = s * rng.uniform(.25, .43) * (1 - t * 0.42)
            h = s * rng.uniform(.31, .43) * (1 - t * 0.35)
            x = s * (0.5 + side * (.17 - .10 * t))
            y = s * (.73 - .57 * t)
            f = rng.uniform(.84, 1.14)
            base = (1.37, 1.05, .55) if larch else ((.91, 1.00, .79) if pine else (.70, .84, .72))
            paste(tile, rng.choice(src), (x, y), w, h, -side * rng.uniform(29, 71), tuple(v * f for v in base))
        paste(tile, src[k % len(src)], (s * .50, s * .17), s * .22, s * .28, rng.randrange(-15, 16), base)
        if snow and k >= 2:
            tile = empty(s, (200, 207, 212), 188)
            tile[0].paste(255, (0, 0, s, s))
            noise = Image.effect_noise((s, s), 14).convert("L").filter(ImageFilter.GaussianBlur(4))
            tile[1].paste(Image.merge("RGB", tuple(noise.point(lambda p: int(u + p * .1)) for u in (197, 204, 210))))
        tiles.append(tile)
    assemble(name, tiles, 95 if pine else 75)


def assemble(name, tiles, transmission=120, bough=False):
    s = tiles[0][0].width
    modes = ("L", "RGB", "RGB", "L")
    atlas = [Image.new(mode, (s * 2, s * 2)) for mode in modes]
    for i, tile in enumerate(tiles):
        for dest, layer in zip(atlas, tile):
            dest.paste(layer, (i % 2 * s, i // 2 * s))
    alpha, col, normal, rough = atlas
    save(name, col, alpha, normal, rough, Image.new("L", alpha.size, transmission),
         Image.new("L", alpha.size, 241), bough=bough)


def fern_moss():
    zones = (
        ((18,22,82,253),[(45,22),(75,154),(74,203),(57,251),(18,244),(24,121)]),
        ((86,6,130,224),[(94,6),(115,29),(131,172),(110,224),(82,205),(90,70)]),
        ((193,31,239,260),[(208,31),(227,91),(239,186),(228,247),(210,263),(194,213)]),
        ((137,125,188,265),[(153,116),(170,154),(188,234),(180,265),(133,256),(138,194)]),
    )
    ferns = [scanned("fern_02",box,outline=outline) for box,outline in zones]
    for name, v in (("fern_green", (.78, .92, .70)), ("fern_rust", (1.60, .84, .43))):
        variants = []
        for i, frond in enumerate(ferns):
            tile = empty(512, (77, 57, 29))
            if name == "fern_rust":
                v=(1.40,.78,.47)
                paste(tile, ferns[(i+1)%4], (155,315), 138, 315, 55, (.89*v[0],.94*v[1],v[2]))
                paste(tile, ferns[(i+2)%4], (355,302), 153, 326, -53, v)
                paste(tile, frond, (255,213), 218, 395, (i-1.5)*8, v)
            else:
                paste(tile, frond, (256,255), 365 if i in (0,3) else 292, 462, (i-1.5)*3, v)
            variants.append(tile)
        assemble(name, variants, 132)
    moss = [scanned("moss_01", b) for b in ((6, 13, 62, 126), (181, 20, 244, 141), (8, 155, 72, 252), (141, 167, 192, 249))]
    tiles = []
    for i in range(4):
        t = empty(512)
        rng = random.Random(1001+i)
        for j in range(22):
            x = 54 + j % 5 * 101 + rng.uniform(-19,19)
            y = 62 + j // 5 * 105 + rng.uniform(-21,21)
            paste(t, moss[(i+j) % 4], (x, y), 139, 183, -70 + (j * 27) % 140, (1.07, 1.07, .79))
        if i >= 2:
            for j in range(38):
                x,y=rng.uniform(46,460),rng.uniform(46,460)
                for a in (0,tau/3,2*tau/3):
                    draw_leaf(t,(x,y),rng.uniform(15,36),a+j*.76,rng.choice(((66,90,37),(94,102,42),(76,102,50))),rng,.80,False)
        tiles.append(t)
    assemble("moss", tiles, 84)


def draw_leaf(tile, centre, length, angle, colour, rng, narrow=0.50, serrated=True):
    ax, ay = sin(angle), -cos(angle)
    bx, by = -ay, ax
    x, y = centre
    def point(t, side):
        return x + ax * length * t + bx * length * side, y + ay * length * t + by * length * side
    points = []
    for side in (1, -1):
        ts = list(range(17))
        if side < 0:
            ts.reverse()
        for j in ts:
            t = j / 16
            w = (sin(pi * t) ** .82) * (1.14 - .42 * t) * narrow * .5
            w *= 1.07 if serrated and j % 2 else .91
            points.append(point(t, side * w))
    ImageDraw.Draw(tile[0]).polygon(points, fill=255)
    style = ImageDraw.Draw(tile[1])
    style.polygon(points, fill=colour)
    style.polygon([point(0, 0), *points[:17], point(1, 0)], fill=tuple(int(x * .92) for x in colour))
    for _ in range(int(length*.85)):
        t=rng.uniform(.17,.84)
        w=rng.uniform(-.37,.37)*narrow*sin(pi*t)
        xx,yy=point(t,w)
        factor=rng.uniform(.76,1.18)
        style.point((xx,yy),fill=tuple(round(c*factor) for c in colour))
    vein = tuple(min(255, int(v * 1.25 + 5)) for v in colour)
    style.line((point(0, 0), point(.92, 0)), fill=vein, width=max(1, round(length / 56)))
    for i in range(1, 8):
        t = i / 10
        for side in (-1, 1):
            style.line((point(t, 0), point(t + .10, side * sin(pi*t) * narrow * .32)),
                       fill=tuple((a+b)//2 for a,b in zip(colour, vein)), width=1)
    n = ImageDraw.Draw(tile[2])
    n.polygon(points, fill=(128, 133, 251))
    n.polygon([point(0, 0), *points[:17], point(1, 0)], fill=(147, 116, 249))


def broad(name, palette, count, narrow=.53, flowers=False, size=512):
    tiles = []
    for i in range(4):
        rng = random.Random(881 + i)
        tile = empty(size, palette[0])
        a, col = [ImageDraw.Draw(ch) for ch in tile[:2]]
        for j in range(5):
            x = size * (0.26 + .12 * j + rng.uniform(-.05, .05))
            y = size * rng.uniform(.15, .49)
            start = (size * .5, size*.96)
            a.line((start, (x,y)), fill=255, width=max(3,size//180))
            col.line((start, (x,y)), fill=(76, 54, 37), width=max(3,size//180))
            for k in range(count // 5):
                h = (k + 1) / (count // 5 + 1)
                p = (start[0] + h*(x-start[0]), start[1] + h*(y-start[1]))
                ang = (-1 if k % 2 else 1) * rng.uniform(.39, 1.36)
                length = size*rng.uniform(.12,.24)*(1-.36*h)
                draw_leaf(tile, p, length, ang, rng.choice(palette), rng, narrow, narrow>.27)
            draw_leaf(tile, (x,y), size*rng.uniform(.08,.25), rng.uniform(-.5,.5), rng.choice(palette), rng, narrow)
            if flowers:
                for k in range(6):
                    fx = x + rng.uniform(-1, 1) * size * .045
                    fy = y - rng.uniform(0, 1) * size * .081
                    r = rng.uniform(.006,.014)*size
                    a.ellipse((fx-r,fy-r,fx+r,fy+r), fill=255)
                    col.ellipse((fx-r,fy-r,fx+r,fy+r), fill=(173+i*12,145+i*8,143+i*13))
        tiles.append(tile)
    assemble(name, tiles, 153)


def blade_atlas():
    for name, palette in {
        "grass": [(51,73,34), (97,106,49), (128,122,68), (126,110,63)],
        "grass_dry": [(103,89,47), (152,130,70), (180,150,86), (145,122,67)],
        "succulent": [(68,95,69), (82,112,78), (98,125,84), (63,91,63)]
    }.items():
        tiles = []
        for i, colour in enumerate(palette):
            t = empty(512, colour)
            t[0].paste(255, (0, 0, 512, 512))
            d = ImageDraw.Draw(t[1])
            rng = random.Random(335 + i)
            for x in range(512):
                v = .82 + .27 * sin(pi * x / 512) + rng.uniform(-.075, .075)
                d.line((x, 0, x, 512), fill=tuple(round(c*v) for c in colour))
            for j in range(65):
                x, y = rng.randrange(512), rng.randrange(512)
                shade = tuple(int(c*.85) for c in colour)
                d.line((x,y,x+1,y+rng.randrange(10,150)), fill=shade, width=1)
            tiles.append(t)
        assemble(name, tiles, 151)


def scots_bark():
    stem="pine_tree_01_bark"
    diffuse=source(stem,"diff").convert("RGB")
    normal=source(stem,"nor_gl").convert("RGB")
    rough=source(stem,"rough").convert("L")
    # Keep vertical grain in the photographed bark and warm the upper boles.
    warm=tint(diffuse,(1.52,1.08,.79)).resize((1024,256),R)
    cool=tint(diffuse,(.93,.87,.81)).resize((1024,256),R)
    mask=Image.new("L",(1024,256))
    base=Image.new("RGB",(1024,1024))
    normals=Image.new("RGB",(1024,1024))
    roughness=Image.new("L",(1024,1024))
    strip_n=normal.resize((1024,256),R)
    strip_r=rough.resize((1024,256),R).point(lambda x:int(45+x*.65))
    curve=ImageDraw.Draw(mask)
    for i in range(4):
        for y in range(256):
            u=(i*256+y)/1024
            t=min(1,max(0,(.82-u)/.59))
            curve.line((0,y,1024,y),fill=round(t*t*(3-2*t)*255))
        base.paste(Image.composite(warm,cool,mask),(0,i*256))
        normals.paste(strip_n,(0,i*256))
        roughness.paste(strip_r,(0,i*256))
    save("scots_bark",base,Image.new("L",base.size,255),normals,roughness,Image.new("L",base.size),Image.new("L",base.size,236))


def birch_bark():
    s = 1024
    rng = random.Random(3401)
    b = Image.effect_noise((s,s), 23).convert("L").filter(ImageFilter.GaussianBlur(1.5))
    col = Image.merge("RGB", tuple(b.point(lambda v: round(.45*v + low)) for low in (122, 119, 114)))
    d = ImageDraw.Draw(col)
    relief = Image.new("L", (s,s), 128)
    r = ImageDraw.Draw(relief)
    for i in range(730):
        x, y = rng.randrange(s), rng.randrange(s)
        length = rng.randrange(8, 145) if i < 45 else rng.randrange(2, 35)
        thick = rng.randrange(4, 19) if i < 45 else rng.randrange(1, 4)
        v = rng.randrange(36, 95)
        points = [(x, y), (x+length*.45, y+rng.randrange(-2, 3)-thick*.4), (x+length,y+1),
                  (x+length*.64, y+thick), (x+length*.15, y+thick*.65)]
        for shift in (-s, 0, s):
            poly = [(a + shift, b) for a,b in points]
            d.polygon(poly, fill=(v, v-5, v-6))
            r.polygon(poly, fill=106)
    # Upper chart rows are muted purple-brown for flexible young twigs.
    # Lower rows hold the pale lenticel bark and peeling scars.
    dark=tint(col,(.40,.28,.26))
    transition=Image.new("L",(s,s))
    edge=ImageDraw.Draw(transition)
    for y in range(290):
        f=max(0,min(1,(290-y)/80))
        edge.line((0,y,s,y),fill=round(f*255))
    col=Image.composite(dark,col,transition)
    for j in range(155):
        x,y=rng.randrange(s),rng.randrange(320,s)
        rx,ry=rng.randrange(3,52),rng.randrange(3,49)
        rgba=Image.new("RGB",(rx*2,ry*2),(102,110,96))
        patch=Image.new("L",rgba.size)
        ImageDraw.Draw(patch).ellipse((2,3,rx*2-1,ry*2-3),fill=rng.randrange(15,51))
        col.paste(rgba,(x-rx,y-ry),patch.filter(ImageFilter.GaussianBlur(3)))
    nx = ImageChops.add(ImageChops.offset(relief, -1, 0), ImageChops.invert(ImageChops.offset(relief, 1, 0)), offset=-127)
    ny = ImageChops.add(ImageChops.offset(relief, 0, 1), ImageChops.invert(ImageChops.offset(relief, 0, -1)), offset=-127)
    save("birch_bark", col, Image.new("L",(s,s),255), Image.merge("RGB",(nx,ny,Image.new("L",(s,s),253))),
         Image.new("L",(s,s),135),Image.new("L",(s,s)),Image.new("L",(s,s),230))


def bleed(rgb, alpha, background):
    """Extend cutout RGB beyond each baked edge for bilinear and mip filtering."""
    area=alpha.point(lambda a:255 if a>=38 else 0)
    colour=Image.new("RGB",rgb.size,background)
    colour.paste(rgb,(0,0),area)
    for s in (1,2,4,8,16):
        for dx,dy in ((s,0),(0,s),(-s,0),(0,-s)):
            extend=ImageChops.offset(area,dx,dy)
            new=ImageChops.multiply(extend,ImageChops.invert(area))
            colour.paste(ImageChops.offset(colour,dx,dy),(0,0),new)
            area=ImageChops.lighter(area,new)
    return colour


def baked_tiles(id):
    path=CACHE/"branch_bakes"
    baked=Image.open(path/f"{id}_color.png").convert("RGBA")
    alpha=baked.getchannel("A")
    normals=Image.open(path/f"{id}_normal.png").convert("RGB")
    packed=Image.open(path/f"{id}_packed.png").convert("RGB")
    return (bleed(baked.convert("RGB"),alpha,(43,50,28)),alpha,
            bleed(normals,alpha,(128,128,255)),*bleed(packed,alpha,(151,87,238)).split())


def baked_boughs(id, dense=True):
    colour,alpha,normal,rough,_,_=baked_tiles(id)
    s=1024
    source_tiles=[]
    for i in range(4):
        x,y=i%2*s,i//2*s
        tile=(x,y,x+s,y+s)
        cropped=tuple(im.crop(tile) for im in (alpha,colour,normal,rough))
        bounds=cropped[0].point(lambda a:255 if a>=94 else 0).getbbox()
        source_tiles.append(tuple(im.crop(bounds) for im in cropped))
    placements=[
        (.50,.59,.56,.69,0),(.31,.58,.43,.44,53),(.69,.57,.48,.46,-53),
        (.22,.47,.38,.38,58),(.78,.47,.37,.36,-63),(.41,.33,.41,.47,28),
        (.60,.37,.46,.49,-26),(.48,.20,.36,.34,9),(.36,.69,.28,.37,56),
        (.66,.69,.30,.36,-56),(.16,.59,.33,.27,68),(.82,.56,.35,.29,-75),
        (.34,.44,.35,.33,63),(.65,.45,.32,.34,-42),(.57,.31,.27,.35,-14),
        (.47,.51,.34,.34,14),(.43,.12,.28,.22,29),(.58,.17,.28,.26,-26),
    ]
    boughs=[]
    for i in range(4):
        rng=random.Random(18554+i*293)
        dest=empty(s,(49,57,35))
        for j,(x,y,w,h,rot) in enumerate(placements[:18 if dense else 11]):
            source=source_tiles[(j+i)%4]
            jitter=rng.uniform(-.035,.035)
            shade=rng.uniform(.85,1.15)
            paste(dest,source,((x+jitter)*s,(y-jitter*.45)*s),w*s,h*s,rot+rng.uniform(-11.,11.),
                  (shade,shade,shade*.98))
        a,c,n,r=dest
        boughs.append((a,bleed(c,a,(45,53,34)),
                       bleed(n,a,(128,128,255)).filter(ImageFilter.GaussianBlur(.4)),
                       bleed(r.convert("RGB"),a,(150,150,150)).convert("L")))
    return boughs


def finish_baked():
    fir=baked_boughs("fir_tree_01")
    pine=baked_boughs("pine_tree_01",dense=False)
    assemble("spruce",fir,74,bough=True)
    assemble("pine",pine,86,bough=True)
    larch=baked_boughs("fir_tree_01",dense=False)
    for alpha,col,normal,rough in larch:
        col.paste(tint(col,(1.68,1.24,.64)))
    assemble("larch",larch,110,bough=True)
    snow=list(fir[:2])
    s=1024
    for i in range(2):
        tile=empty(s,(198,207,216),193)
        tile[0].paste(255,(0,0,s,s))
        noise=Image.effect_noise((s,s),18).convert("L").filter(ImageFilter.GaussianBlur(2))
        tile[1].paste(Image.merge("RGB",tuple(noise.point(lambda p:int(c+.12*p)) for c in (195,202,209))))
        snow.append(tile)
    assemble("snow_spruce",snow,55,bough=True)


if __name__ == "__main__":
    TEX.mkdir(parents=True, exist_ok=True)
    if "--baked" in sys.argv:
        finish_baked()
        raise SystemExit
    if "--understory" in sys.argv:
        fern_moss()
        raise SystemExit
    if "--scots-bark" in sys.argv:
        scots_bark()
        raise SystemExit
    if "--birch-bark" in sys.argv:
        birch_bark()
        raise SystemExit
    if "--gold-birch" in sys.argv:
        broad("birch_gold", [(165,123,33),(210,164,49),(172,132,29),(148,113,39)], 65, size=1024)
        raise SystemExit
    fir_zones = [((42, 5, 123, 91), None), ((167, 7, 258, 100) , None),
                 ((82, 107, 173, 214), None), ((160, 121, 254, 226), None)]
    pine_zones = [
        ((5, 6, 66, 125), [(8,7),(44,3),(61,34),(60,75),(48,117),(22,124),(6,92)]),
        ((179, 93, 252, 147), [(185,107),(219,96),(242,90),(251,111),(248,140),(210,147),(178,130)])
    ]
    twig_atlas("spruce", "fir_tree_01_twig", fir_zones)
    twig_atlas("pine", "pine_tree_01_twig", pine_zones, pine=True)
    twig_atlas("larch", "fir_tree_01_twig", fir_zones, larch=True)
    twig_atlas("snow_spruce", "fir_tree_01_twig", fir_zones, snow=True)
    fern_moss()
    broad("birch_autumn", [(129,103,43),(155,124,39),(125,111,52),(103,91,56)], 15, size=1024)
    broad("birch_gold", [(165,123,33),(210,164,49),(172,132,29),(148,113,39)], 65, size=1024)
    broad("bilberry", [(55,73,38),(75,86,41),(93,85,42),(107,74,44)], 30)
    broad("heather", [(69,70,37),(90,74,53),(76,58,44),(90,66,67)], 70, .19, True)
    broad("bramble", [(47,75,32),(64,86,34),(79,99,43),(74,79,44)], 20, .82)
    broad("flowers", [(64,86,39),(75,96,42),(86,82,43)], 20, .27, True)
    broad("olive", [(81,96,67),(104,114,87),(116,126,98),(65,84,58)], 45, .25, size=1024)
    broad("scrub", [(91,94,56),(109,102,67),(133,120,81),(92,85,55)], 21, .22)
    blade_atlas()
    bark("spruce_bark", "fir_tree_01_bark", (.79,.77,.69))
    bark("pine_bark", "pine_tree_01_bark", (1.10,.89,.74))
    birch_bark()
    scots_bark()
    for name, stem in (("stump_a","tree_stump_01"),("stump_b","tree_stump_02"),
                       ("log_scan","dead_tree_trunk"),("roots_scan","pine_roots"),("branch_scan","dry_branches_medium_01")):
        bark(name, stem, (.84,.82,.75), scan=True)
