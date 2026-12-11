// The mirror wall: their round black mirrors on jute rope, each holding one of their own photos.
// A real mirror's reflection belongs to the room, not to the glass: when a mirror swings on its rope the
// picture stays put and the frame moves over it, and walking past slides the reflection. That is what this does.
import * as THREE from '../vendor/three.module.min.js';

const root = document.documentElement;
const host = document.getElementById('wall');
const canvas = document.getElementById('wallCanvas');
const imgs = [...host.querySelectorAll('.wall-fallback img')];
const N = imgs.length;
const BP = 900;                      // same break as site.css and app.js
const R = 1, ROPE = 1.8, HOOK_Y = 1.8; // ring radius, hook-to-ring-centre, hook height (ring centre rests at y=0)
const TAB = 0.6;                     // rope tabs at +-34 degrees from the top of the ring
const tabs = [[-Math.sin(TAB) * R, Math.cos(TAB) * R], [Math.sin(TAB) * R, Math.cos(TAB) * R]];

const fail = () => { root.classList.remove('aoh-gl'); window.dispatchEvent(new Event('aoh:wall-fail')); };

let renderer = null;
try { renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false, powerPreference: 'high-performance' }); }
catch (e) { renderer = null; }
if (!renderer) fail(); else init().catch(fail);

async function init() {
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.NoToneMapping;
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(28, 1, 0.1, 100);

  // soft studio environment for the satin black frames: grey room, a bright strip of high windows, two spots
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envScene = new THREE.Scene();
  envScene.add(new THREE.Mesh(new THREE.BoxGeometry(12, 12, 12), new THREE.MeshBasicMaterial({ color: 0x6f6b66, side: THREE.BackSide })));
  const strip = new THREE.Mesh(new THREE.PlaneGeometry(9, 1.3), new THREE.MeshBasicMaterial({ color: 0xffffff }));
  strip.position.set(-1.5, 4.6, 3); strip.lookAt(0, 0, 0); envScene.add(strip);
  for (const x of [-2.5, 2.2]) { const s = new THREE.Mesh(new THREE.CircleGeometry(.5, 16), new THREE.MeshBasicMaterial({ color: 0xfff1d6 })); s.position.set(x, 5.5, 1); s.lookAt(0, 0, 0); envScene.add(s); }
  const envTex = pmrem.fromScene(envScene, 0.035).texture;
  scene.environment = envTex;

  const hemi = new THREE.HemisphereLight(0xffffff, 0x8a857c, 1.6); scene.add(hemi);
  const sun = new THREE.DirectionalLight(0xffffff, 1.8); sun.position.set(-3, 5, 6); scene.add(sun);
  const dayHemi = new THREE.Color(0xffffff), nightHemi = new THREE.Color(0xffd3a0);
  const daySun = new THREE.Color(0xfffdf8), nightSun = new THREE.Color(0xffc27c);

  // ---- the wall: same colour as the page token, with the mirrors' soft shadows and, at night, a spot pool per station
  const wallU = {
    uWall: { value: new THREE.Color(0.925, 0.918, 0.898) }, uNight: { value: 0 },
    uRing: { value: Array.from({ length: N }, () => new THREE.Vector2()) },
    uHook: { value: Array.from({ length: N }, () => new THREE.Vector2()) },
    uRope: { value: Array.from({ length: N * 2 }, () => new THREE.Vector4()) },
    uRes: { value: new THREE.Vector2(1, 1) }
  };
  const wallMat = new THREE.ShaderMaterial({
    uniforms: wallU, precision: 'highp', toneMapped: false,
    vertexShader: `varying vec2 vW; void main(){ vec4 w = modelMatrix*vec4(position,1.0); vW = w.xy; gl_Position = projectionMatrix*viewMatrix*w; }`,
    fragmentShader: `precision highp float;
      #define N ${N}
      uniform vec3 uWall; uniform float uNight; uniform vec2 uRing[N]; uniform vec2 uHook[N]; uniform vec4 uRope[N*2]; uniform vec2 uRes;
      varying vec2 vW;
      float segD(vec2 p, vec2 a, vec2 b){ vec2 pa = p-a, ba = b-a; float h = clamp(dot(pa,ba)/dot(ba,ba),0.0,1.0); return length(pa-ba*h); }
      void main(){
        vec2 off = mix(vec2(0.11,-0.12), vec2(0.0,-0.19), uNight);
        float soft = mix(0.17, 0.10, uNight);
        float sh = 0.0, pool = 0.0;
        for (int i = 0; i < N; i++) {
          float d = length(vW - (uRing[i] + off)) - 1.06;
          sh = max(sh, 1.0 - smoothstep(-soft, soft*1.5, d));
          float hd = length(vW - (uHook[i] + off*0.35)) - 0.035;
          sh = max(sh, (1.0 - smoothstep(0.0, 0.05, hd))*0.7);
          vec2 q = (vW - vec2(uHook[i].x, uHook[i].y - 0.75)) * vec2(0.62, 0.46);
          pool += exp(-dot(q,q)*2.6);
        }
        for (int j = 0; j < N*2; j++) {
          float d = segD(vW, uRope[j].xy + off*0.8, uRope[j].zw + off*0.8);
          sh = max(sh, (1.0 - smoothstep(0.0, mix(0.07,0.045,uNight), d))*0.5);
        }
        float v = gl_FragCoord.y / uRes.y;
        float eS = smoothstep(0.0, 0.08, v) * smoothstep(1.0, 0.94, v);
        float eP = smoothstep(0.0, 0.25, v) * smoothstep(1.0, 0.62, v);
        vec3 col = uWall * (1.0 - sh*mix(0.15, 0.32, uNight)*eS);
        col += uNight * min(pool,1.3) * eP * vec3(0.15,0.095,0.04);
        gl_FragColor = vec4(col, 1.0);
      }`
  });
  const wallMesh = new THREE.Mesh(new THREE.PlaneGeometry(80, 14), wallMat);
  wallMesh.position.set(0, 0.4, -0.03);
  scene.add(wallMesh);

  // ---- shared geometry for the mirrors
  const prof = [[R - .012, 0], [R - .012, .055], [R - .004, .07], [R + .02, .074], [R + .062, .072], [R + .074, .06], [R + .076, .012], [R + .07, 0]].map(([x, y]) => new THREE.Vector2(x, y));
  const frameGeo = new THREE.LatheGeometry(prof, 160); frameGeo.rotateX(Math.PI / 2);
  const glassGeo = new THREE.CircleGeometry(R - .006, 128); glassGeo.translate(0, 0, .03);
  const tabGeo = new THREE.TorusGeometry(.05, .014, 10, 24);
  const frameMat = new THREE.MeshStandardMaterial({ color: 0x0f0e0d, metalness: .2, roughness: .46, envMapIntensity: .4, side: THREE.DoubleSide });
  const brassMat = new THREE.MeshStandardMaterial({ color: 0xb48c42, metalness: .9, roughness: .3 });

  // jute rope: twisted strands as a small painted texture (a real material, not a pattern overlay)
  const rc = document.createElement('canvas'); rc.width = 64; rc.height = 64;
  const rx = rc.getContext('2d');
  rx.fillStyle = '#b8925c'; rx.fillRect(0, 0, 64, 64);
  for (let k = -64; k < 128; k += 16) {
    const g = rx.createLinearGradient(k, 0, k + 16, 0);
    g.addColorStop(0, 'rgba(90,62,28,.55)'); g.addColorStop(.45, 'rgba(232,206,150,.55)'); g.addColorStop(1, 'rgba(90,62,28,.55)');
    rx.fillStyle = g; rx.beginPath(); rx.moveTo(k, 0); rx.lineTo(k + 16, 0); rx.lineTo(k + 16 + 32, 64); rx.lineTo(k + 32, 64); rx.fill();
  }
  const ropeTex = new THREE.CanvasTexture(rc); ropeTex.colorSpace = THREE.SRGBColorSpace;
  ropeTex.wrapS = ropeTex.wrapT = THREE.RepeatWrapping; ropeTex.repeat.set(14, 1);
  ropeTex.anisotropy = renderer.capabilities.getMaxAnisotropy();
  const ropeMat = new THREE.MeshStandardMaterial({ map: ropeTex, roughness: .92, metalness: 0 });

  // textures from the (already decoded) photos in the page
  await Promise.all(imgs.map(im => (im.complete && im.naturalWidth) ? im.decode().catch(() => {}) : new Promise(r => { im.addEventListener('load', r, { once: true }); im.addEventListener('error', r, { once: true }); })));
  const maxAniso = renderer.capabilities.getMaxAnisotropy();
  const glassVS = `varying vec2 vW; varying vec2 vL; void main(){ vec4 w = modelMatrix*vec4(position,1.0); vW = w.xy; vL = position.xy; gl_Position = projectionMatrix*viewMatrix*w; }`;
  const glassFS = `precision highp float;
    uniform sampler2D map; uniform vec2 uRest; uniform float uPar; uniform float uYaw; uniform float uNight;
    varying vec2 vW; varying vec2 vL;
    void main(){
      vec2 uv = (vW - uRest)*0.34 + 0.5 + vec2(uPar - uYaw*0.5, 0.0);
      vec3 c = texture2D(map, clamp(uv, 0.003, 0.997)).rgb;
      float r = length(vL);
      c = c*0.95 + vec3(0.0, 0.006, 0.012);
      float s = dot(vL, vec2(0.62, 0.78)) + uYaw*1.6;
      float hl = (1.0 - smoothstep(0.0, 0.42, abs(s - 0.40)))*0.08 + (1.0 - smoothstep(0.0, 0.08, abs(s - 0.80)))*0.05;
      c += hl*(1.0 - 0.65*uNight);
      c *= 1.0 - 0.34*smoothstep(0.83, 1.0, r);
      // (11 Dec, user) night was a heavy amber filter: now the photo stays true, just a touch dimmer and barely warm
      vec3 n = c*vec3(1.0, 0.98, 0.95)*0.88;
      n += vec3(0.035, 0.025, 0.012)*(1.0 - smoothstep(0.0, 1.1, length(vL - vec2(0.0, 0.75))));
      gl_FragColor = vec4(mix(c, n, uNight), 1.0);
    }`;

  const wallGroup = new THREE.Group(); scene.add(wallGroup);
  const mirrors = imgs.map((im, i) => {
    const tex = new THREE.Texture(im); tex.anisotropy = maxAniso; tex.needsUpdate = true;
    tex.minFilter = THREE.LinearMipmapLinearFilter; tex.generateMipmaps = true;
    const u = { map: { value: tex }, uRest: { value: new THREE.Vector2() }, uPar: { value: 0 }, uYaw: { value: 0 }, uNight: { value: 0 } };
    const glass = new THREE.Mesh(glassGeo, new THREE.ShaderMaterial({ uniforms: u, vertexShader: glassVS, fragmentShader: glassFS, precision: 'highp', toneMapped: false }));
    const pivot = new THREE.Group(); pivot.position.set(0, HOOK_Y, 0);
    const inner = new THREE.Group(); inner.rotation.order = 'ZYX'; pivot.add(inner);
    const ring = new THREE.Group(); ring.position.y = -ROPE; inner.add(ring);
    ring.add(new THREE.Mesh(frameGeo, frameMat)); ring.add(glass);
    for (const [tx, ty] of tabs) {
      const t = new THREE.Mesh(tabGeo, frameMat); t.position.set(tx * 1.04, ty * 1.04, .035); t.rotation.z = Math.atan2(ty, tx); ring.add(t);
      const a = new THREE.Vector3(tx * 1.05, ty * 1.05 - ROPE, .04), b = new THREE.Vector3(0, -.02, .05);
      const rope = new THREE.Mesh(new THREE.TubeGeometry(new THREE.LineCurve3(a, b), 1, .021, 10, false), ropeMat);
      inner.add(rope);
    }
    // hook: a brass pin with a round head, fixed to the wall
    const hook = new THREE.Group(); hook.position.set(0, HOOK_Y, 0);
    const pin = new THREE.Mesh(new THREE.CylinderGeometry(.022, .022, .1, 12), brassMat); pin.rotation.x = Math.PI / 2; pin.position.z = .05; hook.add(pin);
    const head = new THREE.Mesh(new THREE.SphereGeometry(.04, 16, 12), brassMat); head.position.z = .1; hook.add(head);
    const node = new THREE.Group(); node.add(pivot, hook); wallGroup.add(node);
    return { node, pivot, inner, u, tex, th: 0, om: 0, yaw: 0, yv: 0 };
  });

  // ---- state
  let follow = false, tgt = 0, S = 2.6, halfW = 3, cur = Math.min(2, N - 1), wallX = -cur * S, wallV = 0, acc = 0, night = root.dataset.theme === 'night' ? 1 : 0, nightT = night;
  let colourUntil = 0, visible = true, running = false, last = 0, t0 = performance.now();
  const wallCol = wallU.uWall.value;
  const readWall = () => {
    const s = getComputedStyle(root).getPropertyValue('--wall').trim();
    let m = s.match(/rgba?\(\s*([\d.]+)[ ,]+([\d.]+)[ ,]+([\d.]+)/);
    if (m) { wallCol.r = m[1] / 255; wallCol.g = m[2] / 255; wallCol.b = m[3] / 255; return; }
    m = s.match(/^#([0-9a-f]{6})$/i);
    if (m) { const v = parseInt(m[1], 16); wallCol.r = (v >> 16 & 255) / 255; wallCol.g = (v >> 8 & 255) / 255; wallCol.b = (v & 255) / 255; }
  };
  readWall();

  const dpr = () => { const t = root.dataset.tier; return t === 'low' ? 1 : t === 'mid' ? 1.25 : Math.min(window.devicePixelRatio || 1, 1.5); };
  function layout() {
    const w = host.clientWidth, h = host.clientHeight; if (!w || !h) return;
    renderer.setPixelRatio(dpr()); renderer.setSize(w, h, false);
    const phone = w < BP; S = phone ? 2.42 : 2.64;
    mirrors.forEach((m, i) => { m.node.position.x = i * S; });
    const aspect = w / h, t = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
    const Hv = 3.5, cy = .4, Wneed = phone ? 3.2 : 3.4;
    const dist = Math.max((Hv / 2) / t, (Wneed / 2) / (t * aspect));
    camera.aspect = aspect; camera.position.set(0, cy, dist); camera.lookAt(0, cy, 0); camera.updateProjectionMatrix();
    halfW = dist * t * aspect;
    wallU.uRes.value.set(canvas.width, canvas.height);
    if (!drag) wallX = -cur * S;
    kick();
  }

  // ---- physics: each mirror is a damped pendulum on its hook; moving the wall makes them lag and swing
  const v2 = new THREE.Vector2();
  function step(dt, t) {
    if (!drag) {
      const a = 34 * (-(follow ? tgt : cur) * S - wallX) - 10.5 * wallV;
      wallV += a * dt; wallX += wallV * dt; acc = a;
    }
    else acc *= .8;
    wallGroup.position.x = wallX;
    night += (nightT - night) * Math.min(1, dt * 2.8);
    if (Math.abs(nightT - night) < .002) night = nightT;
    wallU.uNight.value = night;
    hemi.intensity = 1.6 - 1.25 * night; hemi.color.copy(dayHemi).lerp(nightHemi, night);
    sun.intensity = 1.8 + .5 * night; sun.color.copy(daySun).lerp(nightSun, night);
    sun.position.set(-3 + 3.4 * night, 5 + 1.5 * night, 6 - 2 * night);
    frameMat.envMapIntensity = .4 - .15 * night;
    mirrors.forEach((m, i) => {
      const air = .045 * Math.sin(t * .83 + i * 1.7) + .03 * Math.sin(t * 1.37 + i * .4);
      m.om += (-9.5 * Math.sin(m.th) - 1.05 * m.om - acc * .05 + air) * dt;
      m.th = THREE.MathUtils.clamp(m.th + m.om * dt, -.17, .17);
      m.yv += (-15 * m.yaw - 1.7 * m.yv + m.om * .8) * dt;
      m.yaw = THREE.MathUtils.clamp(m.yaw + m.yv * dt, -.22, .22);
      m.inner.rotation.z = m.th; m.inner.rotation.y = m.yaw;
      const px = wallX + i * S, s = Math.sin(m.th), c = Math.cos(m.th);
      m.u.uRest.value.set(px, HOOK_Y - ROPE);
      m.u.uPar.value = THREE.MathUtils.clamp(px / Math.max(halfW, 1), -1.4, 1.4) * -.04;
      m.u.uYaw.value = m.yaw; m.u.uNight.value = night;
      wallU.uHook.value[i].set(px, HOOK_Y);
      wallU.uRing.value[i].set(px + ROPE * s, HOOK_Y - ROPE * c);
      tabs.forEach(([tx, ty], k) => {
        const lx = tx * 1.05, ly = ty * 1.05 - ROPE;
        v2.set(px + lx * c - ly * s, HOOK_Y + lx * s + ly * c);
        wallU.uRope.value[i * 2 + k].set(v2.x, v2.y, px, HOOK_Y - .02);
      });
    });
    if (performance.now() < colourUntil) readWall();
  }

  function frame(now) {
    if (!visible || document.hidden) { running = false; return; }
    const dt = Math.min(.05, Math.max(0, (now - last) / 1000)); last = now;
    step(dt, (now - t0) / 1000);
    renderer.render(scene, camera);
    requestAnimationFrame(frame);
  }
  function kick() { if (!running && visible && !document.hidden) { running = true; last = performance.now(); requestAnimationFrame(frame); } }

  // ---- input: swipe/drag along the wall (vertical swipes still scroll the page), tap a mirror, brush past with the mouse
  let drag = false, decided = false, sx = 0, sy = 0, sw = 0, vel = 0, lx = 0, lt = 0, pid = null;
  const ndc = new THREE.Vector3();
  const screenOf = i => { ndc.set(wallX + i * S, 0, 0).project(camera); const r = canvas.getBoundingClientRect(); return [r.left + (ndc.x + 1) / 2 * r.width, r.top + (1 - ndc.y) / 2 * r.height, r]; };
  canvas.addEventListener('pointerdown', e => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    pid = e.pointerId; decided = false; drag = false; sx = lx = e.clientX; sy = e.clientY; sw = wallX; vel = 0; lt = performance.now();
  });
  canvas.addEventListener('pointermove', e => {
    if (pid === e.pointerId && !decided) {
      const dx = e.clientX - sx, dy = e.clientY - sy;
      if (Math.abs(dx) > 8 && Math.abs(dx) > Math.abs(dy)) { decided = drag = true; try { canvas.setPointerCapture(pid); } catch (_) {} }
      else if (Math.abs(dy) > 8) { decided = true; pid = null; }
    }
    if (drag && pid === e.pointerId) {
      const now = performance.now(), upp = (2 * halfW) / canvas.clientWidth;
      const nx = THREE.MathUtils.clamp(sw + (e.clientX - sx) * upp, -(N - 1) * S - 1.2, 1.2);
      const v = (nx - wallX) / Math.max(.008, (now - lt) / 1000);
      acc = THREE.MathUtils.clamp((v - vel) * 6, -60, 60); vel = vel * .6 + v * .4;
      wallX = nx; wallV = vel; lt = now; kick();
    } else if (e.pointerType === 'mouse' && pid === null) {
      const now = performance.now(), vx = (e.clientX - lx) / Math.max(.008, (now - lt) / 1000); lx = e.clientX; lt = now;
      mirrors.forEach((m, i) => { const [x, y, r] = screenOf(i), rad = r.height * .36; if (Math.hypot(e.clientX - x, e.clientY - y) < rad) m.om += THREE.MathUtils.clamp(-vx * .0006, -.25, .25); });
      kick();
    }
  });
  const end = e => {
    if (pid !== e.pointerId) return;
    if (drag) {
      const proj = wallX + vel * .22;
      go(Math.round(-proj / S)); tgt = cur; drag = false;
    } else if (!decided && e.type === 'pointerup') {
      let best = -1, bd = 1e9;
      mirrors.forEach((m, i) => { const [x, y] = screenOf(i), d = Math.hypot(e.clientX - x, e.clientY - y); if (d < bd) { bd = d; best = i; } });
      const r = canvas.getBoundingClientRect();
      if (best >= 0 && bd < r.height * .4) {
        if (best !== cur) go(best);
        else { const [x] = screenOf(best); mirrors[best].om += (e.clientX > x ? -1 : 1) * 1.1; kick(); }
      }
    }
    pid = null; decided = false;
  };
  canvas.addEventListener('pointerup', end); canvas.addEventListener('pointercancel', e => { if (drag) go(cur); drag = false; pid = null; });

  // 11 Dec (Arne, phone): no arrows on phones; the wall glides along as the page is scrolled past it (mirrors still swing
  // on their ropes), from the first mirror as it comes on screen to the last as it leaves the top. A sideways swipe still works.
  function onPageScroll() {
    follow = host.clientWidth < BP; if (!follow || drag) return;
    const r = host.getBoundingClientRect(), vh = innerHeight, y = scrollY, mid = r.top + y + r.height / 2;
    const s0 = Math.max(0, mid - vh), s1 = Math.max(s0 + 420, mid - vh * .1);
    tgt = THREE.MathUtils.clamp((y - s0) / (s1 - s0), 0, 1) * (N - 1);
    go(Math.round(tgt)); kick();
  }
  addEventListener('scroll', onPageScroll, { passive: true }); addEventListener('resize', onPageScroll);
  function go(i) {
    const n = THREE.MathUtils.clamp(i, 0, N - 1);
    if (n !== cur) { cur = n; window.dispatchEvent(new CustomEvent('aoh:wall-change', { detail: { i: cur, n: N } })); }
    kick();
  }

  // ---- visibility, size, theme, tier, context loss
  new IntersectionObserver(es => { visible = es[0].isIntersecting; if (visible) kick(); }, { rootMargin: '150px' }).observe(host);
  document.addEventListener('visibilitychange', kick);
  new ResizeObserver(layout).observe(host);
  window.addEventListener('aoh:tier', layout);
  root.addEventListener('transitionend', e => { if (e.target === root) { readWall(); kick(); } });
  canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); running = false; root.classList.remove('aoh-gl'); });
  canvas.addEventListener('webglcontextrestored', () => { mirrors.forEach(m => { m.tex.needsUpdate = true; }); ropeTex.needsUpdate = true; root.classList.add('aoh-gl'); layout(); });

  window.aohWall = {
    go, next: () => go(cur + 1), prev: () => go(cur - 1), get index() { return cur; }, count: N,
    setNight(on) { nightT = on ? 1 : 0; colourUntil = performance.now() + 2600; kick(); setTimeout(() => { readWall(); kick(); }, 1500); setTimeout(() => { readWall(); kick(); }, 2700); },
    intro() { wallX = -cur * S + 1.15 * S; wallV = 0; mirrors.forEach((m, i) => { m.om = .35 * Math.sin(i * 2.1); }); kick(); }
  };

  layout(); onPageScroll();
  renderer.compile(scene, camera);
  step(0, 0); renderer.render(scene, camera);
  root.classList.add('aoh-gl');
  window.dispatchEvent(new CustomEvent('aoh:wall-change', { detail: { i: cur, n: N } }));
  window.dispatchEvent(new Event('aoh:wall-ready'));
  kick();
}
