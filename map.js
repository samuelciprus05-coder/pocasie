// The rain map: real radar from the last two hours (RainViewer), and Windy for the forecast
const Radar = (() => {
  let map, frames = [], layers = {}, now = 0, timer, pins, host, got = 0, wait;
  const file = (tag, o) => new Promise((ok, no) => document.head.append(Object.assign(document.createElement(tag), o, {onload: ok, onerror: no})));
  const PLAY = svg('<path d="M8 5l11 7-11 7z" fill="currentColor"/>', 26), STOP = svg(line('M8.500 6v12M15.500 6v12', 'currentColor', 3), 26);
  const hm = s => new Date(s * 1000).toLocaleTimeString('sk', {hour: 'numeric', minute: '2-digit'});
  function stop() { clearTimeout(timer); timer = 0; $('run').innerHTML = PLAY; $('run').setAttribute('aria-label', 'Prehrať radar') }
  // RainViewer allows 100 pictures a minute, so use big tiles and fetch a time only when it is shown
  const layer = n => layers[n] ??= L.tileLayer(`${host}${frames[n].path}/512/{z}/{x}/{y}/2/1_1.png`, {tileSize: 512, zoomOffset: -1, minNativeZoom: 1, maxNativeZoom: 8, opacity: 0, zIndex: 5, attribution: 'Weather data by <a href="https://www.rainviewer.com/">RainViewer</a>'}).on('load', e => { e.target.ready = true });
  function show(n) {
    now = n; const l = layer(n); if (!map.hasLayer(l)) { l.ready = false; l.addTo(map) }
    for (const k in layers) layers[k].setOpacity(+k === n ? .8 : 0);
    const ago = Math.round((Date.now() / 1000 - frames[n].time) / 60);
    $('rtime').textContent = `${hm(frames[n].time)}, pred ${ago < 60 ? ago + ' min' : Math.floor(ago / 60) + ' h ' + ago % 60 + ' min'}`;
    $('seek').value = n; $('seek').setAttribute('aria-valuetext', $('rtime').textContent);
  }
  const trim = () => { for (const k in layers) if (+k !== now) { layers[k].remove(); delete layers[k] } };
  function step(tries = 0) {
    if (!layers[now]?.ready && tries < 25) return timer = setTimeout(step, 120, tries + 1);
    timer = setTimeout(() => { show((now + 1) % frames.length); step() }, now === frames.length - 1 ? 1400 : 450);
  }
  async function times() {
    try {
      const r = await get('https://api.rainviewer.com/public/weather-maps.json'), past = r.radar?.past ?? [];
      if (!past.length) throw Error('no radar');
      stop(); for (const k in layers) layers[k].remove(); layers = {};
      host = r.host; got = Date.now(); frames = past.filter((_, i) => (past.length - 1 - i) % 2 === 0);
      $('seek').max = frames.length - 1; $('seek').disabled = $('run').disabled = false; show(frames.length - 1);
    } catch { if (!frames.length) $('rtime').textContent = 'Radar sa nepodarilo načítať. Skús to neskôr.' }
  }
  function drawPins() {
    pins.clearLayers();
    all().forEach((p, i) => {
      const b = brief(p), m = L.marker([p.lat, p.lon], {title: p.name, zIndexOffset: i === at ? 1000 : 0, icon: L.divIcon({className: '', iconSize: [0, 0], html: `<div class="pin" style="transform:translate(-50%,-22px)"><b>${b ? deg(b.temp) : '•'}</b>${esc(p.name)}</div>`})});
      m.on('click', () => { close(); at = i; scrollTo(0, 0); load() }).addTo(pins);
    });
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
      L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {className: 'base', maxZoom: 19, attribution: '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'}).addTo(map);
      pins = L.layerGroup().addTo(map); home();
      // Only the time on screen follows the finger, the others would cost pictures
      map.on('movestart zoomstart', () => { if (timer) stop(); trim() });
    }
    map.invalidateSize(); home(); drawPins(); freshen(drawPins).catch(() => {});
    if (Date.now() - got > 3e5) times();
  }
  function kind(k) {
    const w = k === 'windy', p = here(); stop();
    for (const b of $('kinds').children) b.setAttribute('aria-pressed', b.dataset.kind === k);
    $('frame').hidden = !w; $('radar').hidden = $('play').hidden = w; $('center').style.visibility = w ? 'hidden' : '';
    $('frame').innerHTML = w ? `<iframe title="Predpoveď zrážok, Windy" src="https://embed.windy.com/embed.html?type=map&location=coordinates&metricRain=mm&metricTemp=%C2%B0C&metricWind=km%2Fh&zoom=6&overlay=rain&product=ecmwf&level=surface&lat=${p.lat}&lon=${p.lon}"></iframe>` : '';
  }
  function close() { stop(); if (map) trim(); $('map').hidden = true; $('page').inert = false; $('frame').innerHTML = '' }
  $('openmap').onclick = open; $('closemap').onclick = close; $('center').onclick = () => map && home();
  $('kinds').onclick = e => { const k = e.target.dataset.kind; if (k) kind(k) };
  $('seek').disabled = $('run').disabled = true; $('seek').oninput = e => { stop(); show(+e.target.value) };
  $('run').onclick = () => { if (timer) return stop(); $('run').innerHTML = STOP; $('run').setAttribute('aria-label', 'Zastaviť radar'); if (now === frames.length - 1) show(0); step() };
  $('center').innerHTML = svg(line('M20 4L4 11l7 2 2 7z'), 22); stop();
})();
