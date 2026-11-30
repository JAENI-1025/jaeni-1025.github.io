/* Jeong Jaeyoun — Three.js 장면: 후기 구체 (REVIEWS)
   Three.js는 섹션이 가까워졌을 때만 불러온다. 불러오지 못하면 구체는 숨겨진 채로 남고 후기 띠가 대신 보인다. */
(() => {
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const THREE_URL = 'js/vendor/three.min.js?v=r128';

  let threePromise = null;
  function loadThree() {
    if (window.THREE) return Promise.resolve();
    if (!threePromise) {
      threePromise = new Promise((res, rej) => {
        const s = document.createElement('script');
        s.src = THREE_URL; s.async = true; s.onload = res; s.onerror = rej;
        document.head.appendChild(s);
      });
    }
    return threePromise;
  }
  function webglOK() {
    try {
      const c = document.createElement('canvas');
      return !!(c.getContext('webgl') || c.getContext('experimental-webgl'));
    } catch { return false; }
  }
  function whenNear(el, cb) {
    const io = new IntersectionObserver(es => {
      if (es.some(e => e.isIntersecting)) { io.disconnect(); cb(); }
    }, { rootMargin: '700px 0px' });
    io.observe(el);
  }

  /* 공통 무대: 렌더러·크기 맞춤·화면에 보일 때만 도는 루프 */
  function makeStage(wrap, fov) {
    const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true });
    renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
    renderer.domElement.setAttribute('aria-hidden', 'true');
    wrap.prepend(renderer.domElement);
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(fov, 1, 0.1, 100);
    const stage = { renderer, scene, camera, w: 1, h: 1, onResize: null, onFrame: null };

    function resize() {
      const w = wrap.clientWidth, h = wrap.clientHeight;
      if (!w || !h) return;
      stage.w = w; stage.h = h;
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      if (stage.onResize) stage.onResize(w, h);
      camera.updateProjectionMatrix();
    }
    new ResizeObserver(resize).observe(wrap);

    let visible = false, raf = null, last = 0;
    function loop(t) {
      raf = null;
      const dt = Math.min((t - last) / 1000 || 0, 0.05); last = t;
      if (stage.onFrame) stage.onFrame(dt, t / 1000);
      renderer.render(scene, camera);
      if (visible && !document.hidden) raf = requestAnimationFrame(loop);
    }
    function wake() { if (raf === null && visible && !document.hidden) { last = performance.now(); raf = requestAnimationFrame(loop); } }
    new IntersectionObserver(es => { visible = es[0].isIntersecting; wake(); }).observe(wrap);
    document.addEventListener('visibilitychange', wake);
    stage.resize = resize;
    return stage;
  }

  // 3D 위치 → 무대 안의 화면 좌표(px)
  function toScreen(v, stage, out) {
    out.copy(v).project(stage.camera);
    out.x = (out.x * 0.5 + 0.5) * stage.w;
    out.y = (-out.y * 0.5 + 0.5) * stage.h;
    return out;
  }
  function localPoint(e, el) {
    const r = el.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  }

  /* ═════════ 후기 구체 ═════════ */
  function initGlobe(root, quoteEls) {
    const wrap = root.querySelector('.globe__stage');
    const textEl = root.querySelector('.globe__quote');
    const tagEl = root.querySelector('.globe__tag');
    const countEl = root.querySelector('.globe__count');
    const noteEl = root.querySelector('.globe__note');
    const stage = makeStage(wrap, 35);
    const { scene, camera } = stage;
    camera.position.set(0, 0, 6);
    const group = new THREE.Group(); scene.add(group);

    const N = 689, R = 1.5;
    const CATS = {
      all: { label: '전체', n: N, note: '점 하나가 설문 응답 한 건입니다 · 전체 689건' },
      delivery: { label: '전달력', n: 161, note: '전달력을 좋았던 점으로 꼽은 응답 161건' },
      practice: { label: '실습', n: 169, note: '실습 구성을 좋았던 점으로 꼽은 응답 169건' },
      work: { label: '업무 연계', n: 184, note: '업무 연계를 좋았던 점으로 꼽은 응답 184건' },
    };

    // 항상 같은 배치가 나오도록 고정된 난수
    let seed = 20261130;
    const rand = () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
    const order = [...Array(N).keys()];
    for (let i = N - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [order[i], order[j]] = [order[j], order[i]]; }
    const catOf = new Array(N).fill('rest');
    const members = { delivery: [], practice: [], work: [], rest: [] };
    let k = 0;
    ['delivery', 'practice', 'work'].forEach(c => { for (let i = 0; i < CATS[c].n; i++) { catOf[order[k]] = c; members[c].push(order[k]); k++; } });
    for (; k < N; k++) members.rest.push(order[k]);

    const pos = new Float32Array(N * 3), col = new Float32Array(N * 3);
    const golden = Math.PI * (3 - Math.sqrt(5));
    for (let i = 0; i < N; i++) {
      const y = 1 - (i / (N - 1)) * 2, r = Math.sqrt(1 - y * y), th = golden * i;
      pos[i * 3] = Math.cos(th) * r * R; pos[i * 3 + 1] = y * R; pos[i * 3 + 2] = Math.sin(th) * r * R;
    }

    // 둥근 점·고리 텍스처
    function tex(draw) {
      const c = document.createElement('canvas'); c.width = c.height = 64;
      const g = c.getContext('2d'); draw(g);
      return new THREE.CanvasTexture(c);
    }
    const dotTex = tex(g => { g.fillStyle = '#fff'; g.beginPath(); g.arc(32, 32, 28, 0, 7); g.fill(); });
    const ringTex = tex(g => { g.strokeStyle = '#fff'; g.lineWidth = 5; g.beginPath(); g.arc(32, 32, 26, 0, 7); g.stroke(); });

    const baseGeo = new THREE.BufferGeometry();
    baseGeo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    baseGeo.setAttribute('color', new THREE.BufferAttribute(col, 3));
    group.add(new THREE.Points(baseGeo, new THREE.PointsMaterial({ size: 0.09, map: dotTex, vertexColors: true, transparent: true, alphaTest: 0.3, depthWrite: false })));

    // 후기 원문이 달린 점: 자기 항목의 점들 중에서 고르게 뽑는다
    const used = { delivery: 0, practice: 0, work: 0, rest: 0 };
    const perCat = {};
    quoteEls.forEach(li => { const c = li.dataset.cat || 'rest'; perCat[c] = (perCat[c] || 0) + 1; });
    const quotes = quoteEls.map(li => {
      const cat = li.dataset.cat || 'rest';
      const list = members[cat];
      const idx = list[Math.floor((used[cat]++ + 0.5) * list.length / perCat[cat])];
      return { text: li.textContent.trim(), cat, idx, p: new THREE.Vector3(pos[idx * 3], pos[idx * 3 + 1], pos[idx * 3 + 2]) };
    });
    const qPos = new Float32Array(quotes.length * 3), qCol = new Float32Array(quotes.length * 3);
    quotes.forEach((q, i) => q.p.toArray(qPos, i * 3));
    const qGeo = new THREE.BufferGeometry();
    qGeo.setAttribute('position', new THREE.BufferAttribute(qPos, 3));
    qGeo.setAttribute('color', new THREE.BufferAttribute(qCol, 3));
    group.add(new THREE.Points(qGeo, new THREE.PointsMaterial({ size: 0.19, map: dotTex, vertexColors: true, transparent: true, alphaTest: 0.3, depthWrite: false })));

    const ring = new THREE.Sprite(new THREE.SpriteMaterial({ map: ringTex, transparent: true, depthWrite: false }));
    group.add(ring);

    let filter = 'all', list = quotes, current = null, hover = null;
    const v = new THREE.Vector3(), scr = new THREE.Vector3();
    const LIT = [1, 1, 1], SOFT = [0.74, 0.79, 1], DIM = [0.36, 0.44, 1];
    function paint() {
      for (let i = 0; i < N; i++) {
        const c = filter === 'all' ? SOFT : catOf[i] === filter ? LIT : DIM;
        col[i * 3] = c[0]; col[i * 3 + 1] = c[1]; col[i * 3 + 2] = c[2];
      }
      quotes.forEach((q, i) => {
        const c = filter === 'all' || q.cat === filter ? LIT : DIM;
        qCol[i * 3] = c[0]; qCol[i * 3 + 1] = c[1]; qCol[i * 3 + 2] = c[2];
      });
      baseGeo.attributes.color.needsUpdate = true; qGeo.attributes.color.needsUpdate = true;
    }

    const targetQ = new THREE.Quaternion(), FRONT = new THREE.Vector3(0.0, 0.12, 1).normalize();
    // 자동 넘김: AUTO초마다 다음 후기로. 포인터가 올라와 있거나 끄는 동안에는 멈춘다
    const AUTO = 7, AFTER_TOUCH = 10;
    let focusing = false, settle = 0, wait = AUTO, over = false;
    function show(q, focus, auto) {
      current = q;
      textEl.setAttribute('aria-live', auto ? 'off' : 'polite');
      textEl.textContent = q.text;
      tagEl.textContent = q.cat === 'rest' ? '총평' : CATS[q.cat].label;
      countEl.textContent = `${list.indexOf(q) + 1} / ${list.length}`;
      ring.position.copy(q.p).multiplyScalar(1.01);
      if (focus) {
        targetQ.setFromUnitVectors(q.p.clone().normalize(), FRONT);
        focusing = true;
      }
      seen.add(q);
      if (!auto) settle = 1.2;
      wait = auto ? AUTO : AFTER_TOUCH;
    }
    // 지금 앞면에 보이는 후기 점 중에서 아직 안 나온 것을 고른다.
    // 구체는 오른쪽으로 돌기 때문에 왼쪽 안쪽에 있는 점이 가장 오래 보인다.
    const seen = new Set();
    function pickVisible() {
      const pool = list.filter(q => q !== current);
      if (pool.length && pool.every(q => seen.has(q))) seen.clear();
      let best = null, bestS = -1e9;
      pool.forEach(q => {
        v.copy(q.p).applyQuaternion(group.quaternion);
        if (v.z < 0.55 || Math.abs(v.y) > 1.2 || v.x > 0.5) return;
        const sc = -Math.abs(v.x + 0.7) - Math.abs(v.y) * 0.3 - (seen.has(q) ? 10 : 0);
        if (sc > bestS) { best = q; bestS = sc; }
      });
      return best;
    }
    function setFilter(f) {
      filter = f;
      list = f === 'all' ? quotes : quotes.filter(q => q.cat === f);
      noteEl.textContent = CATS[f].note;
      root.querySelectorAll('[data-filter]').forEach(b => {
        const on = b.dataset.filter === f;
        b.classList.toggle('is-on', on); b.setAttribute('aria-pressed', on);
      });
      paint();
      if (list.includes(current)) return show(current, false);
      const q = pickVisible();
      q ? show(q, false) : show(list[0], true);
    }
    root.querySelectorAll('[data-filter]').forEach(b => b.addEventListener('click', () => setFilter(b.dataset.filter)));
    root.querySelector('[data-step="-1"]').addEventListener('click', () => show(list[(list.indexOf(current) - 1 + list.length) % list.length], true));
    root.querySelector('[data-step="1"]').addEventListener('click', () => show(list[(list.indexOf(current) + 1) % list.length], true));

    function pick(p) {
      let best = null, bestD = 1e9;
      list.forEach(q => {
        v.copy(q.p).applyQuaternion(group.quaternion);
        if (v.z < 0.2) return;                       // 뒷면의 점은 누를 수 없다
        toScreen(v, stage, scr);
        const d = Math.hypot(scr.x - p.x, scr.y - p.y);
        if (d < 22 && d < bestD) { best = q; bestD = d; }
      });
      return best;
    }

    const qx = new THREE.Quaternion(), qy = new THREE.Quaternion();
    const AX = new THREE.Vector3(1, 0, 0), AY = new THREE.Vector3(0, 1, 0);
    function spin(dx, dy) {
      qy.setFromAxisAngle(AY, dx); qx.setFromAxisAngle(AX, dy);
      group.quaternion.premultiply(qy).premultiply(qx);
    }
    let drag = null;
    wrap.addEventListener('pointerdown', e => {
      drag = { x: e.clientX, y: e.clientY, moved: false };
      if (e.pointerType !== 'touch') wrap.setPointerCapture(e.pointerId);
    });
    wrap.addEventListener('pointermove', e => {
      if (drag) {
        const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
        if (drag.moved || Math.hypot(dx, dy) > 5) {
          drag.moved = true; focusing = false;
          spin(dx * 0.006, dy * 0.006);
          drag.x = e.clientX; drag.y = e.clientY;
          settle = 0.8; wait = AFTER_TOUCH;
          wrap.classList.add('is-dragging');
        }
      } else if (e.pointerType !== 'touch') {
        const h = pick(localPoint(e, wrap));
        if (h !== hover) { hover = h; document.body.classList.toggle('is-hovering', !!h); }
      }
    });
    function up(e) {
      if (!drag) return;
      const wasDrag = drag.moved; drag = null; wrap.classList.remove('is-dragging');
      if (!wasDrag) { const q = pick(localPoint(e, wrap)); if (q) show(q, true); }
    }
    wrap.addEventListener('pointerup', up);
    wrap.addEventListener('pointercancel', () => { drag = null; wrap.classList.remove('is-dragging'); });
    wrap.addEventListener('pointerleave', () => { if (hover) { hover = null; document.body.classList.remove('is-hovering'); } });

    root.addEventListener('pointerenter', e => { if (e.pointerType !== 'touch') over = true; });
    root.addEventListener('pointerleave', () => { over = false; wait = Math.min(wait, 3); });
    root.addEventListener('pointerdown', () => { wait = AFTER_TOUCH; });
    root.addEventListener('focusin', () => { over = true; });
    root.addEventListener('focusout', () => { over = false; });

    stage.onFrame = (dt, t) => {
      const paused = over || !!drag || reduced;
      if (focusing) {
        group.quaternion.slerp(targetQ, reduced ? 1 : 0.09);
        if (group.quaternion.angleTo(targetQ) < 0.01) focusing = false;
      } else if (!paused) {
        if (settle > 0) settle -= dt; else spin(dt * 0.12, 0);
      }
      if (!paused && !focusing && list.length > 1 && (wait -= dt) <= 0) {
        const q = pickVisible();
        if (q) show(q, false, true); else wait = 0.4;   // 보이는 점이 없으면 조금 더 돈 뒤에 다시 고른다
      }
      const s = 0.3 + (reduced ? 0 : Math.sin(t * 3) * 0.035);
      ring.scale.set(s, s, 1);
    };

    group.quaternion.setFromAxisAngle(AX, 0.25);
    paint();
    noteEl.textContent = CATS.all.note;
    show(pickVisible() || quotes[0], false, true);
    stage.resize();
    root.hidden = false;
    document.getElementById('reviews').classList.add('has-globe');
  }

  /* ═════════ 시작 ═════════ */
  if (!webglOK()) return;
  const globe = document.getElementById('reviewGlobe');
  // 후기 띠가 복제되기 전의 원문 목록을 먼저 잡아 둔다
  const quoteEls = [...document.querySelectorAll('#quotes .quotes__track li:not([aria-hidden])')];
  if (globe && quoteEls.length) whenNear(globe.parentElement, () => loadThree().then(() => initGlobe(globe, quoteEls)).catch(() => {}));
})();
