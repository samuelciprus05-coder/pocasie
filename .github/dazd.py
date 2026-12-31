# Draws the forecast maps of the app from the files that Open-Meteo publishes. Every layer has the next day (a picture an hour) and the days after (every third hour):
#   dazd, dni                 rain: DMI HARMONIE (2 km, with ECMWF where it ends), ECMWF IFS (9 km)
#   teplota, teplota-d        temperature, the same models
#   vietor, vietor-d          wind, the same models; <time>u.png holds its direction for the moving lines
#   ovzdusie, ovzdusie-d      European air quality index from CAMS (10 km)
# Usage: dazd.py OUT [OLD]. Pictures from OLD are reused while the model run is the same, or when a new one cannot be read.
import json, math, os, shutil, sys, threading, time, urllib.request
import concurrent.futures as cf
from datetime import datetime
OUT, OLD = sys.argv[1], sys.argv[2] if len(sys.argv) > 2 else ''
BASE = 'https://openmeteo.s3.amazonaws.com/data_spatial/'
S, N, W, E = 37.5, 58.0, -1.0, 29.0
LOOK = 2  # +1 when the pictures should look different, so that the old ones are not reused
# mm/h, °C, km/h, index -> colour. The app has the same colours beside the map and for the radar (map.js)
RAIN = [(.1, (72, 160, 215, 0)), (.2, (70, 170, 222, 110)), (.4, (50, 165, 235, 175)), (.8, (30, 115, 238, 215)), (1.8, (48, 62, 208, 238)), (3.6, (118, 45, 182, 246)), (7, (188, 52, 158, 250)),
        (14, (236, 122, 50, 255)), (28, (255, 202, 32, 255)), (60, (255, 246, 96, 255)), (120, (255, 255, 218, 255))]
TEMP = [(-40, (44, 12, 92)), (-20, (44, 58, 206)), (-10, (44, 116, 234)), (0, (56, 172, 228)), (8, (74, 184, 178)), (14, (128, 190, 92)), (20, (236, 204, 56)), (30, (240, 112, 34)), (40, (200, 30, 22)), (55, (108, 0, 12))]
WIND = [(0, (44, 82, 122)), (10, (26, 104, 168)), (25, (16, 130, 206)), (45, (70, 172, 232)), (80, (158, 216, 248)), (120, (232, 248, 255))]
AIR = [(0, (66, 196, 112)), (20, (138, 214, 62)), (40, (238, 210, 44)), (60, (242, 142, 38)), (80, (222, 52, 48)), (100, (146, 30, 108)), (150, (92, 14, 60))]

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

def rain(q, path):
    import numpy as np
    from PIL import Image
    k = np.log(np.maximum(q, .01)); lv = np.log([s[0] for s in RAIN]); col = np.array([s[1] for s in RAIN], float)
    im = np.stack([np.interp(k, lv, col[:, z]) for z in range(4)], -1); im[q < .1] = 0
    Image.fromarray(np.clip(np.round(im), 0, 255).astype('uint8'), 'RGBA').quantize(96, method=Image.Quantize.FASTOCTREE).save(path + '.png', optimize=True)

def field(q, scale, path):
    # Covers the whole area, so it ends softly at the edges
    import numpy as np
    from PIL import Image
    lv = [s[0] for s in scale]; im = [np.interp(q, lv, [s[1][z] for s in scale]) for z in range(3)]; h, w = q.shape
    soft = lambda n: np.clip(np.minimum(np.arange(n) + .5, n - np.arange(n) - .5) / (w * .07), 0, 1); a = soft(h)[:, None] * soft(w)[None, :]
    im.append(a * a * (3 - 2 * a) * 255); Image.fromarray(np.round(np.stack(im, -1)).astype('uint8'), 'RGBA').save(path + '.webp', quality=62, alpha_quality=60, method=4)

def wind(u, v, path):
    # u, v in m/s to the east and to the north. The small picture has them as 128 + 3 x speed in red and green.
    import numpy as np
    from PIL import Image
    field(np.hypot(u, v) * 3.6, WIND, path); k = max(1, u.shape[1] // 160)
    small = [np.clip(np.round(128 + 3 * x[k // 2::k, k // 2::k]), 0, 255) for x in (u, v)]
    Image.fromarray(np.stack([*small, small[0] * 0], -1).astype('uint8'), 'RGB').save(path + 'u.png', optimize=True)

def read(url, names, cut):
    # Some values of one file; cut takes the needed part of the grid
    import numpy as np
    from omfiles import OmFileReader
    for tries in range(3):
        try: f = OmFileReader.from_fsspec(Web(), url); return [np.nan_to_num(np.asarray(cut(f.get_child_by_name(n)))) for n in names]
        except Exception:
            if tries == 2: raise
            time.sleep(2)

def source(model):
    with urllib.request.urlopen(f'{BASE}{model}/latest.json', timeout=30) as r: last = json.load(r)
    ref = last['reference_time']; url = lambda s: f'{BASE}{model}/{ref[:4]}/{ref[5:7]}/{ref[8:10]}/{ref[11:13]}{ref[14:16]}Z/' + s.replace(':', '').replace('Z', '') + '.om'
    return ref, [(utc(t), t) for t in last['valid_times']], url

def dmi(url, hours):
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
    # The model ends in the south and east of the picture; ECMWF goes on there
    _, more, far = source('ecmwf_ifs'); values = gauss(far, more, 960); more = dict(more)
    def draw(h, path):
        size = []
        def cut(g): size[:] = g.shape; return g[a:min(b, size[0]), c:min(d, size[1])]
        p, t, s, w = read(url(h[1]), ['precipitation', 'temperature_2m', 'wind_speed_10m', 'wind_direction_10m'], cut); ny, nx = size
        y, x = np.clip(Y - a, 0, p.shape[0] - 1.001), np.clip(X - c, 0, p.shape[1] - 1.001)
        i, j = y.astype(int), x.astype(int); fy, fx = y - i, x - j
        on = lambda v: (v[i, j] * (1 - fx) + v[i, j + 1] * fx) * (1 - fy) + (v[i + 1, j] * (1 - fx) + v[i + 1, j + 1] * fx) * fy
        m = np.clip(np.minimum(np.minimum(X, nx - 1 - X), np.minimum(Y, ny - 1 - Y)) / 40, 0, 1); got = on(p), on(t), on(-s * np.sin(w * rad)), on(-s * np.cos(w * rad))
        q, t, u, v = (a * m + b * (1 - m) for a, b in zip(got, values((h[0], more[h[0]]))))
        rain(q, path('dazd')); field(t, TEMP, path('teplota')); wind(u, v, path('vietor'))
    return draw

def gauss(url, hours, width):
    import numpy as np
    # ECMWF: reduced Gaussian grid O1280 as one long row: line y from the north has 20 + 4y points, all of them from Greenwich to the east
    step = 180 / 2560.5; lat, lon = points(width); Y = (1279.5 * step - lat) / step; start = lambda y: 2 * y * y + 18 * y
    a, b = start(int(Y.min()) - 1), start(int(Y.max()) + 3); y0 = np.floor(Y).astype(int); f = (Y - y0)[:, None]; way = []
    for k in (0, 1):
        y = (y0 + k)[:, None]; n = 20 + 4 * y; x = (lon[None, :] % 360) / 360 * n; j = np.floor(x).astype(int); fx = x - j; p = start(y) - a
        way.append((p + j % n, p + (j + 1) % n, fx, f if k else 1 - f))
    # Far ahead a file holds the sum of three hours
    long = {t for (t, _), (u, _) in zip(hours[1:], hours) if t - u > 3600}
    def values(h):
        on = lambda v: sum((v[l] * (1 - fx) + v[r] * fx) * g for l, r, fx, g in way)
        p, t, u, v = (on(x[0]) for x in read(url(h[1]), ['precipitation', 'temperature_2m', 'wind_u_component_10m', 'wind_v_component_10m'], lambda g: g[0:1, a:b]))
        return p / (3 if h[0] in long else 1), t, u, v
    return values

def ifs(url, hours):
    values = gauss(url, hours, 720)
    def draw(h, path):
        p, t, u, v = values(h); rain(p, path('dni')); field(t, TEMP, path('teplota-d')); wind(u, v, path('vietor-d'))
    return draw

# European index: every gas and dust has its own steps for 0, 20, 40, 60, 80, 100; the worst one counts. Dust is the mean of the last day.
STEPS = dict(pm2_5=(0, 10, 20, 25, 50, 75, 800), pm10=(0, 20, 40, 50, 100, 150, 1200), nitrogen_dioxide=(0, 40, 90, 120, 230, 340, 1000), ozone=(0, 50, 100, 130, 240, 380, 800), sulphur_dioxide=(0, 100, 200, 350, 500, 750, 1250))
def cams(url, hours):
    import numpy as np
    lat, lon = points(480); y, x = (71.95 - lat) / .1, (lon + 24.95) / .1; a, c = int(y.min()) - 1, int(x.min()) - 1; b, d = int(y.max()) + 3, int(x.max()) + 3
    y, x = (y - a)[:, None], (x - c)[None, :]; i, j = y.astype(int), x.astype(int); fy, fx = y - i, x - j; names = list(STEPS); got, lock, order = {}, threading.Lock(), dict(hours)
    def one(t):
        with lock: f = got.setdefault(t, cf.Future()); mine = not hasattr(f, 'who'); f.who = 1
        if mine:
            try: f.set_result(read(url(order[t]), names, lambda g: g[a:b, c:d]))
            except Exception as e: f.set_exception(e)
        return f.result()
    def draw(h, path):
        now = one(h[0]); past = [one(t) for t in range(h[0] - 23 * 3600, h[0] + 1, 3600) if t in order]; q = 0
        for k, name in enumerate(names):
            v = np.mean([p[k] for p in past], 0) if name[:2] == 'pm' else now[k]; q = np.maximum(q, np.interp(v, STEPS[name], (0, 20, 40, 60, 80, 100, 200)))
        q = (q[i, j] * (1 - fx) + q[i, j + 1] * fx) * (1 - fy) + (q[i + 1, j] * (1 - fx) + q[i + 1, j + 1] * fx) * fy
        field(q, AIR, path('ovzdusie'))
    return draw

def job(names, model, grid, ahead, every, tail=''):
    now = time.time(); old = {}
    for n in names:
        try: old[n] = json.load(open(f'{OLD}/{n}.json'))
        except Exception: old[n] = {}
    def files(n, t): return [f'{n}/{t}{x}' for x in ('.png', '.webp', 'u.png') if os.path.exists(f'{OLD}/{n}/{t}{x}')]
    def reuse(least, why):
        keep = {n: [t for t in old[n].get('h', []) if t > now - 3600 and files(n, t)] for n in names}
        if min(map(len, keep.values())) < max(1, least): return False
        for n in names:
            os.makedirs(f'{OUT}/{n}', exist_ok=True)
            for t in keep[n]:
                for f in files(n, t): shutil.copy(f'{OLD}/{f}', f'{OUT}/{f}')
            json.dump(dict(old[n], h=keep[n]), open(f'{OUT}/{n}.json', 'w'))
        print(*names, why, old[names[0]]['ref']); return True
    try:
        ref, hours, url = source(model)
        want = [h for h in hours if now - 1800 < h[0] <= now + ahead * 3600 and h[0] % (every * 3600) == 0]
        if all(o.get('ref') == ref and o.get('v') == LOOK for o in old.values()) and reuse(min(24, len(want)), 'same run'): return
        for n in names: shutil.rmtree(f'{OUT}/{n}', ignore_errors=True); os.makedirs(f'{OUT}/{n}')
        draw = grid(url, hours)
        with cf.ThreadPoolExecutor(6) as pool: list(pool.map(lambda h: draw(h, lambda n: f'{OUT}/{n}{tail}/{h[0]}'), want))
        for n in names: json.dump(dict(ref=ref, v=LOOK, box=[[S, W], [N, E]], h=[t for t, _ in want]), open(f'{OUT}/{n}.json', 'w'))
        print(*names, 'drawn', ref, len(want), round(time.time() - now), 's', flush=True)
    except Exception as e:
        print(*names, 'failed:', repr(e))
        for n in names: shutil.rmtree(f'{OUT}/{n}', ignore_errors=True)
        # What is missing in the old folder must not take the others with it
        for n in list(names): names = [n]; reuse(1, 'kept')

if __name__ == '__main__':
    # Side by side, because most of the time goes to waiting for the files
    from multiprocessing import Process
    jobs = [Process(target=job, args=a) for a in ((['dazd', 'teplota', 'vietor'], 'dmi_harmonie_arome_europe', dmi, 32, 1), (['dni', 'teplota-d', 'vietor-d'], 'ecmwf_ifs', ifs, 144, 3),
                                                  (['ovzdusie'], 'cams_europe', cams, 32, 1), (['ovzdusie-d'], 'cams_europe', cams, 96, 3, '-d'))]
    for j in jobs: j.start()
    for j in jobs: j.join()
