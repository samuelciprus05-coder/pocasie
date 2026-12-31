// Official warnings. Austria is read live from GeoSphere; the others come from MeteoAlarm, whose feed browsers may not read,
// so .github/vystrahy.py copies it into the data branch as often as GitHub runs it
const Warn = (() => {
  const BOX = {SK: [16.79, 47.7, 22.59, 49.63], CZ: [12.06, 48.52, 18.89, 51.09], AT: [9.5, 46.34, 17.19, 49.05], PL: [14.13, 49, 24.16, 55.05], HU: [16.09, 45.71, 22.92, 48.61], HR: [13.18, 42.15, 19.48, 46.59], IT: [6.6, 36.61, 18.55, 47.12], DE: [5.95, 47.25, 15.06, 55.1]};
  const DATA = 'https://raw.githubusercontent.com/samuelciprus05-coder/pocasie/data/';
  const LEVEL = {2: 'Žltá', 3: 'Oranžová', 4: 'Červená'}, TYPE = {1: 'vietor', 2: 'sneh a ľad', 3: 'búrky', 4: 'hmla', 5: 'vysoké teploty', 6: 'nízke teploty', 7: 'pobrežie', 8: 'lesné požiare', 9: 'lavíny', 10: 'dážď', 12: 'povodeň', 13: 'dážď a povodeň'};
  const shapes = {}, fresh = {}, areas = {};
  // How far the point is from a region in degrees, 0 when inside
  function away(x, y, polys) {
    let best = 9;
    for (const rings of polys) {
      let inside = false;
      for (const r of rings) for (let i = 0, j = r.length - 1; i < r.length; j = i++) {
        const [a, b] = r[i], [c, d] = r[j];
        if ((b > y) !== (d > y) && x < (c - a) * (y - b) / (d - b) + a) inside = !inside;
        const l = (c - a) ** 2 + (d - b) ** 2, t = l ? clamp(((x - a) * (c - a) + (y - b) * (d - b)) / l, 0, 1) : 0;
        best = Math.min(best, Math.hypot(x - a - t * (c - a), y - b - t * (d - b)));
      }
      if (inside) return 0;
    }
    return best;
  }
  const area = p => areas[id(p)] ??= (async () => {
    let near = null;
    for (const cc in BOX) {
      const [w, s, e, n] = BOX[cc]; if (p.lon < w || p.lon > e || p.lat < s || p.lat > n) continue;
      const g = await (shapes[cc] ??= get(`oblasti/${cc}.json`).catch(x => { delete shapes[cc]; throw x })), far = Object.entries(g).map(([k, v]) => [k, away(p.lon, p.lat, v)]);
      const hit = far.filter(f => f[1] === 0).map(f => f[0]); if (hit.length) return {cc, codes: hit};
      // Borders are simplified, so a point can fall into a narrow gap
      for (const [k, f] of far) if (f < .02 && f < (near?.f ?? 9)) near = {cc, codes: [k], f};
    }
    return near;
  })().catch(x => { delete areas[id(p)]; throw x });
  const AT = {1: 1, 2: 10, 3: 2, 4: 2, 5: 3, 6: 5, 7: 6};
  async function austria(p) {
    const r = await get(`https://warnungen.zamg.at/wsapp/api/getWarningsForCoords?lat=${p.lat}&lon=${p.lon}&lang=en`);
    if (!r.properties?.location) throw Error('no municipality');
    return {at: Date.now() / 1000, w: (r.properties.warnings ?? []).map(({properties: x}) => ({l: +x.warnstufeid + 1, t: AT[x.warntypid], od: +x.rawinfo.start, do: +x.rawinfo.end, h: x.text, x: x.auswirkungen, r: x.empfehlungen, kto: 'GeoSphere Austria'}))};
  }
  const pick = (d, ok = () => true) => ({at: d.at, w: d.w.filter(x => x.l > 1 && x.do > Date.now() / 1000 && ok(x)).sort((x, y) => y.l - x.l || x.od - y.od)});
  // null: no source for this place; throws when the check failed or the copy is old
  async function check(p) {
    const a = await area(p); if (!a) return null;
    if (a.cc === 'AT') {
      const k = 'AT' + id(p); if (!(Date.now() - fresh[k]?.got < 3e5)) fresh[k] = {got: Date.now(), d: austria(p)};
      try { return pick(await fresh[k].d) } catch { delete fresh[k] }
    }
    if (!(Date.now() - fresh[a.cc]?.got < 3e5)) fresh[a.cc] = {got: Date.now(), d: get(DATA + a.cc + '.json').catch(x => { delete fresh[a.cc]; throw x })};
    const d = await fresh[a.cc].d;
    if (Date.now() / 1000 - d.at > 3 * 3600) throw Error('old');
    return pick(d, x => x.kde.some(k => a.codes.includes(k)));
  }
  const title = x => `${LEVEL[x.l] ?? 'Žltá'} výstraha: ${TYPE[x.t] ?? 'počasie'}`;
  const when = s => new Date(s * 1000).toLocaleDateString('sk', {weekday: 'short'}) + ' ' + clock(s * 1000);
  // The last known warnings of each place. They stay on screen while new ones are read, so the page does not jump.
  const known = p => { const o = (store('warn') ?? {})[id(p)]; return o && Date.now() / 1000 - o.at < 3 * 3600 ? pick(o) : null };
  async function look(p) {
    const r = await check(p); if (r) store('warn', Object.fromEntries([[id(p), r], ...Object.entries(store('warn') ?? {}).filter(([k]) => k !== id(p))].slice(0, 8)));
    return r;
  }
  const at = r => clock(r.at * 1000), sign = () => svg(line('M12 4L2.500 20h19zM12 10v4.500M12 17.300v.01'), 24);
  const span = x => x.od * 1000 > Date.now() ? `Od ${when(x.od)} do ${when(x.do)}` : `Platí teraz, do ${when(x.do)}`;
  // On the page g only the strongest warning, short; a tap opens all of them
  function show(g, r = known(g.p)) {
    const x = r?.w[0], n = (r?.w.length ?? 0) - 1;
    put(g.warn, x ? `<button class="card w${x.l}" data-page="vystrahy">${sign()}<span><b>${title(x)}</b><small>${span(x)}${n > 0 ? ` · ešte\u00a0${n}` : ''}</small></span>${svg(line('M9 5l7 7-7 7', 'currentColor', 2.2), 18).replace('<svg', '<svg class="go-on"')}</button>` : '');
    if (r) g.wnote.textContent = `${x ? 'Výstrahy' : 'Žiadne výstrahy pre túto oblasť,'} kontrolované ${at(r)}.`;
    return r;
  }
  async function draw(g) {
    const p = g.p, mine = () => id(g.p) === id(p), old = show(g);
    if (!old) g.wnote.textContent = 'Kontrolujem výstrahy…';
    try {
      const r = await look(p); if (!mine()) return;
      if (r) show(g, r); else g.wnote.textContent = 'Pre túto krajinu výstrahy nemám.';
    } catch { if (mine()) g.wnote.textContent = `Výstrahy sa teraz nepodarilo overiť${old ? `, posledná kontrola ${at(old)}` : ''}. Pozri ich priamo na SHMÚ alebo MeteoAlarm.` }
  }
  // Everything about the warnings of a place, for the window
  const full = p => (known(p)?.w ?? []).map(x => `<section class="alarm w${x.l}"><h3>${sign()}${title(x)}</h3><p class="dsub">${span(x)}</p>${[x.h, x.x, x.r].filter(Boolean).map(t => `<p>${esc(t)}</p>`).join('')}${x.kto ? `<p class="dsub">${esc(x.kto)}</p>` : ''}</section>`).join('') || '<p class="none">Žiadne výstrahy už neplatia.</p>';
  // The strongest warning on every card of the list
  const line1 = p => { const x = known(p)?.w[0]; return x ? `<small class="w${x.l}">⚠︎ ${title(x)}</small>` : '' };
  const list = () => all().forEach(p => look(p).then(() => { if (root.dataset.view === 'list') cards() }, () => {}));
  return {draw, show, full, list, look, line: line1};
})();
