# Draws the rain forecast for the map from the files that Open-Meteo publishes:
#   dazd/  DMI HARMONIE (2 km), a picture for every hour of the next day
#   dni/   ECMWF IFS (9 km), a picture for every third hour of the days after
# Usage: dazd.py OUT [OLD]. Pictures from OLD are reused while the model run is the same, or when a new one cannot be read.
import json, math, os, shutil, sys, time, urllib.request
import concurrent.futures as cf
from datetime import datetime
OUT, OLD = sys.argv[1], sys.argv[2] if len(sys.argv) > 2 else ''
BASE = 'https://openmeteo.s3.amazonaws.com/data_spatial/'
S, N, W, E = 42.0, 56.5, 3.0, 26.5
# mm/h -> colour, the same scale as the radar
SCALE = [(.1, (136, 128, 104, 0)), (.2, (150, 145, 125, 130)), (.4, (136, 221, 238, 255)), (1, (0, 153, 204, 255)), (2.5, (0, 85, 136, 255)), (5, (255, 238, 0, 255)),
         (10, (255, 170, 0, 255)), (20, (255, 68, 0, 255)), (40, (193, 0, 0, 255)), (80, (255, 170, 255, 255))]

def utc(s): return int(datetime.strptime(s.replace('Z', '+0000'), '%Y-%m-%dT%H:%M%z').timestamp())

class Web:
    # Only the needed parts of a file are fetched
    def _get(self, path, **h): return urllib.request.urlopen(urllib.request.Request(path, **h), timeout=30)
    def size(self, path):
        with self._get(path, method='HEAD') as r: return int(r.headers['Content-Length'])
    def cat_file(self, path, start=None, end=None, **k):
        # The reader asks for many small pieces, so fetch and keep whole blocks
        size, out = 1 << 20, []
        for n in range(start // size, (end - 1) // size + 1):
            if n not in self.kept:
                with self._get(path, headers={'Range': f'bytes={n * size}-{(n + 1) * size - 1}'}) as r: self.kept[n] = r.read()
            out.append(self.kept[n])
        at = start // size * size; return b''.join(out)[start - at:end - at]
    def __init__(self): self.kept = {}

def points(width):
    # Latitude of every row and longitude of every column of a picture for a web map (Mercator)
    import numpy as np
    rad = np.pi / 180; m = lambda la: np.log(np.tan(np.pi / 4 + la * rad / 2))
    height = round(width * (m(N) - m(S)) / ((E - W) * rad))
    lon = W + (np.arange(width) + .5) * (E - W) / width
    return (2 * np.arctan(np.exp(m(N) - (np.arange(height) + .5) * (m(N) - m(S)) / height)) - np.pi / 2) / rad, lon

def paint(q, path):
    import numpy as np
    from PIL import Image
    k = np.log(np.maximum(q, .01)); lv = np.log([s[0] for s in SCALE]); col = np.array([s[1] for s in SCALE], float)
    im = np.stack([np.interp(k, lv, col[:, z]) for z in range(4)], -1); im[q < .1] = 0
    im[..., 3] = np.round(im[..., 3] / 32) * 32; im = np.clip(np.round(im[..., :3] / 8) * 8, 0, 255).astype('uint8'), np.clip(im[..., 3], 0, 255).astype('uint8')
    Image.fromarray(np.dstack(im), 'RGBA').quantize(48, method=Image.Quantize.FASTOCTREE).save(path, optimize=True)

def read(url, cut):
    # The rain of one file; cut takes the needed part of the grid
    import numpy as np
    from omfiles import OmFileReader
    for tries in range(3):
        try: return np.nan_to_num(np.asarray(cut(OmFileReader.from_fsspec(Web(), url).get_child_by_name('precipitation'))))
        except Exception:
            if tries == 2: raise
            time.sleep(2)

def dmi(url, hours, path):
    import numpy as np
    # Lambert conformal, sphere, standard parallel 55.5, meridian 352, 2 km steps from the south-west corner
    rad, R = np.pi / 180, 6371229.0; p0 = 55.5 * rad; n = math.sin(p0); F = math.cos(p0) * math.tan(np.pi / 4 + p0 / 2) ** n / n
    r0 = R * F / math.tan(np.pi / 4 + p0 / 2) ** n
    def xy(la, lo):
        r = R * F / np.tan(np.pi / 4 + la * rad / 2) ** n; a = n * (lo + 8) * rad
        return r * np.sin(a), r0 - r * np.cos(a)
    x0, y0 = xy(np.float64(39.670998), np.float64(-25.421997)); lat, lon = points(960)
    X, Y = xy(lat[:, None], lon[None, :]); X, Y = (X - x0) / 2000, (Y - y0) / 2000
    a, b = int(max(0, Y.min() - 1)), int(Y.max() + 3); c, d = int(max(0, X.min() - 1)), int(X.max() + 3)
    def draw(h):
        size = []
        def cut(g): size[:] = g.shape; return g[a:min(b, size[0]), c:min(d, size[1])]
        v = read(url(h[1]), cut); ny, nx = size
        y, x = np.clip(Y - a, 0, v.shape[0] - 1.001), np.clip(X - c, 0, v.shape[1] - 1.001)
        i, j = y.astype(int), x.astype(int); fy, fx = y - i, x - j
        q = (v[i, j] * (1 - fx) + v[i, j + 1] * fx) * (1 - fy) + (v[i + 1, j] * (1 - fx) + v[i + 1, j + 1] * fx) * fy
        q[(X < 0) | (Y < 0) | (X > nx - 1) | (Y > ny - 1)] = 0
        paint(q, path(h[0]))
    return draw

def ifs(url, hours, path):
    import numpy as np
    # Reduced Gaussian grid O1280 as one long row: line y from the north has 20 + 4y points, all of them from Greenwich to the east
    step = 180 / 2560.5; lat, lon = points(720); Y = (1279.5 * step - lat) / step; start = lambda y: 2 * y * y + 18 * y
    a, b = start(int(Y.min()) - 1), start(int(Y.max()) + 3); y0 = np.floor(Y).astype(int); f = (Y - y0)[:, None]
    # Far ahead a file holds the sum of three hours
    long = {t for (t, _), (u, _) in zip(hours[1:], hours) if t - u > 3600}
    def draw(h):
        v = read(url(h[1]), lambda g: g[0:1, a:b])[0]; q = 0
        for k in (0, 1):
            y = (y0 + k)[:, None]; n = 20 + 4 * y; x = (lon[None, :] % 360) / 360 * n; j = np.floor(x).astype(int); fx = x - j; p = start(y) - a
            q = q + (v[p + j % n] * (1 - fx) + v[p + (j + 1) % n] * fx) * (f if k else 1 - f)
        paint(q / (3 if h[0] in long else 1), path(h[0]))
    return draw

def job(name, model, grid, ahead, every):
    now = time.time()
    try: old = json.load(open(f'{OLD}/{name}.json'))
    except Exception: old = {}
    def reuse(least, why):
        keep = [t for t in old.get('h', []) if t > now - 3600 and os.path.exists(f'{OLD}/{name}/{t}.png')]
        if len(keep) < max(1, least): return False
        os.makedirs(f'{OUT}/{name}', exist_ok=True)
        for t in keep: shutil.copy(f'{OLD}/{name}/{t}.png', f'{OUT}/{name}/{t}.png')
        json.dump(dict(old, h=keep), open(f'{OUT}/{name}.json', 'w')); print(name, why, old['ref'], len(keep)); return True
    try:
        with urllib.request.urlopen(f'{BASE}{model}/latest.json', timeout=30) as r: last = json.load(r)
        ref = last['reference_time']; hours = [(utc(t), t) for t in last['valid_times']]
        want = [h for h in hours if now - 1800 < h[0] <= now + ahead * 3600 and h[0] % (every * 3600) == 0]
        if old.get('ref') == ref and reuse(min(24, len(want)), 'same run'): return
        shutil.rmtree(f'{OUT}/{name}', ignore_errors=True); os.makedirs(f'{OUT}/{name}')
        url = lambda s: f'{BASE}{model}/{ref[:4]}/{ref[5:7]}/{ref[8:10]}/{ref[11:13]}{ref[14:16]}Z/' + s.replace(':', '').replace('Z', '') + '.om'
        draw = grid(url, hours, lambda t: f'{OUT}/{name}/{t}.png')
        with cf.ThreadPoolExecutor(6) as pool: list(pool.map(draw, want))
        json.dump(dict(ref=ref, box=[[S, W], [N, E]], h=[t for t, _ in want]), open(f'{OUT}/{name}.json', 'w')); print(name, 'drawn', ref, len(want))
    except Exception as e:
        print(name, 'failed:', repr(e)); shutil.rmtree(f'{OUT}/{name}', ignore_errors=True); reuse(1, 'kept')

job('dazd', 'dmi_harmonie_arome_europe', dmi, 32, 1)
job('dni', 'ecmwf_ifs', ifs, 144, 3)
