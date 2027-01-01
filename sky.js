// When iOS lets the page go under the clock, it may say the page is shorter by the height of the clock, and now and then really make it so.
// Both can change by themselves, so there every screen gets the height of the whole phone (--full in style.css), whatever iOS says.
let full = 0;
const tall = () => full || innerHeight;
function stretch() {
  const css = document.documentElement.style, st = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--st')) || 0, was = full;
  // screen has the sides of an upright device even when it lies, so the height is the side that is not the width. A window on an iPad has neither.
  const sides = [screen.width, screen.height].sort((a, b) => a - b), high = innerWidth === sides[0] ? sides[1] : innerWidth === sides[1] ? sides[0] : 0, g = high - innerHeight;
  // Once found on a phone, it holds until the phone is turned: a keyboard must not change it
  full = navigator.standalone && high && (full === high && sides[0] < 600 || st > 0 && g > -3 && g < st + 12) ? high : 0;
  if (full) css.setProperty('--full', full + 'px'); else css.removeProperty('--full');
  return full !== was;
}
stretch(); addEventListener('resize', stretch);
{ const again = () => stretch() && dispatchEvent(new Event('resize')); for (const t of ['load', 'pageshow', 'orientationchange']) addEventListener(t, () => { again(); setTimeout(again, 400) }); document.addEventListener('visibilitychange', again) }

// The sky behind the forecast: two layers of colour, so that one place can change into another under the finger, and moving stars, clouds, rain or snow.
// A look is {cls, stars, sun, night, clouds, wet}; cls is the class with the colours in style.css
const Sky = (() => {
  const cv = document.getElementById('fx'), g = cv.getContext('2d'), [low, high] = document.querySelectorAll('#sky i'), still = matchMedia('(prefers-reduced-motion:reduce)');
  const R = Math.random;
  const puff = document.createElement('canvas'); puff.width = puff.height = 128;
  { const c = puff.getContext('2d'), r = c.createRadialGradient(64, 64, 0, 64, 64, 64); r.addColorStop(0, '#ffffff'); r.addColorStop(1, '#ffffff00'); c.fillStyle = r; c.fillRect(0, 0, 128, 128) }
  // Everything that moves on an area of W × H points
  const scene = (m, W, H, share = 1) => ({m, W, H,
    bits: [...Array(Math.round((m.wet === 'rain' ? 110 : m.wet === 'snow' ? 90 : 0) * share))].map(() => ({x: R() * W, y: R() * H, s: .5 + R()})),
    puffs: [...Array(m.clouds ?? 0)].map(() => ({x: R() * W * 1.6 - W * .3, y: R() * H * .55 - 60, w: 220 + R() * 260, s: 3 + R() * 6})),
    dots: m.stars ? [...Array(Math.round(120 * share))].map(() => ({x: R() * W, y: R() * H * .8, r: .4 + R() * .9, p: R() * 6})) : []});
  function frame(g, {m, W, H, bits, puffs, dots}, t, dt) {
    g.clearRect(0, 0, W, H);
    for (const s of dots) { g.globalAlpha = .35 + .3 * Math.sin(t / 900 + s.p); g.fillStyle = '#fff'; g.beginPath(); g.arc(s.x, s.y, s.r, 0, 7); g.fill() }
    if (m.sun) { g.globalAlpha = 1; const y = Math.min(110, H * .3), x = W * (H < 200 ? .6 : .85), r = g.createRadialGradient(x, y, 0, x, y, W * .8); r.addColorStop(0, '#fff2c0cc'); r.addColorStop(.15, '#ffe9a055'); r.addColorStop(1, '#ffe9a000'); g.fillStyle = r; g.fillRect(0, 0, W, H) }
    g.globalAlpha = m.night ? .07 : .15;
    for (const p of puffs) { p.x += p.s * dt; if (p.x > W + 60) p.x = -p.w; g.drawImage(puff, p.x, p.y, p.w, p.w * .5); g.drawImage(puff, p.x + p.w * .3, p.y - 26, p.w * .6, p.w * .45) }
    if (m.wet === 'rain') { g.globalAlpha = .35; g.strokeStyle = '#cfe6ff'; g.lineWidth = 1; g.beginPath(); for (const b of bits) { b.y += 620 * b.s * dt; if (b.y > H) { b.y = -20; b.x = R() * W } g.moveTo(b.x, b.y); g.lineTo(b.x - 1.5, b.y + 14 * b.s) } g.stroke() }
    if (m.wet === 'snow') { g.globalAlpha = .75; g.fillStyle = '#fff'; for (const b of bits) { b.y += 42 * b.s * dt; b.x += Math.sin(t / 1300 + b.s * 20) * 12 * dt; if (b.y > H) { b.y = -5; b.x = R() * W } g.beginPath(); g.arc(b.x, b.y, 1.7 * b.s, 0, 7); g.fill() } }
  }
  // Clouds, stars and rain leave the band under the title while the heading of a card waits there (calm goes from 0 to 1), so the heading can
  // cover what passes beneath it with plain colours. Above and below they come back softly.
  let band = null, calm = 0, want = 0;
  function calmBand(dt) {
    calm = still.matches ? want : calm + clamp1(want - calm, dt * 6); if (!band || calm <= 0) return;
    const [a, b] = band, y0 = a - 70, y3 = b + 110, r = g.createLinearGradient(0, y0, 0, y3), at = y => (y - y0) / (y3 - y0), ink = f => `rgba(0,0,0,${(f * calm).toFixed(3)})`;
    // Steps of a smooth curve, or its corners would show
    for (const f of [0, .25, .5, .75, 1]) { const v = f * f * (3 - 2 * f); r.addColorStop(at(y0 + (a - y0) * f), ink(v)); r.addColorStop(at(y3 - (y3 - b) * f), ink(v)) }
    g.globalAlpha = 1; g.globalCompositeOperation = 'destination-out'; g.fillStyle = r; g.fillRect(0, y0, now.W, y3 - y0); g.globalCompositeOperation = 'source-over';
  }
  const clamp1 = (x, m) => Math.max(-m, Math.min(m, x));
  let now = null, key = '', last = 0;
  function make(m) {
    const d = Math.min(devicePixelRatio || 1, 2), W = innerWidth, H = tall();
    cv.width = W * d; cv.height = H * d; g.setTransform(d, 0, 0, d, 0, 0); now = scene(m, W, H); frame(g, now, 0, 0); calmBand(0);
  }
  const use = m => { const k = JSON.stringify({...m, cls: 0}); if (k !== key) { key = k; make(m) } };
  const covered = () => !!document.documentElement.dataset.view && !document.querySelector('#home.moving');
  function loop(t) { requestAnimationFrame(loop); if (!now || still.matches || t - last < 33 || covered()) return; const dt = Math.min((t - last) / 1000, .1); frame(g, now, t, dt); calmBand(dt); last = t }
  addEventListener('resize', () => { if (now && (innerWidth !== now.W || tall() > now.H)) make(now.m) });
  requestAnimationFrame(loop);
  let change = [];
  const settle = () => { change.forEach(a => a.cancel()); change = [] };
  return {
    // The band from y = a to b becomes calm, or everything is as usual
    calm(a, b) { const w = b ? 1 : 0; if (b) band = [a, b]; if (w === want) return; want = w; if (still.matches && now) { frame(g, now, 0, 0); calmBand(0) } },
    // The sky of one place; slowly, when its weather changes while someone looks at it
    show(m, slowly) {
      settle();
      if (!slowly || still.matches || low.className === m.cls) { low.className = m.cls; high.style.opacity = 0; cv.style.opacity = 1; return use(m) }
      high.className = m.cls; const a = high.animate([{opacity: 0}, {opacity: 1}], {duration: 700, fill: 'both'}), b = cv.animate([{opacity: 1}, {opacity: 0}], {duration: 300, fill: 'both'}); change = [a, b];
      b.finished.then(() => { use(m); change.push(cv.animate([{opacity: 0}, {opacity: 1}], {duration: 400, fill: 'both'})) }, () => {});
      a.finished.then(() => { low.className = m.cls; high.style.opacity = 0; settle() }, () => {});
    },
    // Between two places, f from 0 to 1
    mix(a, b, f) {
      settle(); low.className = a.cls; high.className = b.cls; high.style.opacity = f;
      const same = JSON.stringify({...a, cls: 0}) === JSON.stringify({...b, cls: 0}); cv.style.opacity = same ? 1 : Math.abs(1 - 2 * f).toFixed(3); use(f < .5 ? a : b);
    },
    // A still picture of the same sky for a card in the list
    picture: (() => {
      const kept = {};
      return m => kept[JSON.stringify({...m, cls: 0})] ??= (() => { const c = document.createElement('canvas'), W = 370, H = 110; c.width = W * 2; c.height = H * 2; const x = c.getContext('2d'); x.scale(2, 2); frame(x, scene({...m, clouds: Math.ceil((m.clouds ?? 0) / 2)}, W, H, .3), 500, 0);
        // Pale behind the words: a flake that stands still beside a letter looks like an accent
        const f = x.createLinearGradient(0, 0, W, 0); f.addColorStop(0, '#000000d9'); f.addColorStop(.45, '#000000b3'); f.addColorStop(.75, '#0000'); if (m.wet || m.stars) { x.globalAlpha = 1; x.globalCompositeOperation = 'destination-out'; x.fillStyle = f; x.fillRect(0, 0, W, H) }
        return `url(${c.toDataURL()})` })();
    })()
  };
})();
