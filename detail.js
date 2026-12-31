// The window from below. It shows one day in detail (days on top, a chart of the hours, and a menu of what to show),
// or a text: the warnings of the place or the sources. A finger on the chart reads the value of that hour.
const Detail = (() => {
  const box = document.getElementById('sheet'), panel = document.getElementById('panel'), shade = document.getElementById('shade'), area = document.getElementById('dscroll'), W = 320, TOP = 28, PH = 196, BOT = 24;
  let date, metric = 'cond', feel = false, live = null, text = null;
  const M = {
    cond: ['Podmienky', () => cloud(0), 'Skutočná a pocitová teplota'], uv: ['UV index', () => line('M12 8a4 4 0 1 1 0 8 4 4 0 0 1 0-8M12 2.500v2M12 19.500v2M2.500 12h2M19.500 12h2M5.300 5.300l1.400 1.400M17.300 17.300l1.400 1.400M5.300 18.700l1.400-1.400M17.300 6.700l1.400-1.400')], wind: ['Vietor', () => WIND], rain: ['Zrážky', () => DROP],
    hum: ['Vlhkosť', () => line('M3 7c3-2.500 5 2 8 0s5 0 5 0M3 12c3-2.500 5 1.500 7 0M3 17c2.500-2 4 1 6 0M17 11c2.200 2.800 3.500 4.200 3.500 6a3.500 3.500 0 0 1-7 0c0-1.800 1.300-3.200 3.500-6z')], vis: ['Viditeľnosť', () => line('M2.500 12C5 7.500 8.300 5.500 12 5.500s7 2 9.500 6.500c-2.500 4.500-5.800 6.500-9.500 6.500S5 16.500 2.500 12zM12 9a3 3 0 1 1 0 6 3 3 0 0 1 0-6')], press: ['Tlak', () => line('M5.500 18.500a9 9 0 1 1 13 0M12 13l3.500-4.500')]
  };
  const ABOUT = {
    cond: ['O pocitovej teplote', 'Pocitová teplota hovorí, ako teplo alebo zima ti naozaj bude. V chlade ju znižuje vietor, v horúčave ju zvyšuje vlhkosť. Medzi 15 a 27 stupňami je rovnaká ako skutočná.'],
    uv: ['O UV indexe', 'Ukazuje silu ultrafialového žiarenia zo slnka. Od hodnoty 3 sa oplatí chrániť: tieň, oblečenie, opaľovací krém a okuliare. Na snehu a vo výškach je žiarenie silnejšie.'],
    wind: ['O vetre a nárazoch', 'Rýchlosť je priemer za krátky čas. Náraz je krátke zosilnenie vetra, trvá zvyčajne menej než 20 sekúnd. Šípky ukazujú, kam vietor fúka.'],
    rain: ['O zrážkach', 'Dážď je v milimetroch: 1 mm je liter vody na meter štvorcový. Sneh je v centimetroch čerstvo napadnutého snehu. Šanca je stredná hodnota modelov, ktoré ju udávajú.'],
    hum: ['O vlhkosti', 'Relatívna vlhkosť je množstvo vody vo vzduchu oproti najväčšiemu, aké vzduch udrží. Teplejší vzduch udrží viac. Keď teplota klesne na rosný bod, tvorí sa rosa alebo hmla.'],
    vis: ['O viditeľnosti', 'Hovorí, ako ďaleko jasne uvidíš predmety, napríklad kopce. Nezáleží na tom, či je deň alebo noc. Od 10 km je dobrá.'],
    press: ['O tlaku', 'Rýchle zmeny tlaku ohlasujú zmenu počasia. Pokles môže znamenať, že príde dážď alebo sneh, vzostup zlepšenie. Hodnota je prepočítaná na hladinu mora.']
  };
  const WHEN = ['V nedeľu', 'V pondelok', 'V utorok', 'V stredu', 'Vo štvrtok', 'V piatok', 'V sobotu'];
  const uvName = v => v < 3 ? 'Nízky' : v < 6 ? 'Stredný' : v < 8 ? 'Vysoký' : v < 11 ? 'Veľmi vysoký' : 'Extrémny', far = v => v < 1 ? 'hmla' : v < 5 ? 'zhoršená' : v < 20 ? 'dobrá' : 'výborná';
  const UV = [[0, '#4fd67a'], [3, '#e6e04f'], [6, '#ff9d3c'], [8, '#ff4d5e'], [11, '#c56bff']];
  const nn = a => a.filter(x => x != null), lowest = a => Math.min(...nn(a)), highest = a => Math.max(...nn(a));
  // "7° až 9°", or only one of them when both look the same
  const range = (a, f) => [...new Set([f(lowest(a)), f(highest(a))])].join('\u00a0až\u00a0');
  // A line through all points that never swings above or below them
  function curve(p) {
    const k = p.slice(1).map((q, i) => (q[1] - p[i][1]) / (q[0] - p[i][0])), s = p.map((_, i) => { const a = k[i - 1], b = k[i]; return a == null ? b ?? 0 : b == null ? a : a * b <= 0 ? 0 : 2 * a * b / (a + b) });
    return p.map(([x, y], i) => { if (!i) return `M${x.toFixed(1)} ${y.toFixed(1)}`; const [u, v] = p[i - 1], d = (x - u) / 3; return `C${(u + d).toFixed(1)} ${(v + s[i - 1] * d).toFixed(1)} ${(x - d).toFixed(1)} ${(y - s[i] * d).toFixed(1)} ${x.toFixed(1)} ${y.toFixed(1)}` }).join('');
  }
  const X = n => n / 24 * W;
  // Round steps, so that the numbers beside the chart are easy to read
  function steps(lo, hi, least = 1, zero) {
    const s = [.2, .5, 1, 2, 3, 5, 10, 20, 50].find(s => s >= least && (hi - lo) / s <= 6) ?? 100, a = Math.floor(lo / s) * s, z = Math.max(a + 4 * s, Math.ceil(hi / s) * s);
    return [...Array(Math.round((z - (zero ?? a)) / s) + 1)].map((_, n) => +((zero ?? a) + n * s).toFixed(1));
  }
  // o: ys and maybe behind (24 or 25 hourly values), ticks, unit of the ticks, paint (colours from bottom to top), top (row above), bars, marks
  function chart(o, key) {
    const [a, z] = [o.ticks[0], o.ticks.at(-1)], y = v => TOP + PH - clamp((v - a) / (z - a || 1), 0, 1) * PH, pts = l => l.map((v, n) => v == null ? null : [X(n), y(v)]).filter(Boolean), p = pts(o.ys), g = 'g' + key;
    if (!nn(o.ys).length) return '<p class="none">Pre tento deň údaj zatiaľ nemám.</p>';
    const stops = o.paint.map(([v, c]) => `<stop offset="${clamp((v - a) / (z - a || 1), 0, 1)}" stop-color="${c}"/>`).join('');
    const d = o.bars || p.length < 2 ? '' : curve(p), end = o.bars ? null : p.at(-1), own = o.ys.slice(0, 24), mark = (v, l, dy) => { const x = X(own.indexOf(v)); return `<circle cx="${x}" cy="${y(v)}" r="3.500" fill="#fff" stroke="#1c1c1e" stroke-width="2"/><text x="${clamp(x, 12, W - 12)}" y="${y(v) + dy}" text-anchor="middle" class="mk">${l}</text>` };
    return `<svg class="chart" data-c="${key}" viewBox="0 0 370 ${TOP + PH + BOT}" role="img" aria-label="${o.label}"><defs><linearGradient id="${g}" gradientUnits="userSpaceOnUse" x1="0" x2="0" y1="${TOP + PH}" y2="${TOP}">${stops}</linearGradient></defs>`
      + o.ticks.map(t => `<path d="M0 ${y(t)}H${W}" class="gr"/><text x="${W + 7}" y="${y(t) + 4}">${num(t, 1).replace('-', '−')}${o.unit ?? ''}</text>`).join('')
      + [6, 12, 18].map(n => `<path d="M${X(n)} ${TOP}V${TOP + PH + BOT}" class="gr da"/>`).join('') + [0, 6, 12, 18].map(n => `<text x="${X(n) + 5}" y="${TOP + PH + 17}">${n}</text>`).join('')
      + (o.top ?? []).map((s, n) => s == null ? '' : `<g transform="translate(${X(n * 2 + 1)} 11)">${s}</g>`).join('')
      + (o.bars ? o.ys.slice(0, 24).map((v, n) => v >= .05 ? `<rect x="${X(n) + 2}" y="${Math.min(y(v), TOP + PH - 3)}" width="${W / 24 - 4}" height="${Math.max(3, TOP + PH - y(v))}" rx="2" fill="${o.bars[n]}"/>` : '').join('')
        : (o.behind ? `<path d="${curve(pts(o.behind))}" fill="none" stroke="#fff5" stroke-width="3" stroke-linecap="round"/>` : '') + `<path d="${d}V${TOP + PH}H${p[0][0]}z" fill="url(#${g})" opacity="${o.fill ?? .3}"/><path d="${d}" fill="none" stroke="url(#${g})" stroke-width="3.500" stroke-linecap="round"/>` + (o.marks ? mark(highest(own), 'Max', -9) + mark(lowest(own), 'Min', 17) : ''))
      + (o.now == null ? '' : `<path d="M${X(o.now)} ${TOP}V${TOP + PH}" stroke="#fff8" stroke-width="1.500"/>`) + `<g class="pt" visibility="hidden"><path d="M0 ${TOP}V${TOP + PH}" stroke="#fff" stroke-width="1.500"/><circle r="5" fill="#fff"/></g></svg>`;
  }
  const flat = c => [[-1e4, c], [1e4, c]], small = (s, n = 17) => `<g transform="translate(${-n / 2} ${-n / 2}) scale(${n / 24})">${s}</g>`, word = (s, c = 'mid') => `<text class="up" text-anchor="middle" y="4">${s}</text>`;
  const card = (h, t) => `<h3>${h}</h3><div class="info">${t}</div>`;
  function draw() {
    if (!box.open || out) return;
    if (text) return put(document.getElementById('dtitle'), text[0]()), put(document.getElementById('dbody'), text[1]());
    const shown = cur?.shown; if (!shown) return;
    const {d: {multi: {hourly: H, daily: D}, best: {hourly: BH, daily: BD}, more}, b} = shown, t = b.t, j = D.time.indexOf(date);
    if (j < t || med(D, 'temperature_2m_max', j) == null) return close();
    const E = more?.hourly ?? {}, base = j * 24, hours = f => [...Array(25)].map((_, n) => base + n < H.time.length ? f(base + n) : null), get = k => hours(i => med(H, k, i)), own = k => hours(i => E[k]?.[i] ?? null);
    const weekday = new Date(date + 'T12:00Z').getUTCDay(), day = j === t ? 'Dnes' : j === t + 1 ? 'Zajtra' : WHEN[weekday], now = j === t ? b.i - base + b.f : null, day24 = a => a.slice(0, 24), at = n => n + ':00';
    const temp = get('temperature_2m'), wind = get('wind_speed_10m'), hum = get('relative_humidity_2m'), feelT = temp.map((x, n) => feels(x, wind[n], hum[n])), hi = med(D, 'temperature_2m_max', j), lo = med(D, 'temperature_2m_min', j);
    const odd = hours(i => odds(H, BH, i)), f = fall(D, j, '_sum'), wet = amount(f), peak = nn(day24(odd)).length ? highest(day24(odd)) : null, falls = hours(i => fall(H, i));
    let hero, under, main, rest = '', sumUp, say; live = {};
    const show = (key, o) => { live[key] = o; return chart({now, ...o}, key) };
    const chanceOf = () => `<h3 class="wide">Šanca zrážok</h3><p class="dsub">${j === t ? 'Najviac za celý dnešok' : `${day} najviac`}: ${peak == null ? '–' : peak + ' %'}</p>` + show('odd', {label: 'Šanca zrážok po hodinách', ys: odd, ticks: [0, 20, 40, 60, 80, 100], unit: ' %', paint: flat('#6fd0ff'), say: n => odd[n] == null ? '–' : `Šanca ${odd[n]} %`}) + `<h3>Zrážky spolu</h3><div class="info row"><span><i class="${wet[1] === 'Sneh' ? 'sn' : ''}"></i>${wet[1] || 'Zrážky'}</span><b>${wet[0]}</b></div>`;
    if (metric === 'cond') {
      const ys = feel ? feelT : temp, all = nn([...temp, ...feelT]), code = n => sight(middle(vals(H, 'weather_code', base + n)), odd[n], falls[n]?.snow), noon = sight(middle(vals(D, 'weather_code', j)), peak, f.snow);
      const ticks = steps(lowest(all) - 1, highest(all) + 2, 1), F = day24(feelT), diff = sum(nn(F)) / (nn(F).length || 1) - sum(nn(day24(temp))) / (nn(day24(temp)).length || 1);
      hero = (feel ? `${deg(highest(F))} <span>${deg(lowest(F))}</span>` : `${deg(hi)} <span>${deg(lo)}</span>`) + icon(noon, 1, 34); under = feel ? 'Pocitovo, najviac a najmenej' : 'Najviac a najmenej';
      main = show('main', {label: feel ? 'Pocitová teplota po hodinách' : 'Teplota po hodinách', ys, behind: feel ? temp : null, ticks, unit: '°', paint: ticks.map(v => [v, tint(v)]), marks: true, fill: feel ? 0 : .35, top: [...Array(12)].map((_, n) => H.time[base + n * 2] && med(H, 'temperature_2m', base + n * 2 + 1) != null ? small(icon(code(n * 2 + 1), BH.is_day[base + n * 2 + 1], 24), 18) : null), say: n => ys[n] == null ? '–' : `${deg(ys[n])}` })
        + `<div class="seg slide" style="--i:${+feel}" role="group" aria-label="Teplota"><button data-feel="0" aria-pressed="${!feel}">Skutočná</button><button data-feel="1" aria-pressed="${feel}">Pocitová</button></div>`;
      const highs = most(vals(D, 'temperature_2m_max', j)), lows = most(vals(D, 'temperature_2m_min', j)), [cls, same] = agree(vals(D, 'temperature_2m_max', j), vals(D, 'temperature_2m_min', j));
      rest = chanceOf() + card('Zhoda modelov', `<p><span class="dot ${cls}"></span>${same}${highs.length > 2 ? `. Najvyššia teplota ${range(highs, deg)}, najnižšia ${range(lows, deg)}` : ''}.</p><p class="dsub">Bodka pri dni je zelená, keď sa modely zhodujú, žltá, keď sa líšia o 3 až 6 stupňov, a červená, keď o viac.</p>`);
      sumUp = `${day} bude najviac ${deg(hi)} a najmenej ${deg(lo)}. Pocitovo ${range(F, deg)}. ${diff < -1 ? 'Vietor to robí chladnejším. ' : diff > 1 ? 'Vlhkosť to robí teplejším. ' : ''}${wet[1] === 'Sneh' || wet[1] === 'Dážď' ? `Spadne asi ${wet[0]} ${wet[1] === 'Sneh' ? 'snehu' : 'dažďa'}.` : 'Zrážky sa takmer nečakajú.'}`;
    } else if (metric === 'uv') {
      const ys = own('uv_index'), v = BD.uv_index_max[j] ?? (nn(ys).length ? highest(ys) : null), safe = day24(ys).map((x, n) => x >= 3 ? n : -1).filter(n => n >= 0);
      hero = `${num(v)} <small>${v == null ? '' : uvName(Math.round(v))}</small>`; under = 'Najvyššia hodnota dňa';
      main = show('main', {label: 'UV index po hodinách', ys, ticks: [0, 2, 4, 6, 8, 10, 12], paint: UV, top: [...Array(12)].map((_, n) => ys[n * 2 + 1] == null ? null : word(num(ys[n * 2 + 1]))), say: n => ys[n] == null ? '–' : `${num(ys[n])} <small>${uvName(Math.round(ys[n]))}</small>`});
      sumUp = v == null ? 'Údaj pre tento deň nemám.' : safe.length ? `${day} sa oplatí chrániť pred slnkom od ${at(safe[0])} do ${at(safe.at(-1) + 1)}.` : `${day} je UV index celý deň nízky.`;
    } else if (metric === 'wind') {
      const gust = get('wind_gusts_10m'), dir = own('wind_direction_10m'), g = nn(day24(gust)), side = `${range(day24(wind), num)} km/h`;
      hero = `${range(day24(wind), num)} <small>km/h</small>`; under = g.length ? `Nárazy do ${num(highest(g))} km/h` : '';
      main = show('main', {label: 'Vietor a nárazy po hodinách', ys: wind, behind: g.length ? gust : null, ticks: steps(0, highest([...wind, ...gust, 10]), 2, 0), paint: flat('#3ed6c6'), top: [...Array(12)].map((_, n) => dir[n * 2 + 1] == null ? null : `<g transform="rotate(${dir[n * 2 + 1] + 180})">${small(line('M12 20V5M7 10l5-5 5 5', '#fff', 2.4), 15)}</g>`), say: n => wind[n] == null ? '–' : `${num(wind[n])} <small>km/h, nárazy ${num(gust[n])}</small>`});
      sumUp = `${day} bude vietor ${side}${g.length ? `, nárazy do ${num(highest(g))} km/h` : ''}.`;
    } else if (metric === 'rain') {
      const mm = falls.map(x => x?.mm ?? null), top = highest([...day24(mm), 0]);
      hero = wet[0].replace(/\u00a0(.*)/, ' <small>$1</small>'); under = 'Spolu za deň';
      main = show('main', {label: 'Zrážky po hodinách v milimetroch vody', ys: mm, bars: falls.map(x => x?.snow ? '#fff' : '#6fd0ff'), ticks: steps(0, Math.max(1, top), .2, 0), unit: ' mm', paint: [], say: n => falls[Math.min(n, 23)].mm == null ? '–' : amount(falls[Math.min(n, 23)])[0].replace(/\u00a0(.*)/, ' <small>$1 za hodinu</small>')});
      rest = chanceOf(); sumUp = wet[1] === 'Sneh' || wet[1] === 'Dážď' ? `${day} spadne asi ${wet[0]} ${wet[1] === 'Sneh' ? 'snehu' : 'dažďa'}. ${falls.slice(0, 24).some(x => x.snow && x.mm >= .1) ? 'Biele stĺpce sú sneh, prepočítaný na vodu.' : ''}` : `${day} sa zrážky takmer nečakajú.`;
    } else if (metric === 'hum') {
      const a = nn(day24(hum)), mean = a.length ? sum(a) / a.length : null, dew = day24(temp).map((x, n) => x == null || hum[n] == null ? null : dewpoint(x, hum[n]));
      hero = `${num(mean)} <small>%</small>`; under = 'Priemer';
      main = show('main', {label: 'Vlhkosť po hodinách', ys: hum, ticks: [0, 20, 40, 60, 80, 100], unit: ' %', paint: [[0, '#3aa655'], [50, '#2f8fd8'], [100, '#8f7bff']], fill: .5, top: [...Array(12)].map((_, n) => n % 3 !== 1 || hum[n * 2 + 1] == null ? null : word(num(hum[n * 2 + 1]) + ' %')), say: n => num(hum[n]) + ' <small>%</small>'});
      sumUp = `${day} bude priemerná vlhkosť ${num(mean)} %.${nn(dew).length ? ` Rosný bod ${range(dew, deg)}.` : ''}`;
    } else if (metric === 'vis') {
      const v = get('visibility').map(x => x == null ? null : x / 1000), a = nn(day24(v)), say = x => num(x, x < 10 ? 1 : 0);
      hero = a.length ? `${range(a, say)} <small>km</small>` : '–'; under = a.length ? far(lowest(a))[0].toUpperCase() + far(lowest(a)).slice(1) + (far(lowest(a)) === far(highest(a)) ? '' : ' až ' + far(highest(a))) : '';
      main = show('main', {label: 'Viditeľnosť po hodinách', ys: v, ticks: a.length ? steps(0, highest(a), 1, 0) : [0, 1], unit: ' km', paint: flat('#ffffff'), top: [...Array(12)].map((_, n) => v[n * 2 + 1] == null ? null : word(num(v[n * 2 + 1]))), say: n => v[n] == null ? '–' : say(v[n]) + ' <small>km</small>'});
      sumUp = a.length && say(lowest(a)) === say(highest(a)) ? `${day} bude viditeľnosť okolo ${say(a[0])} km.` : a.length ? `${day} bude najhoršia viditeľnosť ${say(lowest(a))} km a najlepšia ${say(highest(a))} km.` : 'Údaj pre tento deň nemám.';
    } else {
      const p = hours(i => BH.pressure_msl?.[i] ?? null), a = nn(day24(p)), mean = a.length ? sum(a) / a.length : null, way = n => { const x = p[n * 2], y = p[n * 2 + 2]; return x == null || y == null ? null : y - x > .5 ? 'M12 20V5M7 10l5-5 5 5' : y - x < -.5 ? 'M12 4v15M7 14l5 5 5-5' : 'M6 9.500h12M6 14.500h12' };
      hero = `${num(mean)} <small>hPa</small>`; under = 'Priemer';
      main = show('main', {label: 'Tlak po hodinách', ys: p, ticks: a.length ? steps(lowest(a) - 3, highest(a) + 3, 2) : [0, 1], paint: flat('#d65bff'), top: [...Array(12)].map((_, n) => way(n) && small(line(way(n), '#fff', 2.4), 14)), say: n => p[n] == null ? '–' : num(p[n]) + ' <small>hPa</small>'});
      sumUp = a.length ? `${day} bude priemerný tlak ${num(mean)} hPa a najnižší ${num(lowest(a))} hPa.` : 'Údaj pre tento deň nemám.';
    }
    const left = document.getElementById('strip')?.scrollLeft, ok = D.time.map((_, k) => k).filter(k => k >= t && med(D, 'temperature_2m_max', k) != null && med(D, 'temperature_2m_min', k) != null);
    put(document.getElementById('dtitle'), svg(M[metric][1](), 22) + M[metric][0]);
    put(document.getElementById('dbody'), `<div id="strip">${ok.map(k => `<button data-date="${D.time[k]}" aria-pressed="${k === j}" ${k === t ? 'class="now"' : ''} aria-label="${dayName(D.time[k], {weekday: 'long', day: 'numeric', month: 'long'})}"><small>${dayName(D.time[k], {weekday: 'short'})}</small><b>${+D.time[k].slice(8)}</b></button>`).join('')}</div>
      <p id="dlong">${dayName(date, {weekday: 'long', day: 'numeric', month: 'long', year: 'numeric'})}</p>
      <div class="dhead"><div><p id="dval">${hero}</p><p class="dsub" id="dsub">${under}</p></div><button id="dmenu" aria-haspopup="true" aria-expanded="false" aria-label="Čo zobraziť: ${M[metric][0]}">${svg(M[metric][1](), 22)}${svg(line('M6 9l6 6 6-6', 'currentColor', 2.4), 16)}</button></div>
      ${main}${rest}${card('Zhrnutie dňa', sumUp)}${card(...ABOUT[metric])}`);
    const s = document.getElementById('strip'), on = s.querySelector('[aria-pressed=true]');
    if (left != null) s.scrollLeft = left; if (on.offsetLeft < s.scrollLeft || on.offsetLeft + on.offsetWidth > s.scrollLeft + s.clientWidth) s.scrollLeft = on.offsetLeft - s.clientWidth / 2 + on.offsetWidth / 2;
  }
  function menu(open) {
    const m = document.getElementById('dlist'), b = document.getElementById('dmenu'); m.hidden = !open; b?.setAttribute('aria-expanded', !!open); if (!open) return;
    put(m, Object.entries(M).map(([k, [n, i, s]]) => `<button data-metric="${k}" aria-pressed="${k === metric}"><i>${k === metric ? svg(line('M5 12.500l4.500 4.500L19 7.500', 'currentColor', 2.4), 16) : ''}</i>${svg(i(), 22)}<span>${n}${s ? `<small>${s}</small>` : ''}</span></button>`).join(''));
    const r = b.getBoundingClientRect(), q = panel.getBoundingClientRect(); m.style.top = Math.max(60, Math.min(r.top - q.top, q.height - m.offsetHeight - 12)) + 'px'; m.querySelector('[aria-pressed=true]').focus({preventScroll: true});
  }
  // The window comes from below and leaves the same way, also from where the finger let it go
  // The list of places on the map first takes only the lower half; the finger pulls it up
  let out = null, low = false; const HALF = .46, rest = () => low ? HALF * 100 + '%' : '0', base = () => low ? panel.offsetHeight * HALF : 0, settle = () => { panel.style.transform = low ? `translateY(${rest()})` : ''; shade.style.opacity = '' };
  const calm = matchMedia('(prefers-reduced-motion:reduce)'), glide = (e, a, b, ms) => e.animate([a, b], {duration: calm.matches ? 1 : ms, easing: 'cubic-bezier(.32,.72,0,1)', fill: 'forwards'}), down = y => ({transform: `translateY(${y})`});
  function rise() {
    if (out) { out.forEach(a => a.cancel()); out = null } else if (box.open) return;
    low = !!text?.[2]; settle();
    // The window itself takes the focus. iOS scrolls to a focused button, and while the panel is still below the screen that threw it too high
    if (!box.open) { box.showModal(); box.focus({preventScroll: true}); root.dataset.sheet = 1; bar() }
    for (const a of [glide(panel, down('100%'), down(rest()), 500), glide(shade, {opacity: 0}, {opacity: 1}, 350)]) a.finished.then(() => a.cancel(), () => {});
  }
  function open(day, what) {
    if (day) date = day; if (M[what]) metric = what; if (!cur?.shown || !date) return;
    text = null; menu(false); rise(); draw(); area.scrollTop = 0;
  }
  // The windows with a text
  const link = (name, url, why = '') => `<a class="lk" href="${url}" target="_blank" rel="noopener"><span>${name}${why ? `<br><span class="dsub">${why}</span>` : ''}</span>${svg(line('M8 16L17 7M9.500 7H17v7.500', 'currentColor', 2), 18)}</a>`;
  const PAGES = {
    vystrahy: [() => 'Výstrahy', () => Warn.full(cur.p)],
    miesta: [() => Radar.list().title, () => Radar.list().body, 'half'],
    zdroje: [() => 'Odkiaľ sú dáta', () => card('Predpoveď', `<p>Každé číslo je stredná hodnota piatich modelov: ${Object.values(MODELS).join(', ')}.</p>${link('Open-Meteo', 'https://open-meteo.com/', 'CC BY 4.0')}`)
      + card('Výstrahy', `<p>Zbiera ich MeteoAlarm od národných ústavov, tu sa môžu ukázať neskôr. Rakúske sú naživo z GeoSphere Austria.</p>${link('SHMÚ', 'https://www.shmu.sk/sk/?page=987', 'Slovensko')}${link('MeteoAlarm', 'https://meteoalarm.org/')}${link('GeoSphere Austria', 'https://warnungen.zamg.at/', 'CC BY 4.0')}`)
      + card('Mapa', `<p>Posledné dve hodiny zrážok sú skutočný radar. Najbližší deň počíta model HARMONIE (DMI), ďalšie dni a juhovýchod mapy model IFS (ECMWF). Kvalita ovzdušia je z CAMS. Všetky cez Open-Meteo.</p>${link('RainViewer', 'https://www.rainviewer.com/', 'radar')}${link('DMI', 'https://www.dmi.dk/', 'CC BY 4.0')}${link('ECMWF', 'https://www.ecmwf.int/', 'CC BY 4.0')}${link('CAMS', 'https://atmosphere.copernicus.eu/', 'Obsahuje upravené informácie služby Copernicus Atmosphere Monitoring Service')}${link('© OpenStreetMap', 'https://www.openstreetmap.org/copyright', 'podrobná mapa')}${link('Natural Earth', 'https://www.naturalearthdata.com/', 'hranice')}${link('GeoNames', 'https://www.geonames.org/', 'mestá, CC BY 4.0')}`)
      + card('Názov polohy', `<p>Názov miesta, kde práve si, hľadá BigDataCloud.</p>${link('BigDataCloud', 'https://www.bigdatacloud.com/')}`)]
  };
  function page(name) { if (!PAGES[name]) return; text = PAGES[name]; text.name = name; menu(false); rise(); draw(); area.scrollTop = 0 }
  function close(from = base()) {
    if (!box.open || out) return; menu(false); done();
    const h = panel.offsetHeight, start = base(), mine = out = [glide(panel, down(from + 'px'), down('100%'), 340), glide(shade, {opacity: 1 - Math.max(0, from - start) / h}, {opacity: 0}, 300)];
    mine[0].finished.then(() => { if (out !== mine) return; box.close(); mine.forEach(a => a.cancel()); out = null; low = false; settle() }, () => {});
  }
  box.addEventListener('close', () => { delete root.dataset.sheet; bar() });
  box.addEventListener('cancel', e => { e.preventDefault(); document.getElementById('dlist').hidden ? close() : menu(false) });
  box.addEventListener('click', e => {
    const b = e.target.closest('button'), list = document.getElementById('dlist');
    if (e.target === shade || e.target === box) return close(); if (!b) return list.hidden || menu(false);
    if (b.id === 'dclose') return close(); if (b.id === 'dmenu') return menu(list.hidden);
    if (b.dataset.metric) { metric = b.dataset.metric; menu(false); draw(); document.getElementById('dmenu').focus({preventScroll: true}); return }
    if (b.dataset.spot) { close(); return Radar.go(+b.dataset.spot) }
    menu(false); if (b.dataset.date) { date = b.dataset.date; draw() } if (b.dataset.feel) { feel = b.dataset.feel === '1'; draw() }
  });
  // Reading the chart with a finger or a mouse
  let kept = null;
  const read = (c, x) => {
    const o = live?.[c.dataset.c], r = c.getBoundingClientRect(), n = clamp(Math.round((x - r.left) / r.width * 370 / W * 24), 0, 24); if (!o || (o.bars ? null : o.ys[n]) === undefined) return;
    const k = o.bars ? Math.min(23, Math.floor(clamp((x - r.left) / r.width * 370 / W * 24, 0, 23))) : n, v = o.ys[k], a = o.ticks[0], z = o.ticks.at(-1), pt = c.querySelector('.pt');
    kept ??= [document.getElementById('dval').innerHTML, document.getElementById('dsub').innerHTML];
    document.getElementById('dval').innerHTML = o.say(k); document.getElementById('dsub').textContent = o.bars ? `Od ${k}:00 do ${k + 1}:00` : `O ${k === 24 ? 'polnoci' : k + ':00'}`;
    pt.setAttribute('visibility', 'visible'); pt.setAttribute('transform', `translate(${X(o.bars ? k + .5 : k)} 0)`); pt.lastChild.setAttribute('cy', v == null ? -99 : TOP + PH - clamp((v - a) / (z - a || 1), 0, 1) * PH);
  };
  const done = () => { if (!kept) return; document.getElementById('dval').innerHTML = kept[0]; document.getElementById('dsub').innerHTML = kept[1]; kept = null; box.querySelectorAll('.pt').forEach(p => p.setAttribute('visibility', 'hidden')) };
  // A mouse reads by passing over the chart
  box.addEventListener('pointermove', e => { if (e.pointerType !== 'mouse') return; const c = e.target.closest('.chart'); c ? read(c, e.clientX) : done() });
  box.addEventListener('pointerleave', e => { if (e.pointerType === 'mouse') done() });
  // One finger does three things here. On the chart it reads, once it rests for a moment or goes sideways. At the top of the window a pull down
  // moves the whole window. Everything else is scrolling. What the finger touched may be drawn again meanwhile, so that very thing is listened to.
  let f = null;
  box.addEventListener('touchstart', e => {
    if (f) up(); const t = e.touches[0], c = e.target.closest('.chart');
    if (e.touches.length > 1 || out || e.target.closest('#dlist')) return;
    f = {el: e.target, c, x: t.clientX, y: t.clientY, way: '', top: area.scrollTop <= 0 && !e.target.closest('#strip'), dy: 0, t: [[Date.now(), 0]], hold: c && setTimeout(() => { if (f && !f.way) { f.way = 'read'; read(c, f.x) } }, 160)};
    f.el.addEventListener('touchmove', go, {passive: false}); for (const x of ['touchend', 'touchcancel']) f.el.addEventListener(x, up);
  }, {passive: true});
  function go(e) {
    const t = e.touches[0], dx = t.clientX - f.x, dy = t.clientY - f.y; if (e.touches.length > 1 && f.way !== 'pull') return;
    if (!f.way) {
      if (Math.hypot(dx, dy) < 3) return void ((low || f.top && dy > 0) && e.cancelable && e.preventDefault());
      f.way = f.c && Math.abs(dx) > Math.abs(dy) ? 'read' : (f.top && dy > Math.abs(dx)) || (low && Math.abs(dy) > Math.abs(dx)) ? 'pull' : 'scroll'; clearTimeout(f.hold); f.y0 = t.clientY;
      if (f.way === 'pull') menu(false);
    }
    if (f.way === 'scroll') return; if (e.cancelable) e.preventDefault();
    if (f.way === 'read') return read(f.c, t.clientX);
    f.dy = Math.max(-base(), t.clientY - f.y0); f.t = [...f.t, [Date.now(), f.dy]].slice(-6);
    panel.style.transform = `translateY(${base() + f.dy}px)`; shade.style.opacity = 1 - Math.max(0, f.dy) / panel.offsetHeight;
  }
  function up(e) {
    const {el, way, dy, t, hold} = f; clearTimeout(hold); f = null; el.removeEventListener('touchmove', go); for (const x of ['touchend', 'touchcancel']) el.removeEventListener(x, up);
    if (way === 'read') { if (e?.cancelable) e.preventDefault(); return done() } if (way !== 'pull') return;
    const [t1, y1] = t[0], [t2, y2] = t.at(-1), speed = (y2 - y1) / Math.max(16, t2 - t1);
    // Where it would glide to with that speed decides
    const y = base() + dy, h = panel.offsetHeight, to = (y + (e?.type === 'touchcancel' ? 0 : speed * 450)) / h;
    if (e?.type !== 'touchcancel' && to > (text?.[2] ? .72 : .4) && (!text?.[2] || low || y / h > .6)) return close(y);
    if (text?.[2]) low = to > HALF / 2;
    settle(); glide(panel, down(y + 'px'), down(rest()), 380).onfinish = e => e.target.cancel();
  }
  return {open, page, close, draw: () => { if (!kept && !f) draw() }, get state() { return box.open && !out ? text ? {page: text.name} : {date, metric} : null }};
})();
