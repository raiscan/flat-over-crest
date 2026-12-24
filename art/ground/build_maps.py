"""Convert licensed source maps/HDRIs and render ground and sky review sheets."""
import argparse
import json
import os
from pathlib import Path

os.environ.setdefault('OPENCV_IO_ENABLE_OPENEXR', '1')
import cv2
import numpy as np
from PIL import Image, ImageDraw, ImageFont

from fetch import PLAN

cv2.setNumThreads(2)
ROOT = Path('cache/ground/raw')
ART = Path('art/ground/renders')
GROUND = Path('assets/ground')
SKY = Path('assets/sky')
CATALOG = json.loads(Path('cache/ground/catalog.json').read_text())
LUMA = np.array([0.2126, 0.7152, 0.0722], np.float32)


def save(path, pixels, *, publish=True, **options):
    tmp = path.with_name('.' + path.name)
    if path.suffix == '.jpg' and options.get('subsampling') == 0 and not options.get('keep_rgb'):
        jpeg_options = [cv2.IMWRITE_JPEG_QUALITY, options['quality'],
                        cv2.IMWRITE_JPEG_SAMPLING_FACTOR, cv2.IMWRITE_JPEG_SAMPLING_FACTOR_444,
                        cv2.IMWRITE_JPEG_OPTIMIZE, 1]
        data = pixels[..., ::-1] if pixels.ndim == 3 else pixels
        ok, encoded = cv2.imencode('.jpg', np.ascontiguousarray(data), jpeg_options)
        if not ok:
            raise OSError(f'JPEG encoding failed for {path}')
        tmp.write_bytes(encoded.tobytes())
    else:
        Image.fromarray(pixels).save(tmp, **options)
    if publish:
        tmp.replace(path)
    return tmp


def read(path):
    with Image.open(path) as im:
        return np.asarray(im.convert('RGB'))


def update_manifest(path, entries):
    previous = json.loads(path.read_text()) if path.exists() else {}
    previous.update(entries)
    tmp = path.with_name('.' + path.name)
    tmp.write_text(json.dumps(previous, indent=2) + '\n')
    tmp.replace(path)


def decode_srgb(rgb):
    return np.where(rgb <= 0.04045, rgb / 12.92, ((rgb + 0.055) / 1.055) ** 2.4)


def encode_srgb(rgb):
    rgb = np.clip(rgb, 0, 1)
    return np.where(rgb <= 0.0031308, rgb * 12.92, rgb ** (1 / 2.4) * 1.055 - 0.055)


def bytes8(rgb):
    return np.clip(np.rint(rgb * 255), 0, 255).astype(np.uint8)


def read_map(folder, key, width, color=False):
    for ext in ['png', 'jpg', 'exr']:
        path = folder / f'{key}.{ext}'
        if not path.exists():
            continue
        x = cv2.imread(str(path), cv2.IMREAD_UNCHANGED)
        if x is None:
            raise RuntimeError(f'Could not decode {path}')
        if x.ndim == 3:
            x = x[..., 2::-1] if color else x[..., 0]
        elif color:
            x = np.repeat(x[..., None], 3, axis=2)
        divisor = np.iinfo(x.dtype).max if np.issubdtype(x.dtype, np.integer) else 1
        x = x.astype(np.float32) / divisor
        if x.shape[:2] != (width, width):
            method = cv2.INTER_AREA if x.shape[0] > width else cv2.INTER_LINEAR
            x = cv2.resize(x, (width, width), interpolation=method)
        return x
    return None


def wrapped_blur(x, width, sigma):
    p = np.pad(x, ((width, width), (width, width)), mode='wrap')
    return cv2.GaussianBlur(p, (0, 0), sigma)[width:-width, width:-width]


def ground(name):
    source, width, target, rough_target, relief, places = PLAN['ground'][name]
    key = source.split(':')[-1]
    folder = ROOT / key
    col = read_map(folder, 'col', width, True)
    normal = read_map(folder, 'normal', width, True)
    height = read_map(folder, 'height', width)
    rough = read_map(folder, 'rough', width)
    ao = read_map(folder, 'ao', width)
    if col is None or normal is None:
        raise FileNotFoundError(f'{name}: missing diffuse or normal source')
    col = decode_srgb(col)
    # Reduce broad exposure drift while keeping local geological colour and detail.
    bright = col @ LUMA
    small = cv2.resize(bright, (64, 64), interpolation=cv2.INTER_AREA)
    low = cv2.resize(wrapped_blur(small, 20, 5), (width, width), interpolation=cv2.INTER_CUBIC)
    col *= (np.maximum(low.mean(), 1e-4) / np.maximum(low, 1e-4))[..., None] ** 0.47
    if name in ('gravel_wet_grey', 'rock_grey', 'grass_dry', 'ice', 'gravel_black', 'sakura_drain'):
        retained = {'gravel_wet_grey':.30, 'rock_grey':.64, 'grass_dry':.64, 'ice':.40, 'gravel_black':.16, 'sakura_drain':.30}[name]
        col = col * retained + (col @ LUMA)[..., None] * (1-retained)
    if name == 'grass_dry':
        col *= np.array([1.13, 1.02, .83], dtype=np.float32)
    if name == 'dirt_red':
        ratio = np.maximum(col @ LUMA, .008) / max(float((col@LUMA).mean()), .008)
        col *= (ratio**-.20)[...,None] * np.array([1.13, 0.99, 0.87], dtype=np.float32)
    if name == 'ice':
        col = col*.69 + col.mean(axis=(0,1))*.31
    if name == 'moss':
        col *= np.array([0.83, 1.08, 0.79], dtype=np.float32)
    for _ in range(3):
        col = np.minimum(1, col * (target / (col @ LUMA).mean()))
    strength = {'mud_track': 0.50, 'gravel_wet_grey': 0.78, 'dirt_red': 0.78,
                'snow_packed': 0.64, 'ice': 0.24}.get(name, 1.0)
    normal = (normal[..., :2] - 0.5) * strength + 0.5
    if height is None:
        # Use a conservative low-frequency shape estimate only for scans without height.
        height = wrapped_blur(bright, 12, 2.5)
    smoothing = {'forest_floor_needles':.92, 'gravel_loose':.56, 'gravel_black':.80, 'sakura_grass':.8, 'sakura_tar':.5}.get(name)
    if smoothing:
        normal = cv2.GaussianBlur(normal, (0,0), smoothing)
        height = cv2.GaussianBlur(height, (0,0), smoothing)
    low, high = np.quantile(height, [0.004, 0.996])
    height = np.clip((height - low) / max(high - low, 1e-6), 0, 1)
    if rough is None:
        rough = np.full((width, width), rough_target, np.float32)
    else:
        rough = np.clip((rough - rough.mean()) * .72 + rough_target, .04, .98)
    if ao is None:
        ao = np.clip(0.88 + (height - 0.5) * .24, 0.64, 1)
    # Roughness and occlusion stay at the requested dimensions. Low-pass their
    # microvariation to avoid aliasing and preserve download budget at a grazing angle.
    rough = cv2.GaussianBlur(rough, (0,0), width/720)
    ao = cv2.GaussianBlur(ao, (0,0), width/1300)
    paths = {k: f'{name}_{k}.{ext}' for k, ext in [('col', 'webp'), ('nrh', 'jpg'), ('ra', 'jpg')]}
    staged = {
        'col': save(GROUND / paths['col'], bytes8(encode_srgb(col)), publish=False, quality=82, method=4),
        'nrh': save(GROUND / paths['nrh'], bytes8(np.dstack([normal, height])),
                    publish=False, quality=76 if name == 'gravel_black' else 90, subsampling=0),
        'ra': save(GROUND / paths['ra'], bytes8(np.dstack([rough, ao, np.zeros_like(ao)])),
                   publish=False, quality=76, subsampling=0, keep_rgb=True, optimize=True),
    }
    measured_col = decode_srgb(read(staged['col']).astype(np.float32) / 255).mean(axis=(0, 1))
    measured_rough = float(read(staged['ra'])[..., 0].mean() / 255)
    for key,tmp in staged.items():
        tmp.replace(GROUND / paths[key])
    dims = CATALOG.get(key, {}).get('dimensions', [1000, 1000])
    print(name, round(float(measured_col @ LUMA), 4), round(measured_rough, 4), flush=True)
    return {
        'textures': paths, 'resolution': width, 'sizeMeters': [round(d / 1000, 3) for d in dims[:2]],
        'heightMeters': relief, 'averageAlbedo': round(float(measured_col @ LUMA), 5),
        'averageAlbedoRgb': measured_col.round(5).astype(float).tolist(),
        'averageRoughness': round(measured_rough, 5), 'places': places, 'source': source,
    }


def direction(azimuth, elevation):
    return np.array(np.broadcast_arrays(np.sin(azimuth)*np.cos(elevation), np.sin(elevation),
                     -np.cos(azimuth)*np.cos(elevation)), np.float32)


def sh_basis(x, y, z):
    return np.stack(np.broadcast_arrays(np.float32(.2820947918), .4886025119*y,
        .4886025119*z, .4886025119*x, 1.0925484306*x*y, 1.0925484306*y*z,
        .3153915653*(3*z*z-1), 1.0925484306*x*z, .5462742153*(x*x-y*y)), axis=-1)


def sky_lighting(rgb):
    height, width = rgb.shape[:2]
    stride = 4
    azimuth = (((np.arange(0, width, stride)+stride/2)/width)-.5)*2*np.pi
    elevation = (.5-(np.arange(0, height, stride)+stride/2)/height)*np.pi
    x, y, z = direction(azimuth[None, :], elevation[:, None])
    weight = np.cos(elevation)[:, None]*(2*np.pi*stride/width)*(np.pi*stride/height)
    reduced = rgb.reshape(height//stride, stride, width//stride, stride, 3).mean(axis=(1, 3))
    weighted = reduced * weight[..., None]
    coeff = np.einsum('hwc,hwi->ic', weighted, sh_basis(x, y, z))
    coeff *= (np.array([np.pi]+[2*np.pi/3]*3+[np.pi/4]*5))[:, None]
    up = np.sum(weighted * np.maximum(y, 0)[..., None], axis=(0, 1))
    up_basis = sh_basis(0, 1, 0)
    # Calibrate the DC term so truncation preserves measured zenith-facing irradiance.
    coeff[0] += (up - up_basis @ coeff) / up_basis[0]
    assert np.allclose(up_basis @ coeff, up, rtol=1e-6, atol=1e-7)
    horizon = []
    for angle in np.arange(8)*np.pi/4:
        delta = np.angle(np.exp(1j*(azimuth-angle)))
        horizon.append(reduced[np.ix_((elevation > 0) & (elevation < np.radians(5)),
                         np.abs(delta) < np.pi/8)].mean(axis=(0,1)).astype(float).tolist())
    return up, coeff, horizon


def remove_sun(rgb, mode):
    h, w = rgb.shape[:2]
    radiance = rgb @ LUMA
    small = cv2.resize(radiance, (1024, 512), interpolation=cv2.INTER_AREA)
    smoothed = cv2.GaussianBlur(np.minimum(small, np.percentile(small, 99)), (0, 0), 6)
    end = 247 if mode == 'sun' else 235
    by, bx = np.unravel_index(np.argmax(smoothed[12:end]), smoothed[12:end].shape)
    by += 12
    sy, sx = np.unravel_index(np.argmax(small[12:253]), small[12:253].shape)
    sy += 12
    values = np.array([small[sy, sx], smoothed[sy, sx]])
    has_disc = mode != 'none' and values[0] > max(1e-8, values[1]) * 3.2
    irradiance = np.zeros(3, dtype=np.float64)
    if not has_disc:
        az = ((bx+.5)/1024-.5)*2*np.pi if mode != 'none' else 0.
        el = (.5-(by+.5)/512)*np.pi if mode != 'none' else 0.
        return az, el, irradiance, False
    cy, cx = np.unravel_index(np.argmax(radiance[sy*4:sy*4+4, sx*4:sx*4+4]), (4, 4))
    cy += sy*4
    cx += sx*4
    az = ((cx+.5)/w-.5)*2*np.pi
    el = (.5-(cy+.5)/h)*np.pi
    # Strong direct sun in the scan also leaves a lens star outside the disc.
    # Feather the star separately, retaining the large-scale sky glow.
    clear_core = float(radiance[cy,cx]) > np.percentile(small,95)*800
    radius = np.radians((12.0 if el > .30 else 9.0) if clear_core else .88)
    flux_radius = np.radians(2.0 if clear_core else .88)
    xspan = int(np.ceil(1.6*radius*w/(2*np.pi*max(.15, np.cos(el)))))
    yspan = int(np.ceil(1.6*radius*h/np.pi))
    ys = np.arange(max(0, cy-yspan), min(h, cy+yspan+1))
    xs = np.arange(cx-xspan, cx+xspan+1)
    dx, dy = np.meshgrid((xs-cx)*2*np.pi/w*np.cos(el), (ys-cy)*np.pi/h)
    r = np.hypot(dx, dy)
    patch = rgb[np.ix_(ys, xs % w)]
    surround = (r > radius*1.08) & (r < radius*1.52)
    predictors = np.stack([np.ones_like(dx), dx/radius, dy/radius], axis=-1)
    surface, _, _, _ = np.linalg.lstsq(predictors[surround], patch[surround], rcond=None)
    if clear_core:
        # Keep the diffuse circumsolar gradient while rejecting narrow lens spikes.
        gradient = predictors[...,1:] @ surface[1:]
        clean = patch-gradient
        profile_r = np.linspace(np.radians(1.35), radius*1.45, 45)
        steps = profile_r[1]-profile_r[0]
        profile = np.array([
            np.quantile(clean[np.abs(r-ring) < steps*.67], .40, axis=0)
            for ring in profile_r
        ])
        smooth = np.pad(profile,((3,3),(0,0)),mode='edge')
        smooth = sum(w*smooth[i:i+len(profile)] for i,w in enumerate([1,6,15,20,15,6,1]))/64
        radial = np.stack([np.interp(r,profile_r,smooth[:,i]) for i in range(3)],axis=-1)
        # Keep a wide atmospheric halo, removing the compact photographic glare core.
        glow_r = min(np.radians(6.1),max(np.radians(3.4),el*.72))
        reference = np.array([np.interp(glow_r,profile_r,smooth[:,i]) for i in range(3)])
        wide_glow = reference * (1+.19*np.maximum(1-(r/glow_r)**2,0)[...,None]**2)
        amount = np.clip((r/glow_r-.87)/.34,0,1)
        amount = (amount**2*(3-2*amount))[...,None]
        fill = np.maximum(wide_glow*(1-amount)+radial*amount+gradient,0)
    else:
        fill = np.maximum(predictors @ surface, 0)
    blend = np.clip((radius-r)/(radius*(.56 if clear_core else .24)), 0, 1)
    blend = blend**2*(3-2*blend)
    excess = (patch-fill)*blend[..., None]
    irradiance = np.maximum(0, excess[r<=flux_radius].sum(axis=0))*np.cos(el)*(2*np.pi/w)*(np.pi/h)
    rgb[np.ix_(ys, xs % w)] = np.maximum(patch-excess, 0)
    return az, el, irradiance, True


def sky(name):
    source, place, mode, brightness = PLAN['sky'][name]
    color = cv2.imread(str(ROOT / source / 'sky.hdr'), cv2.IMREAD_UNCHANGED)
    if color is None:
        raise FileNotFoundError(f'{name}: missing Radiance HDR source')
    color = cv2.resize(color[..., ::-1], (4096, 2048), interpolation=cv2.INTER_AREA)
    np.maximum(color, 0, out=color)
    az, el, sun, disc = remove_sun(color, mode)
    maximum = np.maximum(color.max(axis=2), 1e-9)
    # A shared RGB gain field preserves colour without three separate gain textures.
    low = cv2.resize(maximum, (1024, 512), interpolation=cv2.INTER_AREA)
    log_gain = np.log2(np.maximum(low, 1e-9)) + 0.89
    gain_min = float(np.floor(np.min(log_gain)))
    gain_range = float(max(1, np.ceil(np.max(log_gain))-gain_min))
    gain_pixels = bytes8((log_gain-gain_min)/gain_range)
    gain_path = SKY / f'{name}_gain.jpg'
    gain_tmp = save(gain_path, gain_pixels, publish=False, quality=94, optimize=True)
    with Image.open(gain_tmp) as im:
        gain_pixels = np.array(im, dtype=np.float32)/255
    # Resample the decoded gain consistently across the panorama's horizontal seam.
    def gain_full(data):
        wrapped = np.pad(data, ((0,0),(1,1)), mode='wrap')
        return cv2.resize(wrapped, (4104,2048), interpolation=cv2.INTER_LINEAR)[:,4:-4]
    linear_gain = np.exp2(gain_full(gain_pixels)*gain_range+gain_min)
    base = np.power(np.minimum(color/linear_gain[...,None], 1.), 1/2.2)
    rng = np.random.default_rng(2841)
    dither = (rng.random(base.shape[:2], dtype=np.float32)-.5)/255
    base_path = SKY / f'{name}_base.jpg'
    base_tmp = save(base_path, bytes8(base+dither[...,None]), publish=False,
                    quality=88, subsampling=0, optimize=True)
    reconstructed = (read(base_tmp).astype(np.float32)/255)**2.2 * linear_gain[...,None]
    up, coeff, horizon = sky_lighting(reconstructed)
    direct = float(sun @ LUMA)
    sky_y = float(up @ LUMA)
    exposure = np.pi * brightness / max(sky_y + direct*max(np.sin(el),0), 1e-9)
    preview = cv2.resize(reconstructed, (1024,512), interpolation=cv2.INTER_AREA)
    if brightness == 1:
        preview *= exposure / 2.0
    else:
        # Preview lift keeps clouds and stars available for human review.
        preview *= exposure / 2.0 * (1 if name == 'fjell_dusk' else 10)
    preview = preview / (1 + preview)
    save(ART / f'{name}.jpg', bytes8(encode_srgb(preview)), quality=92, subsampling=0)
    gain_tmp.replace(gain_path)
    base_tmp.replace(base_path)
    print(name, source, 'disc', disc, 'elevation', round(np.degrees(el), 1),
          'sun/sky', round(direct / max(1e-9, sky_y), 3), flush=True)
    return {
        'base': base_path.name, 'gain': gain_path.name, 'gainMin': gain_min, 'gainRange': gain_range,
        'azimuth': float(az), 'elevation': float(el), 'sunDirection': direction(az,el).astype(float).tolist(),
        'sunColor': (sun / direct).tolist() if direct > 0 else [0.,0.,0.],
        'sunIrradiance': direct, 'sunIrradianceRgb': sun.tolist(),
        'castsShadows': bool(disc and direct > sky_y*.12 and el > 0),
        'skyIrradiance': up.tolist(), 'sh': coeff.tolist(), 'horizonColors': horizon,
        'exposure': float(exposure), 'place': place, 'source': source,
        'sunDiscRemoved': disc,
    }


def render_ground(name, meta, low_sun):
    width, height = 442, 230
    tx, ty = meta['sizeMeters']
    span = np.array([4*tx, 4*ty])
    origin = np.array([2*tx, -.34*ty, .72], np.float32)
    angle = .19
    forward = np.array([0, np.cos(angle), -np.sin(angle)])
    camera_up = np.array([0, np.sin(angle), np.cos(angle)])
    u, v = np.meshgrid((np.arange(width)+.5-width/2)/width, (.5-(np.arange(height)+.5)/height)*height/width)
    ray = forward + u[...,None]*np.array([1.05,0,0]) + v[...,None]*1.05*camera_up
    for suffix in ('nrh', 'ra', 'col'):
        assert (GROUND / meta['textures'][suffix]).exists()
    nrh = read(GROUND / meta['textures']['nrh']).astype(np.float32) / 255
    ra = read(GROUND / meta['textures']['ra']).astype(np.float32) / 255
    col = read(GROUND / meta['textures']['col']).astype(np.float32) / 255
    packed = np.dstack([nrh,ra[...,:2]])
    linear_col = decode_srgb(col)
    def lookup(data, points):
        n = len(data)
        xx = (points[...,0]*(n/tx)-.5).astype(np.float32)
        yy = (-points[...,1]*(n/ty)-.5).astype(np.float32)
        return cv2.remap(data, xx, yy, cv2.INTER_LINEAR, borderMode=cv2.BORDER_WRAP)
    length = ray[...,2]
    down = np.minimum(length, -.008)
    relief = meta['heightMeters']
    near = (relief - origin[2])/down
    far = -origin[2]/down
    # Intersect a height-displaced plane, from its top bound down to the first hit.
    hit = np.zeros_like(far, dtype=bool)
    depth = far.copy()
    for step in np.linspace(0, 1, 17):
        at = near + (far-near)*step
        point = origin + ray*at[...,None]
        sample = lookup(nrh, point)[...,2]
        above = point[...,2] <= sample*relief
        take = above & ~hit
        depth[take] = at[take]
        hit |= above
    point = origin + ray*depth[...,None]
    def filtered(data):
        # Approximate anisotropic filtering using the two screen-space footprints.
        coords = point[...,:2] * (len(data)/np.array([tx,ty]))
        horiz = np.linalg.norm(np.gradient(coords,axis=1),axis=-1)
        vert = np.linalg.norm(np.gradient(coords,axis=0),axis=-1)
        footprint = np.maximum(np.minimum(horiz,vert),np.maximum(horiz,vert)*.28)
        level = np.clip(np.log2(np.maximum(footprint,1)),0,6)
        result = np.zeros((*level.shape,data.shape[-1]),np.float32)
        for mip in range(7):
            weight = np.maximum(1-np.abs(level-mip),0.)
            if np.any(weight > 0):
                result += lookup(data,point)*weight[...,None]
            if mip < 6:
                side = len(data)//2
                data = cv2.resize(data,(side,side),interpolation=cv2.INTER_AREA)
        return result
    surface = filtered(packed)
    normal_xy = surface[...,:2]*2-1
    normal = np.dstack([normal_xy, np.sqrt(np.maximum(.025, 1-(normal_xy**2).sum(axis=-1)))])
    color = filtered(linear_col)
    rough, ao = surface[...,3], surface[...,4]
    light = np.array([-.68,.69,.25]) if low_sun else np.array([-.22,-.12,.97])
    light /= np.linalg.norm(light)
    light_color = np.array([1.28,.86,.56]) if low_sun else np.array([.72,.80,.94])
    eye = -ray/np.linalg.norm(ray, axis=-1, keepdims=True)
    nl = np.maximum(normal @ light, 0)
    nv = np.maximum(np.sum(normal*eye, axis=-1), .03)
    ambient = (.31+.26*normal[...,2]) * (.56+.44*ao)
    radiance = color * (ambient[...,None]+nl[...,None]*light_color)
    mid = eye+light
    mid /= np.linalg.norm(mid,axis=-1,keepdims=True)
    nh = np.maximum(np.sum(normal*mid,axis=-1), 0)
    vh = np.maximum(np.sum(eye*mid,axis=-1), 0)
    a = np.maximum(rough**4, .002)
    d = a / (np.pi *((nh*nh*(a-1)+1)**2))
    fresnel = .04+.96*(1-vh)**5
    mask = 0.5/(nl*np.sqrt(nv*nv*(1-a)+a)+nv*np.sqrt(nl*nl*(1-a)+a)+.001)
    radiance += (nl * np.minimum(d*fresnel*mask, 1.5))[...,None] * light_color
    sky = np.ones_like(radiance) * ([.34,.41,.49] if low_sun else [.42,.48,.53])
    inside = (length < 0) & np.all(point[...,:2] >= 0,axis=-1) & np.all(point[...,:2] <= span,axis=-1)
    radiance = radiance*(.98/(1+.22*radiance))
    radiance = np.where(inside[...,None], radiance, sky)
    return Image.fromarray(bytes8(encode_srgb(radiance)))


def label_sheet(cards, path, cols, cell, header=None):
    rows = (len(cards)+cols-1)//cols
    w,h = cell
    top = 42 if header else 0
    sheet = Image.new('RGB', (cols*w, rows*(h+24)+top), '#191e22')
    draw = ImageDraw.Draw(sheet)
    font = ImageFont.truetype('/usr/share/fonts/TTF/DejaVuSans.ttf', 14) if Path('/usr/share/fonts/TTF/DejaVuSans.ttf').exists() else ImageFont.load_default(size=14)
    if header:
        draw.text((12,11), header, fill='#f2f4f4', font=font)
    for i, (label, img) in enumerate(cards):
        y,x = divmod(i,cols)
        y = y*(h+24)+top
        x *= w
        sheet.paste(img.resize((w,h),Image.Resampling.LANCZOS), (x,y))
        draw.text((x+8,y+h+3), label, fill='#f2f4f4', font=font)
    save(path, np.asarray(sheet), quality=91, subsampling=0)


def sheets(places):
    gm = json.loads((GROUND/'ground.json').read_text())
    for place in ['glen','jarvi','col','terra','fjell']:
        if place not in places:
            continue
        cards = []
        for name, meta in gm.items():
            if place in meta['places']:
                for i, light in enumerate(['overcast','low sun']):
                    cards.append((f'{name}  /  {light}', render_ground(name,meta,i)))
        if cards:
            label_sheet(cards, ART/f'ground_{place}.jpg', 2, (442,230),
                        f'{place.upper()}  /  four by four tiles from a 0.72 m camera')


def sky_sheet():
    sky_cards = [(name, Image.open(ART/f'{name}.jpg')) for name in PLAN['sky'] if (ART/f'{name}.jpg').exists()]
    if sky_cards:
        label_sheet(sky_cards, ART/'skies.jpg',2,(640,320),'SKIES  /  decoded gain maps')


if __name__ == '__main__':
    args = argparse.ArgumentParser()
    args.add_argument('places', help='Comma-separated stage IDs')
    args.add_argument('--first', action='store_true')
    args.add_argument('--sheets', action='store_true')
    args.add_argument('--only', help='Comma-separated asset IDs to build')
    args.add_argument('--missing', action='store_true')
    args.add_argument('--sky-sheet', action='store_true')
    args = args.parse_args()
    places = set(args.places.split(','))
    if args.sheets:
        sheets(places)
        sky_sheet()
    elif args.sky_sheet:
        sky_sheet()
    else:
        only = set(args.only.split(',')) if args.only else None
        for group, folder, build in [('ground', GROUND, ground), ('sky', SKY, sky)]:
            manifest = folder/(group+'.json')
            current = json.loads(manifest.read_text()) if manifest.exists() else {}
            for name, params in PLAN[group].items():
                stage = places.intersection(params[-1]) if group == 'ground' else params[1] in places
                if not stage or (only is not None and name not in only):
                    continue
                if args.first and group == 'sky' and name != 'glen_mist':
                    continue
                if args.missing and name in current and current[name]['source'] == params[0]:
                    continue
                update_manifest(manifest, {name:build(name)})
