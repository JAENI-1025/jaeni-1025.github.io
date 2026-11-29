/* Jeong Jaeyoun — Three.js 장면 두 개
   1) 에이전트 구성 체험 (PROGRAMS)  2) 후기 구체 (REVIEWS)
   Three.js는 해당 섹션이 가까워졌을 때만 불러온다. 불러오지 못하면 두 블록은 숨겨진 채로 남는다. */
(() => {
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const fine = matchMedia('(pointer: fine)').matches;
  const THREE_URL = 'https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js';
  const ACCENT = 0x2F45FF, INK = 0x14140F;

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

  /* ═════════ 1) 에이전트 구성 체험 ═════════ */
  function initLab(root) {
    const wrap = root.querySelector('.lab__stage');
    const labelBox = root.querySelector('.lab__labels');
    const statusEl = root.querySelector('.lab__status');
    const descEl = root.querySelector('.lab__desc');
    const stage = makeStage(wrap, 30);
    const { scene, camera } = stage;

    scene.add(new THREE.AmbientLight(0xffffff, 0.78));
    const sun = new THREE.DirectionalLight(0xffffff, 0.62);
    sun.position.set(3, 5, 8); scene.add(sun);
    const group = new THREE.Group(); scene.add(group);

    // u: 흐름 방향(-1 → 1), v: 흐름에 수직인 방향
    const MODES = {
      single: {
        desc: '에이전트 하나가 도구를 쓰면서 처음부터 끝까지 처리합니다. 단계가 짧고 단순한 업무에 맞습니다.',
        nodes: [
          { id: 'task', label: '업무 요청', kind: 'io', u: -1, v: 0 },
          { id: 'agent', label: 'AI Agent', kind: 'agent', u: 0, v: 0.15 },
          { id: 'doc', label: '사내 문서', kind: 'tool', u: -0.38, v: -0.9 },
          { id: 'tool', label: '외부 도구', kind: 'tool', u: 0.38, v: -0.9 },
          { id: 'out', label: '결과물', kind: 'io', u: 1, v: 0 },
        ],
        demo: [['task', 'agent'], ['agent', 'doc'], ['agent', 'tool'], ['agent', 'out']],
      },
      multi: {
        desc: '총괄 에이전트가 일을 나누고, 역할별 에이전트가 각자 맡은 부분을 처리합니다. 단계가 많고 역할이 갈리는 업무에 맞습니다.',
        nodes: [
          { id: 'task', label: '업무 요청', kind: 'io', u: -1, v: 0 },
          { id: 'lead', label: '총괄 에이전트', kind: 'agent', u: -0.42, v: 0 },
          { id: 'a1', label: '조사 에이전트', kind: 'agent', u: 0.25, v: 0.95 },
          { id: 'a2', label: '작성 에이전트', kind: 'agent', u: 0.25, v: 0 },
          { id: 'a3', label: '검토 에이전트', kind: 'agent', u: 0.25, v: -0.95 },
          { id: 'out', label: '결과물', kind: 'io', u: 1, v: 0 },
        ],
        demo: [['task', 'lead'], ['lead', 'a1'], ['lead', 'a2'], ['lead', 'a3'], ['a1', 'out'], ['a2', 'out'], ['a3', 'out']],
      },
    };

    const sphereGeo = new THREE.SphereGeometry(1, 40, 28);
    const tubeGeo = new THREE.CylinderGeometry(1, 1, 1, 10, 1, true);
    const dotGeo = new THREE.SphereGeometry(0.075, 14, 10);
    const matOn = new THREE.MeshBasicMaterial({ color: 0x8894FF });
    const matOff = new THREE.MeshBasicMaterial({ color: 0xC9C9BF });
    const matDot = new THREE.MeshBasicMaterial({ color: ACCENT });
    const UP = new THREE.Vector3(0, 1, 0);
    const tmpA = new THREE.Vector3(), tmpB = new THREE.Vector3(), scr = new THREE.Vector3();

    let mode = 'single', vertical = false;
    let nodes = [], edges = [], byId = {};
    let selected = null, dragFrom = null, hoverNode = null, demoTimers = [];

    const rubber = new THREE.Mesh(tubeGeo, new THREE.MeshBasicMaterial({ color: ACCENT, transparent: true, opacity: 0.55 }));
    rubber.visible = false; group.add(rubber);

    function place(mesh, a, b, radius) {
      tmpA.subVectors(b, a);
      const len = tmpA.length() || 0.0001;
      mesh.position.copy(a).addScaledVector(tmpA, 0.5);
      mesh.scale.set(radius, len, radius);
      mesh.quaternion.setFromUnitVectors(UP, tmpA.normalize());
    }
    function nodePos(n) {
      return vertical ? n.mesh.position.set(n.v * 1.45, -n.u * 3.3, n.z) : n.mesh.position.set(n.u * 4, n.v * 1.6, n.z);
    }
    function layout() {
      nodes.forEach(nodePos);
      edges.forEach(e => place(e.mesh, e.a.mesh.position, e.b.mesh.position, 0.028));
    }

    function clearEdges() {
      demoTimers.forEach(clearTimeout); demoTimers = [];
      edges.forEach(e => { group.remove(e.mesh); e.dots.forEach(d => group.remove(d)); });
      edges = [];
    }
    function build(m) {
      clearEdges();
      nodes.forEach(n => { group.remove(n.mesh); n.el.remove(); });
      mode = m; selected = null;
      nodes = MODES[m].nodes.map((d, i) => {
        const color = d.kind === 'agent' ? ACCENT : d.kind === 'tool' ? 0xFFFFFF : INK;
        const mesh = new THREE.Mesh(sphereGeo, new THREE.MeshStandardMaterial({ color, roughness: 0.42, metalness: 0.05 }));
        const r = d.kind === 'agent' ? 0.42 : d.kind === 'tool' ? 0.3 : 0.36;
        mesh.scale.setScalar(r);
        group.add(mesh);
        const el = document.createElement('span');
        el.className = 'lab__label lab__label--' + d.kind; el.textContent = d.label;
        labelBox.appendChild(el);
        return { ...d, mesh, el, r, z: ((i % 3) - 1) * 0.35, pulse: 0 };
      });
      byId = Object.fromEntries(nodes.map(n => [n.id, n]));
      descEl.textContent = MODES[m].desc;
      root.querySelectorAll('[data-mode]').forEach(b => {
        const on = b.dataset.mode === m;
        b.classList.toggle('is-on', on); b.setAttribute('aria-pressed', on);
      });
      layout(); update();
    }

    function toggleEdge(a, b) {
      const i = edges.findIndex(e => (e.a === a && e.b === b) || (e.a === b && e.b === a));
      if (i >= 0) {
        const e = edges[i];
        group.remove(e.mesh); e.dots.forEach(d => group.remove(d));
        edges.splice(i, 1);
      } else {
        const mesh = new THREE.Mesh(tubeGeo, matOff);
        const dots = [0, 0.5].map(t => { const d = new THREE.Mesh(dotGeo, matDot); d.userData.t = t; d.visible = false; group.add(d); return d; });
        group.add(mesh);
        edges.push({ a, b, mesh, dots, active: false, from: a, to: b });
        a.pulse = b.pulse = 1;
      }
      layout(); update();
    }

    // 업무 요청에서 닿는 곳까지만 흐른다
    function update() {
      const dist = new Map([[byId.task, 0]]);
      const queue = [byId.task];
      while (queue.length) {
        const n = queue.shift();
        edges.forEach(e => {
          const other = e.a === n ? e.b : e.b === n ? e.a : null;
          if (other && !dist.has(other)) { dist.set(other, dist.get(n) + 1); queue.push(other); }
        });
      }
      edges.forEach(e => {
        e.active = dist.has(e.a) && dist.has(e.b);
        if (e.active) {
          const fwd = dist.get(e.a) <= dist.get(e.b);
          e.from = fwd ? e.a : e.b; e.to = fwd ? e.b : e.a;
        }
        e.mesh.material = e.active ? matOn : matOff;
        e.dots.forEach(d => { d.visible = e.active && !reduced; });
      });
      const done = dist.has(byId.out);
      byId.out.mesh.material.color.setHex(done ? ACCENT : INK);
      byId.out.el.classList.toggle('is-done', done);
      root.classList.toggle('is-done', done);
      const n = edges.length;
      if (!n) {
        statusEl.textContent = fine
          ? '노드에서 다른 노드로 끌어서 선을 이어 보세요. 같은 선을 다시 이으면 지워집니다.'
          : '노드 두 개를 차례로 눌러 선을 이어 보세요. 같은 선을 다시 이으면 지워집니다.';
      } else if (done) {
        const noTool = mode === 'single' && !dist.has(byId.doc) && !dist.has(byId.tool);
        statusEl.textContent = `업무가 결과물까지 이어졌습니다 · 연결 ${n}개` + (noTool ? ' · 문서나 도구도 이어 보세요.' : '');
      } else {
        statusEl.textContent = `연결 ${n}개 · 아직 결과물까지 이어지지 않았습니다.`;
      }
    }

    function pick(p) {
      let best = null, bestD = 1e9;
      nodes.forEach(n => {
        n.mesh.getWorldPosition(tmpB);
        toScreen(tmpB, stage, scr);
        const d = Math.hypot(scr.x - p.x, scr.y - p.y);
        if (d < 40 && d < bestD) { best = n; bestD = d; }
      });
      return best;
    }
    function setSelected(n) {
      selected = n;
      nodes.forEach(m => m.el.classList.toggle('is-selected', m === n));
    }
    function setHover(n) {
      if (n === hoverNode) return;
      hoverNode = n;
      document.body.classList.toggle('is-hovering', !!n);
    }

    let downAt = null;
    wrap.addEventListener('pointerdown', e => {
      const p = localPoint(e, wrap), n = pick(p);
      downAt = p;
      if (!n) { setSelected(null); return; }
      if (e.pointerType !== 'touch') {         // 터치에서는 끌기 대신 차례로 누르기
        dragFrom = n; wrap.setPointerCapture(e.pointerId); e.preventDefault();
      } else dragFrom = n;
    });
    wrap.addEventListener('pointermove', e => {
      const p = localPoint(e, wrap);
      mouse.x = (p.x / stage.w) * 2 - 1; mouse.y = (p.y / stage.h) * 2 - 1;
      if (dragFrom && e.pointerType !== 'touch' && downAt && Math.hypot(p.x - downAt.x, p.y - downAt.y) > 6) {
        // 포인터 위치를 노드 평면(그룹 기준 z=0)으로 옮겨 고무줄 선을 그린다
        tmpA.set(mouse.x, -mouse.y, 0.5).unproject(camera).sub(camera.position).normalize();
        const t = -camera.position.z / tmpA.z;
        tmpB.copy(camera.position).addScaledVector(tmpA, t);
        group.worldToLocal(tmpB);
        rubber.visible = true;
        place(rubber, dragFrom.mesh.position, tmpB, 0.022);
      }
      if (e.pointerType !== 'touch') setHover(pick(p));
    });
    function endDrag(e) {
      if (!dragFrom) return;
      const p = localPoint(e, wrap), n = pick(p), from = dragFrom;
      dragFrom = null; rubber.visible = false;
      if (n && n !== from) { toggleEdge(from, n); setSelected(null); }
      else if (n === from) {
        if (selected && selected !== n) { toggleEdge(selected, n); setSelected(null); }
        else setSelected(selected === n ? null : n);
      }
    }
    wrap.addEventListener('pointerup', endDrag);
    wrap.addEventListener('pointercancel', () => { dragFrom = null; rubber.visible = false; });
    wrap.addEventListener('pointerleave', () => { setHover(null); mouse.x = mouse.y = 0; });

    root.querySelectorAll('[data-mode]').forEach(b => b.addEventListener('click', () => build(b.dataset.mode)));
    root.querySelector('[data-act="clear"]').addEventListener('click', () => { clearEdges(); setSelected(null); update(); });
    root.querySelector('[data-act="demo"]').addEventListener('click', () => {
      clearEdges(); setSelected(null); update();
      MODES[mode].demo.forEach(([a, b], i) => {
        demoTimers.push(setTimeout(() => toggleEdge(byId[a], byId[b]), reduced ? 0 : 320 * (i + 1)));
      });
    });

    const mouse = { x: 0, y: 0 };
    stage.onResize = (w, h) => {
      vertical = w < 600;
      const W = vertical ? 4.9 : 10.6, H = vertical ? 8.6 : 5.0;
      const t = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
      camera.position.set(0, 0, Math.max(H / 2 / t, W / 2 / (t * (w / h))));
      layout();
    };
    stage.onFrame = (dt, t) => {
      if (!reduced) {
        group.rotation.y += (mouse.x * 0.2 - group.rotation.y) * 0.06;
        group.rotation.x += (mouse.y * 0.12 + Math.sin(t * 0.6) * 0.025 - group.rotation.x) * 0.06;
      }
      group.updateMatrixWorld();
      nodes.forEach(n => {
        n.pulse = Math.max(0, n.pulse - dt * 2.4);
        const s = n.r * (1 + n.pulse * 0.25 + (n === selected ? 0.14 : 0) + (n === hoverNode ? 0.08 : 0));
        n.mesh.scale.setScalar(s);
        n.mesh.getWorldPosition(tmpB);
        toScreen(tmpB, stage, scr);
        n.el.style.transform = `translate(-50%, 0) translate(${scr.x.toFixed(1)}px, ${(scr.y + 30 + n.r * 26).toFixed(1)}px)`;
      });
      edges.forEach(e => {
        if (!e.active) return;
        e.dots.forEach(d => {
          d.userData.t = (d.userData.t + dt * 0.55) % 1;
          d.position.lerpVectors(e.from.mesh.position, e.to.mesh.position, d.userData.t);
        });
      });
    };

    build('single');
    stage.resize();
    root.hidden = false;
  }

  /* ═════════ 2) 후기 구체 ═════════ */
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
    group.add(new THREE.Points(qGeo, new THREE.PointsMaterial({ size: 0.24, map: dotTex, vertexColors: true, transparent: true, alphaTest: 0.3, depthWrite: false })));

    const ring = new THREE.Sprite(new THREE.SpriteMaterial({ map: ringTex, transparent: true, depthWrite: false }));
    group.add(ring);

    let filter = 'all', list = quotes, current = null, hover = null;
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
    let focusing = false, idleAt = 0;
    function show(q, focus) {
      current = q;
      textEl.textContent = q.text;
      tagEl.textContent = q.cat === 'rest' ? '총평' : CATS[q.cat].label;
      countEl.textContent = `${list.indexOf(q) + 1} / ${list.length}`;
      ring.position.copy(q.p).multiplyScalar(1.01);
      if (focus) {
        targetQ.setFromUnitVectors(q.p.clone().normalize(), FRONT);
        focusing = true;
      }
      idleAt = performance.now() + 7000;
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
      show(list.includes(current) ? current : list[0], true);
    }
    root.querySelectorAll('[data-filter]').forEach(b => b.addEventListener('click', () => setFilter(b.dataset.filter)));
    root.querySelector('[data-step="-1"]').addEventListener('click', () => show(list[(list.indexOf(current) - 1 + list.length) % list.length], true));
    root.querySelector('[data-step="1"]').addEventListener('click', () => show(list[(list.indexOf(current) + 1) % list.length], true));

    const v = new THREE.Vector3(), scr = new THREE.Vector3();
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
          idleAt = performance.now() + 3000;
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

    stage.onFrame = (dt, t) => {
      if (focusing) {
        group.quaternion.slerp(targetQ, reduced ? 1 : 0.09);
        if (group.quaternion.angleTo(targetQ) < 0.01) focusing = false;
      } else if (!drag && !reduced && performance.now() > idleAt) {
        spin(dt * 0.12, 0);
      }
      const s = 0.3 + (reduced ? 0 : Math.sin(t * 3) * 0.035);
      ring.scale.set(s, s, 1);
    };

    group.quaternion.setFromAxisAngle(AX, 0.25);
    paint();
    noteEl.textContent = CATS.all.note;
    show(quotes[0], true);
    stage.resize();
    root.hidden = false;
    document.getElementById('reviews').classList.add('has-globe');
  }

  /* ═════════ 시작 ═════════ */
  if (!webglOK()) return;
  const lab = document.getElementById('agentLab');
  const globe = document.getElementById('reviewGlobe');
  // 후기 띠가 복제되기 전의 원문 목록을 먼저 잡아 둔다
  const quoteEls = [...document.querySelectorAll('#quotes .quotes__track li:not([aria-hidden])')];
  if (lab) whenNear(lab.parentElement, () => loadThree().then(() => initLab(lab)).catch(() => {}));
  if (globe && quoteEls.length) whenNear(globe.parentElement, () => loadThree().then(() => initGlobe(globe, quoteEls)).catch(() => {}));
})();
