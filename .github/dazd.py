# Draws the rain forecast of the DMI HARMONIE model (2 km, published by Open-Meteo) as one picture an hour for the map.
# Usage: dazd.py OUT [OLD]. Pictures from OLD are reused while the model run is the same.
import json, math, os, shutil, sys, time, urllib.request
import concurrent.futures as cf
from datetime import datetime, timezone
OUT, OLD = sys.argv[1], sys.argv[2] if len(sys.argv) > 2 else ''
BASE = 'https://openmeteo.s3.amazonaws.com/data_spatial/dmi_harmonie_arome_europe/'
S, N, W, E, WIDTH = 42.0, 56.5, 3.0, 26.5, 960
HOURS = 32
# mm/h -> colour, the same scale as the radar
SCALE = [(.1, (136, 128, 104, 0)), (.2, (150, 145, 125, 130)), (.4, (136, 221, 238, 255)), (1, (0, 153, 204, 255)), (2.5, (0, 85, 136, 255)), (5, (255, 238, 0, 255)),
         (10, (255, 170, 0, 255)), (20, (255, 68, 0, 255)), (40, (193, 0, 0, 255)), (80, (255, 170, 255, 255))]

def utc(s): return int(datetime.strptime(s, '%Y-%m-%dT%H:%M%z').timestamp())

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

def main():
    with urllib.request.urlopen(BASE + 'latest.json', timeout=30) as r: last = json.load(r)
    ref, now = last['reference_time'], time.time()
    os.makedirs(OUT + '/dazd', exist_ok=True)
    hours = [(utc(t.replace('Z', '+0000')), t) for t in last['valid_times']]
    hours = [(t, s) for t, s in hours if now - 1800 < t <= now + HOURS * 3600]
    try: old = json.load(open(OLD + '/dazd.json'))
    except Exception: old = {}
    if old.get('ref') == ref:
        keep = [t for t in old['h'] if t > now - 3600 and os.path.exists(f'{OLD}/dazd/{t}.png')]
        for t in keep: shutil.copy(f'{OLD}/dazd/{t}.png', f'{OUT}/dazd/{t}.png')
        if len(keep) >= 24 or len(keep) >= len(hours):
            json.dump(dict(old, h=keep), open(OUT + '/dazd.json', 'w')); print('same run', ref, len(keep)); return
    import numpy as np
    from PIL import Image
    from omfiles import OmFileReader
    # Lambert conformal, sphere, standard parallel 55.5, meridian 352, 2 km steps from the south-west corner
    rad, R = np.pi / 180, 6371229.0; p0 = 55.5 * rad; n = math.sin(p0); F = math.cos(p0) * math.tan(np.pi / 4 + p0 / 2) ** n / n
    r0 = R * F / math.tan(np.pi / 4 + p0 / 2) ** n
    def xy(la, lo):
        r = R * F / np.tan(np.pi / 4 + la * rad / 2) ** n; a = n * (lo + 8) * rad
        return r * np.sin(a), r0 - r * np.cos(a)
    x0, y0 = xy(np.float64(39.670998), np.float64(-25.421997))
    m = lambda la: np.log(np.tan(np.pi / 4 + la * rad / 2))
    height = round(WIDTH * (m(N) - m(S)) / ((E - W) * rad))
    lon = W + (np.arange(WIDTH) + .5) * (E - W) / WIDTH
    lat = (2 * np.arctan(np.exp(m(N) - (np.arange(height) + .5) * (m(N) - m(S)) / height)) - np.pi / 2) / rad
    X, Y = xy(lat[:, None], lon[None, :]); X, Y = (X - x0) / 2000, (Y - y0) / 2000
    a, b = int(max(0, Y.min() - 1)), int(Y.max() + 3); c, d = int(max(0, X.min() - 1)), int(X.max() + 3)
    lv = np.log([s[0] for s in SCALE]); col = np.array([s[1] for s in SCALE], float)
    url = BASE + f'{ref[:4]}/{ref[5:7]}/{ref[8:10]}/{ref[11:13]}{ref[14:16]}Z/'
    def draw(h):
        t, s = h
        for tries in range(3):
            try:
                g = OmFileReader.from_fsspec(Web(), url + s.replace(':', '').replace('Z', '') + '.om').get_child_by_name('precipitation')
                ny, nx = g.shape; v = np.nan_to_num(np.asarray(g[a:min(b, ny), c:min(d, nx)])); break
            except Exception as e:
                if tries == 2: raise
                time.sleep(2)
        y, x = np.clip(Y - a, 0, v.shape[0] - 1.001), np.clip(X - c, 0, v.shape[1] - 1.001)
        i, j = y.astype(int), x.astype(int); fy, fx = y - i, x - j
        q = (v[i, j] * (1 - fx) + v[i, j + 1] * fx) * (1 - fy) + (v[i + 1, j] * (1 - fx) + v[i + 1, j + 1] * fx) * fy
        q[(X < 0) | (Y < 0) | (X > nx - 1) | (Y > ny - 1)] = 0
        k = np.log(np.maximum(q, .01)); im = np.stack([np.interp(k, lv, col[:, z]) for z in range(4)], -1); im[q < .1] = 0
        im[..., 3] = np.round(im[..., 3] / 32) * 32; im = np.clip(np.round(im[..., :3] / 8) * 8, 0, 255).astype('uint8'), np.clip(im[..., 3], 0, 255).astype('uint8')
        Image.fromarray(np.dstack(im), 'RGBA').quantize(48, method=Image.Quantize.FASTOCTREE).save(f'{OUT}/dazd/{t}.png', optimize=True); return t
    with cf.ThreadPoolExecutor(6) as pool: done = list(pool.map(draw, hours))
    json.dump(dict(ref=ref, box=[[S, W], [N, E]], h=done), open(OUT + '/dazd.json', 'w'))
    print('drawn', ref, len(done), 'size', WIDTH, height, 'inside', float(((X >= 0) & (Y >= 0) & (X <= 1905) & (Y <= 1605)).mean()))

main()
