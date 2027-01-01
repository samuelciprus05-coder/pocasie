// Raise by 1 with every release: the app compares this line with the one on the internet
const VERSION = 32;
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
// What the dots of the days mean, under the days
const DOTS = `<div class="dots"><p>Bodka ukazuje, ako sa modely zhodujú na teplote:</p>${[['good', 'Zhodujú sa, rozdiel do 3°'], ['mid', 'Trochu sa líšia, rozdiel do 6°'], ['bad', 'Výrazne sa líšia, deň je neistý'], ['', 'Málo modelov na porovnanie']].map(([c, w]) => `<p><span class="dot ${c}"></span>${w}</p>`).join('')}</div>`;
const toward = from => from == null ? '–' : ['S', 'SV', 'V', 'JV', 'J', 'JZ', 'Z', 'SZ'][Math.round(from / 45) % 8];
const STOPS = [[-15, 90, 110, 255], [-5, 50, 145, 255], [3, 90, 200, 250], [11, 110, 215, 150], [18, 205, 215, 70], [26, 255, 170, 50], [34, 255, 85, 65]];
function tint(t) {
  t = clamp(t, -15, 34); const i = clamp(STOPS.findIndex(s => s[0] >= t), 1, 6), [a, b] = [STOPS[i - 1], STOPS[i]], f = (t - a[0]) / (b[0] - a[0]);
  return `rgb(${[1, 2, 3].map(k => Math.round(a[k] + (b[k] - a[k]) * f))})`;
}

const BA = {name: 'Bratislava', lat: 48.1486, lon: 17.1077}, ME = 'Moja poloha', id = p => p.lat + ',' + p.lon, key = p => p.me ? 'me' : id(p);
let me = store('me'), places = store('places') ?? [];
// The app opens at the current location; Bratislava only stands in until it is known
if (!places.length && !me) places = [{...BA, def: true}];
let at = 0, tab = 'temp', cache = store('cache') ?? {}, sums = store('sums') ?? {};
const all = () => [...(me ? [{...me, me: true}] : []), ...places], here = () => all()[at] ?? all()[0];
const km = (a, b) => Math.hypot(a.lat - b.lat, (a.lon - b.lon) * Math.cos(a.lat * Math.PI / 180)) * 111.2;
const calm = matchMedia('(prefers-reduced-motion:reduce)'), pause = ms => new Promise(r => setTimeout(r, ms));
const bar = () => document.querySelector('meta[name=theme-color]').content = getComputedStyle(root).backgroundColor;

// Every place has a page of its own, made from the template. A page g knows its parts by name (g.temp, g.days …), its place g.p,
// what it shows (g.shown) and its sky (g.look). The one on screen is cur.
const PARTS = ['hero', 'mine', 'name', 'mini', 'temp', 'cond', 'range', 'trust', 'scroll', 'rest', 'msg', 'warn', 'main', 'soon', 'soont', 'soons', 'soonp', 'ttl', 'sub', 'tabs', 'hours', 'dayst', 'days', 'rainmap', 'map', 'tiles', 'models', 'wnote', 'when', 'ver'];
const box = $('pages'); let pages = [], cur = null, edge = 72;
function leaf(p) {
  const el = $('place').content.firstElementChild.cloneNode(true), g = {key: key(p), el};
  for (const k of PARTS) g[k] = el.querySelector('.' + k);
  g.ver.textContent = 'Verzia ' + VERSION;
  g.tabs.innerHTML = [['temp', 'Teplota', icon(2, 1, 25)], ['rain', 'Zrážky', ''], ['wind', 'Vietor', svg(WIND, 22)]].map(([k, l, s]) => `<button data-tab="${k}" aria-label="${l}">${s}</button>`).join('');
  g.scroll.addEventListener('scroll', () => head(g), {passive: true});
  return g;
}
// After any change of the places. A page that stays is not touched, so it keeps where it was scrolled.
function build() {
  const old = new Map(pages.map(g => [g.key, g]));
  pages = all().map(p => { const k = key(p), g = old.get(k) ?? leaf(p); old.delete(k); g.p = p; return g });
  for (const g of old.values()) g.el.remove();
  pages.forEach((g, i) => { if (box.children[i] !== g.el) box.insertBefore(g.el, box.children[i] ?? null) });
}
// Page n is now the one on screen
function stand(n) {
  at = clamp(n, 0, pages.length - 1); cur = pages[at];
  for (const g of pages) if (g.el.inert !== (g !== cur)) g.el.inert = g !== cur;
  dots(); if (cur.look) strip();
}
function jump(n) { stand(n); box.scrollLeft = at * box.clientWidth; moving = false }
const strip = () => { const c = cur.look.cls; if (root.className !== c) root.className = c; store('look', [c, getComputedStyle(root).getPropertyValue('--a').trim()]); bar() };

// The browser moves the pages. Meanwhile the sky of one place turns into the sky of the other, and from the middle on the other one is current.
let moving = false, rest;
const sky = g => g.look ?? cur.look ?? {cls: 'cloud'};
box.addEventListener('scroll', () => {
  const w = box.clientWidth; if (!w || root.dataset.view) return;
  const x = clamp(box.scrollLeft / w, 0, pages.length - 1), i = Math.floor(x + .002), f = clamp(x - i, 0, 1), next = pages[i + 1];
  if (f > .002 && next) {
    if (!moving) { moving = true; cover(cur, true) }
    for (const g of [pages[i], next]) if (!g.done) paint(g);
    Sky.mix(sky(pages[i]), sky(next), f);
  }
  if (Math.round(x) !== at) { moving = true; stand(Math.round(x)) }
  clearTimeout(rest); rest = setTimeout(arrive, 80, false);
}, {passive: true});
function arrive(now) {
  // A finger may hold the page between two places; another screen does not wait for it
  if (now && moving) box.scrollLeft = at * box.clientWidth;
  if (!moving || Math.abs(box.scrollLeft / box.clientWidth - at) > .01) return;
  moving = false;
  for (const g of pages) { cover(g, false); if (g !== cur) { g.scroll.scrollTop = g.hours.scrollLeft = 0; head(g) } }
  air(); load();
}
const go = n => { if (pages[n] && n !== at) box.scrollTo({left: n * box.clientWidth, behavior: calm.matches ? 'auto' : 'smooth'}) };
$('dots').onclick = e => { const r = $('dots').getBoundingClientRect(); go(at + (e.clientX < r.left + r.width / 2 ? -1 : 1)) };
function dots() { $('dots').hidden = pages.length < 2; put($('dots'), pages.map((g, i) => g.p.me ? `<span class="me">${svg(ARROW, 13)}</span>` : '<i></i>').join('')); [...$('dots').children].forEach((e, i) => e.classList.toggle('on', i === at)) }

// A long name gets smaller letters, so the header keeps its height
function fit(g) { const n = g.name; n.style.fontSize = ''; if (n.scrollWidth > n.clientWidth && n.clientWidth) n.style.fontSize = Math.max(20, Math.floor(33 * n.clientWidth / n.scrollWidth)) + 'px' }
// The header while the cards come up: it gives way a little, its lines fade one by one and a short line takes their place. The heading of a card
// waits under it, and when hardly more than the heading is left of a card, the card fades.
function head(g) {
  const s = g.scroll.scrollTop, low = e => e.offsetTop + e.offsetHeight, up = s < 0 ? s : Math.min(g.p.me && !g.mine.hidden ? 67 : 48, s / 2), top = g.rest.offsetTop + 12 - s - g.hero.offsetTop + up, name = low(g.name);
  g.hero.style.transform = `translateY(${-up}px)`;
  for (const k of ['temp', 'cond', 'range', 'trust']) g[k].style.opacity = clamp((top - low(g[k])) / 36, 0, 1);
  let held = false; g.mine.style.opacity = clamp(1 - up / 24, 0, 1); g.mini.style.opacity = g.shown ? clamp((name + 112 - top) / 36, 0, 1) : 0;
  for (const h of g.main.querySelectorAll('.stick')) {
    const c = h.closest('.card,.tile'), r = c.getBoundingClientRect(), on = s > 0 && r.height > 0 && r.top < edge + 7 && r.bottom > edge - 20;
    if (!!c.stuck !== on) c.classList.toggle('stuck', c.stuck = on); held ||= on;
    const o = on ? clamp((r.bottom - edge - h.offsetHeight - 30) / 34, 0, 1) : 1; if ((c.seen ?? 1) !== o) c.style.opacity = c.seen = o;
  }
  if (g === cur) held ? Sky.calm(edge, edge + 70) : Sky.calm();
  if (g === cur && !root.dataset.view && g.rainmap.getBoundingClientRect().top < tall() + 300) dispatchEvent(new Event('nearmap'));
}
// While a page goes aside the sky behind it changes, so what is under the waiting headings is cut off instead of covered
function cover(g, on) {
  g.el.classList.toggle('side', on);
  for (const c of g.main.querySelectorAll(on ? '.stuck' : '.card,.tile')) { const h = c.querySelector('.stick'); if (!h) continue; const low = on && h.getBoundingClientRect().bottom + 8; for (let e = h.nextElementSibling; e; e = e.nextElementSibling) { const d = on ? low - e.getBoundingClientRect().top : 0; e.style.clipPath = d > 0 ? `inset(${d.toFixed(1)}px 0 -20px)` : '' } }
}
function measure() {
  edge = cur.hero.offsetTop + 20; root.style.setProperty('--high', $('sky').clientHeight + 'px');
  // No clock over the page: iOS has a solid strip there, or this is a browser
  if (edge < 92) root.dataset.flat = 1; else delete root.dataset.flat;
}
addEventListener('resize', () => { measure(); box.scrollLeft = at * box.clientWidth; for (const g of pages) { fit(g); head(g) } });

// One screen at a time: '' is the forecast, 'list' the places, 'map' the rain map. The forecast stays as it is under the others.
let ending = null;
const end = () => { const f = ending; ending = null; f?.() };
// Runs [element, from, to, options] together; done() comes at the end, or at once when another screen is asked for
function play(moves, done) {
  const a = moves.map(([e, from, to, o]) => e.animate([from, to], {duration: 460, easing: 'cubic-bezier(.32,.72,0,1)', fill: 'both', ...o})), mine = ending = () => { a.forEach(x => x.cancel()); done() };
  Promise.all(a.map(x => x.finished)).then(() => { if (ending === mine) end() }, () => {});
}
const hole = r => ({clipPath: `inset(${r.top.toFixed(1)}px ${(innerWidth - r.right).toFixed(1)}px ${(tall() - r.bottom).toFixed(1)}px ${r.left.toFixed(1)}px round 20px)`}), WHOLE = {clipPath: 'inset(0px 0px 0px 0px round 0px)'};
// from: the part of the screen that a page or the map grows from and shrinks to
function view(v, from) {
  const was = root.dataset.view ?? ''; end(); if (v === was) return; arrive(true);
  const home = $('home'), list = $('list'), map = $('map'), top = () => { if (v) root.dataset.top = v; else delete root.dataset.top; bar() };
  if (v) { root.dataset.view = v; $(v).hidden = false } else delete root.dataset.view;
  home.classList.remove('away'); home.classList.add('moving');
  const done = () => { home.classList.remove('moving'); home.classList.toggle('away', !!v); if (was) $(was).hidden = true; top() };
  if (calm.matches || root.classList.contains('boot') || (v && was)) return done();
  if (v === 'map' || was === 'map') {
    const off = from ? hole(from) : {transform: 'translateY(100%)'}, on = from ? WHOLE : {transform: 'translateY(0)'};
    if (was) top(); return play([v ? [map, off, on] : [map, on, off, {duration: 400}]], done);
  }
  // The card of the place grows into its page and the page shrinks into its card
  const c = $('cards').querySelector(`[data-go="${at}"]`); if (v) c?.scrollIntoView({block: 'nearest'});
  const r = from ?? (v || was ? c?.getBoundingClientRect() : null) ?? {left: 16, right: innerWidth - 16, top: tall() * .3, bottom: tall() * .3 + 108}, ghost = !from && c?.cloneNode(true), page = [box, $('dock')], far = {transform: 'scale(.93)', opacity: 0}, near = {transform: 'scale(1)', opacity: 1}, yes = {opacity: 1}, no = {opacity: 0};
  if (ghost) { ghost.removeAttribute('data-go'); ghost.style.cssText += `position:absolute;z-index:3;margin:0;pointer-events:none;left:${r.left}px;top:${r.top}px;width:${r.right - r.left}px;height:${r.bottom - r.top}px`; home.append(ghost) }
  const over = () => { if (ghost) ghost.remove(); done() };
  if (v) play([[home, WHOLE, hole(r)], [list, far, near], ...page.map(e => [e, yes, no, {duration: 200}]), ...(ghost ? [[ghost, no, yes, {duration: 200, delay: 170}]] : [])], over);
  else { top(); play([[home, hole(r), WHOLE], [list, near, far], ...page.map(e => [e, no, yes, {duration: 300, delay: 110}]), ...(ghost ? [[ghost, yes, no, {duration: 200}]] : [])], over) }
}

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
// All that is known about a place without asking the internet
function paint(g) {
  const p = g.p, d = cache[id(p)], gps = !!p.me && p.name !== ME; g.done = true;
  g.mine.hidden = !gps; g.el.classList.toggle('gps', gps); if (g.name.textContent !== p.name) { g.name.textContent = p.name; fit(g) }
  if (d && draw(g, d)) say(g, ''); else { g.shown = g.look = null; g.main.hidden = true; for (const k of ['mini', 'temp', 'cond', 'range', 'trust', 'when']) g[k].textContent = ''; say(g, 'wait') }
  Warn.show(g); head(g);
}
const say = (g, m) => put(g.msg, m === 'wait' ? '<span class="spin" role="img" aria-label="Načítavam počasie"></span>' : esc(m) + (m && !g.shown ? '<button class="again">Skúsiť znova</button>' : ''));
// The pages beside this one, ready before a finger pulls them in
let ahead;
function near() {
  clearTimeout(ahead); const two = [pages[at + 1], pages[at - 1]].filter(Boolean);
  ahead = setTimeout(() => {
    if (!moving) two.forEach(paint);
    ahead = setTimeout(() => { if (!document.hidden) for (const g of two) { Warn.look(g.p).then(() => Warn.show(g), () => {}); if (!fresh(cache[id(g.p)])) pull(g.p).then(() => paint(g), () => {}) } }, 1200);
  }, 60);
}
// The weather of the place on screen: what is saved at once, and new when that is out of date
let tried = 0;
async function load(force) {
  const g = cur, p = g.p, d = cache[id(p)], same = () => pages.includes(g) && id(g.p) === id(p);
  paint(g); Warn.draw(g); root.classList.remove('boot'); near();
  if (g.shown && !force && fresh(d)) return;
  tried = Date.now();
  try {
    const d = await pull(p); if (same()) { say(g, draw(g, d) ? '' : 'Zdroj poslal neúplné dáta. Skús to neskôr.'); head(g) }
  } catch (e) { if (same()) { say(g, g.shown ? 'Nové dáta sa nepodarilo načítať, vidíš posledné uložené.' : why(e)); head(g) } }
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

const scene = (code, day) => { const k = kind(code); return {cls: theme(code, day), stars: !day && code <= 2, sun: !!day && code <= 2, night: !day, clouds: code == null || code <= 1 ? 0 : code === 2 ? 5 : 11, wet: k === 'rain' ? 'rain' : k === 'snow' ? 'snow' : ''} };

// The sky of the place on screen. When its weather changes, the new one comes slowly over the old one.
let over = '';
function air() {
  if (!cur.look || moving) return;
  Sky.show(cur.look, over === cur.key && !root.dataset.view); over = cur.key; strip(); dispatchEvent(new Event('nearmap'));
}
function draw(g, d) {
  const {multi: {hourly: H, daily: D}, best: {current: C, hourly: BH, daily: BD}} = d, b = basics(d.multi, BH.is_day);
  if (!b) return false;
  g.shown = {d, b};
  const {t, i, code, day} = b;
  g.look = scene(code, day); for (const c of ['cloud', 'clear', 'rain', 'snow', 'night', 'dull']) g.el.classList.toggle(c, c === g.look.cls);
  if (g === cur) air();
  g.temp.textContent = deg(b.temp); g.cond.textContent = text(code, day);
  g.range.textContent = `Max\u00a0${deg(b.hi)}\u2002Min\u00a0${deg(b.lo)}`;
  const known = most(b.temps);
  g.trust.textContent = `${agree(b.temps)[1]}: ${[...new Set([known[0], known.at(-1)].map(deg))].join('\u00a0až\u00a0')}`;
  g.mini.textContent = `${deg(b.temp)} | ${text(code, day)}`;
  g.main.hidden = false;
  forecast(g); soon(g);

  const wind = med(H, 'wind_speed_10m', i), gust = med(H, 'wind_gusts_10m', i), from = C.wind_direction_10m, uv = BD.uv_index_max[t], aqi = d.air;
  const side = toward(from);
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
  const tile = (h, body, foot = '', w = '', m = '') => `<section class="tile ${w}" ${m && `data-metric="${m}" role="button" tabindex="0"`}><h2 class="stick">${h}</h2>${body}${foot && `<p>${foot}</p>`}</section>`, big = x => `<b>${x}</b>`;
  const sun = tile('Slnko', big(hm(light ? down : up)) + `<strong>${light ? 'Západ' : 'Východ'}</strong><svg viewBox="0 0 130 58" width="130" height="58" aria-hidden="true"><path d="M13 48A52 40 0 0 1 117 48" fill="none" stroke="#fff6" stroke-width="2.500" stroke-dasharray="2 4"/><path d="M2 48h126" stroke="#fff5"/>${light ? `<circle cx="${(65 + 52 * Math.cos(a)).toFixed(1)}" cy="${(48 - 40 * Math.sin(a)).toFixed(1)}" r="6.500" fill="#ffd34d"/>` : ''}</svg>`, light ? `Východ ${hm(up)}` : `Západ ${hm(down)}`);
  const rowsOf = (l, pic) => `<div class="split"><dl>${l.map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join('')}</dl><div>${pic}</div></div>`;
  put(g.tiles, (aqi == null ? '' : tile('Kvalita ovzdušia', big(num(aqi)) + `<strong>${aqi <= 20 ? 'Dobrá' : aqi <= 40 ? 'Prijateľná' : aqi <= 60 ? 'Stredná' : aqi <= 80 ? 'Zlá' : aqi <= 100 ? 'Veľmi zlá' : 'Extrémne zlá'}</strong><div class="scale"><u style="left:${clamp(aqi, 1, 99)}%"></u></div>`, 'Európsky index, menej je lepšie.', 'w'))
    + tile('Vietor', rowsOf([['Rýchlosť', num(wind) + ' km/h'], ['Nárazy', num(gust) + ' km/h'], ['Odkiaľ', (from == null ? '' : num(from) + '° ') + side]], compass), '', 'w', 'wind')
    + moon(tile, rowsOf) + sun
    + tile('UV index', big(num(uv)) + `<strong>${uv == null ? '' : uv < 3 ? 'Nízky' : uv < 6 ? 'Stredný' : uv < 8 ? 'Vysoký' : 'Veľmi vysoký'}</strong><div class="scale"><u style="left:${clamp((uv ?? 0) * 9, 1, 99)}%"></u></div>`, 'Dnešné maximum.', '', 'uv')
    + tile('Pocitovo', big(deg(feel)), diff < -1 ? 'Vietor to robí chladnejším.' : diff > 1 ? 'Vlhkosť to robí teplejším.' : 'Podobne ako skutočná teplota.', '', 'cond')
    + tile('Zrážky dnes', big(wet[0]) + `<strong>${wet[1]}</strong>`, nx < 0 ? 'V ďalších dňoch sa zrážky nečakajú.' : `Ďalšie: ${nx === t + 1 ? 'zajtra' : dayName(D.time[nx], {weekday: 'long'})}, ${amount(fall(D, nx, '_sum'))[0]}.`, '', 'rain')
    + tile('Viditeľnosť', big(vis == null ? '–' : num(vis, vis < 10 ? 1 : 0) + ' km'), vis == null ? '' : vis >= 20 ? 'Výborný výhľad.' : vis >= 5 ? 'Dobrý výhľad.' : vis >= 1 ? 'Zhoršený výhľad.' : 'Hmla, pozor na ceste.', '', 'vis')
    + tile('Vlhkosť', big(num(hum) + ' %'), `Rosný bod je teraz ${deg(dew)}.`, '', 'hum')
    + tile('Tlak', rowsOf([['Teraz', num(press) + ' hPa'], ['Pred 3 hodinami', num(was) + ' hPa'], ['Vývoj', trend || '–']], gauge), '', 'w', 'press'));

  put(g.models, KEYS.map(m => { const v = x => D[x + '_' + m]?.[t], r = v('precipitation_sum'); return `<tr><td>${MODELS[m]}</td><td>${deg(v('temperature_2m_min'))}</td><td>${deg(v('temperature_2m_max'))}</td><td>${num(r, 1)}${r == null ? '' : ' mm'}</td></tr>` }).join(''));
  const high = d.multi.elevation;
  g.when.textContent = `Predpoveď načítaná ${clock(d.at)}${high == null ? '' : ` pre nadmorskú výšku ${Math.round(high)}\u00a0m`}.`;
  if (g === cur) Detail.draw();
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

// The mark of the chosen tab and the heading that belongs to it
function choose(g) {
  [...g.tabs.children].forEach((b, n) => { b.setAttribute('aria-pressed', b.dataset.tab === tab); if (b.dataset.tab === tab) g.tabs.style.setProperty('--i', n) });
  g.ttl.textContent = {temp: 'Najbližších 24 hodín', rain: 'Zrážky', wind: 'Vietor'}[tab];
  g.sub.textContent = {temp: 'Teplota a šanca zrážok', rain: 'Množstvo a šanca', wind: 'Rýchlosť a nárazy, km/h'}[tab];
}
function forecast(g) {
  const {d: {multi: {hourly: H, daily: D}, best: {hourly: BH, daily: BD}}, b} = g.shown, {t, i} = b, from = i;
  // The same over more hours, model by model
  const rows = (k, a, z) => [...Array(z - a)].map((_, n) => vals(H, k, a + n)), total = (...x) => rows(...x).reduce((s, r) => s.map((v, m) => r[m] == null ? v : (v ?? 0) + r[m]));
  const snowIn = (a, z, temp) => snows(total('precipitation', a, z), total('snowfall', a, z), rows('weather_code', a, z).flat(), temp), wet = snowIn(i, i + 24, b.temp);
  put(g.tabs.children[1], svg(wet ? FLAKE : DROP, 21)); choose(g);
  // A day has the highest chance of its hours, so both always match
  const chance = j => odds(H, BH, j);
  const peak = (a, z) => { const x = [...Array(z - a)].map((_, n) => chance(a + n)).filter(x => x != null); return x.length ? Math.max(...x) : null };
  const ch = x => x == null ? '' : x + ' %', pct = p => `<span class="p${p >= 10 ? '' : ' no'}">${ch(p)}</span>`;
  put(g.hours, H.time.slice(from, from + 24).map((h, n) => {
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
  put(g.days, js.map(j => {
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
  }).join('') + (tab === 'temp' ? DOTS : ''));
  g.dayst.textContent = `Predpoveď na ${js.length} ${js.length === 1 ? 'deň' : js.length < 5 ? 'dni' : 'dní'}`;
}
// Another tab: the mark slides, the heading changes at once and the numbers fade into the new ones
function turn(k) {
  if (k === tab) return; tab = k; const g = cur, parts = [g.hours, g.days]; choose(g); for (const x of pages) if (x !== g) x.done = false;
  if (calm.matches) return forecast(g);
  parts.forEach(e => e.getAnimations().forEach(a => a.cancel())); const gone = parts.map(e => e.animate([{opacity: 1}, {opacity: 0}], {duration: 100, fill: 'forwards'}));
  gone[0].finished.then(() => { if (g.shown) forecast(g); gone.forEach(a => a.cancel()); parts.forEach(e => e.animate([{opacity: 0}, {opacity: 1}], 200)); near() }, () => {});
}
const WHAT = {temp: 'cond', rain: 'rain', wind: 'wind'}, detail = (j, m) => Detail.open(cur.shown?.d.multi.daily.time[j], m);
box.addEventListener('click', e => {
  const b = e.target.closest('button,.h,[data-metric]'), d = b?.dataset; if (!b) return;
  if (d.tab) turn(d.tab); else if (d.day ?? d.k) detail(+(d.day ?? d.k), WHAT[tab]); else if (d.metric) detail(cur.shown.b.t, d.metric);
  else if (b === cur.map) Radar.open(b.getBoundingClientRect()); else if (b === cur.ver) version(); else if (b.className === 'again') { say(cur, 'wait'); load(true) }
});
box.addEventListener('keydown', e => { if ((e.key === 'Enter' || e.key === ' ') && e.target.dataset.metric) { e.preventDefault(); e.target.click() } });
document.addEventListener('click', e => { const b = e.target.closest('[data-page]'); if (b) Detail.page(b.dataset.page) });

// Rain or snow in the next hour, from the forecast in steps of 15 minutes. The card is there only when something falls.
function soon(g) {
  const {d: {more, multi}, b} = g.shown, m = more?.minutely_15, now = new Date(Date.now() + multi.utc_offset_seconds * 1000).toISOString().slice(0, 16);
  const k = m?.time?.findIndex(x => x > now) ?? -1, mm = k < 0 ? [] : m.precipitation.slice(k, k + 5).map(x => x ?? 0), wet = x => x >= .1;
  if (mm.length < 5 || !mm.slice(0, 4).some(wet)) return g.soon.hidden = true;
  const left = (Date.parse(m.time[k] + 'Z') - Date.parse(now + 'Z')) / 6e4, cm = sum(m.snowfall.slice(k, k + 5).map(x => x ?? 0)), snow = cm / .7 >= sum(mm) / 2, name = snow ? 'Sneženie' : 'Dážď', on = wet(mm[0]);
  const turn = mm.findIndex(x => wet(x) !== on), wait = Math.max(5, Math.round((left + (turn - 1) * 15) / 5) * 5);
  // A quarter of an hour is the step of the source, so the time is only about right
  g.soont.textContent = on ? turn > 0 && wait < 60 ? `${name} končí` : name : `${name} sa blíži`;
  g.soons.textContent = on ? turn > 0 && wait < 60 ? `Prestane asi o ${wait} min.` : 'Potrvá aj najbližšiu hodinu.' : `Začne asi o ${wait} min.`;
  put(g.soonp, `<svg viewBox="0 0 340 58" width="100%" aria-hidden="true">${[...Array(60)].map((_, n) => { const v = mm[clamp(Math.floor((n - left) / 15) + 1, 0, 4)] * 4, h = v < .4 ? 2 : clamp(Math.sqrt(v / 8) * 36, 5, 36); return `<rect x="${n * 5.66 + 1}" y="${38 - h}" width="3" height="${h}" rx="1.500" fill="${v < .4 ? '#fff3' : snow ? '#fff' : '#6fd0ff'}"/>` }).join('')}${[0, 10, 20, 30, 40, 50].map(n => `<text x="${n * 5.66 + 1}" y="54">${n ? n + ' min' : 'Teraz'}</text>`).join('')}</svg>`);
  g.soon.hidden = false;
}

// The list of places. Every row has its card and, under its right edge, the button that takes the place away.
let editing = false, sumRun = 0, lifted = false; const rows = new Map();
const save = () => { store('places', places); store('me', me) };
function brief(p) {
  const m = cache[id(p)], s = sums[id(p)];
  return (s && (!m || s.at > m.at) ? basics(s.multi) : null) ?? (m && basics(m.multi, m.best.hourly.is_day)) ?? (s && basics(s.multi));
}
function cards() {
  if (lifted) return; const list = $('cards'), want = all();
  $('edit').textContent = editing ? 'Hotovo' : 'Upraviť'; $('edit').setAttribute('aria-pressed', editing); list.classList.toggle('edit', editing);
  want.forEach((p, i) => {
    const k = key(p), b = brief(p), n = esc(p.name); let r = rows.get(k);
    if (!r) { r = document.createElement('div'); r.className = 'pl'; r.innerHTML = `<div class="front"><button class="minus"><i>${svg(line('M6 12h12', '#fff', 3), 15)}</i></button><button class="go"></button><span class="grip" role="button" tabindex="0">${svg(line('M5 8.500h14M5 12h14M5 15.500h14', 'currentColor', 1.7), 26)}</span></div><button class="del" tabindex="-1">${svg(line('M5 7h14M10 7V4.500h4V7M7 7l1 12.500h8L17 7M10.500 10.500v5.500M13.500 10.500v5.500', '#fff', 1.7), 24)}Odstrániť</button>`; rows.set(k, r) }
    const [minus, go, grip] = r.firstChild.children, l = b ? scene(b.code, b.day) : {cls: 'dull'};
    r.dataset.i = go.dataset.go = i; go.className = 'go ' + l.cls; go.style.setProperty('--pic', Sky.picture(l)); minus.setAttribute('aria-label', `Odstrániť ${p.name}`); grip.setAttribute('aria-label', `Presunúť ${p.name}`); grip.classList.toggle('off', !!p.me || places.length < 2);
    put(go, `<span><b>${n}</b><small>${p.me && p.name !== ME ? ME : b ? hm(b.clock) : ''}</small>${Warn.line(p)}</span><span class="t">${b ? deg(b.temp) : '–'}</span><span class="e">${b ? text(b.code, b.day) : ''}</span><span class="e">${b ? `<i>Max ${deg(b.hi)}</i> <i>Min ${deg(b.lo)}</i>` : ''}</span>`);
    if (list.children[i] !== r) list.insertBefore(r, list.children[i] ?? null);
  });
  for (const [k, r] of rows) if (!want.some(p => key(p) === k)) { r.remove(); rows.delete(k) }
  let g = $('gps'); if (!me && !g) { g = document.createElement('div'); g.id = 'gps'; g.className = 'pl'; g.innerHTML = `<div class="front"><button class="go gps dull">${svg(ARROW, 18)}Pridať moju polohu</button></div>`; list.append(g) } else if (me) g?.remove();
}
async function openList() {
  editing = false; $('lmsg').textContent = ''; $('lscroll').scrollTop = 0; for (const r of rows.values()) r.scrollLeft = 0; cards(); view('list'); Warn.list();
  try { await freshen(cards) } catch (e) { $('lmsg').textContent = why(e) }
}
async function freshen(done) {
  const my = ++sumRun, need = all().filter(p => Date.now() - Math.max(sums[id(p)]?.at ?? 0, cache[id(p)]?.at ?? 0) > 6e5);
  if (!need.length) return;
  const r = [].concat(await get(API + `latitude=${need.map(p => p.lat)}&longitude=${need.map(p => p.lon)}&forecast_days=2&models=${KEYS}&hourly=temperature_2m,weather_code,precipitation,snowfall,is_day,wind_speed_10m,wind_direction_10m&daily=temperature_2m_max,temperature_2m_min`));
  need.forEach((p, i) => { if (r[i]) sums[id(p)] = {at: Date.now(), multi: r[i]} });
  const keep = new Set(all().map(id)); sums = Object.fromEntries(Object.entries(sums).filter(([k]) => keep.has(k))); store('sums', sums);
  if (my === sumRun) done();
}
// Back to the forecast; from is the part of the list that it grows from, the card of the place when it is left out
function closeList(from) { calmSearch(); view('', from) }
$('openlist').onclick = openList;
$('edit').onclick = () => { editing = !editing; for (const r of rows.values()) r.scrollTo({left: 0, behavior: 'smooth'}); cards() };
$('lscroll').addEventListener('scroll', () => $('list').classList.toggle('down', $('lscroll').scrollTop > 34), {passive: true});
// The same page stays on screen although the places have changed
const keep = was => { save(); build(); jump(Math.max(0, pages.findIndex(g => g.key === was))); load(); cards() };
$('cards').onclick = e => {
  const b = e.target.closest('button'), r = b?.closest('.pl'), i = +(r?.dataset.i ?? 0);
  if ($('list').classList.contains('find')) return calmSearch(); if (!b) return;
  if (r.id === 'gps') return locate(true);
  if (b.className === 'minus') return r.scrollTo({left: r.scrollLeft > 20 ? 0 : 200, behavior: 'smooth'});
  if (b.className === 'del') {
    const was = cur.key, off = () => { if (me && !i) { me = null; store('nome', true) } else places.splice(i - (me ? 1 : 0), 1); if (!all().length) places = [BA]; keep(was) };
    if (calm.matches) return off();
    return void r.animate([{height: r.offsetHeight + 'px', opacity: 1}, {height: 0, opacity: 0, marginBottom: 0}], {duration: 260, easing: 'ease-out', fill: 'forwards'}).finished.then(off, off);
  }
  if (r.scrollLeft > 20) return r.scrollTo({left: 0, behavior: 'smooth'});
  if (b.dataset.go != null && !editing) { jump(i); cur.scroll.scrollTop = 0; closeList(); load() }
};
// Moving a place by its handle: the row goes with the finger and the others make room
$('cards').addEventListener('pointerdown', e => {
  const g = e.target.closest('.grip'); if (!g || lifted || !editing) return; e.preventDefault();
  const list = $('cards'), row = g.closest('.pl'), set = [...list.querySelectorAll('.pl:not(#gps)')].slice(me ? 1 : 0), from = set.indexOf(row), high = set[1].offsetTop - set[0].offsetTop, y = e.clientY, y0 = $('lscroll').scrollTop; let to = from;
  lifted = true; g.setPointerCapture(e.pointerId); row.classList.add('lifted'); list.classList.add('moving-rows');
  g.onpointermove = e => {
    const d = clamp(e.clientY - y + $('lscroll').scrollTop - y0, -from * high - 12, (set.length - 1 - from) * high + 12); to = clamp(from + Math.round(d / high), 0, set.length - 1); row.style.transform = `translateY(${d}px) scale(1.02)`;
    set.forEach((r, i) => { if (r !== row) r.style.transform = i > from && i <= to ? `translateY(${-high}px)` : i < from && i >= to ? `translateY(${high}px)` : '' });
  };
  g.onpointerup = g.onpointercancel = () => {
    g.onpointermove = g.onpointerup = g.onpointercancel = null; row.style.transition = 'transform .22s var(--ease)'; row.style.transform = `translateY(${(to - from) * high}px)`;
    setTimeout(() => { list.classList.remove('moving-rows'); row.classList.remove('lifted'); for (const r of set) r.style.transform = r.style.transition = ''; lifted = false; if (to !== from) { places.splice(to, 0, places.splice(from, 1)[0]); keep(cur.key) } }, calm.matches ? 0 : 230);
  };
});
$('cards').addEventListener('keydown', e => {
  const g = e.target.closest('.grip'), d = {ArrowUp: -1, ArrowDown: 1}[e.key]; if (!g || !d) return; e.preventDefault();
  const n = g.closest('.pl').dataset.i - (me ? 1 : 0), to = n + d; if (to < 0 || to >= places.length) return;
  places.splice(to, 0, places.splice(n, 1)[0]); keep(cur.key); g.focus();
});
// Searching: the field goes up, the places wait behind it
let found = [], timer, asked = 0;
const plain = x => x.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
function calmSearch() { clearTimeout(timer); asked++; $('q').value = ''; $('q').blur(); $('results').innerHTML = ''; $('list').classList.remove('find') }
$('q').onfocus = () => { $('list').classList.add('find'); $('lscroll').scrollTop = 0 };
$('q').onblur = () => { if (!$('q').value) $('list').classList.remove('find') };
$('cancel').onclick = calmSearch;
async function search() {
  const q = $('q').value.trim(), my = ++asked;
  if (q.length < 2) return $('results').innerHTML = '';
  try {
    const r = await get(`https://geocoding-api.open-meteo.com/v1/search?count=10&language=sk&name=${encodeURIComponent(q)}`);
    if (my !== asked) return;
    // The exact name first, then the larger places
    const same = x => plain(x.name) === plain(q), region = x => x.admin1 && /^(SK|CZ)$/.test(x.country_code) && /ý$/.test(x.admin1) ? x.admin1 + ' kraj' : x.admin1;
    found = (r.results ?? []).sort((a, b) => same(b) - same(a) || (b.population ?? 0) - (a.population ?? 0)).slice(0, 6);
    // The typed letters are bright, the rest of the name is not
    const l = q.length, bright = n => plain(n).startsWith(plain(q)) ? `<u>${esc(n.slice(0, l))}</u>${esc(n.slice(l))}` : `<u>${esc(n)}</u>`;
    $('results').innerHTML = found.map((x, i) => `<button data-i="${i}"><b>${bright(x.name)}</b><small>${esc([region(x), x.country].filter(Boolean).join(', '))}</small></button>`).join('') || '<p>Nič sa nenašlo.</p>';
  } catch { if (my === asked) $('results').innerHTML = '<p>Hľadanie nefunguje, skús to znova.</p>' }
  $('lscroll').scrollTop = 0;
}
$('q').oninput = () => { asked++; clearTimeout(timer); timer = setTimeout(search, 300) };
// The keyboard of the phone may push the field out of sight, so bring it back once the keyboard has come
window.visualViewport?.addEventListener('resize', () => { if (document.activeElement === $('q')) for (const t of [0, 300]) setTimeout(() => scrollTo(0, 0), t) });
$('search').onsubmit = e => { e.preventDefault(); clearTimeout(timer); $('q').blur(); search() };
$('results').onclick = e => {
  const b = e.target.closest('button'), x = found[b?.dataset.i]; if (!x) return;
  const p = {name: x.name, lat: x.latitude, lon: x.longitude}, r = b.getBoundingClientRect();
  places = places.filter(o => !o.def);
  if (!places.some(o => id(o) === id(p))) places.push(p);
  save(); build(); jump(pages.findIndex(g => g.key === id(p))); cur.scroll.scrollTop = 0; closeList(r); load();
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
    while (moving) await pause(100);
    const first = !me, was = cur.key, busy = !!root.dataset.view, stay = !asking && (at > 0 || (first && busy));
    // A short way off the last weather is still nearly right, so it stays on screen until the new one comes
    if (me && id(me) !== id(n)) { const c = cache[id(me)]; if (c && km(me, n) < 5) cache[id(n)] ??= {...c, moved: true}; if (!places.some(p => id(p) === id(me))) delete cache[id(me)] }
    me = n; store('nome', null); if (first) places = places.filter(p => !p.def); save();
    // The first place on screen gives way to the current location, a place the user moved to does not
    build(); jump(stay ? Math.max(0, pages.findIndex(g => g.key === was)) : 0);
    if (first && !stay) cur.scroll.scrollTop = 0;
    if (asking) { cards(); closeList() }
    if (!stay) load(); else near();
    if (root.dataset.view === 'list') cards();
  }, e => { if (!asking && !me && e.code === 1) store('nome', true); if (asking) $('lmsg').textContent = 'Poloha nie je dostupná. Povoľ ju v nastaveniach alebo vyhľadaj obec.' }, {timeout: 10000, maximumAge: 300000});
}

$('openmap').innerHTML = svg(line('M3 6.500l6-2.500 6 2.500 6-2.500v13.500l-6 2.500-6-2.500-6 2.500zM9 4v13.500M15 6.500V20'), 23);
$('openlist').innerHTML = svg(line('M9 6h11M9 12h11M9 18h11M4.500 6v.01M4.500 12v.01M4.500 18v.01'), 23);
$('dclose').innerHTML = $('closemap').innerHTML = svg(line('M6 6l12 12M18 6L6 18', 'currentColor', 2.2), 22);
$('field').insertAdjacentHTML('afterbegin', svg(line('M10.500 4a6.500 6.500 0 1 1 0 13 6.500 6.500 0 0 1 0-13M15.500 15.500L20 20', 'currentColor', 2), 20));
document.addEventListener('touchstart', () => {}, {passive: true}); // lets iOS show a pressed button
// An app does not zoom as a whole and has no menu under a held finger; the map zooms by itself
document.addEventListener('gesturestart', e => { if (!e.target.closest('#radar')) e.preventDefault() }, {passive: false});
document.addEventListener('contextmenu', e => { if (!e.target.closest('a,input')) e.preventDefault() });
document.addEventListener('dragstart', e => e.preventDefault());
// Frames around the chosen thing only while someone moves with the keyboard
addEventListener('keydown', e => { if (e.key === 'Tab') root.dataset.keys = 1 }); addEventListener('pointerdown', () => { delete root.dataset.keys }, true);

for (const k of ['data', 'place']) try { delete localStorage['pocasie-' + k] } catch {}
// Back in the app or back on the internet: new weather when the old one is out of date, else at least the present minute
const wake = () => {
  if (document.hidden) return; if (me) locate();
  load(); if (root.dataset.view === 'list') { cards(); Warn.list(); freshen(cards).catch(() => {}) }
};
document.addEventListener('visibilitychange', wake); addEventListener('online', wake);
// An open app keeps up too: with every minute of the clock the numbers for now, after 10 minutes new weather. After a failure it waits 5 minutes.
const minute = () => setTimeout(beat, 6e4 - Date.now() % 6e4 + 50);
function beat() {
  minute(); if (document.hidden || moving || root.dataset.view === 'map') return;
  if (root.dataset.view) return cards();
  const d = cache[id(cur.p)];
  if (!fresh(d) && Date.now() - tried > 3e5) load(); else { if (d && draw(cur, d)) head(cur); Warn.draw(cur); near() }
}
minute();
// Updates: the app only offers them, it never reloads by itself
let offered = 0, later = 0, asking = null, toastTimer;
function toast(t) { $('toast').hidden = true; $('toast').textContent = t; void $('toast').offsetWidth; $('toast').hidden = false; clearTimeout(toastTimer); toastTimer = setTimeout(() => $('toast').hidden = true, 5000) }
const online = async () => +(await (await fetch('app.js?check' + Date.now(), {cache: 'no-store', signal: AbortSignal.timeout(10000)})).text()).match(/VERSION = (\d+)/)[1];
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
async function version() {
  later = 0; toast('Kontrolujem aktualizáciu…');
  try { const v = await check(); if (v > VERSION) $('toast').hidden = true; else toast(`Máš najnovšiu verziu ${VERSION}.`) } catch { toast('Aktualizáciu sa nepodarilo skontrolovať. Skús to neskôr.') }
}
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
  store('back', {t: Date.now(), from: VERSION, key: cur.key, y: cur.scroll.scrollTop, tab, sheet: Detail.state, view: root.dataset.view ?? '', q: $('q').value});
  location.reload();
};

// After an update come back to the same place; user data stays in localStorage untouched
const back = store('back'); try { delete localStorage['pocasie-back'] } catch {}
const returning = back && Date.now() - back.t < 12e4;
if (returning) tab = back.tab ?? tab;
// Version 24 wrote the place as id and me
build(); jump(returning ? Math.max(0, pages.findIndex(g => g.key === (back.key ?? (back.me ? 'me' : back.id)))) : 0); measure();
load(); if (me || !store('nome')) locate();
addEventListener('load', () => {
  measure(); box.scrollLeft = at * box.clientWidth; head(cur);
  if (returning) {
    cur.scroll.scrollTop = back.y;
    if (back.view === 'map') Radar.open();
    if (back.view === 'list') { openList(); if (back.q) { $('list').classList.add('find'); $('q').value = back.q; search() } }
    if (back.sheet?.page) Detail.page(back.sheet.page); else if (back.sheet) Detail.open(back.sheet.date, back.sheet.metric);
    if (back.from < VERSION) toast(`Aplikácia sa aktualizovala na verziu ${VERSION}`);
  }
  quiet();
});
// iOS shows this picture while the app opens from its icon, instead of a second of black. Safari takes it over when the icon is added.
if (navigator.standalone === false) {
  const c = document.createElement('canvas'), x = c.getContext('2d'); c.width = screen.width * devicePixelRatio; c.height = screen.height * devicePixelRatio;
  const f = x.createLinearGradient(0, 0, 0, c.height); f.addColorStop(0, '#232f3c'); f.addColorStop(.6, '#384858'); f.addColorStop(1, '#4d5d6c'); x.fillStyle = f; x.fillRect(0, 0, 1, c.height);
  x.imageSmoothingEnabled = false; x.drawImage(c, 0, 0, 1, c.height, 0, 0, c.width, c.height);
  document.head.append(Object.assign(document.createElement('link'), {rel: 'apple-touch-startup-image', media: 'screen and (orientation: portrait)', href: c.toDataURL()}));
}
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
