/* Jeong Jaeyoun — AX instructor site interactions */
(() => {
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const finePointer = matchMedia('(pointer: fine)').matches;

  /* ───── 커스텀 커서 ─────
     점은 마우스 이벤트에서 바로 옮기고, 링만 한 박자 늦게 따라온다.
     스크립트가 여기까지 와야 기본 커서를 숨기므로(has-cursor), 문제가 생겨도 커서가 사라지지 않는다 */
  const dot = document.querySelector('.cursor-dot');
  const ring = document.querySelector('.cursor-ring');
  if (finePointer && dot && ring) {
    let mx = 0, my = 0, rx = 0, ry = 0, started = false, cursorRaf = null;

    function cursorLoop() {
      cursorRaf = null;
      rx += (mx - rx) * 0.16;
      ry += (my - ry) * 0.16;
      ring.style.left = rx + 'px'; ring.style.top = ry + 'px';
      if (Math.abs(mx - rx) > 0.3 || Math.abs(my - ry) > 0.3) {
        cursorRaf = requestAnimationFrame(cursorLoop);
      }
    }
    addEventListener('mousemove', e => {
      mx = e.clientX; my = e.clientY;
      if (!started) {            // 첫 움직임에서 켠다 — 그 전에는 기본 커서가 보인다
        started = true; rx = mx; ry = my;
        document.body.classList.add('has-cursor');
      }
      dot.style.left = mx + 'px'; dot.style.top = my + 'px';
      if (reduced) { ring.style.left = mx + 'px'; ring.style.top = my + 'px'; return; }
      if (cursorRaf === null) cursorRaf = requestAnimationFrame(cursorLoop);
    });
    // 탭을 떠났다 돌아오면 멈춰 있던 프레임 예약을 버리고 다시 시작한다
    document.addEventListener('visibilitychange', () => {
      if (cursorRaf !== null) { cancelAnimationFrame(cursorRaf); cursorRaf = null; }
    });

    document.querySelectorAll('a, button, [data-hover], .note').forEach(el => {
      el.addEventListener('mouseenter', () => document.body.classList.add('is-hovering'));
      el.addEventListener('mouseleave', () => document.body.classList.remove('is-hovering'));
    });
  }

  /* ───── 히어로 글자: 커서 근접 반발 + 스프링 복귀 ───── */
  document.querySelectorAll('.hero__line').forEach(line => {
    const text = line.dataset.text || '';
    line.innerHTML = [...text].map(ch =>
      `<span class="ltr">${ch === ' ' ? '&nbsp;' : ch}</span>`).join('');
  });

  if (finePointer && !reduced) {
    const letters = [...document.querySelectorAll('.hero__name .ltr')]
      .map(el => ({ el, x: 0, y: 0, vx: 0, vy: 0 }));
    let mouse = { x: -9999, y: -9999, inside: false };
    const RADIUS = 130, FORCE = 34, SPRING = 0.11, DAMP = 0.82;
    const heroEl = document.querySelector('.hero');
    let springRaf = null;

    function springLoop() {
      springRaf = null;
      let active = mouse.inside;
      for (const L of letters) {
        const r = L.el.getBoundingClientRect();
        const cx = r.left + r.width / 2, cy = r.top + r.height / 2;
        const dx = cx - mouse.x, dy = cy - mouse.y;
        const dist = Math.hypot(dx, dy);
        if (dist < RADIUS && dist > 0) {
          const p = (1 - dist / RADIUS) * FORCE;
          L.vx += (dx / dist) * p * 0.14;
          L.vy += (dy / dist) * p * 0.14;
        }
        L.vx += -L.x * SPRING; L.vy += -L.y * SPRING;
        L.vx *= DAMP; L.vy *= DAMP;
        L.x += L.vx; L.y += L.vy;
        L.el.style.transform = `translate(${L.x.toFixed(1)}px, ${L.y.toFixed(1)}px)`;
        if (Math.abs(L.x) > 0.1 || Math.abs(L.y) > 0.1 ||
            Math.abs(L.vx) > 0.1 || Math.abs(L.vy) > 0.1) active = true;
      }
      // 커서가 히어로 안에 있거나 글자가 아직 움직이는 동안만 루프 유지
      if (active) springRaf = requestAnimationFrame(springLoop);
    }
    function wakeSpring() {
      if (springRaf === null) springRaf = requestAnimationFrame(springLoop);
    }
    heroEl.addEventListener('mousemove', e => {
      mouse.x = e.clientX; mouse.y = e.clientY; mouse.inside = true;
      wakeSpring();
    });
    heroEl.addEventListener('mouseleave', () => {
      mouse.x = -9999; mouse.y = -9999; mouse.inside = false;
      wakeSpring();
    });
  }

  /* ───── 스크롤 리빌 (IO + 폴백 스윕) ───── */
  const revealEls = new Set(document.querySelectorAll('.reveal'));
  const io = new IntersectionObserver(entries => {
    entries.forEach(en => {
      // 화면에 들어왔거나, 이미 위로 지나친 요소는 바로 표시
      if (en.isIntersecting || en.boundingClientRect.top < 0) {
        en.target.classList.add('is-in');
        io.unobserve(en.target); revealEls.delete(en.target);
      }
    });
  }, { threshold: 0.15 });
  revealEls.forEach(el => io.observe(el));

  // IO가 놓치는 경우(점프 스크롤 등) 대비: 뷰포트에 들어온 요소를 직접 스윕
  let sweepQueued = false;
  function sweepReveals() {
    sweepQueued = false;
    revealEls.forEach(el => {
      if (el.getBoundingClientRect().top < innerHeight * 0.92) {
        el.classList.add('is-in');
        io.unobserve(el); revealEls.delete(el);
      }
    });
  }
  function queueSweep() {
    if (!sweepQueued) { sweepQueued = true; requestAnimationFrame(sweepReveals); }
  }
  addEventListener('scroll', queueSweep, { passive: true });
  addEventListener('resize', queueSweep);
  addEventListener('load', queueSweep);

  /* ───── 숫자 카운트업 ───── */
  const statIO = new IntersectionObserver(entries => {
    entries.forEach(en => {
      if (!en.isIntersecting) return;
      statIO.unobserve(en.target);
      const strongs = en.target.querySelectorAll('strong[data-count]');
      strongs.forEach(s => {
        const target = +s.dataset.count, suffix = s.dataset.suffix || '';
        const decimals = +(s.dataset.decimals || 0);   // 4.76처럼 소수점이 있는 숫자
        if (reduced) { s.textContent = target.toFixed(decimals) + suffix; return; }
        const t0 = performance.now(), DUR = 1400;
        (function tick(t) {
          const p = Math.min((t - t0) / DUR, 1);
          const eased = 1 - Math.pow(1 - p, 3);
          s.textContent = (target * eased).toFixed(decimals) + suffix;
          if (p < 1) requestAnimationFrame(tick);
        })(t0);
      });
    });
  }, { threshold: 0.4 });
  const stats = document.querySelector('.stats');
  if (stats) statIO.observe(stats);

  /* ───── 프로그램 목록: 눌러서 펼치기 (한 번에 하나) ───── */
  const acc = document.getElementById('programAcc');
  if (acc) {
    const accItems = [...acc.querySelectorAll('.acc__item')];
    accItems.forEach(item => {
      const head = item.querySelector('.acc__head');
      head.addEventListener('click', () => {
        const open = !item.classList.contains('is-open');
        accItems.forEach(it => {
          it.classList.toggle('is-open', it === item && open);
          it.querySelector('.acc__head').setAttribute('aria-expanded', it === item && open);
        });
      });
    });
  }

  /* ───── 수업 방식 보드: 메모를 끌어 옮기고, 아래 칸에 담으면 문의 초안이 만들어진다 ───── */
  const board = document.getElementById('board');
  const tray = document.getElementById('tray');
  if (board && tray) {
    const notes = [...board.querySelectorAll('.note')];
    const listEl = tray.querySelector('.tray__list');
    const actions = tray.querySelector('.tray__actions');
    const countEl = tray.querySelector('.tray__count');
    const sendEl = document.getElementById('traySend');
    const copyEl = document.getElementById('trayCopy');
    const picked = [];                                  // 담은 순서대로
    const title = n => n.querySelector('h3').textContent.trim();

    function draft() {
      return ['안녕하세요, 강의 문의드립니다.', '', '관심 있는 수업 방식',
        ...picked.map(n => '- ' + title(n)), '', '대상 인원: ', '희망 일정: ', '다루고 싶은 주제: '].join('\n');
    }
    function render() {
      listEl.textContent = '';
      picked.forEach(n => {
        const li = document.createElement('li');
        li.append(title(n));
        const x = document.createElement('button');
        x.type = 'button'; x.textContent = '×'; x.setAttribute('aria-label', title(n) + ' 빼기');
        x.addEventListener('click', () => toggle(n, false));
        li.append(x); listEl.append(li);
      });
      notes.forEach(n => { const on = picked.includes(n); n.classList.toggle('is-picked', on); n.setAttribute('aria-pressed', on); });
      tray.classList.toggle('has-items', picked.length > 0);
      actions.hidden = !picked.length;
      countEl.textContent = picked.length ? picked.length + '개 담김' : '';
      sendEl.href = 'mailto:jeong08203@gmail.com?subject=' + encodeURIComponent('[강의 문의] 수업 방식 관련') + '&body=' + encodeURIComponent(draft());
      copyEl.textContent = '문의 내용 복사';
    }
    function toggle(n, on) {
      const i = picked.indexOf(n);
      if (on === undefined) on = i < 0;
      if (on && i < 0) picked.push(n); else if (!on && i >= 0) picked.splice(i, 1);
      render();
    }
    copyEl.addEventListener('click', async () => {
      try { await navigator.clipboard.writeText(draft()); copyEl.textContent = '복사했습니다'; }
      catch { copyEl.textContent = '복사하지 못했습니다'; }
    });

    notes.forEach(n => {
      n.tabIndex = 0; n.setAttribute('role', 'button'); n.setAttribute('aria-pressed', 'false');
      n.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); toggle(n); } });
    });

    if (!finePointer) {
      notes.forEach(n => n.addEventListener('click', () => toggle(n)));   // 터치: 눌러서 담기
    } else {
      board.classList.add('is-live');
      tray.querySelector('.tray__guide').textContent = '관심 있는 수업 방식을 여기로 끌어다 놓으세요. 메모를 눌러도 담깁니다.';
      let top = 1;
      const overTray = ev => { const r = tray.getBoundingClientRect(); return ev.clientX >= r.left && ev.clientX <= r.right && ev.clientY >= r.top && ev.clientY <= r.bottom; };
      notes.forEach(note => {
        let tx = 0, ty = 0;
        const setPos = () => { note.style.setProperty('--tx', tx + 'px'); note.style.setProperty('--ty', ty + 'px'); };
        note.addEventListener('pointerdown', e => {
          if (e.button) return;
          e.preventDefault();
          const sx = e.clientX - tx, sy = e.clientY - ty, x0 = e.clientX, y0 = e.clientY;
          let moved = false;
          note.style.zIndex = ++top;          // 마지막에 잡은 메모가 맨 위로
          note.setPointerCapture(e.pointerId);
          const b = board.getBoundingClientRect(), n = note.getBoundingClientRect();
          // 보드 밖으로는 나가지 않게 한다
          const minX = tx + (b.left - n.left), maxX = tx + (b.right - n.right);
          const minY = ty + (b.top - n.top), maxY = ty + (b.bottom - n.bottom);
          const onMove = ev => {
            if (!moved && Math.hypot(ev.clientX - x0, ev.clientY - y0) < 5) return;
            moved = true; note.classList.add('is-dragging');
            tx = Math.min(Math.max(ev.clientX - sx, minX), maxX);
            ty = Math.min(Math.max(ev.clientY - sy, minY), maxY);
            setPos();
            tray.classList.toggle('is-over', overTray(ev));
          };
          const onUp = ev => {
            note.classList.remove('is-dragging'); tray.classList.remove('is-over');
            note.removeEventListener('pointermove', onMove);
            note.removeEventListener('pointerup', onUp);
            note.removeEventListener('pointercancel', onUp);
            if (ev.type !== 'pointerup') return;
            if (!moved) toggle(note);                              // 그냥 누르면 담기/빼기
            else if (overTray(ev)) { tx = ty = 0; setPos(); toggle(note, true); }   // 칸에 놓으면 담고 제자리로
          };
          note.addEventListener('pointermove', onMove);
          note.addEventListener('pointerup', onUp);
          note.addEventListener('pointercancel', onUp);
        });
      });
    }
    render();
  }

  /* ───── 후기 띠: 끊김 없이 흐르도록 한 벌 더 붙인다 ───── */
  document.querySelectorAll('.quotes__track').forEach(track => {
    [...track.children].forEach(li => {
      const copy = li.cloneNode(true);
      copy.setAttribute('aria-hidden', 'true');
      track.appendChild(copy);
    });
  });
  // 파란 바탕(후기 섹션·강조 메모) 위에서는 커서 색을 바꾼다
  document.querySelectorAll('.reviews, .note--accent').forEach(el => {
    el.addEventListener('mouseenter', () => document.body.classList.add('on-accent'));
    el.addEventListener('mouseleave', () => document.body.classList.remove('on-accent'));
  });

  // 후기 섹션이 화면 맨 위(메뉴 자리)를 지나는 동안 메뉴를 흰색으로
  const reviewsEl = document.getElementById('reviews');
  if (reviewsEl) {
    new IntersectionObserver(es => {
      es.forEach(en => document.body.classList.toggle('nav-on-accent', en.isIntersecting));
    }, { rootMargin: '-40px 0px -95% 0px' }).observe(reviewsEl);
  }

  /* ───── 모달 ───── */
  const modal = document.getElementById('modal');
  const modalContent = document.getElementById('modalContent');

  function openModal(key) {
    const tpl = document.getElementById('tpl-' + key);
    if (!tpl) return;
    modalContent.replaceChildren(tpl.content.cloneNode(true));
    modal.hidden = false;
    document.body.classList.add('modal-open');
  }
  function closeModal() {
    modal.hidden = true;
    document.body.classList.remove('modal-open');
    modalContent.querySelectorAll('video').forEach(v => v.pause());
    modalContent.replaceChildren();
  }
  document.querySelectorAll('[data-modal]').forEach(el => {
    el.addEventListener('click', () => openModal(el.dataset.modal));
    // 키보드로도 열 수 있게 (버튼이 아닌 요소에만 필요)
    if (el.tabIndex >= 0 && el.tagName !== 'BUTTON') {
      el.addEventListener('keydown', e => {
        if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openModal(el.dataset.modal); }
      });
    }
  });
  modal.addEventListener('click', e => { if (e.target.closest('[data-close]')) closeModal(); });
  addEventListener('keydown', e => { if (e.key === 'Escape' && !modal.hidden) closeModal(); });

  /* ───── 이메일·전화번호 복사 ───── */
  document.querySelectorAll('[data-copy]').forEach(btn => {
    btn.addEventListener('click', async () => {
      try {
        await navigator.clipboard.writeText(btn.dataset.copy);
        btn.querySelector('.contact__copied').textContent = '복사됐어요 ✓';
      } catch {
        // 복사가 막힌 환경에선 메일 앱·전화 앱으로 넘긴다
        location.href = btn.dataset.fallback;
        return;
      }
      btn.classList.add('is-copied');
      setTimeout(() => btn.classList.remove('is-copied'), 1800);
    });
  });
})();
