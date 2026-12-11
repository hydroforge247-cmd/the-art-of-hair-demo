/* The Art of Hair: loader, chandelier switch, live hours, glide links, menu, the room's hang, map, dock. */
(function () {
  'use strict';
  var root = document.documentElement, BP = 900;
  var $ = function (s, c) { return (c || document).querySelector(s); };
  var $$ = function (s, c) { return Array.prototype.slice.call((c || document).querySelectorAll(s)); };
  // Full motion for everyone (house rule): many phones report reduce-motion through battery saver.
  var store = function (k, v) { try { localStorage.setItem(k, v); } catch (e) {} };

  /* ---------- live hours (Johannesburg time) ---------- */
  var HOURS = { 0: [480, 900], 1: null, 2: [480, 1020], 3: [480, 1020], 4: [480, 1020], 5: [480, 1020], 6: [480, 1020] };
  var DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  var hhmm = function (m) { return ('0' + Math.floor(m / 60)).slice(-2) + ':' + ('0' + m % 60).slice(-2); };
  function saNow() {
    var p = {}, parts = new Intl.DateTimeFormat('en-US', { timeZone: 'Africa/Johannesburg', weekday: 'short', hour: 'numeric', minute: 'numeric', hourCycle: 'h23' }).formatToParts(new Date());
    parts.forEach(function (x) { p[x.type] = x.value; });
    return { d: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].indexOf(p.weekday), m: (parseInt(p.hour, 10) % 24) * 60 + parseInt(p.minute, 10) };
  }
  function statusText() {
    var n = saNow(), h = HOURS[n.d];
    if (h && n.m >= h[0] && n.m < h[1]) return { open: true, t: 'Open now, until ' + hhmm(h[1]) };
    if (h && n.m < h[0]) return { open: false, t: 'Closed now, opens today at ' + hhmm(h[0]) };
    for (var k = 1; k < 8; k++) { var d = (n.d + k) % 7; if (HOURS[d]) return { open: false, t: 'Closed now, opens ' + (k === 1 ? 'tomorrow' : DAYS[d]) + ' at ' + hhmm(HOURS[d][0]) }; }
    return { open: false, t: '' };
  }
  function paintStatus() {
    var s = statusText(), today = saNow().d;
    $$('[data-status]').forEach(function (el) { el.classList.toggle('is-open', s.open); $('span', el).textContent = s.t; });
    $$('.hours tr').forEach(function (tr) { tr.classList.toggle('today', +tr.getAttribute('data-d') === today); });
  }
  paintStatus(); setInterval(paintStatus, 60000);

  /* ---------- the chandelier: day / evening ---------- */
  var lamp = $('#lamp'), fx = $('#fx'), busy = false, metaTheme = $('meta[name=theme-color]');
  var lit = $('.c-bulbs', lamp).cloneNode(true); lit.setAttribute('class', 'c-lit'); $('.c-bulbs', lamp).after(lit);
  function label() {
    var night = root.getAttribute('data-theme') === 'night';
    lamp.setAttribute('aria-pressed', night ? 'true' : 'false');
    lamp.setAttribute('aria-label', night ? 'Lights: switch to daylight' : 'Lights: switch to evening');
    metaTheme.setAttribute('content', night ? '#1C1A17' : '#ECEAE5');
  }
  function apply(t) {
    root.setAttribute('data-theme', t); store('aoh-theme', t); label();
    if (window.aohWall) window.aohWall.setNight(t === 'night');
  }
  label();
  lamp.addEventListener('pointerenter', function (e) { if (e.pointerType === 'mouse') lamp.classList.add('warm'); });
  lamp.addEventListener('pointerleave', function (e) { if (e.pointerType === 'mouse' && !busy) lamp.classList.remove('warm'); });
  lamp.addEventListener('pointerdown', function (e) { if (e.pointerType !== 'mouse') lamp.classList.add('warm'); });
  lamp.addEventListener('click', function () {
    if (busy) return; busy = true;
    var toNight = root.getAttribute('data-theme') !== 'night', r = lamp.getBoundingClientRect();
    fx.style.setProperty('--fx-x', (r.left + r.width / 2) + 'px'); fx.style.setProperty('--fx-y', (r.top + r.height * .62) + 'px');
    lamp.classList.add('warm', toNight ? 'lighting' : 'dousing');
    setTimeout(function () { apply(toNight ? 'night' : 'day'); fx.className = 'fx ' + (toNight ? 'go-night' : 'go-day'); }, toNight ? 330 : 380);
    setTimeout(function () { lamp.classList.remove('lighting', 'dousing', 'warm'); fx.className = 'fx'; busy = false; }, 2200);
  });

  /* ---------- the mirror wall: captions, arrows, rail ---------- */
  var caps = $$('.wall-fallback img').map(function (im) { return im.getAttribute('data-cap'); });
  $('#wall').addEventListener('keydown', function (e) { var b = e.key === 'ArrowLeft' ? $('.hookbtn.prev') : e.key === 'ArrowRight' ? $('.hookbtn.next') : null; if (b) { e.preventDefault(); b.click(); } });
  var capNo = $('#capNo'), capText = $('#capText'), capBox = $('.wall-cap'), prev = $('.hookbtn.prev'), next = $('.hookbtn.next'), rail = $('.rail');
  var wallI = 2, wallN = caps.length;
  function paintWall(i, n) {
    wallI = i; wallN = n;
    capBox.classList.add('swap');
    setTimeout(function () { capNo.textContent = ('0' + (i + 1)).slice(-2); capText.textContent = caps[i] || ''; capBox.classList.remove('swap'); }, 200);
    rail.style.setProperty('--r', n > 1 ? (i / (n - 1)).toFixed(3) : 1);
    prev.disabled = i <= 0; next.disabled = i >= n - 1;
  }
  window.addEventListener('aoh:wall-change', function (e) { paintWall(e.detail.i, e.detail.n); });
  var fallbackStrip = $('.wall-fallback');
  function step(d) {
    if (window.aohWall && root.classList.contains('aoh-gl')) { d > 0 ? window.aohWall.next() : window.aohWall.prev(); return; }
    var i = Math.max(0, Math.min(wallN - 1, wallI + d)); paintWall(i, wallN);
    var im = fallbackStrip.children[i]; if (im) fallbackStrip.scrollTo({ left: im.offsetLeft - (fallbackStrip.clientWidth - im.offsetWidth) / 2, behavior: 'smooth' });
  }
  prev.addEventListener('click', function () { step(-1); });
  next.addEventListener('click', function () { step(1); });
  window.addEventListener('aoh:wall-fail', function () { fallbackStrip.style.overflowX = 'auto'; fallbackStrip.style.justifyContent = 'flex-start'; step(0); });
  paintWall(2, wallN);

  /* ---------- the room: each photo settles on its nail as it arrives ---------- */
  $$('.nail').forEach(function (n) { n.innerHTML = '<svg viewBox="0 0 100 34" preserveAspectRatio="none" aria-hidden="true"><path class="wire" d="M7 34 L50 1 L93 34" vector-effect="non-scaling-stroke"/></svg>'; });
  if ('IntersectionObserver' in window) {
    var hangIO = new IntersectionObserver(function (es) { es.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add('hung'); hangIO.unobserve(e.target); } }); }, { rootMargin: '0px 0px -10% 0px', threshold: .12 });
    $$('.pic').forEach(function (p) { hangIO.observe(p); });
  } else $$('.pic').forEach(function (p) { p.classList.add('hung'); });

  /* ---------- glide links + menu ---------- */
  var sheet = $('#sheet'), menuBtn = $('#menuBtn'), glideRaf = 0;
  function stopGlide() { if (glideRaf) { cancelAnimationFrame(glideRaf); glideRaf = 0; } }
  ['wheel', 'touchstart', 'keydown'].forEach(function (ev) { window.addEventListener(ev, stopGlide, { passive: true }); });
  function glideTo(el) {
    var bar = $('#bar').offsetHeight, y0 = window.scrollY;
    var y1 = el.id === 'top' ? 0 : Math.max(0, el.getBoundingClientRect().top + y0 - bar - 8);
    var dur = Math.min(1100, 650 + Math.abs(y1 - y0) * .08), t0 = performance.now();
    stopGlide();
    (function f(now) {
      var k = Math.min(1, (now - t0) / dur), e = k < .5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2;
      window.scrollTo({ top: y0 + (y1 - y0) * e, behavior: 'instant' });
      if (k < 1) glideRaf = requestAnimationFrame(f); else { glideRaf = 0; if (el.id !== 'top') el.focus({ preventScroll: true }); }
    })(t0);
  }
  $$('a[href^="#"]').forEach(function (a) {
    a.addEventListener('click', function (e) {
      var id = a.getAttribute('href').slice(1), el = id && document.getElementById(id);
      if (!el) return; e.preventDefault(); closeMenu(); glideTo(el);
    });
  });
  function openMenu() { sheet.classList.add('open'); sheet.inert = false; menuBtn.setAttribute('aria-expanded', 'true'); root.classList.add('aoh-navopen'); }
  function closeMenu(focus) { if (!sheet.classList.contains('open')) return; sheet.classList.remove('open'); sheet.inert = true; menuBtn.setAttribute('aria-expanded', 'false'); root.classList.remove('aoh-navopen'); if (focus) menuBtn.focus(); }
  menuBtn.addEventListener('click', function () { sheet.classList.contains('open') ? closeMenu() : openMenu(); });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') closeMenu(true); });
  document.addEventListener('click', function (e) { if (sheet.classList.contains('open') && !sheet.contains(e.target) && !menuBtn.contains(e.target)) closeMenu(); });

  /* ---------- scroll: progress rail (one read pass per frame), spy, dock ---------- */
  var prog = $('.rail-progress i'), docH = 1, ticking = false;
  function measure() { docH = Math.max(1, document.documentElement.scrollHeight - window.innerHeight); }
  function onScroll() { if (!ticking) { ticking = true; requestAnimationFrame(function () { ticking = false; prog.style.setProperty('--p', Math.min(1, window.scrollY / docH).toFixed(4)); }); } }
  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('resize', function () { measure(); onScroll(); });
  if ('ResizeObserver' in window) new ResizeObserver(function () { measure(); onScroll(); }).observe(document.body);
  measure();
  if ('IntersectionObserver' in window) {
    var links = $$('.nav a[data-spy]');
    var spy = new IntersectionObserver(function (es) {
      es.forEach(function (e) { if (e.isIntersecting) links.forEach(function (l) { l.setAttribute('aria-current', l.getAttribute('data-spy') === e.target.id ? 'true' : 'false'); }); });
    }, { rootMargin: '-45% 0px -50% 0px' });
    ['top', 'room', 'chair', 'visit'].forEach(function (id) { spy.observe(document.getElementById(id)); });
    var dock = $('#dock');
    new IntersectionObserver(function (es) { var e = es[0]; dock.classList.toggle('on', !e.isIntersecting && e.boundingClientRect.top < 0); }).observe($('.hero .actions'));
  }

  /* ---------- map: loads from Google only on tap ---------- */
  $('#mapBtn').addEventListener('click', function () {
    var f = document.createElement('iframe');
    f.title = 'Map: 109 Langerman Drive, Kensington, Johannesburg';
    f.loading = 'lazy'; f.referrerPolicy = 'no-referrer-when-downgrade';
    f.src = 'https://www.google.com/maps?q=109+Langerman+Drive,+Kensington,+Johannesburg,+2094&output=embed';
    var m = $('#map'); m.innerHTML = ''; m.appendChild(f);
  });

  /* ---------- lite switch ---------- */
  var lite = $('#lite');
  function paintLite() { var on = root.getAttribute('data-tier') === 'low'; lite.setAttribute('aria-pressed', on); lite.textContent = 'Lite mode: ' + (on ? 'on' : 'off'); }
  lite.addEventListener('click', function () {
    var on = root.getAttribute('data-tier') !== 'low';
    if (on) { root.setAttribute('data-tier', 'low'); store('aoh-tier', 'low'); } else { root.setAttribute('data-tier', 'high'); store('aoh-tier', ''); }
    paintLite(); window.dispatchEvent(new Event('aoh:tier'));
  });
  paintLite();

  /* ---------- loader: gold leaf follows the real load; lifts only when everything is decoded and the wall has drawn ---------- */
  var ld = $('#loader'), gilt = $('.ld-gilt', ld), pctEl = $('#ld-pct'), t0 = performance.now();
  var total = 0, done = 0, shown = 0, finished = false;
  function task(p, cap) {
    total++;
    var t = new Promise(function (res) { var to = setTimeout(res, cap); Promise.resolve(p).then(function () { clearTimeout(to); res(); }, function () { clearTimeout(to); res(); }); });
    return t.then(function () { done++; });
  }
  var jobs = [];
  if (document.fonts && document.fonts.ready) jobs.push(task(document.fonts.ready, 6000));
  $$('img[src]').forEach(function (im) {
    var p = new Promise(function (res) {
      var probe = new Image(); probe.decoding = 'async'; probe.src = im.currentSrc || im.src;
      (probe.decode ? probe.decode() : new Promise(function (r) { probe.onload = r; })).then(res, res);
    });
    jobs.push(task(p, 4000));
  });
  jobs.push(task(new Promise(function (res) {
    if (root.classList.contains('aoh-gl')) return res();
    window.addEventListener('aoh:wall-ready', res, { once: true }); window.addEventListener('aoh:wall-fail', res, { once: true });
  }), 20000));
  // speed tier probe (the same design everywhere; low = still wall, DPR 1)
  jobs.push(task(new Promise(function (res) {
    if (root.getAttribute('data-tier')) return res();
    var ts = [], last = performance.now(), n = 0;
    requestAnimationFrame(function f(t) {
      ts.push(t - last); last = t;
      if (++n < 40) return requestAnimationFrame(f);
      ts.sort(function (a, b) { return a - b; });
      var med = ts[20], mem = navigator.deviceMemory || 4, save = navigator.connection && navigator.connection.saveData;
      root.setAttribute('data-tier', (save || mem <= 2 || med > 30) ? 'low' : med > 20 ? 'mid' : 'high');
      window.dispatchEvent(new Event('aoh:tier')); res();
    });
  }), 4000));
  function tick() {
    if (finished) return;
    var real = total ? done / total : 0, cap = Math.min(1, (performance.now() - t0) / 1400);
    var want = Math.min(real, cap); shown += (want - shown) * .18; if (want - shown < .004) shown = want;
    gilt.style.clipPath = 'inset(0 ' + (100 - shown * 100).toFixed(2) + '% 0 0)';
    pctEl.textContent = Math.round(shown * 100);
    if (shown >= 1) { finished = true; setTimeout(reveal, 160); return; }
    requestAnimationFrame(tick);
  }
  function reveal() {
    ld.classList.add('ld-out'); root.classList.remove('aoh-loading'); measure();
    setTimeout(function () { lamp.classList.add('nudge'); setTimeout(function () { lamp.classList.remove('nudge'); }, 1900); }, 1100); // one sway after the loader: says 'touch me'
    if (window.aohWall && root.classList.contains('aoh-gl')) window.aohWall.intro();
    setTimeout(function () { ld.hidden = true; }, 480);
  }
  requestAnimationFrame(tick);
  setTimeout(function () { if (!finished) { finished = true; reveal(); } }, 60000);
  window.__aohReady = function () { return finished; };
})();
