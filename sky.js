// Moving background: stars, clouds, rain or snow behind the forecast
const Sky = (() => {
  const cv = document.getElementById('fx'), g = cv.getContext('2d'), still = matchMedia('(prefers-reduced-motion:reduce)');
  let W, H, bits = [], puffs = [], mode = {}, last = 0;
  const R = Math.random;
  const puff = document.createElement('canvas'); puff.width = puff.height = 128;
  { const c = puff.getContext('2d'), r = c.createRadialGradient(64, 64, 0, 64, 64, 64); r.addColorStop(0, '#ffffff'); r.addColorStop(1, '#ffffff00'); c.fillStyle = r; c.fillRect(0, 0, 128, 128) }
  function make() {
    const d = Math.min(devicePixelRatio || 1, 2);
    W = innerWidth; H = innerHeight; cv.width = W * d; cv.height = H * d; g.setTransform(d, 0, 0, d, 0, 0);
    const n = mode.wet === 'rain' ? 110 : mode.wet === 'snow' ? 90 : 0;
    bits = [...Array(n)].map(() => ({x: R() * W, y: R() * H, s: .5 + R()}));
    puffs = [...Array(mode.clouds ?? 0)].map(() => ({x: R() * W * 1.6 - W * .3, y: R() * H * .55 - 60, w: 220 + R() * 260, s: 3 + R() * 6}));
    mode.dots = mode.stars ? [...Array(120)].map(() => ({x: R() * W, y: R() * H * .8, r: .4 + R() * .9, p: R() * 6})) : [];
  }
  function frame(t, dt) {
    g.clearRect(0, 0, W, H);
    for (const s of mode.dots) { g.globalAlpha = .35 + .3 * Math.sin(t / 900 + s.p); g.fillStyle = '#fff'; g.beginPath(); g.arc(s.x, s.y, s.r, 0, 7); g.fill() }
    if (mode.sun) { g.globalAlpha = 1; const r = g.createRadialGradient(W * .85, 110, 0, W * .85, 110, W * .8); r.addColorStop(0, '#fff2c0cc'); r.addColorStop(.15, '#ffe9a055'); r.addColorStop(1, '#ffe9a000'); g.fillStyle = r; g.fillRect(0, 0, W, H) }
    g.globalAlpha = mode.night ? .07 : .15;
    for (const p of puffs) { p.x += p.s * dt; if (p.x > W + 60) p.x = -p.w; g.drawImage(puff, p.x, p.y, p.w, p.w * .5); g.drawImage(puff, p.x + p.w * .3, p.y - 26, p.w * .6, p.w * .45) }
    if (mode.wet === 'rain') { g.globalAlpha = .35; g.strokeStyle = '#cfe6ff'; g.lineWidth = 1; g.beginPath(); for (const b of bits) { b.y += 620 * b.s * dt; if (b.y > H) { b.y = -20; b.x = R() * W } g.moveTo(b.x, b.y); g.lineTo(b.x - 1.5, b.y + 14 * b.s) } g.stroke() }
    if (mode.wet === 'snow') { g.globalAlpha = .75; g.fillStyle = '#fff'; for (const b of bits) { b.y += 42 * b.s * dt; b.x += Math.sin(t / 1300 + b.s * 20) * 12 * dt; if (b.y > H) { b.y = -5; b.x = R() * W } g.beginPath(); g.arc(b.x, b.y, 1.7 * b.s, 0, 7); g.fill() } }
  }
  function loop(t) { requestAnimationFrame(loop); if (still.matches || t - last < 33 || !cv.clientWidth) return; frame(t, Math.min((t - last) / 1000, .1)); last = t }
  addEventListener('resize', () => { if (innerWidth !== W || innerHeight > H) { make(); frame(0, 0) } });
  make(); requestAnimationFrame(loop);
  return m => { if (JSON.stringify(m) === mode.key) return; mode = {...m, key: JSON.stringify(m)}; make(); frame(0, 0) };
})();
