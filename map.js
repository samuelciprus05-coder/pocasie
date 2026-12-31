// The rain map. Two lines of time: the radar of the last two hours (RainViewer) with the DMI HARMONIE forecast for the next day,
// and the ECMWF forecast for the days after. The pictures of both forecasts are drawn by .github/dazd.py.
const Radar = (() => {
  const DATA = 'https://raw.githubusercontent.com/samuelciprus05-coder/pocasie/data/', NOWS = 'https://api.rainviewer.com/public/weather-maps.json';
  let map, pins, host, timer, rest, since = 0, wait, origin = null;
  // f: the frames, n: the chosen one, last: the newest measured one, layers: pictures of frames that are on the map
  const sets = {radar: {f: [], n: 0, last: 0, layers: {}, got: 0}, dni: {f: [], n: 0, last: -1, layers: {}, got: 0}};
  let kind = 'radar', S = sets.radar, front = null;
  const file = (tag, o) => new Promise((ok, no) => document.head.append(Object.assign(document.createElement(tag), o, {onload: ok, onerror: no})));
  const PLAY = svg('<path d="M8 5.200v13.600a1 1 0 0 0 1.500.86l11-6.800a1 1 0 0 0 0-1.720l-11-6.800A1 1 0 0 0 8 5.200z" fill="currentColor" transform="translate(-1.500 0)"/>', 24), STOP = svg(line('M8.800 6.500v11M15.200 6.500v11', 'currentColor', 3.4), 24);
  function stop() { clearTimeout(timer); clearTimeout(rest); timer = since = 0; $('run').innerHTML = PLAY; $('run').setAttribute('aria-label', 'Prehrať') }

  const picture = f => `${DATA}${f.dir}/${f.time}.png`, ready = {};
  const fetched = f => ready[picture(f)] ??= new Promise((ok, no) => { const i = new Image(); i.onload = () => (i.decode?.() ?? Promise.resolve()).then(ok, ok); i.onerror = () => { delete ready[picture(f)]; no() }; i.src = picture(f) });
  // RainViewer allows 100 pictures a minute, so use big tiles and fetch a time only when it is needed
  function layer(n) {
    if (S.layers[n]) return S.layers[n]; const f = S.f[n], set = S;
    const l = S.layers[n] = f.box ? L.imageOverlay(picture(f), f.box, {opacity: 0, zIndex: 5, className: 'rain'}) : L.tileLayer(`${host}${f.path}/512/{z}/{x}/{y}/2/1_1.png`, {tileSize: 512, zoomOffset: -1, minNativeZoom: 1, maxNativeZoom: 8, opacity: 0, zIndex: 5});
    const is = v => () => { l.ready = v; if (set === S && S.layers[S.n] === l) v ? swap(l) : label() };
    return l.on('loading', is(false)).on('load error', is(true));
  }
  const want = n => { const l = layer(n); if (!map.hasLayer(l)) l.addTo(map); return l };
  // The picture on the map gives way only when the new one is complete, so the map is never empty. Until then it is pale, as it shows another time.
  function swap(l) { if (front !== l) { front?.setOpacity(0); front = l } l.setOpacity(.8); label() }
  function label() {
    const f = S.f[S.n]; if (!f) return;
    const t = new Date(f.time * 1000), ago = Math.max(0, Math.round((Date.now() / 1000 - f.time) / 60)), days = Math.round((new Date(t).setHours(0, 0, 0, 0) - new Date().setHours(0, 0, 0, 0)) / 864e5), there = !!S.layers[S.n]?.ready;
    const s = f.box ? `${days === 0 ? 'Dnes' : days === 1 ? 'Zajtra' : t.toLocaleDateString('sk', {weekday: 'long'}).replace(/^./, x => x.toUpperCase())}${kind === 'dni' && days > 1 ? ` ${t.getDate()}. ${t.getMonth() + 1}.` : ''} ${clock(f.time * 1000)}` : `${S.n === S.last ? 'Teraz' : 'Radar'} ${clock(f.time * 1000)}${ago ? `, pred ${ago < 60 ? ago + ' min' : Math.floor(ago / 60) + ' h ' + ago % 60 + ' min'}` : ''}`;
    if ($('rtime').textContent !== s) $('rtime').textContent = s;
    $('seek').value = S.n; $('seek').setAttribute('aria-valuetext', s); $('play').classList.toggle('wait', !there);
    if (!there && front && front !== S.layers[S.n]) front.setOpacity(.3);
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
    if (since && t - since >= (S.n === S.f.length - 1 || S.n === S.last ? 1300 : kind === 'dni' ? 550 : 420) && (there || t - since > 8000)) { since = 0; show(next) }
    timer = setTimeout(step, 40);
  }
  // Marks under the line of time: hours or days, and the present
  function ticks() {
    const f = S.f, z = f.length - 1, at = n => n / Math.max(1, z), taken = [], out = []; if (!f.length) return;
    const put1 = (n, w, cls = '') => { const x = at(n); if (taken.some(t => Math.abs(t - x) < (kind === 'dni' ? .1 : .135)) || x < .03 || x > .95) return; taken.push(x); out.push(`<span class="${cls}" style="left:${(x * 100).toFixed(2)}%">${w}</span>`) };
    if (kind === 'radar') { put1(S.last, 'Teraz', 'on'); f.forEach((x, n) => { const h = new Date(x.time * 1000).getHours(); if (n > S.last && h % 3 === 0) put1(n, h + ':00') }) }
    else f.forEach((x, n) => { const d = new Date(x.time * 1000), was = n && new Date(f[n - 1].time * 1000); if (n && d.getDate() !== was.getDate()) out.push(`<i style="left:${(at(n - .5) * 100).toFixed(2)}%"></i>`); if (d.getHours() >= 10 && d.getHours() < 13) put1(n, d.toLocaleDateString('sk', {weekday: 'short'}).replace(/^./, x => x.toUpperCase()) + ' ' + d.getDate() + '.') });
    $('ticks').innerHTML = out.join(''); $('line').style.setProperty('--now', kind === 'radar' ? at(S.last) : 0);
    $('seek').max = z; $('seek').disabled = $('run').disabled = false;
  }
  async function times() {
    const k = kind, s = S, was = s.f[s.n]?.time, live = !was || s.n === s.last;
    try {
      let f, last = -1; const t = Date.now() / 1000;
      if (k === 'radar') {
        const [r, p] = await Promise.all([get(NOWS), get(DATA + 'dazd.json').catch(() => null)]), past = r.radar?.past ?? [];
        if (!past.length) throw Error('no radar'); host = r.host;
        f = past.filter((_, i) => (past.length - 1 - i) % 2 === 0); last = f.length - 1;
        const t0 = Math.max(t, f[last].time) + 300; if (p) f = f.concat(p.h.filter(x => x > t0 && x < t0 + 86400).map(time => ({time, box: p.box, dir: 'dazd'})));
      } else { const p = await get(DATA + 'dni.json'); f = p.h.filter(x => x > t - 1800).map(time => ({time, box: p.box, dir: 'dni'})); if (!f.length) throw Error('old') }
      s.got = Date.now(); if (s.f.length && JSON.stringify(s.f) === JSON.stringify(f)) return;
      // The picture on screen stays until the new one is there
      for (const n in s.layers) if (s.layers[n] !== front) s.layers[n].remove(); if (Object.values(s.layers).includes(front)) { const l = front; l.off(); setTimeout(() => l !== front && l.remove(), 1e4) }
      s.layers = {}; s.f = f; s.last = last; if (s !== S) return;
      stop(); ticks();
      // New pictures do not move someone who looks at another time
      show(live ? Math.max(0, last) : f.reduce((a, x, n) => Math.abs(x.time - was) < Math.abs(f[a].time - was) ? n : a, 0));
    } catch { if (s === S && !s.f.length) { $('play').classList.remove('wait'); $('rtime').textContent = k === 'dni' ? 'Predpoveď sa nepodarilo načítať. Skús to neskôr.' : 'Radar sa nepodarilo načítať. Skús to neskôr.' } }
  }
  function choose(k) {
    stop(); kind = k; S = sets[k]; [...$('kinds').children].forEach((b, n) => { b.setAttribute('aria-pressed', b.dataset.kind === k); if (b.dataset.kind === k) $('kinds').style.setProperty('--i', n) });
    if (S.f.length) { ticks(); show(S.n) } else { front?.setOpacity(.3); $('ticks').innerHTML = ''; $('seek').disabled = $('run').disabled = true; $('seek').value = 0; $('line').style.setProperty('--now', 0); $('rtime').textContent = k === 'dni' ? 'Načítavam predpoveď…' : 'Načítavam radar…'; $('play').classList.add('wait') }
    if (Date.now() - S.got > 3e5) times();
  }
  function drawPins() {
    pins.clearLayers();
    all().forEach((p, i) => {
      const b = brief(p), m = L.marker([p.lat, p.lon], {title: p.name, zIndexOffset: i === at ? 1000 : 0, icon: L.divIcon({className: '', iconSize: [0, 0], html: `<div class="pin" style="transform:translate(-50%,-22px)"><b>${b ? deg(b.temp) : '•'}</b>${esc(p.name)}</div>`})});
      m.on('click', () => { jump(i); cur.scroll.scrollTop = 0; origin = null; close(); load() }).addTo(pins);
    });
  }

  // Two backgrounds: a plain one drawn here (borders and towns) and the detailed OpenStreetMap, which lies over the plain one,
  // so there is always a map under the rain
  let plain, labels, data, osm;
  function names() {
    if (!labels) return;
    labels.clearLayers(); if (store('map') === 'detail') return;
    const z = map.getZoom(), box = map.getBounds().pad(.05), taken = [], size = map.getSize();
    const room = (x, y, w, h) => { if (taken.some(t => Math.abs(t[0] - x) < (t[2] + w) / 2 && Math.abs(t[1] - y) < (t[3] + h) / 2)) return false; taken.push([x, y, w, h]); return true };
    for (const p of all()) { const c = map.latLngToContainerPoint([p.lat, p.lon]); taken.push([c.x, c.y + 8, Math.max(50, p.name.length * 7), 66]) }
    const town = (n, la, lo, cls, w) => {
      if (!box.contains([la, lo])) return;
      const c = map.latLngToContainerPoint([la, lo]); if (room(c.x, c.y, w, cls ? 20 : 30)) L.marker([la, lo], {pane: 'names', interactive: false, keyboard: false, icon: L.divIcon({className: '', iconSize: [0, 0], html: `<div class="town ${cls}">${esc(n)}</div>`})}).addTo(labels);
    };
    if (z <= 7) for (const [n, la, lo, area] of data.names) if (area * 4 ** z > 9000) town(n, la, lo, 'land', n.length * 11);
    const least = {3: 2500, 4: 1500, 5: 400, 6: 100, 7: 40, 8: 15}[z] ?? 0, many = Math.min(60, size.x * size.y / 9000);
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
  const credits = detail => { $('credits').textContent = `© ${detail ? 'OpenStreetMap, ' : ''}RainViewer, DMI, ECMWF` };
  async function background() {
    const detail = store('map') === 'detail'; $('look').setAttribute('aria-pressed', detail); credits(detail);
    if (!plain) try {
      data ??= await get('mapa.json'); data.cities.sort((a, b) => b[3] - a[3]);
      for (const [n, z] of [['ground', 150], ['names', 450]]) { map.createPane(n).style.zIndex = z; map.getPane(n).style.pointerEvents = 'none' }
      plain = L.polygon(data.land.flat(), {pane: 'ground', renderer: L.canvas({pane: 'ground', padding: .4}), interactive: false, color: '#8a8f9c', weight: 1, fillColor: '#43474f', fillOpacity: 1, smoothFactor: .6}).addTo(map);
      labels = L.layerGroup().addTo(map); map.on('moveend', names);
    } catch { if (!detail) return osm.setOpacity(1).addTo(map) }
    if (detail) { if (!map.hasLayer(osm)) osm.setOpacity(0).addTo(map).once('load', () => osm.setOpacity(1)) } else if (map.hasLayer(osm)) { osm.setOpacity(0); setTimeout(() => store('map') !== 'detail' && osm.remove(), 250) }
    names();
  }
  const home = now => { const p = [here().lat, here().lon]; now ? map.setView(p, 6, {animate: false}) : map.flyTo(p, 6, {duration: .6}) };
  const library = async () => { if (!window.L) try { await (wait ??= Promise.all([file('link', {rel: 'stylesheet', href: 'leaflet/leaflet.css'}), file('script', {src: 'leaflet/leaflet.js'})])) } catch (e) { wait = null; throw e } };
  async function open(from) {
    origin = from ?? null; view('map', from); $('closemap').focus({preventScroll: true}); $('map').style.setProperty('--ph', $('play').offsetHeight + 'px');
    if (kind !== 'radar') choose('radar');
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
    }
    map.invalidateSize(); home(true); drawPins(); freshen(drawPins).catch(() => {});
    if (S.f.length) show(Math.max(0, S.last)); else $('play').classList.add('wait');
    if (Date.now() - S.got > 3e5) times();
  }
  function close() { stop(); if (map) trim(); view('', origin); origin = null }

  // The small map on the page: the newest radar around the place. It loads only when it comes near the screen, and there is one for all pages.
  let mini, miniRain, towns, miniAt = 0, latest, spot = '', busy = false;
  const tiny = Object.assign(document.createElement('div'), {id: 'mini-map', ariaHidden: true}), stamp = Object.assign(document.createElement('span'), {id: 'mini-time'});
  async function small() {
    if (busy || moving || root.dataset.view || document.hidden || !cur?.shown || cur.rainmap.getBoundingClientRect().top > innerHeight + 300) return;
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
      if (Date.now() - miniAt > 3e5) { const r = await get(NOWS), f = r.radar?.past?.at(-1); if (!f) throw Error('no radar'); miniAt = Date.now(); if (f.time !== latest) { latest = f.time; const old = miniRain; miniRain = L.tileLayer(`${r.host}${f.path}/512/{z}/{x}/{y}/2/1_1.png`, {tileSize: 512, zoomOffset: -1, opacity: .8, zIndex: 5, pane: 'markerPane'}).addTo(mini); if (old) miniRain.once('load', () => old.remove()) } }
      stamp.textContent = `Radar ${clock(latest * 1000)}`;
    } catch { if (!latest) stamp.textContent = 'Radar sa nepodarilo načítať'; miniAt ||= Date.now() - 27e4 }
    busy = false;
  }
  addEventListener('nearmap', small);
  // An open map keeps up with the time too
  const keep = () => { if (!document.hidden && root.dataset.view === 'map' && S.f.length && !timer) Date.now() - S.got > 3e5 ? times() : label() };
  document.addEventListener('visibilitychange', keep); setInterval(keep, 6e4);
  $('openmap').onclick = () => open(); $('closemap').onclick = close; $('center').onclick = () => map && home();
  $('kinds').onclick = e => { const k = e.target.dataset.kind; if (k && k !== kind) choose(k) };
  $('seek').disabled = $('run').disabled = true;
  // A moving finger changes the time at once; a picture that is not here yet comes where the finger rests
  $('seek').oninput = e => { const n = +e.target.value; stop(); show(n, !!S.layers[n]?.ready); rest = setTimeout(show, 90, n) };
  $('run').onclick = () => { if (timer) return stop(); $('run').innerHTML = STOP; $('run').setAttribute('aria-label', 'Zastaviť'); if (S.n === S.f.length - 1) show(0); step() };
  $('look').onclick = () => { store('map', store('map') === 'detail' ? 'plain' : 'detail'); if (map) background() };
  $('look').innerHTML = svg(line('M12 4l9 5-9 5-9-5zM4 13.500l8 4.500 8-4.500'), 23);
  $('center').innerHTML = svg(line('M20 4L4 11l7 2 2 7z'), 22); credits(store('map') === 'detail'); stop();
  return {open};
})();
