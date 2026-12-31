// Počasie 5: widget pre appku Scriptable. Dážď po hodinách a teplota počas dňa, stredná hodnota piatich modelov počasia.
// Nastavenie: podrž widget, Upraviť widget, Parameter. Prázdne = moja poloha, Teplota = najprv teplota,
// Bratislava = iné mesto, Bratislava, teplota = oboje. Dáta: Open-Meteo.com
const MODELS = ["ecmwf_ifs025", "icon_seamless", "meteofrance_seamless", "ukmo_seamless", "gfs_seamless"];
const HOUR = 3600000, STRONG = 50, STORM = 80; // nárazy vetra v km/h
const INK = "#FFFFFF", GRAY = "#B3B3B3", RED = "#FD1C1E", PAGE = "https://samuelciprus05-coder.github.io/pocasie/";

// ---------- Výpočty, rovnaké ako v appke Počasie 5 ----------
// Pocitová teplota: v chlade z vetra (Environment Canada), od 27 °C z vlhkosti, medzi tým skutočná teplota
const feels = (t, v, h) => {
  if (t == null || v == null) return null;
  if (t >= 27) return h == null || h < 40 ? t : Math.max(t, -8.784695 + 1.61139411 * t + 2.338549 * h - .14611605 * t * h - .012308094 * t * t - .016424828 * h * h + .002211732 * t * t * h + .00072546 * t * h * h - .000003582 * t * t * h * h);
  if (t >= 15) return t;
  const p = v ** .16, chill = v < 5 ? t + (-1.59 + .1345 * t) / 5 * v : 13.12 + .6215 * t - 11.37 * p + .3965 * t * p;
  return t + Math.min(0, chill - t) * Math.min(1, (15 - t) / 5);
};
// Stredná hodnota. Model bez čísla sa neráta.
const middle = list => { const v = list.filter(x => x != null).sort((a, b) => a - b), n = v.length; return n ? (v[(n - 1) >> 1] + v[n >> 1]) / 2 : null; };
const isSnow = c => (c >= 71 && c <= 77) || c === 85 || c === 86;
// Dážď alebo sneh: podľa toho, čo má viac modelov. Pri rovnosti rozhodne mráz.
const snows = (mm, cm, codes, t) => {
  const sum = list => list.reduce((a, b) => a + b, 0);
  const n = sum(mm.map((x, i) => x > 0 && cm[i] != null ? (cm[i] / 0.7 >= x / 2 ? 1 : -1) : 0)) || sum(codes.map(c => (isSnow(c) ? 1 : c >= 51 ? -1 : 0)));
  return n ? n > 0 : (t ?? 99) <= 1;
};
function hoursOf(m, d) {
  const raw = (key, i) => MODELS.map(x => m.hourly[key + "_" + x]?.[i] ?? null), one = (key, i) => middle(raw(key, i));
  const spare = new Map((d?.hourly?.time ?? []).map((at, i) => [at, d.hourly.precipitation_probability?.[i]]));
  return m.hourly.time.slice(0, 60).map((at, i) => {
    const t = one("temperature_2m", i), f = feels(t, one("wind_speed_10m", i), one("relative_humidity_2m", i)), p = one("precipitation_probability", i) ?? spare.get(at);
    return { at: at * 1000, t, f: f ?? t, p: p == null ? 0 : Math.round(p), g: Math.round(one("wind_gusts_10m", i) ?? 0), m: raw("temperature_2m", i),
      snow: snows(raw("precipitation", i), raw("snowfall", i), raw("weather_code", i), t) };
  }).filter(h => h.t != null);
}
// Teraz: každý model presne na túto minútu medzi dvoma hodinami, potom stredný z nich
function nowOf(w, now) {
  const i = Math.max(0, w.hours.filter(h => h.at <= now).length - 1), a = w.hours[i], b = w.hours[i + 1] ?? a, k = Math.min(Math.max((now - a.at) / HOUR, 0), 1);
  const t = middle(a.m.map((v, j) => v == null || b.m[j] == null ? v : v + (b.m[j] - v) * k)) ?? a.t;
  return { t, f: t + (a.f - a.t) + (b.f - b.t - a.f + a.t) * k };
}
const FORMATS = {};
const local = (w, at, options) => (FORMATS[w.zone + JSON.stringify(options)] ??= new Intl.DateTimeFormat("en-GB", { ...options, timeZone: w.zone })).format(new Date(at));
const hourAt = (w, at) => String(+local(w, at, { hour: "2-digit", hourCycle: "h23" })), dayAt = (w, at) => local(w, at, { year: "numeric", month: "2-digit", day: "2-digit" });
// Čo je dôležité najbližších 12 hodín: dážď alebo sneh, inak silný vietor. Víchrica má prednosť.
function rainOf(w, now) {
  const ahead = w.hours.filter(h => h.at > now - HOUR), near = ahead.slice(0, 12), wet = near.findIndex(h => h.p >= 50), gust = Math.max(0, ...near.map(h => h.g));
  if (gust >= STORM || (wet < 0 && gust >= STRONG)) return { ahead, wind: true, from: near.findIndex(h => h.g >= STRONG), title: gust >= STORM ? "Víchrica" : "Silný vietor", line: gust + " km/h o " + hourAt(w, near.find(h => h.g === gust).at) + " h" };
  if (wet < 0) return { ahead, from: wet, title: "Bez zrážok", line: "najviac " + Math.max(0, ...near.map(h => h.p)) + " %" };
  let to = wet; while (ahead[to + 1] && ahead[to + 1].p >= 50) to++;
  const run = ahead.slice(wet, to + 1), snow = run.filter(h => h.snow).length * 2 >= run.length, end = hourAt(w, ahead[to].at + HOUR);
  return { ahead, from: wet, title: (snow ? "Sneh " : "Dáždnik ") + Math.max(...run.map(h => h.p)) + " %", line: (snow ? "sneh" : "dážď") + (wet === 0 ? " do " + end : " " + hourAt(w, ahead[wet].at) + "–" + end) + " h" };
}

// ---------- Dáta ----------
const files = FileManager.local(), fileOf = name => files.joinPath(files.documentsDirectory(), "pocasie5-" + name + ".json");
const saved = name => { try { return files.fileExists(fileOf(name)) ? JSON.parse(files.readString(fileOf(name))) : null; } catch (e) { return null; } };
const save = (name, value) => { try { files.writeString(fileOf(name), JSON.stringify(value)); } catch (e) {} };
async function get(url) {
  const r = new Request(url); r.timeoutInterval = 12;
  const json = await r.loadJSON(); if (!json || json.error) throw new Error(json?.reason ?? "Bez odpovede"); return json;
}
async function placeOf(city) {
  if (city) {
    const hit = (await get("https://geocoding-api.open-meteo.com/v1/search?count=1&language=sk&format=json&name=" + encodeURIComponent(city))).results?.[0];
    return hit ? { lat: hit.latitude, lon: hit.longitude, name: hit.name } : null;
  }
  try {
    Location.setAccuracyToHundredMeters();
    const here = await Location.current(); let name = "";
    try { const [x] = await Location.reverseGeocode(here.latitude, here.longitude, "sk"); name = x?.locality ?? x?.name ?? ""; } catch (e) {}
    const place = { lat: here.latitude, lon: here.longitude, name }; save("poloha", place); return place;
  } catch (e) { return saved("poloha"); }
}
// Vráti počasie, alebo dôvod, prečo nie je. Bez internetu poslúži posledná uložená predpoveď.
async function load(city) {
  const store = city ? "mesto-" + encodeURIComponent(city.toLowerCase()) : "tu";
  try {
    const place = await placeOf(city);
    if (!place) return { why: city ? ["Mesto nenájdené", "skús iný názov"] : ["Povoľ polohu", "spusti ma v Scriptable"] };
    const base = "https://api.open-meteo.com/v1/forecast?timezone=auto&timeformat=unixtime&forecast_days=3&latitude=" + place.lat.toFixed(3) + "&longitude=" + place.lon.toFixed(3);
    const [m, d] = await Promise.all([get(base + "&wind_speed_unit=kmh&models=" + MODELS.join(",") + "&hourly=temperature_2m,relative_humidity_2m,wind_speed_10m,precipitation_probability,precipitation,snowfall,weather_code,wind_gusts_10m"),
      get(base + "&hourly=precipitation_probability").catch(() => null)]);
    const w = { zone: m.timezone, name: place.name, at: Date.now(), hours: hoursOf(m, d) };
    if (!w.hours.length) throw new Error("Bez teplôt");
    save(store, w); return { w };
  } catch (e) {
    const w = saved(store);
    return w && w.hours.at(-1).at > Date.now() + 12 * HOUR ? { w } : { why: ["Bez údajov", "skúsim o chvíľu"] };
  }
}

// ---------- Kreslenie ----------
const deg = v => String(Math.round(v) || 0).replace("-", "−") + "°";
const mix = f => "#" + [[255, 253], [255, 28], [255, 30]].map(([a, b]) => Math.round(a + (b - a) * f).toString(16).padStart(2, "0")).join("");
const bold = n => Font.boldSystemFont(n), plain = n => Font.regularSystemFont(n);
function write(c, s, x, y, width, size, font, color, align = "left") {
  // Dlhší text sa zmenší, aby sa nezalomil
  const n = Math.max(size * .65, Math.min(size, width / (s.length * .6)));
  c.setFont(font(n)); c.setTextColor(new Color(color));
  if (align === "right") c.setTextAlignedRight(); else if (align === "center") c.setTextAlignedCenter(); else c.setTextAlignedLeft();
  c.drawTextInRect(s, new Rect(x, y + (size - n) * .6, width, size * 1.35));
}
const hourMarks = (c, x, y, W, items) => items.forEach(([at, s]) => write(c, s, x + Math.min(Math.max(at - 18, 0), W - 36), y, 36, 13, plain, GRAY, at < 18 ? "left" : at > W - 18 ? "right" : "center"));
function bar(c, x, y, w, h, on) {
  if (!on) { const p = new Path(); p.addRoundedRect(new Rect(x, y, w, h), Math.min(5, h / 2), Math.min(5, h / 2)); c.addPath(p); c.setFillColor(new Color(RED, .32)); c.fillPath(); return; }
  // Z bielej do červenej: po riadkoch, so zaoblenými rohmi
  for (let i = 0; i < h; i++) { const e = Math.max(0, 5 - Math.min(i + .5, h - i - .5)), cut = 5 - Math.sqrt(25 - e * e); c.setFillColor(new Color(mix(i / h))); c.fillRect(new Rect(x + cut, y + i, w - 2 * cut, 1)); }
}
function rainBlock(c, w, now, x, y, W, H, big) {
  const r = rainOf(w, now), n = W > 200 ? 12 : 7, start = r.from > n - 3 ? r.from - 2 : 0, list = r.ahead.slice(start, start + n), step = W / n, wide = Math.round(step * .74), size = big ? 20 : 17;
  const top = Math.round(y + size * 1.2 + 26), h = Math.floor(y + H - 20 - top), mid = i => wide / 2 + i * (W - wide) / (n - 1);
  write(c, r.title, x, y, W, size, bold, INK); write(c, r.line, x, y + size * 1.2 + 3, W, 15, plain, GRAY);
  list.forEach((q, i) => { const tall = Math.max(6, Math.round(h * Math.min(1, r.wind ? q.g / 100 : q.p / 100))); bar(c, x + mid(i) - wide / 2, top + h - tall, wide, tall, r.wind ? q.g >= STRONG : q.p >= 50); });
  hourMarks(c, x, top + h + 3, W, list.map((q, i) => [mid(i), hourAt(w, q.at), i]).filter(q => q[2] % 2 === 0));
}
function tempBlock(c, w, now, x, y, W, H, big) {
  const found = w.hours.filter(h => dayAt(w, h.at) === dayAt(w, now)), list = found.length > 1 ? found : w.hours.slice(-24), exact = nowOf(w, now), size = big ? 28 : 20;
  const top = Math.round(y + size * 1.2 + 28), h = Math.floor(y + H - 20 - top), all = [...list.flatMap(q => [q.t, q.f]), exact.t, exact.f], lo = Math.min(...all), span = Math.max(4, Math.max(...all) - lo);
  const X = i => i * W / (list.length - 1), Y = v => 6 + (1 - (v - lo) / span) * (h - 12);
  write(c, deg(exact.t), x, y, W / 2, size, bold, INK); write(c, deg(exact.f), x + W / 2, y, W / 2, size, bold, RED, "right");
  write(c, "teplota", x, y + size * 1.2, W / 2, 15, plain, GRAY); write(c, "pocitovo", x + W / 2, y + size * 1.2, W / 2, 15, plain, RED, "right");
  // Hladká krivka cez stredy medzi hodinami, ako body
  const curve = key => {
    const p = list.map((q, i) => [X(i), Y(q[key])]), out = [p[0]]; let a = p[0];
    for (let i = 1; i < p.length - 1; i++) { const b = p[i], e = [(b[0] + p[i + 1][0]) / 2, (b[1] + p[i + 1][1]) / 2]; for (let k = 1; k <= 6; k++) { const s = k / 6; out.push([0, 1].map(j => (1 - s) ** 2 * a[j] + 2 * s * (1 - s) * b[j] + s * s * e[j])); } a = e; }
    return [...out, p.at(-1)];
  };
  const cold = curve("f"), warm = curve("t");
  // Červená plocha pod pocitovou teplotou, nadol slabne
  let j = 0;
  for (let i = 0; i < W; i += 2) {
    while (j < cold.length - 2 && cold[j + 1][0] < i + 1) j++;
    const [a, b] = [cold[j], cold[j + 1]], from = Math.round(a[1] + (b[1] - a[1]) * Math.min(1, Math.max(0, (i + 1 - a[0]) / (b[0] - a[0] || 1))));
    for (let v = from; v < h; v += 3) { c.setFillColor(new Color(RED, .5 * (1 - v / h))); c.fillRect(new Rect(x + i, top + v, Math.min(2, W - i), Math.min(3, h - v))); }
  }
  const stroke = (points, color) => {
    const p = new Path(); points.forEach(([a, b], i) => i ? p.addLine(new Point(x + a, top + b)) : p.move(new Point(x + a, top + b)));
    c.addPath(p); c.setStrokeColor(new Color(color)); c.setLineWidth(3); c.strokePath();
    c.setFillColor(new Color(color)); for (const [a, b] of [points[0], points.at(-1)]) c.fillEllipse(new Rect(x + a - 1.5, top + b - 1.5, 3, 3));
  };
  stroke(cold, RED); stroke(warm, INK);
  const here = Math.min(Math.max(X(Math.min(Math.max((now - list[0].at) / HOUR, 0), list.length - 1)), 5.5), W - 5.5);
  for (const [v, color] of [[exact.f, RED], [exact.t, INK]]) { c.setFillColor(new Color(color)); c.fillEllipse(new Rect(x + here - 5.5, top + Y(v) - 5.5, 11, 11)); }
  hourMarks(c, x, top + h + 3, W, [6, 12, 18].filter(i => list[i]).map(i => [X(i), hourAt(w, list[i].at)]));
}
function picture(family, { w, why }, city, warmFirst, now) {
  const [width, height] = family === "large" || family === "extraLarge" ? [342, 358] : family === "medium" ? [342, 162] : [162, 162], M = 20, W = width - 2 * M, H = height - 2 * M;
  const c = new DrawContext(); c.size = new Size(width, height); c.opaque = true; c.respectScreenScale = true;
  c.setFillColor(new Color("#000000")); c.fillRect(new Rect(0, 0, width, height));
  if (!w) { write(c, why[0], M, M + H - 44, W, 17, bold, INK); write(c, why[1], M, M + H - 20, W, 13, plain, GRAY); return c.getImage(); }
  const order = warmFirst ? [tempBlock, rainBlock] : [rainBlock, tempBlock], old = now - w.at > 3 * HOUR ? "údaje z " + hourAt(w, w.at) + ":00" : "";
  if (height > 200) {
    write(c, [w.name || "Tu", old].filter(Boolean).join(" · "), M, M, W, 17, bold, INK);
    const h = (H - 30 - 16) / 2; order[0](c, w, now, M, M + 30, W, h, true); order[1](c, w, now, M, M + 46 + h, W, h, true); return c.getImage();
  }
  const line = [city ? w.name : "", old].filter(Boolean).join(" · "), up = line ? 18 : 0;
  if (line) write(c, line, M, M - 4, W, 13, plain, GRAY);
  if (width < 200) order[0](c, w, now, M, M + up, W, H - up, false);
  else { const b = (W - 22) / 2; order[0](c, w, now, M, M + up, b, H - up, false); order[1](c, w, now, M + b + 22, M + up, b, H - up, false); }
  return c.getImage();
}
// Zamknutá obrazovka: len text, farby si určí iPhone
function lockScreen(family, { w, why }, now) {
  const box = new ListWidget(), add = (s, font) => { const x = box.addText(s); x.font = font; x.lineLimit = 1; x.minimumScaleFactor = .6; return x; };
  const n = w && nowOf(w, now), r = w && rainOf(w, now);
  if (family === "accessoryInline") add(w ? deg(n.t) + " · " + r.title : why[0], plain(15));
  else if (family === "accessoryCircular") { box.addAccessoryWidgetBackground = true; add(w ? deg(n.f) : "–", bold(20)).centerAlignText(); add("pocit", plain(12)).centerAlignText(); }
  else { add(w ? r.title : why[0], bold(15)); add(w ? r.line : why[1], plain(15)); if (w) add(deg(n.t) + " · pocit " + deg(n.f), plain(15)); }
  return box;
}

// ---------- Spustenie ----------
const words = String(args.widgetParameter ?? "").split(",").map(s => s.trim()).filter(Boolean), isOption = s => /^(teplota|d[áa][žz][ďd])$/i.test(s);
const city = words.filter(s => !isOption(s)).join(", "), warmFirst = words.some(s => /^teplota$/i.test(s)), family = config.runsInWidget || config.runsInAccessoryWidget ? config.widgetFamily ?? "small" : "medium";
const data = await load(city);
let widget;
if (family.startsWith("accessory")) widget = lockScreen(family, data, Date.now());
else {
  widget = new ListWidget(); widget.backgroundColor = new Color("#000000"); widget.setPadding(0, 0, 0, 0);
  const image = widget.addImage(picture(family, data, city, warmFirst, Date.now())); image.centerAlignImage(); image.applyFittingContentMode();
}
widget.url = PAGE; widget.refreshAfterDate = new Date(Date.now() + 15 * 60000);
Script.setWidget(widget);
if (config.runsInApp) await widget.presentMedium();
Script.complete();
