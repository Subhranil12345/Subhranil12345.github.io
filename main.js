import * as THREE from 'three';

const { gsap, ScrollTrigger } = window;
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
const finePointer = matchMedia('(pointer: fine)').matches;
const isMobile = () => innerWidth <= 820;

if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
scrollTo(0, 0);

/* =========================================================
   1. WebGL — the "voice orb"
   ========================================================= */
const NOISE = /* glsl */ `
vec3 mod289(vec3 x){return x-floor(x*(1.0/289.0))*289.0;}
vec4 mod289(vec4 x){return x-floor(x*(1.0/289.0))*289.0;}
vec4 permute(vec4 x){return mod289(((x*34.0)+1.0)*x);}
vec4 taylorInvSqrt(vec4 r){return 1.79284291400159-0.85373472095314*r;}
float snoise(vec3 v){
  const vec2 C=vec2(1.0/6.0,1.0/3.0);
  const vec4 D=vec4(0.0,0.5,1.0,2.0);
  vec3 i=floor(v+dot(v,C.yyy));
  vec3 x0=v-i+dot(i,C.xxx);
  vec3 g=step(x0.yzx,x0.xyz);
  vec3 l=1.0-g;
  vec3 i1=min(g.xyz,l.zxy);
  vec3 i2=max(g.xyz,l.zxy);
  vec3 x1=x0-i1+C.xxx;
  vec3 x2=x0-i2+C.yyy;
  vec3 x3=x0-D.yyy;
  i=mod289(i);
  vec4 p=permute(permute(permute(i.z+vec4(0.0,i1.z,i2.z,1.0))+i.y+vec4(0.0,i1.y,i2.y,1.0))+i.x+vec4(0.0,i1.x,i2.x,1.0));
  float n_=0.142857142857;
  vec3 ns=n_*D.wyz-D.xzx;
  vec4 j=p-49.0*floor(p*ns.z*ns.z);
  vec4 x_=floor(j*ns.z);
  vec4 y_=floor(j-7.0*x_);
  vec4 x=x_*ns.x+ns.yyyy;
  vec4 y=y_*ns.x+ns.yyyy;
  vec4 h=1.0-abs(x)-abs(y);
  vec4 b0=vec4(x.xy,y.xy);
  vec4 b1=vec4(x.zw,y.zw);
  vec4 s0=floor(b0)*2.0+1.0;
  vec4 s1=floor(b1)*2.0+1.0;
  vec4 sh=-step(h,vec4(0.0));
  vec4 a0=b0.xzyw+s0.xzyw*sh.xxyy;
  vec4 a1=b1.xzyw+s1.xzyw*sh.zzww;
  vec3 p0=vec3(a0.xy,h.x);
  vec3 p1=vec3(a0.zw,h.y);
  vec3 p2=vec3(a1.xy,h.z);
  vec3 p3=vec3(a1.zw,h.w);
  vec4 norm=taylorInvSqrt(vec4(dot(p0,p0),dot(p1,p1),dot(p2,p2),dot(p3,p3)));
  p0*=norm.x;p1*=norm.y;p2*=norm.z;p3*=norm.w;
  vec4 m=max(0.6-vec4(dot(x0,x0),dot(x1,x1),dot(x2,x2),dot(x3,x3)),0.0);
  m=m*m;
  return 42.0*dot(m*m,vec4(dot(p0,x0),dot(p1,x1),dot(p2,x2),dot(p3,x3)));
}
uniform float uTime;
uniform float uAmp;
uniform float uFreq;
float disp(vec3 n){
  float t=uTime;
  float d=snoise(n*uFreq+vec3(0.0,t*0.35,t*0.2));
  d+=0.45*snoise(n*uFreq*2.3-vec3(t*0.42));
  return d*uAmp;
}
`;

// Scene presets: where the orb sits / how it behaves for each section.
const PRESETS = {
  hero:       { x: 1.6,  y: 0.05, scale: 1.15, amp: 0.22, freq: 1.1, dim: 1.0,  ring: 1.0, spin: 0.15, a: '#6ef3c5', b: '#8b7bff' },
  about:      { x: 0.2,  y: 0.0,  scale: 2.2,  amp: 0.16, freq: 0.8, dim: 0.42, ring: 1.6, spin: 0.08, a: '#6ef3c5', b: '#5b4bd6' },
  stats:      { x: -2.0, y: -0.2, scale: 0.95, amp: 0.34, freq: 1.7, dim: 0.85, ring: 1.2, spin: 0.35, a: '#ff9b6a', b: '#8b7bff' },
  experience: { x: 2.4,  y: 0.3,  scale: 0.8,  amp: 0.2,  freq: 1.2, dim: 0.6,  ring: 0.8, spin: 0.2,  a: '#6ef3c5', b: '#8b7bff' },
  work:       { x: 2.7,  y: 1.35, scale: 0.6,  amp: 0.42, freq: 2.1, dim: 0.6,  ring: 2.4, spin: 0.6,  a: '#8b7bff', b: '#6ef3c5' },
  skills:     { x: -2.2, y: 0.0,  scale: 1.0,  amp: 0.26, freq: 1.3, dim: 0.55, ring: 1.0, spin: 0.2,  a: '#6ef3c5', b: '#ff9b6a' },
  side:       { x: 2.2,  y: -0.4, scale: 0.9,  amp: 0.22, freq: 1.0, dim: 0.6,  ring: 1.3, spin: 0.2,  a: '#8b7bff', b: '#6ef3c5' },
  contact:    { x: 1.7,  y: -0.1, scale: 1.4,  amp: 0.3,  freq: 1.2, dim: 1.0,  ring: 1.5, spin: 0.25, a: '#6ef3c5', b: '#8b7bff' },
};

const GL = (() => {
  const canvas = $('#gl');
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  } catch (e) {
    document.documentElement.classList.add('no-webgl');
    return null;
  }
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.setClearColor(0x07080c, 1);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(40, innerWidth / innerHeight, 0.1, 100);
  camera.position.z = 7;

  const U = {
    uTime: { value: 0 },
    uAmp: { value: 0.22 },
    uFreq: { value: 1.1 },
    uDim: { value: 1 },
    uA: { value: new THREE.Color(PRESETS.hero.a) },
    uB: { value: new THREE.Color(PRESETS.hero.b) },
    uC: { value: new THREE.Color('#ff9b6a') },
    uPixel: { value: renderer.getPixelRatio() },
  };

  const orb = new THREE.Group();
  scene.add(orb);

  // --- core mesh: displaced sphere with recomputed normals + fresnel rim
  const detail = isMobile() ? 28 : 56;
  const meshMat = new THREE.ShaderMaterial({
    uniforms: U,
    vertexShader: NOISE + /* glsl */ `
      varying float vD; varying vec3 vN; varying vec3 vV;
      vec3 orth(vec3 n){ return normalize(abs(n.x) > abs(n.z) ? vec3(-n.y, n.x, 0.0) : vec3(0.0, -n.z, n.y)); }
      void main(){
        vec3 n = normalize(position);
        vec3 t = orth(n); vec3 b = normalize(cross(n, t));
        float e = 0.012;
        vec3 n1 = normalize(n + t*e), n2 = normalize(n + b*e);
        float d = disp(n);
        vec3 p0 = n*(1.0+d), p1 = n1*(1.0+disp(n1)), p2 = n2*(1.0+disp(n2));
        vec3 nn = normalize(cross(p1-p0, p2-p0));
        vD = d;
        vec4 mv = modelViewMatrix * vec4(p0, 1.0);
        vN = normalize(normalMatrix * nn);
        vV = normalize(-mv.xyz);
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: /* glsl */ `
      uniform vec3 uA; uniform vec3 uB; uniform vec3 uC; uniform float uDim;
      varying float vD; varying vec3 vN; varying vec3 vV;
      void main(){
        float f = pow(1.0 - max(dot(vN, vV), 0.0), 2.4);
        float diff = max(dot(vN, normalize(vec3(-0.4, 0.7, 0.6))), 0.0);
        vec3 base = mix(uB, uA, smoothstep(-0.25, 0.35, vD));
        vec3 col = base * (0.08 + diff * 0.35);
        col += base * f * 1.25;
        col += uC * smoothstep(0.22, 0.55, vD) * 0.45;
        col += pow(diff, 24.0) * 0.35;
        gl_FragColor = vec4(col * uDim, 1.0);
      }`,
  });
  const mesh = new THREE.Mesh(new THREE.IcosahedronGeometry(1, detail), meshMat);
  orb.add(mesh);

  // --- particle shell on a Fibonacci sphere
  const N = isMobile() ? 3500 : 8000;
  const pPos = new Float32Array(N * 3);
  const pRand = new Float32Array(N);
  const golden = Math.PI * (3 - Math.sqrt(5));
  for (let i = 0; i < N; i++) {
    const y = 1 - (i / (N - 1)) * 2;
    const r = Math.sqrt(1 - y * y);
    const th = golden * i;
    pPos.set([Math.cos(th) * r, y, Math.sin(th) * r], i * 3);
    pRand[i] = Math.random();
  }
  const pGeo = new THREE.BufferGeometry();
  pGeo.setAttribute('position', new THREE.BufferAttribute(pPos, 3));
  pGeo.setAttribute('aRand', new THREE.BufferAttribute(pRand, 1));
  const pMat = new THREE.ShaderMaterial({
    uniforms: U,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    vertexShader: NOISE + /* glsl */ `
      attribute float aRand; uniform float uPixel;
      varying float vD; varying float vR;
      void main(){
        vec3 n = normalize(position);
        float d = disp(n);
        float lift = 1.16 + d * 1.35 + sin(uTime * 0.9 + aRand * 6.2831) * 0.02;
        vD = d; vR = aRand;
        vec4 mv = modelViewMatrix * vec4(n * lift, 1.0);
        gl_PointSize = (10.0 + aRand * 16.0) * uPixel / -mv.z;
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: /* glsl */ `
      uniform vec3 uA; uniform vec3 uB; uniform float uDim;
      varying float vD; varying float vR;
      void main(){
        float r = length(gl_PointCoord - 0.5);
        float a = smoothstep(0.5, 0.0, r);
        vec3 col = mix(uB, uA, smoothstep(-0.2, 0.3, vD + (vR - 0.5) * 0.2));
        gl_FragColor = vec4(col * a * (0.45 + vR * 0.5) * uDim, 1.0);
      }`,
  });
  orb.add(new THREE.Points(pGeo, pMat));

  // --- signal rings
  const rings = new THREE.Group();
  const ringMats = [];
  for (let k = 0; k < 3; k++) {
    const pts = [];
    for (let i = 0; i <= 160; i++) {
      const a = (i / 160) * Math.PI * 2;
      pts.push(new THREE.Vector3(Math.cos(a), Math.sin(a), 0));
    }
    const m = new THREE.LineBasicMaterial({ color: k === 1 ? 0x8b7bff : 0x6ef3c5, transparent: true, opacity: 0.22, blending: THREE.AdditiveBlending, depthWrite: false });
    ringMats.push(m);
    const line = new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints(pts), m);
    line.rotation.set(1.1 + k * 0.35, k * 0.7, 0);
    line.userData.base = 1.55 + k * 0.22;
    rings.add(line);
  }
  orb.add(rings);

  // --- star field
  const S_N = isMobile() ? 900 : 2200;
  const sPos = new Float32Array(S_N * 3);
  const sRand = new Float32Array(S_N);
  for (let i = 0; i < S_N; i++) {
    const r = 9 + Math.random() * 26;
    const u = Math.random() * 2 - 1, th = Math.random() * Math.PI * 2;
    const s = Math.sqrt(1 - u * u);
    sPos.set([Math.cos(th) * s * r, u * r, Math.sin(th) * s * r - 6], i * 3);
    sRand[i] = Math.random();
  }
  const sGeo = new THREE.BufferGeometry();
  sGeo.setAttribute('position', new THREE.BufferAttribute(sPos, 3));
  sGeo.setAttribute('aRand', new THREE.BufferAttribute(sRand, 1));
  const stars = new THREE.Points(sGeo, new THREE.ShaderMaterial({
    uniforms: U, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: /* glsl */ `
      attribute float aRand; uniform float uTime; uniform float uPixel; varying float vA;
      void main(){
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        vA = 0.35 + 0.65 * (0.5 + 0.5 * sin(uTime * (0.6 + aRand * 1.6) + aRand * 40.0));
        gl_PointSize = (18.0 + aRand * 26.0) * uPixel / -mv.z;
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: /* glsl */ `
      varying float vA;
      void main(){ float a = smoothstep(0.5, 0.0, length(gl_PointCoord - 0.5)); gl_FragColor = vec4(vec3(0.72, 0.76, 0.95) * a * vA * 0.55, 1.0); }`,
  }));
  scene.add(stars);

  // --- state: current values lerp towards target every frame
  const cur = { ...PRESETS.hero, intro: 0 };
  const tgt = { ...PRESETS.hero, intro: 0 };
  const colA = new THREE.Color(PRESETS.hero.a), colB = new THREE.Color(PRESETS.hero.b);
  const mouse = { x: 0, y: 0, sx: 0, sy: 0 };
  let curScene = 'hero';
  let mode = 'listening', modeAmp = 0, modeFreq = 0, modeSpeed = 1, velBoost = 0;

  addEventListener('pointermove', (e) => {
    mouse.x = (e.clientX / innerWidth) * 2 - 1;
    mouse.y = -((e.clientY / innerHeight) * 2 - 1);
  }, { passive: true });

  function resize() {
    const w = innerWidth, h = innerHeight;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  }
  addEventListener('resize', resize);
  resize();

  const clock = new THREE.Clock();
  let t = 0;
  renderer.setAnimationLoop(() => {
    const dt = Math.min(clock.getDelta(), 0.05);
    const k = 1 - Math.pow(0.0018, dt); // frame-rate independent damping

    for (const key of ['x', 'y', 'scale', 'amp', 'freq', 'dim', 'ring', 'spin', 'intro']) cur[key] += (tgt[key] - cur[key]) * k;
    U.uA.value.lerp(colA, k);
    U.uB.value.lerp(colB, k);
    mouse.sx += (mouse.x - mouse.sx) * k;
    mouse.sy += (mouse.y - mouse.sy) * k;

    // agent "mode" — listening / thinking / speaking
    const mA = mode === 'thinking' ? 0.06 : mode === 'speaking' ? 0.05 : 0;
    const mF = mode === 'thinking' ? 0.9 : 0;
    const mS = mode === 'thinking' ? 2.2 : mode === 'speaking' ? 1.5 : 1;
    modeAmp += (mA - modeAmp) * k; modeFreq += (mF - modeFreq) * k; modeSpeed += (mS - modeSpeed) * k;
    const speech = mode === 'speaking' ? Math.abs(Math.sin(t * 7.3) * Math.sin(t * 2.1 + 1.3)) * 0.2 : 0;
    velBoost *= 0.92;

    t += dt * modeSpeed * (reduce ? 0.25 : 1);
    U.uTime.value = t;
    U.uAmp.value = cur.amp + modeAmp + speech + velBoost;
    U.uFreq.value = cur.freq + modeFreq;
    U.uDim.value = cur.dim;

    const mobile = isMobile();
    const aspectFit = Math.min(1, camera.aspect / 1.6);
    const px = mobile ? cur.x * 0.25 : cur.x * aspectFit;
    const py = mobile && curScene === 'hero' ? cur.y + 1.15 : cur.y;
    orb.position.set(px + mouse.sx * 0.18, py + mouse.sy * 0.12, 0);
    const sc = cur.scale * (mobile ? 0.75 : 1) * (0.001 + cur.intro);
    orb.scale.setScalar(sc);
    orb.rotation.y += dt * cur.spin;
    orb.rotation.x = mouse.sy * 0.35;
    orb.rotation.z = -mouse.sx * 0.2;

    rings.children.forEach((r, i) => {
      const pulse = 1 + Math.sin(t * 1.3 + i) * 0.03 + speech * 0.6;
      r.scale.setScalar(r.userData.base * cur.ring * pulse);
      r.rotation.z += dt * (0.1 + i * 0.05) * (i % 2 ? -1 : 1);
    });
    ringMats.forEach((m) => (m.opacity = 0.2 * cur.dim));

    stars.rotation.y += dt * 0.012;
    camera.position.x += (mouse.sx * 0.35 - camera.position.x) * k;
    camera.position.y += (mouse.sy * 0.25 - camera.position.y) * k;
    camera.lookAt(0, 0, 0);

    renderer.render(scene, camera);
  });

  return {
    go(name) {
      const p = PRESETS[name];
      if (!p) return;
      curScene = name;
      Object.assign(tgt, p, { intro: tgt.intro });
      colA.set(p.a); colB.set(p.b);
    },
    intro() { tgt.intro = 1; },
    setMode(m) { mode = m; },
    kick(v) { velBoost = Math.min(Math.max(velBoost, Math.abs(v) / 9000), 0.22); },
  };
})();

/* =========================================================
   2. Helpers
   ========================================================= */
function splitChars(el) {
  const text = el.textContent.trim().replace(/\s+/g, ' ');
  el.textContent = '';
  const sr = document.createElement('span');
  sr.className = 'sr-only';
  sr.textContent = text;
  const vis = document.createElement('span');
  vis.setAttribute('aria-hidden', 'true');
  text.split(' ').forEach((word, i, arr) => {
    const w = document.createElement('span');
    w.className = 'w';
    for (const ch of word) {
      const c = document.createElement('span');
      c.className = 'c';
      c.textContent = ch;
      w.appendChild(c);
    }
    vis.appendChild(w);
    if (i < arr.length - 1) vis.appendChild(document.createTextNode(' '));
  });
  el.append(sr, vis);
  return $$('.c', vis);
}

function splitWords(el) {
  const words = el.textContent.trim().split(/\s+/);
  el.innerHTML = words.map((w) => `<span class="sw">${w}</span>`).join(' ');
  return $$('.sw', el);
}

function startClock() {
  const el = $('#clock');
  const fmt = new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Kolkata' });
  const tick = () => (el.textContent = fmt.format(new Date()));
  tick();
  setInterval(tick, 20000);
}

function startAgentCycle() {
  const el = $('#agentState');
  const states = ['listening', 'thinking', 'speaking'];
  let i = 0;
  setInterval(() => {
    i = (i + 1) % states.length;
    el.textContent = `"${states[i]}"`;
    GL && GL.setMode(states[i]);
    if (gsap) gsap.fromTo(el, { opacity: 0, y: 6 }, { opacity: 1, y: 0, duration: 0.4, ease: 'power2.out' });
  }, 3200);
}

/* =========================================================
   3. No-GSAP fallback
   ========================================================= */
startClock();
startAgentCycle();

if (!gsap || !ScrollTrigger) {
  document.documentElement.classList.remove('js');
  document.body.classList.remove('is-loading');
  $('.loader')?.remove();
  GL && GL.intro();
} else {
  gsap.registerPlugin(ScrollTrigger);
  init();
}

/* =========================================================
   4. Motion
   ========================================================= */
function init() {
  const heroChars = $$('.hero__title .split').flatMap(splitChars);
  const titleSplits = $$('.section-title .split, .contact__title .split').map((el) => ({ el, chars: splitChars(el) }));

  // ---------- horizontal work reel (must be created before later triggers)
  const track = $('.work__track');
  const workProgress = $('.work__progress i');
  const mm = gsap.matchMedia();
  mm.add('(min-width: 821px) and (prefers-reduced-motion: no-preference)', () => {
    const dist = () => Math.max(0, track.scrollWidth - innerWidth);
    const reel = gsap.to(track, {
      x: () => -dist(),
      ease: 'none',
      scrollTrigger: {
        trigger: '.work',
        start: 'top top',
        end: () => '+=' + dist(),
        pin: true,
        scrub: 1,
        invalidateOnRefresh: true,
        onUpdate: (s) => gsap.set(workProgress, { scaleX: s.progress }),
      },
    });
    $$('.card', track).forEach((card) => {
      gsap.fromTo(card, { scale: 0.86, opacity: 0.35, y: 50 }, {
        scale: 1, opacity: 1, y: 0, ease: 'none',
        scrollTrigger: { trigger: card, containerAnimation: reel, start: 'left 100%', end: 'left 60%', scrub: true },
      });
    });
  });
  mm.add('(max-width: 820px), (prefers-reduced-motion: reduce)', () => {
    const work = $('.work');
    const vp = $('.work__viewport');
    work.classList.add('no-pin');
    const onScroll = () => {
      const max = vp.scrollWidth - vp.clientWidth;
      gsap.set(workProgress, { scaleX: max > 0 ? vp.scrollLeft / max : 0 });
    };
    vp.addEventListener('scroll', onScroll, { passive: true });
    return () => { work.classList.remove('no-pin'); vp.removeEventListener('scroll', onScroll); };
  });

  // ---------- scene switching + nav highlighting
  const scenes = $$('[data-scene]');
  const navLinks = $$('.nav__links a');
  const setActive = (el) => {
    navLinks.forEach((a) => a.classList.toggle('is-active', el && el.id && a.getAttribute('href') === '#' + el.id));
  };
  scenes.forEach((el, i) => {
    if (i === 0) return;
    ScrollTrigger.create({
      trigger: el,
      start: 'top 60%',
      onEnter: () => { GL && GL.go(el.dataset.scene); setActive(el); },
      onLeaveBack: () => { GL && GL.go(scenes[i - 1].dataset.scene); setActive(scenes[i - 1]); },
    });
  });

  // ---------- page progress + nav hide/show + scroll velocity
  gsap.to('.progress i', { scaleX: 1, ease: 'none', scrollTrigger: { start: 0, end: 'max', scrub: 0.3 } });
  const nav = $('.nav');
  const skewTo = gsap.quickTo('.marquee', 'skewX', { duration: 0.5, ease: 'power3' });
  ScrollTrigger.create({
    start: 0,
    end: 'max',
    onUpdate: (self) => {
      const y = self.scroll();
      nav.classList.toggle('is-scrolled', y > 40);
      nav.classList.toggle('is-hidden', self.direction === 1 && y > 300);
      const v = self.getVelocity();
      GL && GL.kick(v);
      skewTo(gsap.utils.clamp(-8, 8, v / -250));
    },
  });

  // ---------- generic reveals
  const reveals = $$('.reveal').filter((el) => !el.closest('.hero'));
  ScrollTrigger.batch(reveals, {
    start: 'top 90%',
    once: true,
    onEnter: (batch) => gsap.to(batch, { opacity: 1, y: 0, duration: 1.1, ease: 'power3.out', stagger: 0.08, overwrite: true }),
  });

  titleSplits.forEach(({ el, chars }) => {
    gsap.from(chars, {
      yPercent: 115, rotate: 6, duration: 1.1, ease: 'power4.out', stagger: 0.018,
      scrollTrigger: { trigger: el, start: 'top 88%' },
    });
  });

  $$('.role__line').forEach((line) => {
    gsap.to(line, { scaleX: 1, duration: 1.6, ease: 'power3.inOut', scrollTrigger: { trigger: line, start: 'top 88%' } });
  });

  // ---------- about: words light up as you scroll
  const words = splitWords($('.scrub-words'));
  gsap.to(words, {
    opacity: 1, ease: 'none', stagger: 0.1,
    scrollTrigger: { trigger: '.about', start: 'top 65%', end: 'bottom 70%', scrub: true },
  });

  // ---------- counters
  $$('[data-count]').forEach((el) => {
    const end = +el.dataset.count, pre = el.dataset.prefix || '', suf = el.dataset.suffix || '';
    const o = { v: 0 };
    const render = () => (el.textContent = pre + Math.round(o.v).toLocaleString('en-US') + suf);
    render();
    ScrollTrigger.create({
      trigger: el, start: 'top 90%', once: true,
      onEnter: () => gsap.to(o, { v: end, duration: 2.2, ease: 'power3.out', onUpdate: render }),
    });
  });

  // ---------- gauge (inside the horizontal reel, so use IntersectionObserver)
  const gauge = $('.g-fg');
  new IntersectionObserver((entries, io) => {
    entries.forEach((e) => {
      if (e.isIntersecting) {
        gsap.to(gauge, { strokeDashoffset: 301.6 * 0.08, duration: 1.8, ease: 'power3.out' });
        io.disconnect();
      }
    });
  }, { threshold: 0.6 }).observe($('.vis-gauge'));

  // ---------- pointer toys (desktop)
  if (finePointer && !reduce) {
    const cursor = $('.cursor');
    const dx = gsap.quickTo('.cursor__dot', 'x', { duration: 0.08 }), dy = gsap.quickTo('.cursor__dot', 'y', { duration: 0.08 });
    const rx = gsap.quickTo('.cursor__ring', 'x', { duration: 0.45, ease: 'power3' }), ry = gsap.quickTo('.cursor__ring', 'y', { duration: 0.45, ease: 'power3' });
    addEventListener('pointermove', (e) => { dx(e.clientX); dy(e.clientY); rx(e.clientX); ry(e.clientY); }, { passive: true });
    $$('a, button, .card').forEach((el) => {
      el.addEventListener('pointerenter', () => cursor.classList.add('is-hover'));
      el.addEventListener('pointerleave', () => cursor.classList.remove('is-hover'));
    });

    $$('.magnetic').forEach((el) => {
      const mx = gsap.quickTo(el, 'x', { duration: 0.6, ease: 'elastic.out(1, 0.4)' });
      const my = gsap.quickTo(el, 'y', { duration: 0.6, ease: 'elastic.out(1, 0.4)' });
      el.addEventListener('pointermove', (e) => {
        const r = el.getBoundingClientRect();
        mx((e.clientX - (r.left + r.width / 2)) * 0.3);
        my((e.clientY - (r.top + r.height / 2)) * 0.4);
      });
      el.addEventListener('pointerleave', () => { mx(0); my(0); });
    });

    $$('.tilt').forEach((card) => {
      gsap.set(card, { transformPerspective: 900 });
      const tx = gsap.quickTo(card, 'rotationX', { duration: 0.6, ease: 'power3' });
      const ty = gsap.quickTo(card, 'rotationY', { duration: 0.6, ease: 'power3' });
      card.addEventListener('pointermove', (e) => {
        const r = card.getBoundingClientRect();
        ty(((e.clientX - r.left) / r.width - 0.5) * 12);
        tx(-((e.clientY - r.top) / r.height - 0.5) * 12);
      });
      card.addEventListener('pointerleave', () => { tx(0); ty(0); });
    });
  }

  // ---------- smooth anchor scrolling
  $$('a[href^="#"]').forEach((a) => {
    a.addEventListener('click', (e) => {
      const target = $(a.getAttribute('href'));
      if (!target) return;
      e.preventDefault();
      const top = a.getAttribute('href') === '#top' ? 0 : target.getBoundingClientRect().top + scrollY;
      scrollTo({ top, behavior: reduce ? 'auto' : 'smooth' });
    });
  });

  // ---------- preloader → hero intro
  const heroReveals = $$('.hero .reveal');
  gsap.set(heroChars, { yPercent: 115 });

  const heroIntro = () => {
    document.body.classList.remove('is-loading');
    ScrollTrigger.refresh();
    GL && GL.intro();
    gsap.timeline()
      .to(heroChars, { yPercent: 0, duration: 1.3, ease: 'power4.out', stagger: 0.035 })
      .to(heroReveals, { opacity: 1, y: 0, duration: 1, ease: 'power3.out', stagger: 0.09 }, '-=0.9')
      .from('.nav', { yPercent: -100, opacity: 0, duration: 0.9, ease: 'power3.out', clearProps: 'transform,opacity' }, '-=0.9');
  };

  if (reduce) {
    $('.loader').remove();
    gsap.set(heroChars, { yPercent: 0 });
    gsap.set(heroReveals, { opacity: 1, y: 0 });
    document.body.classList.remove('is-loading');
    GL && GL.intro();
    return;
  }

  const count = $('.loader__count');
  const bar = $('.loader__bar i');
  const progress = { v: 0 };
  const fontsReady = Promise.race([document.fonts?.ready ?? Promise.resolve(), new Promise((r) => setTimeout(r, 2500))]);

  gsap.from('.loader__name span', { yPercent: 100, opacity: 0, duration: 1, ease: 'power4.out', stagger: 0.12 });
  gsap.to(progress, {
    v: 100, duration: 1.9, ease: 'power2.inOut',
    onUpdate: () => {
      count.textContent = String(Math.round(progress.v)).padStart(3, '0');
      bar.style.transform = `scaleX(${progress.v / 100})`;
    },
    onComplete: () => fontsReady.then(() => {
      gsap.timeline({ onComplete: () => $('.loader').remove() })
        .to('.loader > *', { y: -40, opacity: 0, duration: 0.6, ease: 'power3.in', stagger: 0.05 })
        .to('.loader', { clipPath: 'inset(0 0 100% 0)', duration: 1.1, ease: 'power4.inOut' }, '-=0.15')
        .add(heroIntro, '-=0.55');
    }),
  });
}
