// The map with four layers like in Apple Weather: rain, temperature, air and wind, each for the next day and for the days after. The rain begins
// with the radar of the last two hours (RainViewer). All forecast pictures are drawn by .github/dazd.py, which also has the colours used here.
const Radar = (() => {
  const DATA = 'https://raw.githubusercontent.com/samuelciprus05-coder/pocasie/data/', NOWS = 'https://api.rainviewer.com/public/weather-maps.json';
  let map, pins, host, timer, rest, since = 0, wait, origin = null;
  const LAYERS = {
    rain: {name: 'Zrážky', files: ['dazd', 'dni'], ext: 'png', icon: line('M12 3.500a8.500 8.500 0 0 1 8.500 8.500h-17A8.500 8.500 0 0 1 12 3.500zM12 2.500v1M12 12v6.500a2 2 0 0 0 4 0'), show: .85, words: ['Extrémne', 'Silné', 'Mierne', 'Slabé'], at: [120, 60, 28, 14, 7, 3.6, 1.8, .8, .4],
      col: [[.1, 72, 160, 215, 0], [.2, 70, 170, 222, 110], [.4, 50, 165, 235, 175], [.8, 30, 115, 238, 215], [1.8, 48, 62, 208, 238], [3.6, 118, 45, 182, 246], [7, 188, 52, 158, 250], [14, 236, 122, 50, 255], [28, 255, 202, 32, 255], [60, 255, 246, 96, 255], [120, 255, 255, 218, 255]]},
    temp: {name: 'Teplota', files: ['teplota', 'teplota-d'], ext: 'webp', icon: line('M9.500 13.500V5.500a2.500 2.500 0 0 1 5 0v8a4.500 4.500 0 1 1-5 0zM12 8v9.500M17.500 6h2.500M17.500 9.500h2.500'), show: .8, at: [40, 30, 20, 10, 0, -10, -20], say: x => deg(x),
      col: [[-40, 44, 12, 92], [-20, 44, 58, 206], [-10, 44, 116, 234], [0, 56, 172, 228], [8, 74, 184, 178], [14, 128, 190, 92], [20, 236, 204, 56], [30, 240, 112, 34], [40, 200, 30, 22], [55, 108, 0, 12]]},
    air: {name: 'Kvalita ovzdušia', short: 'Index (EÚ)', files: ['ovzdusie', 'ovzdusie-d'], ext: 'webp', icon: [[12, 12], [12, 6], [12, 18], [6, 12], [18, 12], [7.8, 7.8], [16.2, 7.8], [7.8, 16.2], [16.2, 16.2], [12, 2.5], [12, 21.5], [2.5, 12], [21.5, 12]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="1.300" fill="currentColor"/>`).join(''), show: .8, at: [100, 80, 60, 40, 20, 0], say: x => num(x),
      col: [[0, 66, 196, 112], [20, 138, 214, 62], [40, 238, 210, 44], [60, 242, 142, 38], [80, 222, 52, 48], [100, 146, 30, 108], [150, 92, 14, 60]]},
    wind: {name: 'Vietor', short: 'Vietor (km/h)', files: ['vietor', 'vietor-d'], ext: 'webp', icon: WIND, show: .85, at: [120, 80, 40, 20, 0], say: x => num(x),
      col: [[0, 44, 82, 122], [10, 26, 104, 168], [25, 16, 130, 206], [45, 70, 172, 232], [80, 158, 216, 248], [120, 232, 248, 255]]}
  };
  const colour = (k, v) => { const c = LAYERS[k].col, i = clamp(c.findIndex(s => s[0] >= v) + (v > c.at(-1)[0] ? c.length : 0), 1, c.length - 1), a = c[i - 1], b = c[i], f = k === 'rain' ? Math.log(clamp(v, a[0], b[0]) / a[0]) / Math.log(b[0] / a[0]) : clamp((v - a[0]) / (b[0] - a[0]), 0, 1); return a.slice(1).map((x, n) => Math.round(x + (b[n + 1] - x) * f)) };
  const css = (k, v) => `rgb(${colour(k, v).slice(0, 3)})`;
  // f: the frames, n: the chosen one, last: the present one, layers: pictures of frames that are on the map
  const sets = {}, set = () => sets[kind + span] ??= {f: [], n: 0, last: -1, layers: {}, got: 0, show: LAYERS[kind].show};
  let kind = 'rain', span = 0, S = set(), front = null;
  const file = (tag, o) => new Promise((ok, no) => document.head.append(Object.assign(document.createElement(tag), o, {onload: ok, onerror: no})));
  const PLAY = svg('<path d="M8 5.200v13.600a1 1 0 0 0 1.500.86l11-6.800a1 1 0 0 0 0-1.720l-11-6.800A1 1 0 0 0 8 5.200z" fill="currentColor" transform="translate(-1.500 0)"/>', 24), STOP = svg(line('M8.800 6.500v11M15.200 6.500v11', 'currentColor', 3.4), 24);
  function stop() { clearTimeout(timer); clearTimeout(rest); timer = since = 0; $('run').innerHTML = PLAY; $('run').setAttribute('aria-label', 'Prehrať') }

  const picture = f => `${DATA}${f.dir}/${f.time}.${f.ext}`, ready = {};
  const fetched = f => ready[picture(f)] ??= new Promise((ok, no) => { const i = new Image(); i.onload = () => (i.decode?.() ?? Promise.resolve()).then(ok, ok); i.onerror = () => { delete ready[picture(f)]; no() }; i.src = picture(f) });
  // RainViewer has its own colours: read the strength out of them (dBZ, then mm/h) and give it the colours of this map
  const MARKS = [[[15, 136, 221, 238], [20, 0, 163, 224], [25, 0, 119, 170], [30, 0, 85, 136], [34.9, 0, 70, 102]], [[35, 255, 238, 0], [40, 255, 170, 0], [45, 255, 68, 0], [50, 193, 0, 0], [54, 93, 0, 0]], [[55, 255, 170, 255], [65, 255, 255, 255]]], known = new Map();
  function strength(r, g, b, a) {
    if (b > 250 && r < 200) return a < 255 ? 10 - (255 - a) / 12.7 : 15 + (159 - r) / 6.4; // snow
    if (r > 250 && g < b && b < 240) return 10 + (182 - g) / 3.7; // rain with snow, pink
    if (a < 250) return a >= 100 ? 5 + (a - 100) / 10 : (a - 73) / 5.3;
    let best = 1e9, d = 0;
    for (const m of MARKS) for (let i = 1; i < m.length; i++) { const p = m[i - 1], q = m[i], v = [1, 2, 3].map(k => q[k] - p[k]), w = [r - p[1], g - p[2], b - p[3]], t = clamp((v[0] * w[0] + v[1] * w[1] + v[2] * w[2]) / (v[0] ** 2 + v[1] ** 2 + v[2] ** 2), 0, 1), e = w.reduce((s, x, k) => s + (x - v[k] * t) ** 2, 0); if (e < best) { best = e; d = p[0] + (q[0] - p[0]) * t } }
    return d;
  }
  function recolour(d) {
    const u = new Uint32Array(d.data.buffer);
    for (let i = 0; i < u.length; i++) {
      const x = u[i]; if (!x) continue; let y = known.get(x);
      if (y === undefined) { const mm = (10 ** (strength(x & 255, x >> 8 & 255, x >> 16 & 255, x >>> 24) / 10) / 200) ** .625, [r, g, b, a] = mm < .1 ? [0, 0, 0, 0] : colour('rain', mm); y = (a << 24 | b << 16 | g << 8 | r) >>> 0; if (known.size < 5000) known.set(x, y) }
      u[i] = y;
    }
    return d;
  }
  let Tiles;
  const radar = (path, o) => new (Tiles ??= L.GridLayer.extend({
    createTile(c, done) {
      const t = document.createElement('canvas'), i = new Image(); t.width = t.height = 512; i.crossOrigin = 'anonymous';
      i.onload = () => { const g = t.getContext('2d', {willReadFrequently: true}); g.drawImage(i, 0, 0, 512, 512); try { g.putImageData(recolour(g.getImageData(0, 0, 512, 512)), 0, 0) } catch {} done(null, t) };
      i.onerror = () => done(Error('tile'), t); i.src = `${path}/512/${c.z - 1}/${c.x}/${c.y}/2/1_1.png`; return t;
    }
  }))({tileSize: 512, minNativeZoom: 1, maxNativeZoom: 8, className: 'fall', ...o});
  // RainViewer allows 100 pictures a minute, so use big tiles and fetch a time only when it is needed
  function layer(n) {
    if (S.layers[n]) return S.layers[n]; const f = S.f[n], set = S;
    const l = S.layers[n] = f.box ? L.imageOverlay(picture(f), f.box, {opacity: 0, zIndex: 5, className: 'rain'}) : radar(host + f.path, {opacity: 0, zIndex: 5});
    const is = v => () => { l.ready = v; if (set === S && S.layers[S.n] === l) v ? swap(l) : label() };
    return l.on('loading', is(false)).on('load error', is(true));
  }
  const want = n => { const l = layer(n); if (!map.hasLayer(l)) l.addTo(map); return l };
  // The picture on the map gives way only when the new one is complete, so the map is never empty. Until then it is pale, as it shows another time.
  function swap(l) { if (front !== l) { front?.setOpacity(0); front = l } l.setOpacity(S.show); label(); flow() }
  function label() {
    const f = S.f[S.n]; if (!f) return;
    const t = new Date(f.time * 1000), ago = Math.max(0, Math.round((Date.now() / 1000 - f.time) / 60)), days = Math.round((new Date(t).setHours(0, 0, 0, 0) - new Date().setHours(0, 0, 0, 0)) / 864e5), there = !!S.layers[S.n]?.ready;
    const s = f.box ? S.n === S.last ? 'Teraz' : `${days === 0 ? 'Dnes' : days === 1 ? 'Zajtra' : t.toLocaleDateString('sk', {weekday: 'long'}).replace(/^./, x => x.toUpperCase())}${span && days > 1 ? ` ${t.getDate()}. ${t.getMonth() + 1}.` : ''} ${clock(f.time * 1000)}` : `${S.n === S.last ? 'Teraz' : 'Radar'} ${clock(f.time * 1000)}${ago ? `, pred ${ago < 60 ? ago + ' min' : Math.floor(ago / 60) + ' h ' + ago % 60 + ' min'}` : ''}`;
    if ($('rtime').textContent !== s) $('rtime').textContent = s;
    $('seek').value = S.n; $('line').style.setProperty('--at', S.n / Math.max(1, S.f.length - 1)); $('seek').setAttribute('aria-valuetext', s); $('play').classList.toggle('wait', !there);
    if (!there && front && front !== S.layers[S.n]) front.setOpacity(.3 * S.show);
  }
  function show(n, get = true) {
    S.n = n; if (get) { const l = want(n); if (l.ready) swap(l) }
    label();
    // The next pictures are ready before they are needed
    if (get) for (const f of S.f.slice(n + 1, n + 5)) if (f.box) fetched(f).catch(() => {});
  }
  const trim = () => { for (const s of Object.values(sets)) for (const k in s.layers) if (s.layers[k] !== front && !s.f[k]?.box) { s.layers[k].remove(); delete s.layers[k] } };
  // Play: the next picture is loaded behind the present one, which stays at least for its time
  function step() {
    const next = (S.n + 1) % S.f.length, t = Date.now(), there = want(next).ready;
    if (S.layers[S.n]?.ready) since ||= t;
    if (since && t - since >= (S.n === S.f.length - 1 || S.n === S.last ? 1300 : span ? 550 : 420) && (there || t - since > 8000)) { since = 0; show(next) }
    timer = setTimeout(step, 40);
  }
  // Marks under the line of time: hours or days, and the present
  function ticks() {
    const f = S.f, z = f.length - 1, at = n => n / Math.max(1, z), taken = [], out = []; if (!f.length) return;
    const put1 = (n, w, cls = '') => { const x = at(n); if (taken.some(t => Math.abs(t - x) < (span ? .1 : .135)) || (x < .03 && cls !== 'on') || x > .95) return; taken.push(x); out.push(`<span class="${cls}${x < .03 ? ' first' : ''}" style="left:${(x * 100).toFixed(2)}%">${w}</span>`) };
    if (!span) { put1(S.last, 'Teraz', 'on'); f.forEach((x, n) => { const h = new Date(x.time * 1000).getHours(); if (n > S.last && h % 3 === 0) put1(n, h + ':00') }) }
    else f.forEach((x, n) => { const d = new Date(x.time * 1000), was = n && new Date(f[n - 1].time * 1000); if (n && d.getDate() !== was.getDate()) out.push(`<i style="left:${(at(n - .5) * 100).toFixed(2)}%"></i>`); if (d.getHours() >= 10 && d.getHours() < 13) put1(n, d.toLocaleDateString('sk', {weekday: 'short'}).replace(/^./, x => x.toUpperCase()) + ' ' + d.getDate() + '.') });
    $('ticks').innerHTML = out.join(''); 
    $('seek').max = z; $('seek').disabled = $('run').disabled = false;
  }
  async function times() {
    const k = kind, far = span, s = S, {files, ext} = LAYERS[k], was = s.f[s.n]?.time, live = !was || s.n === s.last;
    try {
      let f, last = -1; const t = Date.now() / 1000;
      if (k === 'rain' && !far) {
        const [r, p] = await Promise.all([get(NOWS), get(DATA + 'dazd.json').catch(() => null)]), past = r.radar?.past ?? [];
        if (!past.length) throw Error('no radar'); host = r.host;
        f = past.filter((_, i) => (past.length - 1 - i) % 2 === 0); last = f.length - 1;
        const t0 = Math.max(t, f[last].time) + 300; if (p) f = f.concat(p.h.filter(x => x > t0 && x < t0 + 86400).map(time => ({time, box: p.box, dir: 'dazd', ext})));
      } else { const p = await get(`${DATA}${files[far]}.json`); f = p.h.filter(x => x > t - (far ? 1800 : 3600)).map(time => ({time, box: p.box, dir: files[far], ext})); if (!f.length) throw Error('old'); if (!far) last = f[0].time <= t + 1800 ? 0 : -1 }
      s.got = Date.now(); if (s.f.length && JSON.stringify(s.f) === JSON.stringify(f)) return;
      // The picture on screen stays until the new one is there
      for (const n in s.layers) if (s.layers[n] !== front) s.layers[n].remove(); if (Object.values(s.layers).includes(front)) { const l = front; l.off(); setTimeout(() => l !== front && l.remove(), 1e4) }
      s.layers = {}; s.f = f; s.last = last; if (s !== S) return;
      stop(); ticks();
      // New pictures do not move someone who looks at another time
      show(live ? Math.max(0, last) : f.reduce((a, x, n) => Math.abs(x.time - was) < Math.abs(f[a].time - was) ? n : a, 0));
    } catch { if (s === S && !s.f.length) { $('play').classList.remove('wait'); $('rtime').textContent = k === 'rain' && !far ? 'Radar sa nepodarilo načítať. Skús to neskôr.' : 'Predpoveď sa nepodarilo načítať. Skús to neskôr.' } }
  }
  function choose(k, far = 0) {
    stop(); const other = k !== kind; kind = k; span = far; S = set(); [...$('spans').children].forEach((b, n) => b.setAttribute('aria-pressed', n === far)); $('spans').style.setProperty('--i', far); $('rname').textContent = LAYERS[k].name; $('map').dataset.kind = k;
    // Another layer must not lie under the wrong scale, another time of the same one may wait pale
    if (other) { front?.setOpacity(0); front = null; scale(); if (map) { drawPins(); names(); edges(); if (k !== 'rain' && map.getZoom() > 6) map.flyTo(map.getCenter(), 6, {duration: .5}) } if (k === 'air') airs() }
    if (S.f.length) { ticks(); show(S.n) } else { front?.setOpacity(.3 * S.show); $('ticks').innerHTML = ''; $('seek').disabled = $('run').disabled = true; $('seek').value = 0; $('line').style.setProperty('--at', 0); $('rtime').textContent = k === 'rain' && !far ? 'Načítavam radar…' : 'Načítavam predpoveď…'; $('play').classList.add('wait') }
    flow(); if (Date.now() - S.got > 3e5) times();
  }
  function scale() {
    const l = LAYERS[kind], n = l.at.length - 1;
    $('scale').innerHTML = `<b>${l.short ?? l.name}</b><div><i style="background:linear-gradient(${l.at.map((v, k) => `${css(kind, v)} ${(k / n * 100).toFixed(1)}%`)})"></i><span>${(l.words ?? l.at.map(l.say)).map(w => `<u>${w}</u>`).join('')}</span></div>`;
  }

  // What the map says about a place: weather now, wind and air
  const air = {};
  function facts(p) {
    const d = cache[id(p)], s = sums[id(p)], b = brief(p), H = [d, s].filter(m => m && KEYS.some(k => m.multi.hourly['wind_speed_10m_' + k])).sort((x, y) => y.at - x.at)[0]?.multi, i = H && basics(H)?.i;
    const wind = i == null ? null : med(H.hourly, 'wind_speed_10m', i), way = i == null ? [] : vals(H.hourly, 'wind_direction_10m', i).filter(x => x != null).map(x => x * Math.PI / 180);
    const from = d && Date.now() - d.at < 36e5 ? d.best.current.wind_direction_10m : way.length ? (Math.atan2(sum(way.map(Math.sin)), sum(way.map(Math.cos))) * 180 / Math.PI + 360) % 360 : d?.best.current.wind_direction_10m;
    return {b, wind, from, air: d?.air ?? air[id(p)]?.v ?? null};
  }
  async function airs() {
    const need = all().filter(p => cache[id(p)]?.air == null && !(Date.now() - air[id(p)]?.at < 18e5)); if (!need.length) return;
    try {
      const r = [].concat(await get(`https://air-quality-api.open-meteo.com/v1/air-quality?latitude=${need.map(p => p.lat.toFixed(2))}&longitude=${need.map(p => p.lon.toFixed(2))}&current=european_aqi`));
      need.forEach((p, i) => air[id(p)] = {at: Date.now(), v: r[i]?.current?.european_aqi ?? null}); drawPins(); Detail.draw();
    } catch {}
  }
  const point = (f, r = 26) => { const a = (146 + 248 * clamp(f, 0, 1)) * Math.PI / 180; return `${(30 + r * Math.cos(a)).toFixed(1)} ${(30 + r * Math.sin(a)).toFixed(1)}` };
  // The open ring around the value, in the colours of the scale, with a dot at the present value
  const ring = (k, a, z, v) => `<svg viewBox="0 0 60 60">${[...Array(18)].map((_, n) => `<path d="M${point(n / 18)}A26 26 0 0 1 ${point((n + 1.15) / 18)}" stroke="${css(k, a + (z - a) * (n + .5) / 18)}" stroke-width="4" fill="none"${n % 17 ? '' : ' stroke-linecap="round"'}/>`).join('')}<path d="M${point((v - a) / (z - a || 1))}h.01" stroke="#1c1d24" stroke-width="9" stroke-linecap="round"/><path d="M${point((v - a) / (z - a || 1))}h.01" stroke="#fff" stroke-width="5" stroke-linecap="round"/></svg>`;
  function badge(p, big) {
    const {b, wind, from, air} = facts(p);
    if (kind === 'wind') return big ? `<small>${toward(from)}</small>${num(wind)}<small>km/h</small>` : num(wind);
    if (kind === 'air') return big && air != null ? ring('air', 0, 100, air) + num(air) : num(air);
    if (!b) return '•'; if (!big) return deg(b.temp);
    return kind === 'temp' ? `${ring('temp', b.lo, b.hi, b.temp)}${deg(b.temp)}<em><i style="color:${css('temp', b.lo)}">${deg(b.lo)}</i><i style="color:${css('temp', b.hi)}">${deg(b.hi)}</i></em>` : deg(b.temp) + icon(b.code, b.day, 22);
  }
  function drawPins() {
    if (!pins) return; pins.clearLayers();
    all().forEach((p, i) => {
      const big = i === at, m = L.marker([p.lat, p.lon], {title: p.name, zIndexOffset: big ? 1000 : 0, icon: L.divIcon({className: '', iconSize: [0, 0], html: `<div class="pin ${kind}${big ? ' big' : ''}"><b>${badge(p, big)}</b><span>${esc(p.name)}</span></div>`})});
      m.on('click', () => { jump(i); cur.scroll.scrollTop = 0; origin = null; close(); load() }).addTo(pins);
    });
  }
  // The window with the places: each shows what the layer is about, a tap takes the map there
  function list() {
    const row = p => { const {b, wind, from, air} = facts(p); return kind === 'wind' ? `${from == null ? '' : toward(from) + ' '}${num(wind)} km/h` : kind === 'air' ? num(air) : !b ? '–' : kind === 'temp' ? deg(b.temp) : icon(b.code, b.day, 28) };
    return {title: `${svg(LAYERS[kind].icon, 26)}<span>${LAYERS[kind].name}<small>Tvoje miesta</small></span>`, body: `<div class="info">${all().map((p, i) => `<button class="lk" data-spot="${i}"${i === at ? ' aria-current="true"' : ''}><span>${esc(p.name)}</span><span class="val">${row(p)}</span></button>`).join('')}</div>`};
  }
  function go(i) { if (i !== at) { jump(i); cur.scroll.scrollTop = 0; origin = null } if (!map) return; drawPins(); names(); home(); Promise.resolve(load()).then(drawPins, () => {}) }

  // Thin lines that move with the wind. The small picture beside every wind picture holds the speed to the east and to the north.
  const winds = {}; let pen, air0 = null, spin = 0, dots = [];
  const field = f => winds[f.time + f.dir] ??= new Promise((ok, no) => {
    const i = new Image(); i.crossOrigin = 'anonymous'; i.onerror = () => { delete winds[f.time + f.dir]; no(Error('wind')) };
    i.onload = () => { const c = document.createElement('canvas'); c.width = i.width; c.height = i.height; const g = c.getContext('2d', {willReadFrequently: true}); g.drawImage(i, 0, 0); ok({w: i.width, h: i.height, d: g.getImageData(0, 0, i.width, i.height).data, box: f.box}) }; i.src = `${DATA}${f.dir}/${f.time}u.png`;
  });
  const blows = () => kind === 'wind' && map && root.dataset.view === 'map' && !document.hidden && !calm.matches;
  function flow() {
    const f = S.f[S.n]; if (!blows() || !f) { air0 = null; if (pen) pen.canvas.style.opacity = 0; return }
    field(f).then(w => { if (S.f[S.n] !== f || !blows()) return; const first = !air0; air0 = w; if (first) lay(); if (!spin) spin = requestAnimationFrame(blow) }, () => {});
  }
  function lay() {
    if (!pen) { map.createPane('flow').style.cssText += 'z-index:430;pointer-events:none'; pen = map.getPane('flow').appendChild(Object.assign(document.createElement('canvas'), {className: 'flow'})).getContext('2d') }
    if (!air0) return; const c = pen.canvas, s = map.getSize(), k = Math.min(2, devicePixelRatio); if (c.width !== s.x * k || c.height !== s.y * k) { c.width = s.x * k; c.height = s.y * k; c.style.width = s.x + 'px'; c.style.height = s.y + 'px' }
    L.DomUtil.setPosition(c, map.containerPointToLayerPoint([0, 0])); pen.setTransform(k, 0, 0, k, 0, 0); pen.clearRect(0, 0, s.x, s.y); c.style.opacity = 1;
    const a = map.latLngToContainerPoint([air0.box[1][0], air0.box[0][1]]), z = map.latLngToContainerPoint([air0.box[0][0], air0.box[1][1]]); pen.at = {x: a.x, y: a.y, w: z.x - a.x, h: z.y - a.y, sx: s.x, sy: s.y, go: .05 * 2 ** ((map.getZoom() - 6) / 2)};
    dots = [...Array(Math.min(650, Math.round(s.x * s.y / 650)))].map(() => ({x: Math.random() * s.x, y: Math.random() * s.y, n: Math.random() * 90}));
  }
  let was = 0;
  function blow(t) {
    spin = 0; if (!air0 || !blows()) return; spin = requestAnimationFrame(blow); const g = pen, o = g.at, k = clamp((t - was) / 16.7, .5, 3); was = t; if (map._animatingZoom) return;
    g.globalCompositeOperation = 'destination-in'; g.fillStyle = `rgba(0,0,0,${.93 ** k})`; g.fillRect(0, 0, o.sx, o.sy); g.globalCompositeOperation = 'source-over'; g.strokeStyle = '#ffffffb8'; g.lineWidth = 1.2; g.lineCap = 'round'; g.beginPath();
    for (const p of dots) {
      const X = Math.floor((p.x - o.x) / o.w * air0.w), Y = Math.floor((p.y - o.y) / o.h * air0.h);
      if (p.n-- < 0 || X < 3 || Y < 3 || X > air0.w - 4 || Y > air0.h - 4 || p.x < -5 || p.y < -5 || p.x > o.sx + 5 || p.y > o.sy + 5) { p.x = Math.random() * o.sx; p.y = Math.random() * o.sy; p.n = 40 + Math.random() * 70; continue }
      const i = (Y * air0.w + X) * 4, u = (air0.d[i] - 128) / 3, v = (air0.d[i + 1] - 128) / 3; g.moveTo(p.x, p.y); p.x += u * o.go * k * 2; p.y -= v * o.go * k * 2; g.lineTo(p.x, p.y);
    }
    g.stroke();
  }

  // Two backgrounds: a plain one drawn here (borders and towns) and the detailed OpenStreetMap, which lies over the plain one,
  // so there is always a map under the rain
  let plain, labels, data, osm, over;
  // Temperature, air and wind cover the whole map, so the borders are drawn once more above them
  function edges() {
    if (!data || !map) return; if (kind === 'rain') return void over?.remove();
    if (!over) { map.createPane('edge').style.zIndex = 420; map.getPane('edge').style.pointerEvents = 'none'; over = L.polygon(data.land.flat(), {pane: 'edge', renderer: L.canvas({pane: 'edge', padding: .4}), interactive: false, color: '#ffffff80', weight: 1, fill: false, smoothFactor: .6}) }
    over.addTo(map);
  }
  function names() {
    if (!labels) return;
    labels.clearLayers(); if (store('map') === 'detail' && kind === 'rain') return;
    const z = map.getZoom(), box = map.getBounds().pad(.05), taken = [], size = map.getSize();
    const room = (x, y, w, h) => { if (taken.some(t => Math.abs(t[0] - x) < (t[2] + w) / 2 && Math.abs(t[1] - y) < (t[3] + h) / 2)) return false; taken.push([x, y, w, h]); return true };
    all().forEach((p, i) => { const c = map.latLngToContainerPoint([p.lat, p.lon]); taken.push([c.x, c.y + (i === at ? -26 : 6), Math.max(60, p.name.length * 7), i === at ? 112 : 62]) });
    // No town under the buttons, the scale and the player
    const o = map.getContainer().getBoundingClientRect(); for (const n of ['closemap', 'scale', 'side', 'spots', 'credits', 'play']) { const r = $(n).getBoundingClientRect(); taken.push([r.left - o.left + r.width / 2, r.top - o.top + r.height / 2, r.width, r.height]) }
    const town = (n, la, lo, cls, w) => {
      if (!box.contains([la, lo])) return;
      const c = map.latLngToContainerPoint([la, lo]); if (room(c.x, c.y, w, cls ? 20 : 30)) L.marker([la, lo], {pane: 'names', interactive: false, keyboard: false, icon: L.divIcon({className: '', iconSize: [0, 0], html: `<div class="town ${cls}">${esc(n)}</div>`})}).addTo(labels);
    };
    if (z <= 7) for (const [n, la, lo, area] of data.names) if (area * 4 ** z > 9000) town(n, la, lo, 'land', n.length * 11);
    const least = {3: 2500, 4: 1500, 5: 400, 6: 100, 7: 40, 8: 15}[z] ?? 0, many = taken.length + Math.min(60, size.x * size.y / 9000);
    for (const [n, la, lo, k] of data.cities) { if (k < least || taken.length > many) break; town(n, la, lo, '', Math.max(34, n.length * 7.5)) }
  }
  // Dark tiles: every point of the light map is turned once here, because a filter over the whole map would slow it down
  const dark = () => L.GridLayer.extend({
    createTile(c, done) {
      const t = document.createElement('canvas'), i = new Image(); t.width = t.height = 256; i.crossOrigin = 'anonymous';
      i.onload = () => {
        const g = t.getContext('2d', {willReadFrequently: true}); g.drawImage(i, 0, 0, 256, 256);
        try { const m = g.getImageData(0, 0, 256, 256), d = m.data; for (let k = 0; k < d.length; k += 4) { const y = .213 * d[k] + .715 * d[k + 1] + .072 * d[k + 2], v = 236 - y * .8; d[k] = v - (y - d[k]) * .22; d[k + 1] = v - (y - d[k + 1]) * .22; d[k + 2] = v + 7 - (y - d[k + 2]) * .22 } g.putImageData(m, 0, 0) } catch { t.style.filter = 'invert(1) hue-rotate(180deg) grayscale(.75) brightness(.95) contrast(.82)' }
        done(null, t);
      };
      i.onerror = () => done(Error('tile'), t); i.src = `https://tile.openstreetmap.org/${c.z}/${c.x}/${c.y}.png`; return t;
    }
  });
  const credits = detail => { $('credits').innerHTML = `<span>${detail ? '© OpenStreetMap' : 'Zdroje mapy'}</span>` };
  async function background() {
    const detail = store('map') === 'detail'; credits(detail);
    if (!plain) try {
      data ??= await get('mapa.json'); data.cities.sort((a, b) => b[3] - a[3]);
      for (const [n, z] of [['ground', 150], ['names', 450]]) { map.createPane(n).style.zIndex = z; map.getPane(n).style.pointerEvents = 'none' }
      plain = L.polygon(data.land.flat(), {pane: 'ground', renderer: L.canvas({pane: 'ground', padding: .4}), interactive: false, color: '#8a8f9c', weight: 1, fillColor: '#43474f', fillOpacity: 1, smoothFactor: .6}).addTo(map);
      labels = L.layerGroup().addTo(map); map.on('moveend', names);
    } catch { if (!detail) return osm.setOpacity(1).addTo(map) }
    if (detail) { if (!map.hasLayer(osm)) osm.setOpacity(0).addTo(map).once('load', () => osm.setOpacity(1)) } else if (map.hasLayer(osm)) { osm.setOpacity(0); setTimeout(() => store('map') !== 'detail' && osm.remove(), 250) }
    names(); edges();
  }
  const home = now => { const p = [here().lat, here().lon]; z = kind === 'rain' ? 7 : 6; now ? map.setView(p, z, {animate: false}) : map.flyTo(p, z, {duration: .6}) };
  const library = async () => { if (!window.L) try { await (wait ??= Promise.all([file('link', {rel: 'stylesheet', href: 'leaflet/leaflet.css'}), file('script', {src: 'leaflet/leaflet.js'})])) } catch (e) { wait = null; throw e } };
  async function open(from) {
    origin = from ?? null; view('map', from); $('closemap').focus({preventScroll: true});
    if (kind !== 'rain' || span) choose('rain');
    try {
      await library();
    } catch { $('rtime').textContent = 'Mapa sa nepodarila načítať. Skontroluj internet.'; return }
    if (root.dataset.view !== 'map') return;
    if (!map) {
      map = L.map('radar', {zoomControl: false, attributionControl: false, minZoom: 3, maxZoom: 10, worldCopyJump: true});
      osm = new (dark())({maxZoom: 19});
      pins = L.layerGroup().addTo(map); home(true); background();
      // Only the time on screen follows the finger, the others would cost pictures
      map.on('movestart zoomstart', () => { if (timer) stop(); trim() });
      map.on('zoomstart', () => { if (pen) pen.canvas.style.opacity = 0 }); map.on('moveend resize', () => { if (air0) lay() });
    }
    map.invalidateSize(); home(true); drawPins(); freshen(drawPins).catch(() => {});
    if (S.f.length) show(Math.max(0, S.last)); else $('play').classList.add('wait');
    if (Date.now() - S.got > 3e5) times();
  }
  function close() { stop(); menu(false); if (map) trim(); view('', origin); origin = null }

  // The small map on the page: the newest radar around the place. It loads only when it comes near the screen, and there is one for all pages.
  let mini, miniRain, towns, miniAt = 0, latest, spot = '', busy = false;
  const tiny = Object.assign(document.createElement('div'), {id: 'mini-map', ariaHidden: true}), stamp = Object.assign(document.createElement('span'), {id: 'mini-time'});
  async function small() {
    if (busy || moving || root.dataset.view || document.hidden || !cur?.shown || cur.rainmap.getBoundingClientRect().top > tall() + 300) return;
    const p = here(), b = brief(p), mark = [cur.key, id(p), b && deg(b.temp)].join(); if (tiny.parentNode === cur.map && mark === spot && Date.now() - miniAt < 3e5) return;
    busy = true;
    try {
      await library(); data ??= await get('mapa.json');
      if (tiny.parentNode !== cur.map) cur.map.append(tiny, stamp);
      if (!mini) {
        mini = L.map(tiny, {zoomControl: false, attributionControl: false, dragging: false, touchZoom: false, doubleClickZoom: false, scrollWheelZoom: false, boxZoom: false, keyboard: false, tap: false, zoomAnimation: false, fadeAnimation: false});
        mini.setView([p.lat, p.lon], 7);
        L.polygon(data.land.flat(), {renderer: L.svg({padding: .3}), interactive: false, color: '#8a8f9c', weight: 1, fillColor: '#43474f', fillOpacity: 1, smoothFactor: .6}).addTo(mini); towns = L.layerGroup().addTo(mini);
      }
      mini.invalidateSize({pan: false}); mini.setView([p.lat, p.lon], 7, {animate: false}); towns.clearLayers();
      const taken = [[p.lat, p.lon]].map(c => mini.latLngToContainerPoint(c)), box = mini.getBounds(), tag = (la, lo, html) => L.marker([la, lo], {interactive: false, keyboard: false, icon: L.divIcon({className: '', iconSize: [0, 0], html})}).addTo(towns);
      for (const [n, la, lo] of [...data.cities].sort((a, b) => b[3] - a[3])) { if (taken.length > 9) break; if (!box.contains([la, lo])) continue; const c = mini.latLngToContainerPoint([la, lo]); if (c.x < 30 || c.x > mini.getSize().x - 30 || c.y > mini.getSize().y - 24 || (c.x < 140 && c.y > mini.getSize().y - 60) || taken.some(t => Math.abs(t.x - c.x) < 80 && Math.abs(t.y - c.y) < 34)) continue; taken.push(c); tag(la, lo, `<div class="town">${esc(n)}</div>`) }
      tag(p.lat, p.lon, `<div class="pin" style="transform:translate(-50%,-17px)"><b>${b ? deg(b.temp) : '•'}</b></div>`); spot = mark;
      if (Date.now() - miniAt > 3e5) { const r = await get(NOWS), f = r.radar?.past?.at(-1); if (!f) throw Error('no radar'); miniAt = Date.now(); if (f.time !== latest) { latest = f.time; const old = miniRain; miniRain = radar(r.host + f.path, {opacity: .85, zIndex: 5, pane: 'markerPane'}).addTo(mini); if (old) miniRain.once('load', () => old.remove()) } }
      stamp.textContent = `Radar ${clock(latest * 1000)}`;
    } catch { if (!latest) stamp.textContent = 'Radar sa nepodarilo načítať'; miniAt ||= Date.now() - 27e4 }
    busy = false;
  }
  addEventListener('nearmap', small);
  // An open map keeps up with the time too
  const keep = () => { if (!document.hidden && root.dataset.view === 'map' && S.f.length && !timer) Date.now() - S.got > 3e5 ? times() : label() };
  document.addEventListener('visibilitychange', () => { keep(); flow() }); setInterval(keep, 6e4);
  $('openmap').onclick = () => open(); $('closemap').onclick = close; $('center').onclick = () => map && home();
  $('spans').onclick = e => { const n = e.target.dataset.span; if (n != null && +n !== span) choose(kind, +n) };
  // The menu of layers grows from its button
  const CHECK = svg(line('M5 12.500l4.500 4.500L19 7.500', 'currentColor', 2.4), 16);
  function menu(on) {
    if ($('menu').hidden === !on) return; $('menu').hidden = !on; $('layers').setAttribute('aria-expanded', on); if (!on) return; const detail = store('map') === 'detail';
    $('mlist').innerHTML = Object.entries(LAYERS).map(([k, l]) => `<button role="menuitemradio" data-layer="${k}" aria-checked="${k === kind}"><i>${k === kind ? CHECK : ''}</i>${svg(l.icon, 24)}<span>${l.name}</span></button>`).join('') + `<button role="menuitemcheckbox" id="look" aria-checked="${detail}"><i>${detail ? CHECK : ''}</i>${svg(line('M9 4.500l6 2.500 5.500-2.500v13L15 20l-6-2.500L3.500 20V7zM9 4.500v13M15 7v13'), 24)}<span>Podrobná mapa</span></button>`;
    $('mlist').querySelector('[aria-checked=true]').focus({preventScroll: true});
  }
  $('layers').onclick = () => menu(true);
  $('menu').onclick = e => {
    const b = e.target.closest('button'); menu(false); if (!b) return;
    if (b.id === 'look') { store('map', store('map') === 'detail' ? 'plain' : 'detail'); if (map) background() } else if (b.dataset.layer !== kind) choose(b.dataset.layer);
  };
  $('seek').disabled = $('run').disabled = true;
  // A moving finger changes the time at once; a picture that is not here yet comes where the finger rests
  $('seek').oninput = e => { const n = +e.target.value; stop(); show(n, !!S.layers[n]?.ready); rest = setTimeout(show, 90, n) };
  $('run').onclick = () => { if (timer) return stop(); $('run').innerHTML = STOP; $('run').setAttribute('aria-label', 'Zastaviť'); if (S.n === S.f.length - 1) show(0); step() };
  $('layers').innerHTML = svg('<path d="M12 4l9 5-9 5-9-5z" fill="currentColor"/>' + line('M4 13.500l8 4.500 8-4.500'), 24); $('spots').innerHTML = svg(line('M8 6h12M8 12h12M8 18h12M4 6v.01M4 12v.01M4 18v.01', 'currentColor', 2), 23);
  $('center').innerHTML = svg(line('M20 4L4 11l7 2 2 7z'), 22); credits(store('map') === 'detail'); scale(); stop();
  return {open, go, list};
})();
