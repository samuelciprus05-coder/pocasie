// The rain map: real radar from the last two hours (RainViewer), then the DMI HARMONIE forecast for the next day
// (pictures drawn by .github/dazd.py), and Windy for the days after
const Radar = (() => {
  const DATA = 'https://raw.githubusercontent.com/samuelciprus05-coder/pocasie/data/';
  let last = 0, map, frames = [], layers = {}, now = 0, timer, pins, host, got = 0, wait;
  const file = (tag, o) => new Promise((ok, no) => document.head.append(Object.assign(document.createElement(tag), o, {onload: ok, onerror: no})));
  const PLAY = svg('<path d="M8 5l11 7-11 7z" fill="currentColor"/>', 26), STOP = svg(line('M8.500 6v12M15.500 6v12', 'currentColor', 3), 26);
  const hm = s => new Date(s * 1000).toLocaleTimeString('sk', {hour: 'numeric', minute: '2-digit'});
  function stop() { clearTimeout(timer); timer = 0; $('run').innerHTML = PLAY; $('run').setAttribute('aria-label', 'Prehrať radar') }
  // RainViewer allows 100 pictures a minute, so use big tiles and fetch a time only when it is shown
  const layer = n => layers[n] ??= frames[n].box ? L.imageOverlay(`${DATA}dazd/${frames[n].time}.png`, frames[n].box, {opacity: 0, zIndex: 5, className: 'rain', attribution: 'Predpoveď: DMI cez <a href="https://open-meteo.com/">Open-Meteo</a>'}).on('load error', e => { e.target.ready = true }) : L.tileLayer(`${host}${frames[n].path}/512/{z}/{x}/{y}/2/1_1.png`, {tileSize: 512, zoomOffset: -1, minNativeZoom: 1, maxNativeZoom: 8, opacity: 0, zIndex: 5, attribution: 'Weather data by <a href="https://www.rainviewer.com/">RainViewer</a>'}).on('load', e => { e.target.ready = true });
  function show(n) {
    now = n; const l = layer(n); if (!map.hasLayer(l)) { if (!frames[n].box) l.ready = false; l.addTo(map) }
    for (const k in layers) layers[k].setOpacity(+k === n ? .8 : 0);
    const next = frames[n].box, t = new Date(frames[n].time * 1000), ago = Math.round((Date.now() / 1000 - frames[n].time) / 60);
    $('rtime').textContent = next ? `Predpoveď ${t.getDate() === new Date().getDate() ? 'dnes' : 'zajtra'} ${hm(frames[n].time)}`
      : `${n === last ? 'Teraz' : 'Radar'} ${hm(frames[n].time)}, pred ${ago < 60 ? ago + ' min' : Math.floor(ago / 60) + ' h ' + ago % 60 + ' min'}`;
    $('seek').value = n; $('seek').setAttribute('aria-valuetext', $('rtime').textContent);
  }
  const trim = () => { for (const k in layers) if (+k !== now && !frames[k]?.box) { layers[k].remove(); delete layers[k] } };
  function step(tries = 0) {
    if (!layers[now]?.ready && tries < 25) return timer = setTimeout(step, 120, tries + 1);
    timer = setTimeout(() => { show((now + 1) % frames.length); step() }, now === frames.length - 1 || now === last ? 1400 : 450);
  }
  async function times() {
    try {
      const [r, f] = await Promise.all([get('https://api.rainviewer.com/public/weather-maps.json'), get(DATA + 'dazd.json').catch(() => null)]), past = r.radar?.past ?? [];
      if (!past.length) throw Error('no radar');
      stop(); for (const k in layers) layers[k].remove(); layers = {};
      host = r.host; got = Date.now(); frames = past.filter((_, i) => (past.length - 1 - i) % 2 === 0);
      last = frames.length - 1; const t0 = Math.max(Date.now() / 1000, frames[last].time) + 300;
      if (f) frames = frames.concat(f.h.filter(t => t > t0 && t < t0 + 86400).map(time => ({time, box: f.box})));
      $('play').style.setProperty('--now', last / Math.max(1, frames.length - 1)); $('ticks').hidden = last === frames.length - 1;
      $('seek').max = frames.length - 1; $('seek').disabled = $('run').disabled = false; show(last);
    } catch { if (!frames.length) $('rtime').textContent = 'Radar sa nepodarilo načítať. Skús to neskôr.' }
  }
  function drawPins() {
    pins.clearLayers();
    all().forEach((p, i) => {
      const b = brief(p), m = L.marker([p.lat, p.lon], {title: p.name, zIndexOffset: i === at ? 1000 : 0, icon: L.divIcon({className: '', iconSize: [0, 0], html: `<div class="pin" style="transform:translate(-50%,-22px)"><b>${b ? deg(b.temp) : '•'}</b>${esc(p.name)}</div>`})});
      m.on('click', () => { close(); at = i; scrollTo(0, 0); load() }).addTo(pins);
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
    const put = (n, la, lo, cls, w) => {
      if (!box.contains([la, lo])) return;
      const c = map.latLngToContainerPoint([la, lo]); if (room(c.x, c.y, w, cls ? 20 : 30)) L.marker([la, lo], {pane: 'names', interactive: false, keyboard: false, icon: L.divIcon({className: '', iconSize: [0, 0], html: `<div class="town ${cls}">${esc(n)}</div>`})}).addTo(labels);
    };
    if (z <= 7) for (const [n, la, lo, area] of data.names) if (area * 4 ** z > 9000) put(n, la, lo, 'land', n.length * 11);
    const least = {3: 2500, 4: 1500, 5: 400, 6: 100, 7: 40, 8: 15}[z] ?? 0, many = Math.min(60, size.x * size.y / 9000);
    for (const [n, la, lo, k] of data.cities) { if (k < least || taken.length > many) break; put(n, la, lo, '', Math.max(34, n.length * 7.5)) }
  }
  async function background() {
    const detail = store('map') === 'detail'; $('look').setAttribute('aria-pressed', detail);
    if (!detail && !plain) try {
      data = await get('mapa.json'); data.cities.sort((a, b) => b[3] - a[3]);
      for (const [n, z] of [['ground', 150], ['names', 450]]) { map.createPane(n).style.zIndex = z; map.getPane(n).style.pointerEvents = 'none' }
      plain = L.polygon(data.land.flat(), {pane: 'ground', renderer: L.canvas({pane: 'ground', padding: .4}), interactive: false, color: '#8a8f9c', weight: 1, fillColor: '#43474f', fillOpacity: 1, smoothFactor: .6, attribution: 'Mapa: Natural Earth, <a href="https://www.geonames.org/">GeoNames</a>'});
      labels = L.layerGroup().addTo(map); map.on('moveend', names);
    } catch { return osm.addTo(map) }
    if (detail) { plain?.remove(); osm.addTo(map) } else { osm.remove(); plain.addTo(map) }
    names();
  }
  const home = () => map.setView([here().lat, here().lon], 6);
  async function open() {
    $('map').hidden = false; $('page').inert = true; $('closemap').focus(); kind('radar');
    try {
      if (!window.L) await (wait ??= Promise.all([file('link', {rel: 'stylesheet', href: 'leaflet/leaflet.css'}), file('script', {src: 'leaflet/leaflet.js'})]));
    } catch { wait = null; $('rtime').textContent = 'Mapa sa nepodarila načítať. Skontroluj internet.'; return }
    if ($('map').hidden) return;
    if (!map) {
      map = L.map('radar', {zoomControl: false, minZoom: 3, maxZoom: 10, worldCopyJump: true});
      map.attributionControl.setPrefix('').setPosition('bottomright');
      osm = L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {className: 'base', maxZoom: 19, attribution: '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'});
      pins = L.layerGroup().addTo(map); home(); background();
      // Only the time on screen follows the finger, the others would cost pictures
      map.on('movestart zoomstart', () => { if (timer) stop(); trim() });
    }
    map.invalidateSize(); home(); drawPins(); freshen(drawPins).catch(() => {});
    if (Date.now() - got > 3e5) times();
  }
  function kind(k) {
    const w = k === 'windy', p = here(); stop();
    for (const b of $('kinds').children) b.setAttribute('aria-pressed', b.dataset.kind === k);
    $('frame').hidden = !w; $('radar').hidden = $('play').hidden = w; $('side').style.visibility = w ? 'hidden' : '';
    $('frame').innerHTML = w ? `<iframe title="Predpoveď zrážok, Windy" src="https://embed.windy.com/embed.html?type=map&location=coordinates&metricRain=mm&metricTemp=%C2%B0C&metricWind=km%2Fh&zoom=6&overlay=rain&product=ecmwf&level=surface&lat=${p.lat}&lon=${p.lon}"></iframe>` : '';
  }
  function close() { stop(); if (map) trim(); $('map').hidden = true; $('page').inert = false; $('frame').innerHTML = '' }
  $('openmap').onclick = open; $('closemap').onclick = close; $('center').onclick = () => map && home();
  $('kinds').onclick = e => { const k = e.target.dataset.kind; if (k) kind(k) };
  $('seek').disabled = $('run').disabled = true; $('seek').oninput = e => { stop(); show(+e.target.value) };
  $('run').onclick = () => { if (timer) return stop(); $('run').innerHTML = STOP; $('run').setAttribute('aria-label', 'Zastaviť radar'); if (now === frames.length - 1) show(0); step() };
  $('look').onclick = () => { store('map', store('map') === 'detail' ? 'plain' : 'detail'); if (map) background() };
  $('look').innerHTML = svg(line('M12 4l9 5-9 5-9-5zM4 13.500l8 4.500 8-4.500'), 23);
  $('center').innerHTML = svg(line('M20 4L4 11l7 2 2 7z'), 22); stop();
})();
