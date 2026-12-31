// Raise by 1 with every release: the app compares this line with the one on the internet
const VERSION = 24;
// Forecast = the median of five weather models, so one model that is off does not spoil it
const MODELS = {ecmwf_ifs025: 'ECMWF (Európa)', icon_seamless: 'ICON (Nemecko)', meteofrance_seamless: 'Météo-France', ukmo_seamless: 'UK Met Office', gfs_seamless: 'GFS (USA)'};
const $ = id => document.getElementById(id), root = document.documentElement, KEYS = Object.keys(MODELS), API = 'https://api.open-meteo.com/v1/forecast?timezone=auto&wind_speed_unit=kmh&';
const esc = s => String(s).replace(/[&<>"]/g, c => `&#${c.charCodeAt()};`);
const store = (k, v) => { try { if (v === undefined) return JSON.parse(localStorage['pocasie-' + k] ?? 'null'); localStorage['pocasie-' + k] = JSON.stringify(v) } catch { return null } };
// Only what has changed is drawn again, so nothing blinks or closes under a finger
const put = (e, h) => { if (e.drawn !== h) e.innerHTML = e.drawn = h };
const median = a => { a = a.filter(x => x != null).sort((x, y) => x - y); const m = a.length >> 1; return a.length ? a.length % 2 ? a[m] : (a[m - 1] + a[m]) / 2 : null };
// A code is a category, so take a real one rather than an average
const middle = a => { a = a.filter(x => x != null).sort((x, y) => x - y); return a.length ? a[(a.length - 1) >> 1] : null };
const vals = (o, k, i) => KEYS.map(m => o[k + '_' + m]?.[i] ?? null), med = (o, k, i) => median(vals(o, k, i));
const deg = x => x == null ? '–' : String(Math.round(x) || 0).replace('-', '−') + '°', clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const num = (x, d = 0) => x == null ? '–' : x.toLocaleString('sk', {maximumFractionDigits: d});
// 9:05 everywhere, whatever the phone's own settings are
const hm = x => x.slice(-5).replace(/^0/, ''), clock = t => { const d = new Date(t); return d.getHours() + ':' + String(d.getMinutes()).padStart(2, '0') };
const dayName = (d, o = {weekday: 'short', day: 'numeric'}) => new Date(d + 'T12:00Z').toLocaleDateString('sk', {...o, timeZone: 'UTC'});

const kind = c => c == null ? 'cloud' : c <= 1 ? 'clear' : c <= 48 ? 'cloud' : (c >= 71 && c <= 77) || c === 85 || c === 86 ? 'snow' : 'rain';
const text = (c, day = 1) => c == null ? '' : c === 0 ? (day ? 'Slnečno' : 'Jasno') : c === 1 ? 'Prevažne jasno' : c === 2 ? 'Polooblačno' : c === 3 ? 'Zamračené' : c <= 48 ? 'Hmla' : c <= 55 ? 'Mrholenie' : c <= 57 ? 'Mrznúce mrholenie' : c <= 65 ? 'Dážď' : c <= 67 ? 'Mrznúci dážď' : c <= 77 ? 'Sneženie' : c <= 82 ? 'Prehánky' : c <= 86 ? 'Snehové prehánky' : 'Búrka';
const line = (d, c = 'currentColor', w = 1.8) => `<path d="${d}" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" fill="none"/>`;
const svg = (b, n = 24, l) => `<svg viewBox="0 0 24 24" width="${n}" height="${n}" ${l ? `role="img" aria-label="${l}"` : 'aria-hidden="true"'}>${b}</svg>`;
const FLAKE = line('M12 3v18M4.200 7.500l15.600 9M19.800 7.500l-15.600 9M9.500 4.500L12 7l2.500-2.500M9.500 19.500L12 17l2.500 2.500'), DROP = '<path d="M12 3c3.500 4.500 6 7.500 6 11a6 6 0 0 1-12 0c0-3.500 2.500-6.500 6-11z" fill="currentColor"/>', WIND = line('M3 9h11a2.700 2.700 0 1 0-2.600-3.500M3 13h15.500a2.700 2.700 0 1 1-2.600 3.500M3 17h8a2.300 2.300 0 1 1-2.200 3');
const SUN = up => svg('<path d="M7 17a5 5 0 0 1 10 0z" fill="#ffd60a"/>' + line('M3 17h18M7 20.500h10M4.800 10.800l1.300 1.300M19.200 10.800l-1.300 1.300', '#ffd60a') + line(up ? 'M12 9V3M9.500 5.300L12 3l2.500 2.300' : 'M12 3v6M9.500 6.700L12 9l2.500-2.300', '#fff'), 28);
const ARROW = '<path d="M20 4L4 11l7 2 2 7z" fill="currentColor"/>';
const cloud = y => `<path transform="translate(0 ${y})" d="M7 18a4 4 0 0 1-.3-8A5.500 5.500 0 0 1 17.300 9.500 4.300 4.300 0 0 1 17 18z" fill="#fff"/>`;
function icon(c, day = 1, n = 28) {
  const sun = day ? '<circle cx="12" cy="12" r="5" fill="#ffd60a"/>' + line('M12 2.500v2M12 19.500v2M2.500 12h2M19.500 12h2M5.300 5.300l1.400 1.400M17.300 17.300l1.400 1.400M5.300 18.700l1.400-1.400M17.300 6.700l1.400-1.400', '#ffd60a') : '<path d="M19 14.500A8 8 0 0 1 9.500 5a8 8 0 1 0 9.500 9.500z" fill="#fff"/>';
  const k = kind(c);
  return svg(k === 'clear' ? sun : c === 2 ? `<g transform="translate(7 -1) scale(.72)">${sun}</g>${cloud(2)}` : c >= 45 && c <= 48 ? cloud(-4) + line('M5 17.500h14M7 21h10', '#fff') : k === 'cloud' ? cloud(0)
    : cloud(-4) + (k === 'snow' ? line('M8 18v.01M12 18v.01M16 18v.01M10 21.500v.01M14 21.500v.01', '#fff', 2.2) : c >= 95 ? line('M12.500 15.500l-2 3.500h3l-2 3.500', '#ffd60a') : line('M8.500 17l-1 4M12.500 17l-1 4M16.500 17l-1 4', '#6fd0ff')), n, text(c, day));
}
// How far apart the models are. The forecast is their median, so the one model furthest from it does not count.
function most(a) {
  a = a.filter(x => x != null).sort((x, y) => x - y); if (a.length < 4) return a;
  const m = median(a); return m - a[0] > a.at(-1) - m ? a.slice(1) : a.slice(0, -1);
}
function agree(...lists) {
  lists = lists.map(most);
  if (lists[0].length < 3) return ['', 'Málo modelov na porovnanie'];
  const s = Math.max(...lists.map(a => a.at(-1) - a[0]));
  return s <= 3 ? ['good', 'Väčšina modelov sa zhoduje'] : s <= 6 ? ['mid', 'Modely sa trochu líšia'] : ['bad', 'Modely sa výrazne líšia'];
}
const STOPS = [[-15, 90, 110, 255], [-5, 50, 145, 255], [3, 90, 200, 250], [11, 110, 215, 150], [18, 205, 215, 70], [26, 255, 170, 50], [34, 255, 85, 65]];
function tint(t) {
  t = clamp(t, -15, 34); const i = clamp(STOPS.findIndex(s => s[0] >= t), 1, 6), [a, b] = [STOPS[i - 1], STOPS[i]], f = (t - a[0]) / (b[0] - a[0]);
  return `rgb(${[1, 2, 3].map(k => Math.round(a[k] + (b[k] - a[k]) * f))})`;
}

const BA = {name: 'Bratislava', lat: 48.1486, lon: 17.1077}, ME = 'Moja poloha', id = p => p.lat + ',' + p.lon;
let me = store('me'), places = store('places') ?? [];
// The app opens at the current location; Bratislava only stands in until it is known
if (!places.length && !me) places = [{...BA, def: true}];
let at = 0, tab = 'temp', run = 0, shown = null, cache = store('cache') ?? {}, sums = store('sums') ?? {};
const all = () => [...(me ? [{...me, me: true}] : []), ...places], here = () => all()[at] ?? all()[0];
const km = (a, b) => Math.hypot(a.lat - b.lat, (a.lon - b.lon) * Math.cos(a.lat * Math.PI / 180)) * 111.2;

// One screen at a time: '' is the forecast, 'list' the places, 'map' the rain map. The forecast keeps its scroll position.
let seen = 0;
const calm = matchMedia('(prefers-reduced-motion:reduce)');
const bar = () => document.querySelector('meta[name=theme-color]').content = getComputedStyle(root).backgroundColor;
function view(v) {
  const was = root.dataset.view ?? ''; if (v === was) return;
  settle(); if (!was) seen = scrollY;
  if (v) root.dataset.view = v; else delete root.dataset.view;
  $('home').hidden = !!v; $('list').hidden = v !== 'list'; $('map').hidden = v !== 'map';
  scrollTo(0, v ? 0 : seen); bar(); if (!v) { fit(); head() }
  // Screens change like in an app, not like pages
  if (!calm.matches && !root.classList.contains('boot')) $(v || 'home').animate(v ? [{opacity: 0, transform: v === 'list' ? 'translateY(28px)' : 'scale(.95)'}, {opacity: 1, transform: 'none'}] : [{opacity: 0}, {opacity: 1}], {duration: 240, easing: 'cubic-bezier(.2,.8,.3,1)'});
}
// A long name gets smaller letters, so the header keeps its height
function fit() { const n = $('name'); n.style.fontSize = ''; if (n.scrollWidth > n.clientWidth && n.clientWidth) n.style.fontSize = Math.max(20, Math.floor(33 * n.clientWidth / n.scrollWidth)) + 'px' }
// Under the name the lines fade one by one as the cards come up. Then a short line takes their place and the cards pass below the header.
function head() {
  if (root.dataset.view) return;
  const h = $('hero'), y = h.getBoundingClientRect().top, edge = $('rest').getBoundingClientRect().top - y, low = e => e.offsetTop + e.offsetHeight, name = low($('name'));
  const small = shown ? clamp((name + 112 - edge) / 36, 0, 1) : 0, mine = clamp((y - parseFloat(getComputedStyle(h).top)) / 24, 0, 1), lines = ['temp', 'cond', 'range', 'trust'].map(k => [k, clamp((edge - low($(k))) / 36, 0, 1)]);
  for (const [k, o] of [...lines, ['mine', mine], ['mini', small], ['roof', small]]) $(k).style.opacity = o;
  // What passes under the waiting heading of its card is cut off there
  for (const h of $('main').querySelectorAll('#main .card>.top,.tile>h2,#soon>h2,#rainmap>h2')) {
    const c = h.parentNode, r = c.getBoundingClientRect(), on = r.height && r.top < y + name + 40 && r.bottom > 0; if (!on && !c.cut) continue; c.cut = on;
    const low = h.getBoundingClientRect().bottom + 4;
    for (let e = h.nextElementSibling; e; e = e.nextElementSibling) { const d = on ? low - e.getBoundingClientRect().top : 0; e.style.clipPath = d > 6 ? `inset(${d.toFixed(1)}px -20px -20px)` : '' }
  }
  $('roof').style.visibility = small ? 'visible' : ''; $('mini').style.top = name + 'px';
}
addEventListener('scroll', head, {passive: true}); addEventListener('resize', () => { fit(); head() });

async function get(url) {
  const r = await fetch(url, {signal: AbortSignal.timeout(15000)});
  if (!r.ok) throw Object.assign(Error('HTTP ' + r.status), {status: r.status});
  return r.json();
}
const why = e => e.status === 429 ? 'Zdroj počasia hlási vyčerpaný limit. Skús to neskôr alebo cez mobilné dáta.' : 'Počasie sa nepodarilo načítať. Skontroluj internet a skús to znova.';

// Saved weather counts as fresh for 10 minutes, but not when an older version saved it without what this one needs
const fresh = d => !!d && !d.moved && Date.now() - d.at < 6e5 && d.more !== undefined && ['relative_humidity_2m', 'precipitation_probability', 'visibility'].every(k => KEYS.some(m => d.multi.hourly[k + '_' + m]));
// One request at a time for a place, whoever asks. The first is the forecast; the last two are extras, so the page does without them when they fail.
const coming = {};
function pull(p) {
  const base = API + `latitude=${p.lat}&longitude=${p.lon}`;
  return coming[id(p)] ??= Promise.all([
    get(base + `&forecast_days=10&models=${KEYS}&hourly=temperature_2m,relative_humidity_2m,weather_code,precipitation,precipitation_probability,snowfall,wind_speed_10m,wind_gusts_10m,visibility&daily=temperature_2m_max,temperature_2m_min,weather_code,precipitation_sum,snowfall_sum`),
    get(base + '&forecast_days=10&current=relative_humidity_2m,dew_point_2m,visibility,wind_direction_10m,pressure_msl&hourly=precipitation_probability,is_day,pressure_msl&daily=sunrise,sunset,uv_index_max'),
    get(base + '&forecast_days=10&hourly=uv_index,wind_direction_10m&minutely_15=precipitation,snowfall&forecast_minutely_15=12').catch(() => null),
    get(`https://air-quality-api.open-meteo.com/v1/air-quality?latitude=${p.lat.toFixed(2)}&longitude=${p.lon.toFixed(2)}&current=european_aqi`).catch(() => null)
  ]).then(([multi, best, more, air]) => {
    const d = cache[id(p)] = {at: Date.now(), multi, best, more, air: air?.current?.european_aqi ?? null};
    // The chess app shares this storage, so save only the latest places
    store('cache', Object.fromEntries(Object.entries(cache).sort((a, b) => b[1].at - a[1].at).slice(0, 6)));
    return d;
  }).finally(() => { delete coming[id(p)] });
}
// The weather of the places beside this one, so that a swipe shows it at once
let ahead;
function near() {
  clearTimeout(ahead);
  ahead = setTimeout(() => { if (!document.hidden) for (const p of [all()[at + 1], all()[at - 1]]) if (p) { Warn.look(p).catch(() => {}); if (!fresh(cache[id(p)])) pull(p).catch(() => {}) } }, 1200);
}
let tried = 0;
// peek: the page of a place the finger is just pulling in, from saved weather only
async function load(force, peek) {
  const my = ++run, p = here(), old = cache[id(p)];
  $('mine').hidden = !p.me || p.name === ME; $('name').textContent = p.name; dots(); Warn.draw(p, peek);
  if (!(old && draw(old))) { $('main').hidden = true; shown = null; for (const x of ['mini', 'temp', 'cond', 'range', 'trust', 'when']) $(x).textContent = '' }
  $('msg').textContent = ''; root.classList.remove('boot'); fit(); head();
  if (peek) { if (!shown) $('msg').textContent = 'Načítavam počasie…'; return }
  if (shown && !force && fresh(old)) return near();
  tried = Date.now();
  if (!shown) $('msg').textContent = 'Načítavam počasie…';
  try {
    const d = await pull(p);
    if (my === run) { $('msg').textContent = draw(d) ? '' : 'Zdroj poslal neúplné dáta. Skús to neskôr.'; head(); near() }
  } catch (e) {
    if (my === run) $('msg').textContent = shown ? 'Nové dáta sa nepodarilo načítať, vidíš posledné uložené.' : why(e);
  }
}

// Feels-like in °C from temperature, wind (km/h) and humidity (%). Cold: the wind chill of the weather services, for light wind too
// (Environment Canada). From 27 °C the heat index. Between them the real temperature; the wind chill fades from 10 to 15 °C, so nothing jumps.
const feels = (t, v, h) => {
  if (t == null || v == null) return null;
  if (t >= 27) return h == null || h < 40 ? t : Math.max(t, -8.784695 + 1.61139411 * t + 2.338549 * h - .14611605 * t * h - .012308094 * t * t - .016424828 * h * h + .002211732 * t * t * h + .00072546 * t * h * h - .000003582 * t * t * h * h);
  if (t >= 15) return t;
  const p = v ** .16, chill = v < 5 ? t + (-1.59 + .1345 * t) / 5 * v : 13.12 + .6215 * t - 11.37 * p + .3965 * t * p;
  return t + Math.min(0, chill - t) * Math.min(1, (15 - t) / 5);
};

const dewpoint = (t, h) => { const m = Math.log(Math.max(h, 1) / 100) + 17.625 * t / (243.04 + t); return 243.04 * m / (17.625 - m) };

// What both the main page and the list show, so their numbers always match
function basics({hourly: H, daily: D, utc_offset_seconds: off}, day) {
  // Times from the server are local to the place, so build "now" the same way
  const local = new Date(Date.now() + off * 1000), now = local.toISOString();
  const i = H.time.indexOf(now.slice(0, 13) + ':00'), t = D.time.indexOf(now.slice(0, 10));
  if (i < 0 || t < 0) return null;
  // Every model at this minute, between two whole hours
  const f = local.getUTCMinutes() / 60, exact = (list, next) => list.map((x, n) => x == null || next[n] == null ? x : x + (next[n] - x) * f);
  const temps = exact(vals(H, 'temperature_2m', i), vals(H, 'temperature_2m', i + 1)), temp = median(temps);
  // What the shown temperature and wind take away or add, so the feels-like always fits them
  const change = j => { const t = med(H, 'temperature_2m', j), x = feels(t, med(H, 'wind_speed_10m', j), med(H, 'relative_humidity_2m', j)); return [x == null ? null : x - t] }, [extra] = exact(change(i), change(i + 1));
  const hum = median(exact(vals(H, 'relative_humidity_2m', i), vals(H, 'relative_humidity_2m', i + 1)));
  if (temp == null) return null;
  return {i, t, f, temps, temp, hum, feel: extra == null || temp == null ? null : temp + extra, clock: now.slice(11, 16), code: sight(middle(vals(H, 'weather_code', i)), 0, fall(H, i).snow), day: day ? day[i] : middle(vals(H, 'is_day', i)) ?? 1, hi: med(D, 'temperature_2m_max', t), lo: med(D, 'temperature_2m_min', t)};
}
const theme = (c, day) => day ? kind(c) : c <= 2 ? 'night' : 'dull';

// The sky of the shown weather. Another one comes slowly over the old one.
let look = '';
function air() {
  const {code, day} = shown.b, k = kind(code), cls = theme(code, day), was = $('sky'), change = look && look !== cls && !calm.matches && !root.dataset.view;
  if (change) {
    const old = was.cloneNode(true), fx = old.firstChild; old.className = 'old'; old.style.background = getComputedStyle(was).background;
    fx.width = $('fx').width; fx.height = $('fx').height; if (fx.width) fx.getContext('2d').drawImage($('fx'), 0, 0);
    document.querySelectorAll('#sky.old').forEach(e => e.remove()); was.after(old); old.animate([{opacity: 1}, {opacity: 0}], 700).onfinish = () => old.remove();
  }
  root.className = look = cls;
  Sky({stars: !day && code <= 2, sun: day && code <= 2, night: !day, clouds: code == null || code <= 1 ? 0 : code === 2 ? 5 : 11, wet: k === 'rain' ? 'rain' : k === 'snow' ? 'snow' : ''});
  store('look', [cls, getComputedStyle(root).getPropertyValue('--a').trim()]); bar();
  dispatchEvent(new Event('weather'));
}
function draw(d) {
  const {multi: {hourly: H, daily: D}, best: {current: C, hourly: BH, daily: BD}} = d, b = basics(d.multi, BH.is_day);
  if (!b) return false;
  shown = {d, b};
  const {t, i, code, day} = b;
  if (!held) air();
  $('temp').textContent = deg(b.temp); $('cond').textContent = text(code, day);
  $('range').textContent = `Max\u00a0${deg(b.hi)}\u2002Min\u00a0${deg(b.lo)}`;
  const known = most(b.temps);
  $('trust').textContent = `${agree(b.temps)[1]}: ${[...new Set([known[0], known.at(-1)].map(deg))].join('\u00a0až\u00a0')}`;
  $('mini').textContent = `${deg(b.temp)} | ${text(code, day)}`;
  $('main').hidden = false;
  forecast(); soon();

  const wind = med(H, 'wind_speed_10m', i), gust = med(H, 'wind_gusts_10m', i), from = C.wind_direction_10m, uv = BD.uv_index_max[t], aqi = d.air;
  const side = from == null ? '–' : ['S', 'SV', 'V', 'JV', 'J', 'JZ', 'Z', 'SZ'][Math.round(from / 45) % 8];
  const compass = `<svg viewBox="0 0 120 120" width="124" height="124" role="img" aria-label="Vietor fúka zo smeru ${side}"><circle cx="60" cy="60" r="52" fill="none" stroke="#fff6" stroke-width="7" stroke-dasharray="1 4.445"/>${[['S', 60, 22], ['V', 101, 64.5], ['J', 60, 107], ['Z', 19, 64.5]].filter((_, n) => from == null || Math.abs((from - n * 90 + 450) % 180 - 90) > 20).map(([l, x, y]) => `<text x="${x}" y="${y}" fill="#fff" font-size="12" font-weight="600" text-anchor="middle">${l}</text>`).join('')}${from == null ? '' : `<g transform="rotate(${from} 60 60)"><path d="M60 5v33M60 82v24" stroke="#fff" stroke-width="2.500"/><circle cx="60" cy="8" r="4.500" fill="#fff"/><path d="M60 117l-6.500-13h13z" fill="#fff"/></g>`}<text x="60" y="62" fill="#fff" font-size="21" font-weight="600" text-anchor="middle">${num(wind)}</text><text x="60" y="76" fill="#fff" font-size="12" text-anchor="middle">km/h</text></svg>`;
  const press = C.pressure_msl, was = BH.pressure_msl?.[i - 3], trend = press == null || was == null ? '' : press - was > 1 ? 'stúpa' : press - was < -1 ? 'klesá' : 'ustálený', turn = clamp(((press ?? 1013) - 1013) / 40, -1, 1) * 120;
  const gauge = `<svg viewBox="0 0 120 108" width="124" height="112" role="img" aria-label="Tlak ${num(press)} hPa, ${trend}"><path d="M15 86A52 52 0 1 1 105 86" fill="none" stroke="#fff5" stroke-width="9" stroke-dasharray="1.500 4"/><path d="M60 3v14" transform="rotate(${turn} 60 60)" stroke="#fff" stroke-width="4" stroke-linecap="round"/><text x="60" y="62" fill="#fff" font-size="21" font-weight="600" text-anchor="middle">${num(press)}</text><text x="60" y="77" fill="#fff" font-size="12" text-anchor="middle">hPa</text><text x="60" y="98" fill="#fff" font-size="13" text-anchor="middle">${trend}</text></svg>`;
  // The sun on its way from sunrise to sunset; what comes next is the large number
  const up = BD.sunrise[t].slice(11), down = BD.sunset[t].slice(11), mins = x => x.slice(0, 2) * 60 + +x.slice(3), way = (mins(b.clock) - mins(up)) / (mins(down) - mins(up) || 1), light = way >= 0 && way <= 1, a = Math.PI * (1 - way);
  const wet = amount(fall(D, t, '_sum')), nx = D.time.findIndex((_, j) => j > t && med(D, 'precipitation_sum', j) >= .5);
  // Not every model gives the visibility and they differ a lot, so take the middle one here too
  const far = median([...vals(H, 'visibility', i), C.visibility]), vis = far == null ? null : far / 1000, feel = b.feel, diff = feel == null ? 0 : Math.round(feel) - Math.round(b.temp);
  // The dew point belongs to the shown temperature and humidity (Magnus formula, dewpoint)
  const hum = b.hum ?? C.relative_humidity_2m, dew = hum == null ? null : dewpoint(b.temp, hum);
  const tile = (h, body, foot = '', w = '', m = '') => `<section class="tile ${w}" ${m && `data-metric="${m}" role="button" tabindex="0"`}><h2>${h}</h2>${body}${foot && `<p>${foot}</p>`}</section>`, big = x => `<b>${x}</b>`;
  const sun = tile('Slnko', big(hm(light ? down : up)) + `<strong>${light ? 'Západ' : 'Východ'}</strong><svg viewBox="0 0 130 58" width="130" height="58" aria-hidden="true"><path d="M13 48A52 40 0 0 1 117 48" fill="none" stroke="#fff6" stroke-width="2.500" stroke-dasharray="2 4"/><path d="M2 48h126" stroke="#fff5"/>${light ? `<circle cx="${(65 + 52 * Math.cos(a)).toFixed(1)}" cy="${(48 - 40 * Math.sin(a)).toFixed(1)}" r="6.500" fill="#ffd34d"/>` : ''}</svg>`, light ? `Východ ${hm(up)}` : `Západ ${hm(down)}`);
  const rowsOf = (l, pic) => `<div class="split"><dl>${l.map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join('')}</dl><div>${pic}</div></div>`;
  put($('tiles'), (aqi == null ? '' : tile('Kvalita ovzdušia', big(num(aqi)) + `<strong>${aqi <= 20 ? 'Dobrá' : aqi <= 40 ? 'Prijateľná' : aqi <= 60 ? 'Stredná' : aqi <= 80 ? 'Zlá' : aqi <= 100 ? 'Veľmi zlá' : 'Extrémne zlá'}</strong><div class="scale"><u style="left:${clamp(aqi, 1, 99)}%"></u></div>`, 'Európsky index, menej je lepšie.', 'w'))
    + tile('Vietor', rowsOf([['Rýchlosť', num(wind) + ' km/h'], ['Nárazy', num(gust) + ' km/h'], ['Odkiaľ', (from == null ? '' : num(from) + '° ') + side]], compass), '', 'w', 'wind')
    + moon(tile, rowsOf) + sun
    + tile('UV index', big(num(uv)) + `<strong>${uv == null ? '' : uv < 3 ? 'Nízky' : uv < 6 ? 'Stredný' : uv < 8 ? 'Vysoký' : 'Veľmi vysoký'}</strong><div class="scale"><u style="left:${clamp((uv ?? 0) * 9, 1, 99)}%"></u></div>`, 'Dnešné maximum.', '', 'uv')
    + tile('Pocitovo', big(deg(feel)), diff < -1 ? 'Vietor to robí chladnejším.' : diff > 1 ? 'Vlhkosť to robí teplejším.' : 'Podobne ako skutočná teplota.', '', 'cond')
    + tile('Zrážky dnes', big(wet[0]) + `<strong>${wet[1]}</strong>`, nx < 0 ? 'V ďalších dňoch sa zrážky nečakajú.' : `Ďalšie: ${nx === t + 1 ? 'zajtra' : dayName(D.time[nx], {weekday: 'long'})}, ${amount(fall(D, nx, '_sum'))[0]}.`, '', 'rain')
    + tile('Viditeľnosť', big(vis == null ? '–' : num(vis, vis < 10 ? 1 : 0) + ' km'), vis == null ? '' : vis >= 20 ? 'Výborný výhľad.' : vis >= 5 ? 'Dobrý výhľad.' : vis >= 1 ? 'Zhoršený výhľad.' : 'Hmla, pozor na ceste.', '', 'vis')
    + tile('Vlhkosť', big(num(hum) + ' %'), `Rosný bod je teraz ${deg(dew)}.`, '', 'hum')
    + tile('Tlak', rowsOf([['Teraz', num(press) + ' hPa'], ['Pred 3 hodinami', num(was) + ' hPa'], ['Vývoj', trend || '–']], gauge), '', 'w', 'press'));

  put($('models'), KEYS.map(m => { const v = x => D[x + '_' + m]?.[t], r = v('precipitation_sum'); return `<tr><td>${MODELS[m]}</td><td>${deg(v('temperature_2m_min'))}</td><td>${deg(v('temperature_2m_max'))}</td><td>${num(r, 1)}${r == null ? '' : ' mm'}</td></tr>` }).join(''));
  const high = d.multi.elevation;
  $('when').textContent = `Predpoveď načítaná ${clock(d.at)}${high == null ? '' : ` pre nadmorskú výšku ${Math.round(high)}\u00a0m`}.`;
  Detail.draw();
  return true;
}
// Rain or snow? As more models have it. A model has snow when that is most of its water (7 cm of snow are 10 mm), because its code says snow
// even when a little falls in the rain. With as many of each, or none, the frost decides.
const sum = a => a.reduce((x, y) => x + y, 0);
const snows = (mm, cm, codes, temp) => {
  const n = sum(mm.map((x, k) => x > 0 && cm[k] != null ? cm[k] / .7 >= x / 2 ? 1 : -1 : 0)) || sum(codes.map(c => (kind(c) === 'snow') - (kind(c) === 'rain')));
  return n ? n > 0 : temp <= 1;
};
// The median of the models that give a chance
const odds = (H, BH, j) => { const p = med(H, 'precipitation_probability', j) ?? BH.precipitation_probability[j]; return p == null ? null : Math.round(p) };
// How much falls in an hour, or with '_sum' in a day
const fall = (o, j, s = '') => ({mm: med(o, 'precipitation' + s, j), cm: med(o, 'snowfall' + s, j), snow: snows(vals(o, 'precipitation' + s, j), vals(o, 'snowfall' + s, j), vals(o, 'weather_code', j), med(o, 'temperature_2m' + (s && '_max'), j))});
// Snow in centimetres, rain in millimetres
function amount({mm, cm, snow}) {
  if (mm == null) return ['–', '']; const c = cm || mm * .7;
  return snow && c >= .1 ? [num(c, c < 3 ? 1 : 0) + '\u00a0cm', 'Sneh'] : [num(mm, mm < 10 ? 1 : 0) + '\u00a0mm', mm < .05 ? 'Bez zrážok' : mm < .25 ? 'Takmer bez zrážok' : 'Dážď'];
}
// The picture fits the numbers beside it: rain or snow as it falls, and from an even chance on it is not only a cloud
const sight = (c, p, snow) => { const k = kind(c); return k === (snow ? 'snow' : 'rain') || (!/rain|snow/.test(k) && !(p >= 50)) ? c : snow ? 73 : 61 };
// The angle between the Moon and the Sun as a part of a circle: 0 new, .5 full. Main terms of Meeus, right within an hour.
function phase(ms) {
  const s = x => Math.sin(x * Math.PI / 180), c = (ms / 864e5 + 2440587.5 - 2451545) / 36525, D = 297.8502 + 445267.1114 * c, M = 357.5291 + 35999.0503 * c, m = 134.9634 + 477198.8675 * c;
  return ((D + 6.289 * s(m) - 2.1 * s(M) + 1.274 * s(2 * D - m) + .658 * s(2 * D) + .214 * s(2 * m) + .11 * s(D)) / 360 % 1 + 1) % 1;
}
function moon(tile, rowsOf) {
  const M = 29.53, H = 36e5, a = phase(Date.now()), lit = (1 - Math.cos(a * 2 * Math.PI)) / 2, today = new Date().setHours(0, 0, 0, 0);
  let t = today; while (!(phase(t) < .5 && phase(t + H) >= .5)) t += H;
  const full = Math.round((new Date(t).setHours(0, 0, 0, 0) - today) / 864e5);
  const n = ['Nov', 'Dorastajúci kosáčik', 'Prvá štvrť', 'Dorastajúci Mesiac', 'Spln', 'Ubúdajúci Mesiac', 'Posledná štvrť', 'Ubúdajúci kosáčik'][[0, .25, .5, .75, 1].some(q => Math.abs(a - q) * M < 1) ? Math.round(a * 4) % 4 * 2 : Math.floor(a * 4) * 2 + 1];
  // Half circle on the lit side, closed by the ellipse of the shadow edge
  const rx = Math.abs(Math.cos(a * 2 * Math.PI)) * 34, up = a < .5;
  const shape = `<svg viewBox="0 0 76 76" width="112" height="112" aria-hidden="true" style="margin:6px"><circle cx="38" cy="38" r="34" fill="#0004"/><path d="M38 4A34 34 0 0 ${up ? 1 : 0} 38 72A${rx} 34 0 0 ${up === lit > .5 ? 1 : 0} 38 4z" fill="#eceaf2"/></svg>`;
  return tile(n, rowsOf([['Osvetlené', Math.round(lit * 100) + ' %'], ['Najbližší spln', full ? `o ${full} ${full === 1 ? 'deň' : full < 5 ? 'dni' : 'dní'}` : 'dnes']], shape), '', 'w');
}

function forecast() {
  const {d: {multi: {hourly: H, daily: D}, best: {hourly: BH, daily: BD}}, b} = shown, {t, i} = b, from = i;
  // The same over more hours, model by model
  const rows = (k, a, z) => [...Array(z - a)].map((_, n) => vals(H, k, a + n)), total = (...x) => rows(...x).reduce((s, r) => s.map((v, m) => r[m] == null ? v : (v ?? 0) + r[m]));
  const snowIn = (a, z, temp) => snows(total('precipitation', a, z), total('snowfall', a, z), rows('weather_code', a, z).flat(), temp), wet = snowIn(i, i + 24, b.temp);
  put($('tabs'), [['temp', 'Teplota', icon(2, 1, 25)], ['rain', 'Zrážky', svg(wet ? FLAKE : DROP, 21)], ['wind', 'Vietor', svg(WIND, 22)]].map(([k, l, s]) => `<button data-tab="${k}" aria-label="${l}" aria-pressed="${k === tab}">${s}</button>`).join(''));
  $('ttl').textContent = {temp: 'Najbližších 24 hodín', rain: 'Zrážky', wind: 'Vietor'}[tab];
  $('sub').textContent = {temp: 'Teplota a šanca zrážok', rain: 'Množstvo a šanca', wind: 'Rýchlosť a nárazy, km/h'}[tab];
  // A day has the highest chance of its hours, so both always match
  const chance = j => odds(H, BH, j);
  const peak = (a, z) => { const x = [...Array(z - a)].map((_, n) => chance(a + n)).filter(x => x != null); return x.length ? Math.max(...x) : null };
  const ch = x => x == null ? '' : x + ' %', pct = p => `<span class="p${p >= 10 ? '' : ' no'}">${ch(p)}</span>`;
  put($('hours'), H.time.slice(from, from + 24).map((h, n) => {
    const j = from + n, now = j === i, p = chance(j), f = fall(H, j), wet = p >= 10;
    const cell = (l, b) => `<div class="h" data-k="${Math.floor(j / 24)}"><span>${l}</span>${b}</div>`, l = now ? 'Teraz' : +h.slice(11, 13);
    if (tab === 'rain') return cell(l, `<span class="col"><i class="${f.snow ? 'sn' : ''}" style="height:${f.mm >= .05 ? clamp(Math.sqrt(f.mm / 6) * 100, 8, 100) : 0}%"></i></span><small>${f.mm >= .05 ? amount(f)[0] : '0 mm'}</small>${pct(p)}`);
    if (tab === 'wind') return cell(l, `<span class="fast">${num(med(H, 'wind_speed_10m', j))}</span><small>nárazy</small><span>${num(med(H, 'wind_gusts_10m', j))}</span>`);
    // Sunrise and sunset stand between the hours, as in Apple's app. An hour without rain has its icon in the middle.
    const k = Math.floor(j / 24), sun = [[BD.sunrise[k], 1, 'Východ'], [BD.sunset[k], 0, 'Západ']].filter(([x]) => x?.slice(0, 13) === h.slice(0, 13) && !(now && x.slice(11, 16) <= b.clock));
    return cell(l, `<span class="${wet ? '' : 'tall'}">${icon(now ? b.code : sight(middle(vals(H, 'weather_code', j)), p, f.snow), BH.is_day[j])}</span>${wet ? pct(p) : ''}<span>${deg(now ? b.temp : med(H, 'temperature_2m', j))}</span>`)
      + sun.map(([x, up, w]) => cell(hm(x), `<span class="tall">${SUN(up)}</span><span class="set">${w}</span>`)).join('');
  }).join(''));
  const js = D.time.map((_, j) => j).filter(j => j >= t && med(D, 'temperature_2m_max', j) != null && med(D, 'temperature_2m_min', j) != null), lo = j => med(D, 'temperature_2m_min', j), hi = j => med(D, 'temperature_2m_max', j);
  const min = Math.min(...js.map(lo)), span = Math.max(...js.map(hi)) - min || 1, pc = x => clamp((x - min) / span * 100, 0, 100);
  const hrs = (k, j) => [...Array(24)].map((_, n) => med(H, k, j * 24 + n)).map(x => x ?? 0), top = Math.max(30, ...js.map(j => Math.max(...hrs('wind_gusts_10m', j))));
  // Today shows what is still to come, not the snow that fell in the morning
  const left = rows('weather_code', i, (t + 1) * 24);
  put($('days'), js.map(j => {
    const start = c => `<button class="d ${c}" data-day="${j}" aria-haspopup="dialog"><span>${j === t ? 'Dnes' : dayName(D.time[j])}</span>`, p = peak(j === t ? i : j * 24, (j + 1) * 24);
    if (tab === 'temp') {
      const c = j === t ? sight(middle(left.map(middle)), p, snowIn(i, (t + 1) * 24, hi(j))) : sight(middle(vals(D, 'weather_code', j)), p, fall(D, j, '_sum').snow), sun = j !== t || left.some((_, n) => BH.is_day[i + n]);
      const [cls, label] = agree(vals(D, 'temperature_2m_max', j), vals(D, 'temperature_2m_min', j));
      return start('') + `<span class="ic">${icon(c, sun)}<span class="p">${p >= 10 ? ch(p) : ''}</span></span><span class="r lo">${deg(lo(j))}</span><span class="bar"><i style="left:${pc(lo(j))}%;right:${100 - pc(hi(j))}%;background:linear-gradient(90deg,${tint(lo(j))},${tint(hi(j))})"></i>${j === t ? `<u style="left:${pc(b.temp)}%"></u>` : ''}</span><span class="r">${deg(hi(j))}</span><span class="dot ${cls}" role="img" aria-label="${label}"></span></button>`;
    }
    if (tab === 'rain') {
      const mm = hrs('precipitation', j), a = j * 24, sn = n => snowIn(a + n * 2, a + n * 2 + 2, med(H, 'temperature_2m', a + n * 2));
      return start('two') + `<svg viewBox="0 0 108 28" width="108" height="28" aria-hidden="true">${[...Array(12)].map((_, n) => { const v = mm[n * 2] + mm[n * 2 + 1], y = v < .05 ? 0 : clamp(Math.sqrt(v / 12) * 28, 3, 28); return `<rect x="${n * 9 + 1}" width="6" height="28" rx="2" fill="#0003"/><rect x="${n * 9 + 1}" y="${28 - y}" width="6" height="${y}" rx="2" fill="${sn(n) ? '#fff' : '#6fd0ff'}"/>` }).join('')}</svg><span class="r lo">${amount(fall(D, j, '_sum'))[0]}</span><span class="r">${ch(p)}</span></button>`;
    }
    const s = hrs('wind_speed_10m', j), g = hrs('wind_gusts_10m', j), xy = a => a.map((v, n) => `${(n * 108 / 23).toFixed(1)} ${(30 - v / top * 28).toFixed(1)}`);
    return start('wi') + `<svg viewBox="0 0 108 32" width="108" height="32" aria-hidden="true"><path d="M${xy(g).join('L')}L${xy(s).reverse().join('L')}z" fill="#3ed6c64d"/><path d="M${xy(s).join('L')}" fill="none" stroke="#3ed6c6" stroke-width="2.500" stroke-linejoin="round"/></svg><span class="r">${num(Math.min(...s))} – ${num(Math.max(...g))} <span class="u">km/h</span></span></button>`;
  }).join(''));
  $('dayhint').textContent = 'Ťukni na deň pre podrobnosti. ' + {temp: 'Bodka: zelená znamená, že sa modely zhodujú, žltá, že sa líšia o 3 až 6 stupňov, červená o viac.' + ($('days').querySelector('.dot:not(.good,.mid,.bad)') ? ' Prázdna: modelov je málo.' : ''), rain: 'Stĺpce sú po dvoch hodinách.', wind: 'Čiara je vietor, plocha nárazy.'}[tab];
}
$('tabs').onclick = e => { const b = e.target.closest('button'); if (b) { tab = b.dataset.tab; forecast(); $('tabs').querySelector(`[data-tab=${tab}]`).focus({preventScroll: true}) } };
const WHAT = {temp: 'cond', rain: 'rain', wind: 'wind'}, detail = (j, m) => Detail.open(shown?.d.multi.daily.time[j], m);
$('days').onclick = e => { const b = e.target.closest('.d'); if (b) detail(+b.dataset.day, WHAT[tab]) };
$('hours').onclick = e => { const b = e.target.closest('.h'); if (b) detail(+b.dataset.k, WHAT[tab]) };
$('tiles').onclick = e => { const b = e.target.closest('[data-metric]'); if (b && shown) detail(shown.b.t, b.dataset.metric) };
$('tiles').onkeydown = e => { if ((e.key === 'Enter' || e.key === ' ') && e.target.dataset.metric) { e.preventDefault(); e.target.click() } };

// Rain or snow in the next hour, from the forecast in steps of 15 minutes. The card is there only when something falls.
function soon() {
  const {d: {more, multi}, b} = shown, m = more?.minutely_15, now = new Date(Date.now() + multi.utc_offset_seconds * 1000).toISOString().slice(0, 16);
  const k = m?.time?.findIndex(x => x > now) ?? -1, mm = k < 0 ? [] : m.precipitation.slice(k, k + 5).map(x => x ?? 0), wet = x => x >= .1;
  if (mm.length < 5 || !mm.slice(0, 4).some(wet)) return $('soon').hidden = true;
  const left = (Date.parse(m.time[k] + 'Z') - Date.parse(now + 'Z')) / 6e4, cm = sum(m.snowfall.slice(k, k + 5).map(x => x ?? 0)), snow = cm / .7 >= sum(mm) / 2, name = snow ? 'Sneženie' : 'Dážď', on = wet(mm[0]);
  const turn = mm.findIndex(x => wet(x) !== on), wait = Math.max(5, Math.round((left + (turn - 1) * 15) / 5) * 5);
  // A quarter of an hour is the step of the source, so the time is only about right
  $('soont').textContent = on ? turn > 0 && wait < 60 ? `${name} končí` : name : `${name} sa blíži`;
  $('soons').textContent = on ? turn > 0 && wait < 60 ? `Prestane asi o ${wait} min.` : 'Potrvá aj najbližšiu hodinu.' : `Začne asi o ${wait} min.`;
  put($('soonp'), `<svg viewBox="0 0 340 58" width="100%" aria-hidden="true">${[...Array(60)].map((_, n) => { const v = mm[clamp(Math.floor((n - left) / 15) + 1, 0, 4)] * 4, h = v < .4 ? 2 : clamp(Math.sqrt(v / 8) * 36, 5, 36); return `<rect x="${n * 5.66 + 1}" y="${38 - h}" width="3" height="${h}" rx="1.500" fill="${v < .4 ? '#fff3' : snow ? '#fff' : '#6fd0ff'}"/>` }).join('')}${[0, 10, 20, 30, 40, 50].map(n => `<text x="${n * 5.66 + 1}" y="54">${n ? n + ' min' : 'Teraz'}</text>`).join('')}</svg>`);
  $('soon').hidden = false;
}

function dots() { $('dots').hidden = all().length < 2; put($('dots'), all().map((p, i) => p.me ? `<span class="me ${i === at ? 'on' : ''}">${svg(ARROW, 13)}</span>` : `<i class="${i === at ? 'on' : ''}"></i>`).join('')) }
// Swiping between places. The page of the neighbour comes in beside the present one, of which a still copy (the ghost) goes away.
// The sky changes only when the new place stays.
let held = false, drag = null, ghost = null;
function start(n) {
  ghost = document.createElement('div'); ghost.id = 'ghost'; ghost.inert = true; ghost.append($('roof').cloneNode(true), $('page').cloneNode(true));
  const y = scrollY, x = $('hours').scrollLeft; $('page').after(ghost); ghost.scrollTop = y; ghost.querySelector('#hours').scrollLeft = x;
  drag = {from: at, y, x, dir: n > at ? 1 : -1, w: innerWidth}; held = true; at = n; $('hours').scrollLeft = 0; $('mini-map').style.opacity = 0; scrollTo(0, 0); load(false, true); move(0);
}
function move(dx) { ghost.style.transform = `translateX(${dx}px)`; $('page').style.transform = `translateX(${dx + drag.dir * drag.w}px)` }
// Ends a swipe at once, wherever it is
function settle() {
  if (!ghost) return; clearTimeout(drag.timer);
  const {from, y, x, back} = drag;
  if (back) { at = from; load(false, true); scrollTo(0, y); $('hours').scrollLeft = x; $('mini-map').style.opacity = '' }
  $('page').style.transform = $('page').style.transition = ''; ghost.remove(); ghost = drag = null; held = false;
  if (back && shown) return; if (shown) air(); head(); load();
}
function finish(back) {
  drag.back = back; if (calm.matches) return settle();
  for (const e of [ghost, $('page')]) e.style.transition = 'transform .32s cubic-bezier(.2,.8,.3,1)';
  void $('page').offsetWidth; move(back ? 0 : -drag.dir * drag.w); drag.timer = setTimeout(settle, 330);
}
function go(n) { settle(); if (n < 0 || n >= all().length || n === at) return; start(n); finish(false) }
let sx = 0, sy = 0, way = '', trail = [];
$('page').addEventListener('touchstart', e => {
  settle(); sx = e.touches[0].clientX; sy = e.touches[0].clientY; trail = [];
  // The edges of the screen belong to the browser's own back gesture
  way = e.touches.length === 1 && !e.target.closest('#hours') && sx > 24 && sx < innerWidth - 24 ? '?' : '';
}, {passive: true});
$('page').addEventListener('touchmove', e => {
  const dx = e.touches[0].clientX - sx, dy = e.touches[0].clientY - sy;
  if (way === '?' && Math.hypot(dx, dy) > 6) { way = Math.abs(dx) > 1.2 * Math.abs(dy) && e.touches.length === 1 ? 'x' : ''; const n = at + (dx < 0 ? 1 : -1); if (way && all()[n]) start(n) }
  if (way !== 'x') return;
  e.preventDefault(); trail.push([Date.now(), dx]); trail = trail.slice(-6);
  // Past the first and the last place the page gives way only a little
  if (ghost) move(drag.dir > 0 ? clamp(dx, -drag.w, 0) : clamp(dx, 0, drag.w)); else $('page').style.transform = `translateX(${dx / 4}px)`;
}, {passive: false});
function lift(e) {
  if (way !== 'x') return; way = '';
  if (!ghost) { $('page').style.transition = 'transform .25s'; $('page').style.transform = ''; return setTimeout(() => { if (!ghost) $('page').style.transition = '' }, 260) }
  const [t, x] = trail.at(-1), [t1, x1] = trail[0], speed = (x - x1) / Math.max(1, t - t1), to = -drag.dir;
  finish(e.type === 'touchcancel' || !(speed * to > .3 || (x * to > drag.w * .4 && speed * to > -.2)));
}
for (const x of ['touchend', 'touchcancel']) $('page').addEventListener(x, lift, {passive: true});

// The list of places
let editing = false, sumRun = 0;
const save = () => { store('places', places); store('me', me) };
function brief(p) {
  const m = cache[id(p)], s = sums[id(p)];
  return (s && (!m || s.at > m.at) ? basics(s.multi) : null) ?? (m && basics(m.multi, m.best.hourly.is_day)) ?? (s && basics(s.multi));
}
function cards() {
  $('edit').textContent = editing ? 'Hotovo' : 'Upraviť'; $('edit').setAttribute('aria-pressed', editing); $('cards').className = editing ? 'edit' : '';
  put($('cards'), all().map((p, i) => {
    const b = brief(p), n = i - (me ? 1 : 0);
    return `<div class="pl"><button class="go ${b ? theme(b.code, b.day) : 'dull'}" data-go="${i}"><span><b>${esc(p.name)}</b><small>${p.me && p.name !== ME ? ME : b ? hm(b.clock) : ''}</small>${Warn.line(p)}</span><span class="t">${b ? deg(b.temp) : '–'}</span><span class="e">${b ? text(b.code, b.day) : ''}</span><span class="e">${b ? `<i>Max ${deg(b.hi)}</i> <i>Min ${deg(b.lo)}</i>` : ''}</span></button>${editing ? (p.me ? '' : `<button class="x" data-up="${n}" aria-label="Posunúť ${esc(p.name)} vyššie" ${n ? '' : 'disabled'}>↑</button>`) + `<button class="x" data-del="${i}" aria-label="Odstrániť ${esc(p.name)}">×</button>` : ''}</div>`;
  }).join('') + (me ? '' : '<div class="pl"><button class="go dull" data-gps style="min-height:60px;align-items:center">Pridať moju polohu</button></div>'));
}
async function openList() {
  view('list'); editing = false; $('lmsg').textContent = ''; cards(); Warn.list();
  try { await freshen(cards) } catch (e) { $('lmsg').textContent = why(e) }
}
async function freshen(done) {
  const my = ++sumRun, need = all().filter(p => Date.now() - Math.max(sums[id(p)]?.at ?? 0, cache[id(p)]?.at ?? 0) > 6e5);
  if (!need.length) return;
  const r = [].concat(await get(API + `latitude=${need.map(p => p.lat)}&longitude=${need.map(p => p.lon)}&forecast_days=2&models=${KEYS}&hourly=temperature_2m,weather_code,precipitation,snowfall,is_day&daily=temperature_2m_max,temperature_2m_min`));
  need.forEach((p, i) => { if (r[i]) sums[id(p)] = {at: Date.now(), multi: r[i]} });
  const keep = new Set(all().map(id)); sums = Object.fromEntries(Object.entries(sums).filter(([k]) => keep.has(k))); store('sums', sums);
  if (my === sumRun) done();
}
function closeList() { settle(); $('q').blur(); $('results').innerHTML = ''; $('q').value = ''; asked++; view('') }
$('openlist').onclick = openList;
$('edit').onclick = () => { editing = !editing; cards(); if (!editing) dots() };
$('cards').onclick = e => {
  const b = e.target.closest('button'); if (!b) return;
  const {go: g, up, del} = b.dataset;
  if ('gps' in b.dataset) return locate(true);
  if (g != null) { at = +g; closeList(); scrollTo(0, 0); return load() }
  const cur = id(here());
  if (up != null) places.splice(up - 1, 0, places.splice(up, 1)[0]);
  if (del != null) { if (me && +del === 0) { me = null; store('nome', true) } else places.splice(del - (me ? 1 : 0), 1); if (!all().length) places = [BA] }
  save(); at = Math.max(0, all().findIndex(p => id(p) === cur)); cards(); load();
};
let found = [], timer, asked = 0;
const plain = x => x.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
async function search() {
  const q = $('q').value.trim(), my = ++asked;
  if (q.length < 2) return $('results').innerHTML = '';
  try {
    const r = await get(`https://geocoding-api.open-meteo.com/v1/search?count=10&language=sk&name=${encodeURIComponent(q)}`);
    if (my !== asked) return;
    // The exact name first, then the larger places
    const same = x => plain(x.name) === plain(q), region = x => x.admin1 && /^(SK|CZ)$/.test(x.country_code) && /ý$/.test(x.admin1) ? x.admin1 + ' kraj' : x.admin1;
    found = (r.results ?? []).sort((a, b) => same(b) - same(a) || (b.population ?? 0) - (a.population ?? 0)).slice(0, 6);
    $('results').innerHTML = found.map((x, i) => `<button data-i="${i}"><b>${esc(x.name)}</b><small>${esc([region(x), x.country].filter(Boolean).join(', '))}</small></button>`).join('') || '<p>Nič sa nenašlo.</p>';
  } catch { if (my === asked) $('results').innerHTML = '<p>Hľadanie nefunguje, skús to znova.</p>' }
  scrollTo(0, 0);
}
$('q').oninput = () => { asked++; clearTimeout(timer); timer = setTimeout(search, 300) };
// The keyboard of the phone may push the field out of sight, so bring it back once the keyboard has come
const eye = window.visualViewport; let keys = false;
eye?.addEventListener('resize', () => {
  const was = keys; keys = eye.height < root.clientHeight - 150;
  if (keys && !was && document.activeElement === $('q')) for (const t of [0, 300]) setTimeout(() => scrollTo(0, 0), t);
});
$('search').onsubmit = e => { e.preventDefault(); clearTimeout(timer); $('q').blur(); search() };
$('results').onclick = e => {
  const x = found[e.target.closest('button')?.dataset.i]; if (!x) return;
  const p = {name: x.name, lat: x.latitude, lon: x.longitude};
  places = places.filter(o => !o.def);
  if (!places.some(o => id(o) === id(p))) places.push(p);
  save(); at = all().findIndex(o => !o.me && id(o) === id(p)); closeList(); scrollTo(0, 0); load();
};

function locate(asking) {
  // Without internet the last place and its weather say more than an empty page
  if (!asking && me && !navigator.onLine) return;
  if (asking) $('lmsg').textContent = 'Zisťujem polohu…';
  navigator.geolocation.getCurrentPosition(async g => {
    // Three decimals are about 100 metres. A whole kilometre is too rough in the mountains: it can lie much higher, so the forecast would be too cold.
    const n = {lat: +g.coords.latitude.toFixed(3), lon: +g.coords.longitude.toFixed(3), name: ME};
    // A phone that lies still reports a slightly different spot each time
    if (me && km(me, n) < .15 && me.name !== n.name) return;
    try { const r = await get(`https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=${n.lat}&longitude=${n.lon}&localityLanguage=sk`); n.name = r.city || r.locality || n.name } catch {}
    // Removed from the list while we were looking
    if (!asking && !me && store('nome')) return;
    settle(); const first = !me, cur = here(), busy = !!root.dataset.view, stay = !asking && (at > 0 || (first && busy));
    // A short way off the last weather is still nearly right, so it stays on screen until the new one comes
    if (me && id(me) !== id(n)) { const c = cache[id(me)]; if (c && km(me, n) < 5) cache[id(n)] ??= {...c, moved: true}; if (!places.some(p => id(p) === id(me))) delete cache[id(me)] }
    me = n; store('nome', null); if (first) places = places.filter(p => !p.def); save();
    if (asking) closeList();
    // The first place on screen gives way to the current location, a place the user moved to does not
    at = stay ? Math.max(0, all().findIndex(p => !p.me && id(p) === id(cur))) : 0;
    if (first && !stay) scrollTo(0, 0);
    if (stay) dots(); else load();
    if (root.dataset.view === 'list') cards();
  }, e => { if (!asking && !me && e.code === 1) store('nome', true); if (asking) $('lmsg').textContent = 'Poloha nie je dostupná. Povoľ ju v nastaveniach alebo vyhľadaj obec.' }, {timeout: 10000, maximumAge: 300000});
}

$('openmap').innerHTML = svg(line('M3 6.500l6-2.500 6 2.500 6-2.500v13.500l-6 2.500-6-2.500-6 2.500zM9 4v13.500M15 6.500V20'), 23);
document.addEventListener('touchstart', () => {}, {passive: true}); // lets iOS show a pressed button
// An app does not zoom as a whole and has no menu under a held finger; the map zooms by itself
document.addEventListener('gesturestart', e => { if (!e.target.closest('#radar')) e.preventDefault() }, {passive: false});
document.addEventListener('contextmenu', e => { if (!e.target.closest('a,input')) e.preventDefault() });
$('openlist').innerHTML = svg(line('M9 6h11M9 12h11M9 18h11M4.500 6v.01M4.500 12v.01M4.500 18v.01'), 23);

for (const k of ['data', 'place']) try { delete localStorage['pocasie-' + k] } catch {}
// Back in the app or back on the internet: new weather when the old one is out of date, else at least the present minute
const wake = () => {
  if (document.hidden) return; settle(); if (me) locate();
  const d = cache[id(here())]; if (fresh(d) && draw(d)) head(); else load();
  if (root.dataset.view === 'list') { cards(); Warn.list(); freshen(cards).catch(() => {}) }
};
document.addEventListener('visibilitychange', wake); addEventListener('online', wake);
// An open app keeps up too: with every minute of the clock the numbers for now, after 10 minutes new weather. After a failure it waits 5 minutes.
const minute = () => setTimeout(beat, 6e4 - Date.now() % 6e4 + 50);
function beat() {
  minute(); if (document.hidden || ghost || root.dataset.view === 'map') return;
  if (root.dataset.view) return editing || cards();
  const d = cache[id(here())];
  if (!fresh(d) && Date.now() - tried > 3e5) load(); else { if (d && draw(d)) head(); Warn.draw(here()) }
}
minute();
// Updates: the app only offers them, it never reloads by itself
let offered = 0, later = 0, asking = null, toastTimer;
function toast(t) { $('toast').textContent = t; $('toast').hidden = false; clearTimeout(toastTimer); toastTimer = setTimeout(() => $('toast').hidden = true, 5000) }
const online = async () => +(await (await fetch('app.js?check' + Date.now(), {cache: 'no-store', signal: AbortSignal.timeout(10000)})).text()).match(/VERSION = (\d+)/)[1];
const pause = ms => new Promise(r => setTimeout(r, ms));
// Several events come at once when the app opens, so they share one check. A failed one is tried twice more.
const check = () => asking ??= (async () => {
  try {
    for (let n = 0; ; n++) try {
      const v = await online();
      if (v > VERSION && v !== later) { offered = v; $('newver').textContent = `Je tu nová verzia ${v}`; $('update').hidden = false }
      return v;
    } catch (e) { if (n === 2) throw e; await pause(4000) }
  } finally { asking = null }
})();
const quiet = () => { if (!document.hidden) check().catch(() => {}) };
document.addEventListener('visibilitychange', quiet);
for (const e of ['pageshow', 'focus', 'online']) addEventListener(e, quiet);
setInterval(quiet, 3e5);
$('uplater').onclick = () => { later = offered; $('update').hidden = true };
$('ver').textContent = 'Verzia ' + VERSION;
$('ver').onclick = async () => {
  later = 0; toast('Kontrolujem aktualizáciu…');
  try { const v = await check(); if (v > VERSION) $('toast').hidden = true; else toast(`Máš najnovšiu verziu ${VERSION}.`) } catch { toast('Aktualizáciu sa nepodarilo skontrolovať. Skús to neskôr.') }
};
$('upnow').onclick = async () => {
  $('upnow').disabled = true; $('newver').textContent = 'Sťahujem novú verziu…';
  try {
    // GitHub publishes files one by one: go on only when all of them come from the new release
    const files = ['./', ...[...document.querySelectorAll('script[src],link[rel=stylesheet]')].map(e => e.src || e.href)].filter(f => !f.includes('leaflet'));
    const born = await Promise.all(files.map(async f => { const r = await fetch(f, {cache: 'reload', signal: AbortSignal.timeout(15000)}); if (!r.ok) throw Error(r.status); return Date.parse(r.headers.get('last-modified')) || 0 }));
    if (Math.max(...born) - Math.min(...born) > 6e4) throw Error('mixed');
  } catch {
    $('upnow').disabled = false; $('newver').textContent = `Je tu nová verzia ${offered}`;
    return toast('Nová verzia ešte nie je celá stiahnutá. Skús to o chvíľu.');
  }
  store('back', {t: Date.now(), from: VERSION, id: id(here()), me: !!here().me, y: root.dataset.view ? seen : scrollY, tab, sheet: Detail.state, more: $('more').open, view: root.dataset.view ?? '', q: $('q').value});
  location.reload();
};

// After an update come back to the same place; user data stays in localStorage untouched
const back = store('back'); try { delete localStorage['pocasie-back'] } catch {}
const returning = back && Date.now() - back.t < 12e4;
if (returning) { at = Math.max(0, all().findIndex(p => id(p) === back.id && !!p.me === back.me)); tab = back.tab }
load(); if (me || !store('nome')) locate();
addEventListener('load', () => {
  if (returning) {
    $('more').open = back.more;
    scrollTo(0, back.y);
    if (back.sheet) Detail.open(back.sheet.date, back.sheet.metric);
    if (back.view === 'map') $('openmap').click();
    if (back.view === 'list') { openList(); if (back.q) { $('q').value = back.q; search() } }
    if (back.from < VERSION) toast(`Aplikácia sa aktualizovala na verziu ${VERSION}`);
  }
  quiet();
});
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
