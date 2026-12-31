// The rain map: real radar from the last two hours (RainViewer), then the DMI HARMONIE forecast for the next day
// (pictures drawn by .github/dazd.py), and Windy for the days after
const Radar = (() => {
  const DATA = 'https://raw.githubusercontent.com/samuelciprus05-coder/pocasie/data/';
  let last = 0, map, frames = [], layers = {}, now = 0, timer, rest, since = 0, pins, host, got = 0, wait;
  const file = (tag, o) => new Promise((ok, no) => document.head.append(Object.assign(document.createElement(tag), o, {onload: ok, onerror: no})));
  const PLAY = svg('<path d="M8 5l11 7-11 7z" fill="currentColor"/>', 26), STOP = svg(line('M8.500 6v12M15.500 6v12', 'currentColor', 3), 26);
  function stop() { clearTimeout(timer); clearTimeout(rest); timer = since = 0; $('run').innerHTML = PLAY; $('run').setAttribute('aria-label', 'Prehrať radar') }
  const picture = n => `${DATA}dazd/${frames[n].time}.png`;
  // RainViewer allows 100 pictures a minute, so use big tiles and fetch a time only when it is needed
  function layer(n) {
    if (layers[n]) return layers[n];
    const l = layers[n] = frames[n].box ? L.imageOverlay(picture(n), frames[n].box, {opacity: 0, zIndex: 5, className: 'rain'}) : L.tileLayer(`${host}${frames[n].path}/512/{z}/{x}/{y}/2/1_1.png`, {tileSize: 512, zoomOffset: -1, minNativeZoom: 1, maxNativeZoom: 8, opacity: 0, zIndex: 5});
    const ready = v => () => { l.ready = v; if (layers[now] === l) label() };
    return l.on('loading', ready(false)).on('load error', ready(true));
  }
  const want = n => { const l = layer(n); if (!map.hasLayer(l)) l.addTo(map); return l };
  function label() {
    const f = frames[now], t = new Date(f.time * 1000), ago = Math.max(0, Math.round((Date.now() / 1000 - f.time) / 60));
    const s = (f.box ? `Predpoveď ${t.getDate() === new Date().getDate() ? 'dnes' : 'zajtra'} ${clock(f.time * 1000)}`
      : `${now === last ? 'Teraz' : 'Radar'} ${clock(f.time * 1000)}, pred ${ago < 60 ? ago + ' min' : Math.floor(ago / 60) + ' h ' + ago % 60 + ' min'}`) + (layers[now]?.ready ? '' : ' …');
    if ($('rtime').textContent !== s) $('rtime').textContent = s;
    $('seek').value = now; $('seek').setAttribute('aria-valuetext', s);
  }
  // A picture of another time never stays under the new time: until the right one comes, the map is empty and the time ends with dots
  function show(n, fetch = true) {
    now = n; if (fetch) want(n);
    for (const k in layers) layers[k].setOpacity(+k === n ? .8 : 0);
    label();
    // The forecast pictures are larger, so have the next two ready
    if (fetch) for (const k of [n + 1, n + 2]) if (frames[k]?.box && !layers[k]) new Image().src = picture(k);
  }
  const trim = () => { for (const k in layers) if (+k !== now && !frames[k]?.box) { layers[k].remove(); delete layers[k] } };
  // Play: the next picture is loaded behind the present one, which stays at least for its time
  function step() {
    const next = (now + 1) % frames.length, t = Date.now(), there = want(next).ready;
    if (layers[now]?.ready) since ||= t;
    if (since && t - since >= (now === frames.length - 1 || now === last ? 1400 : 450) && (there || t - since > 8000)) { since = 0; show(next) }
    timer = setTimeout(step, 60);
  }
  async function times() {
    try {
      const [r, f] = await Promise.all([get('https://api.rainviewer.com/public/weather-maps.json'), get(DATA + 'dazd.json').catch(() => null)]), past = r.radar?.past ?? [];
      if (!past.length) throw Error('no radar');
      const was = frames[now]?.time, live = !was || now === last;
      stop(); for (const k in layers) layers[k].remove(); layers = {};
      host = r.host; got = Date.now(); frames = past.filter((_, i) => (past.length - 1 - i) % 2 === 0);
      last = frames.length - 1; const t0 = Math.max(Date.now() / 1000, frames[last].time) + 300;
      if (f) frames = frames.concat(f.h.filter(t => t > t0 && t < t0 + 86400).map(time => ({time, box: f.box})));
      $('play').style.setProperty('--now', last / Math.max(1, frames.length - 1)); $('ticks').hidden = last === frames.length - 1;
      $('seek').max = frames.length - 1; $('seek').disabled = $('run').disabled = false;
      // New pictures do not move someone who looks at another time
      show(live ? last : frames.reduce((a, x, n) => Math.abs(x.time - was) < Math.abs(frames[a].time - was) ? n : a, 0));
    } catch { if (!frames.length) $('rtime').textContent = 'Radar sa nepodarilo načítať. Skús to neskôr.' }
  }
  function drawPins() {
    pins.clearLayers();
    all().forEach((p, i) => {
      const b = brief(p), m = L.marker([p.lat, p.lon], {title: p.name, zIndexOffset: i === at ? 1000 : 0, icon: L.divIcon({className: '', iconSize: [0, 0], html: `<div class="pin" style="transform:translate(-50%,-22px)"><b>${b ? deg(b.temp) : '•'}</b>${esc(p.name)}</div>`})});
      m.on('click', () => { at = i; close(); scrollTo(0, 0); load() }).addTo(pins);
    });
  }
  // Two backgrounds: a plain one drawn here (borders and towns) and the detailed OpenStreetMap
  let plain, labels, data, osm;
  function names() {
    if (!labels) return;
    labels.clearLayers(); if (!map.hasLayer(plain)) return;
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
  async function background() {
    const detail = store('map') === 'detail'; $('look').setAttribute('aria-pressed', detail);
    if (!detail && !plain) try {
      data ??= await get('mapa.json'); data.cities.sort((a, b) => b[3] - a[3]);
      for (const [n, z] of [['ground', 150], ['names', 450]]) { map.createPane(n).style.zIndex = z; map.getPane(n).style.pointerEvents = 'none' }
      plain = L.polygon(data.land.flat(), {pane: 'ground', renderer: L.canvas({pane: 'ground', padding: .4}), interactive: false, color: '#8a8f9c', weight: 1, fillColor: '#43474f', fillOpacity: 1, smoothFactor: .6, attribution: 'Mapa: Natural Earth, <a href="https://www.geonames.org/">GeoNames</a>'});
      labels = L.layerGroup().addTo(map); map.on('moveend', names);
    } catch { return osm.addTo(map) }
    if (detail) { plain?.remove(); osm.addTo(map) } else { osm.remove(); plain.addTo(map) }
    names();
  }
  const home = () => map.setView([here().lat, here().lon], 6);
  const library = async () => { if (!window.L) try { await (wait ??= Promise.all([file('link', {rel: 'stylesheet', href: 'leaflet/leaflet.css'}), file('script', {src: 'leaflet/leaflet.js'})])) } catch (e) { wait = null; throw e } };
  async function open() {
    view('map'); $('closemap').focus(); kind('radar');
    try {
      await library();
    } catch { $('rtime').textContent = 'Mapa sa nepodarila načítať. Skontroluj internet.'; return }
    if (root.dataset.view !== 'map') return;
    if (!map) {
      map = L.map('radar', {zoomControl: false, minZoom: 3, maxZoom: 10, worldCopyJump: true});
      // The same lines all the time, so they do not jump while the pictures change
      map.attributionControl.setPrefix('').setPosition('bottomright').addAttribution('Weather data by <a href="https://www.rainviewer.com/">RainViewer</a>').addAttribution('Predpoveď: DMI cez <a href="https://open-meteo.com/">Open-Meteo</a>');
      osm = L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {className: 'base', maxZoom: 19, attribution: '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'});
      pins = L.layerGroup().addTo(map); home(); background();
      // Only the time on screen follows the finger, the others would cost pictures
      map.on('movestart zoomstart', () => { if (timer) stop(); trim() });
    }
    map.invalidateSize(); home(); drawPins(); freshen(drawPins).catch(() => {});
    if (frames.length) show(last);
    if (Date.now() - got > 3e5) times();
  }
  function kind(k) {
    const w = k === 'windy', p = here(); stop();
    for (const b of $('kinds').children) b.setAttribute('aria-pressed', b.dataset.kind === k);
    $('frame').hidden = !w; $('radar').hidden = $('play').hidden = w; $('side').style.visibility = w ? 'hidden' : '';
    $('frame').innerHTML = w ? `<iframe title="Predpoveď zrážok, Windy" src="https://embed.windy.com/embed.html?type=map&location=coordinates&metricRain=mm&metricTemp=%C2%B0C&metricWind=km%2Fh&zoom=6&overlay=rain&product=ecmwf&level=surface&lat=${p.lat.toFixed(2)}&lon=${p.lon.toFixed(2)}"></iframe>` : '';
  }
  function close() { stop(); if (map) trim(); $('frame').innerHTML = ''; view('') }
  // The small map on the page: the newest radar around the place. It loads only when it comes near the screen.
  let mini, miniRain, towns, miniAt = 0, close_ = false, latest;
  async function small() {
    if (!close_ || root.dataset.view || $('main').hidden || document.hidden) return;
    try {
      await library(); data ??= await get('mapa.json');
      if (!mini) {
        mini = L.map('mini-map', {zoomControl: false, attributionControl: false, dragging: false, touchZoom: false, doubleClickZoom: false, scrollWheelZoom: false, boxZoom: false, keyboard: false, tap: false, zoomAnimation: false, fadeAnimation: false});
        mini.setView([here().lat, here().lon], 7);
        L.polygon(data.land.flat(), {renderer: L.svg({padding: .3}), interactive: false, color: '#8a8f9c', weight: 1, fillColor: '#43474f', fillOpacity: 1, smoothFactor: .6}).addTo(mini); towns = L.layerGroup().addTo(mini);
      }
      mini.invalidateSize({pan: false}); const p = here(); mini.setView([p.lat, p.lon], 7, {animate: false}); towns.clearLayers();
      const taken = [[p.lat, p.lon]].map(c => mini.latLngToContainerPoint(c)), box = mini.getBounds(), tag = (la, lo, html) => L.marker([la, lo], {interactive: false, keyboard: false, icon: L.divIcon({className: '', iconSize: [0, 0], html})}).addTo(towns);
      for (const [n, la, lo] of [...data.cities].sort((a, b) => b[3] - a[3])) { if (taken.length > 9) break; if (!box.contains([la, lo])) continue; const c = mini.latLngToContainerPoint([la, lo]); if (c.x < 30 || c.x > mini.getSize().x - 30 || c.y > mini.getSize().y - 24 || taken.some(t => Math.abs(t.x - c.x) < 80 && Math.abs(t.y - c.y) < 34)) continue; taken.push(c); tag(la, lo, `<div class="town">${esc(n)}</div>`) }
      const b = brief(p); tag(p.lat, p.lon, `<div class="pin" style="transform:translate(-50%,-17px)"><b>${b ? deg(b.temp) : '•'}</b></div>`);
      $('mini-map').style.opacity = 1;
      if (Date.now() - miniAt > 3e5) { const r = await get('https://api.rainviewer.com/public/weather-maps.json'), f = r.radar?.past?.at(-1); if (!f) throw Error('no radar'); miniAt = Date.now(); if (f.time !== latest) { latest = f.time; miniRain?.remove(); miniRain = L.tileLayer(`${r.host}${f.path}/512/{z}/{x}/{y}/2/1_1.png`, {tileSize: 512, zoomOffset: -1, opacity: .8, zIndex: 5, pane: 'markerPane'}).addTo(mini) } }
      $('mini-time').textContent = `Radar ${clock(latest * 1000)}`;
    } catch { if (!latest) $('mini-time').textContent = 'Radar sa nepodarilo načítať' }
  }
  new IntersectionObserver(e => { close_ = e.at(-1).isIntersecting; small() }, {rootMargin: '300px'}).observe($('rainmap')); addEventListener('weather', small); $('mini-open').onclick = open;
  // An open map keeps up with the time too
  const keep = () => { if (!document.hidden && root.dataset.view === 'map' && frames.length && !timer) Date.now() - got > 3e5 ? times() : label() };
  document.addEventListener('visibilitychange', keep); setInterval(keep, 6e4);
  $('openmap').onclick = open; $('closemap').onclick = close; $('center').onclick = () => map && home();
  $('kinds').onclick = e => { const k = e.target.dataset.kind; if (k) kind(k) };
  $('seek').disabled = $('run').disabled = true;
  // A moving finger only changes the time, the picture comes where it rests
  $('seek').oninput = e => { const n = +e.target.value; stop(); show(n, false); rest = setTimeout(show, 120, n) };
  $('run').onclick = () => { if (timer) return stop(); $('run').innerHTML = STOP; $('run').setAttribute('aria-label', 'Zastaviť radar'); if (now === frames.length - 1) show(0); step() };
  $('look').onclick = () => { store('map', store('map') === 'detail' ? 'plain' : 'detail'); if (map) background() };
  $('look').innerHTML = svg(line('M12 4l9 5-9 5-9-5zM4 13.500l8 4.500 8-4.500'), 23);
  $('center').innerHTML = svg(line('M20 4L4 11l7 2 2 7z'), 22); stop();
})();
