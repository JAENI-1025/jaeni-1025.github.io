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

  // 클립보드 API가 막힌 환경에서는 숨긴 입력창을 선택해 복사한다
  async function copyText(text) {
    try { await navigator.clipboard.writeText(text); return true; } catch {}
    const ta = document.createElement('textarea');
    ta.value = text; ta.setAttribute('readonly', '');
    ta.style.cssText = 'position:fixed;top:0;left:0;opacity:0;pointer-events:none';
    document.body.appendChild(ta);
    ta.select(); ta.setSelectionRange(0, text.length);
    let ok = false;
    try { ok = document.execCommand('copy'); } catch {}
    ta.remove();
    return ok;
  }

  /* ───── 제안함: 수업 방식(CLASS 메모)과 과정(PROGRAMS)을 담아 CONTACT에서 확정한다 ───── */
  const board = document.getElementById('board');
  const tray = document.getElementById('tray');
  const cart = document.getElementById('cart');
  const basketEl = document.getElementById('basket');
  if (board && tray && cart && basketEl) {
    const notes = [...board.querySelectorAll('.note')];
    const addBtns = [...document.querySelectorAll('.acc__add')];
    const KINDS = [['program', '과정', '관심 있는 과정'], ['method', '수업 방식', '관심 있는 수업 방식']];
    const items = [
      ...addBtns.map(el => ({ kind: 'program', title: el.dataset.program, el })),
      ...notes.map(el => ({ kind: 'method', title: el.querySelector('h3').textContent.trim(), el })),
    ];
    const itemOf = el => items.find(it => it.el === el);
    const picked = [];                                  // 담은 순서대로
    const of = kind => picked.filter(it => it.kind === kind);

    const trayList = tray.querySelector('.tray__list');
    const trayActions = tray.querySelector('.tray__actions');
    const trayCount = tray.querySelector('.tray__count');
    const cartBtn = document.getElementById('cartBtn');
    const cartPanel = document.getElementById('cartPanel');
    const cartCount = cart.querySelector('.cart__count');
    const copyEl = document.getElementById('basketCopy');
    const form = document.getElementById('inquiry');
    const statusEl = document.getElementById('inquiryStatus');
    const API = 'https://jrsgvjtgryyqpjqrvzow.supabase.co/rest/v1/portfolio_inquiries';
    const API_KEY = 'sb_publishable_IiMHvPKvMlgZ2JYbNzoB-Q_A-AwJyh8';   // 공개용 키. 이 표에는 쓰기만 허용돼 있다

    const ymd = d => { const [y, m, dd] = d.split('-'); return `${y}년 ${+m}월 ${+dd}일`; };
    const period = (a, b) => a === b ? ymd(a) : ymd(a) + ' ~ ' + ymd(b);
    function draft() {
      const lines = ['안녕하세요, 협업 제안드립니다.', ''];
      KINDS.forEach(([kind, , heading]) => {
        const list = of(kind);
        if (list.length) lines.push(heading, ...list.map(it => '- ' + it.title), '');
      });
      const f = form.elements;
      const who = [f.org.value.trim(), f.name.value.trim()].filter(Boolean).join(' ');
      if (who) lines.push('보내는 사람: ' + who);
      if (f.date_tbd.checked) lines.push('교육 일정: 미정');
      else if (f.date_from.value && f.date_to.value) lines.push('교육 일정: ' + period(f.date_from.value, f.date_to.value));
      if (f.contact.value.trim()) lines.push('연락처: ' + f.contact.value.trim());
      lines.push('', f.message.value.trim() || '대상 인원: \n희망 일정: \n다루고 싶은 주제: ');
      return lines.join('\n');
    }
    function chip(it) {
      const li = document.createElement('li');
      li.className = 'pick';
      li.append(it.title);
      const x = document.createElement('button');
      x.type = 'button'; x.textContent = '×'; x.setAttribute('aria-label', it.title + ' 빼기');
      x.addEventListener('click', e => { e.stopPropagation(); toggle(it, false); });
      li.append(x);
      return li;
    }
    function fillGroups(box) {
      box.textContent = '';
      KINDS.forEach(([kind, label]) => {
        const list = of(kind);
        if (!list.length) return;
        const g = document.createElement('div'); g.className = 'bk__group';
        const l = document.createElement('span'); l.className = 'bk__label'; l.textContent = label;
        const ul = document.createElement('ul'); ul.className = 'picks';
        list.forEach(it => ul.append(chip(it)));
        g.append(l, ul); box.append(g);
      });
    }
    function setCart(open) {
      cartPanel.hidden = !open;
      cartBtn.setAttribute('aria-expanded', open);
    }
    function render() {
      items.forEach(it => {
        const on = picked.includes(it);
        it.el.setAttribute('aria-pressed', on);
        if (it.kind === 'method') it.el.classList.toggle('is-picked', on);
        else { it.el.classList.toggle('is-on', on); it.el.textContent = on ? '담김 ✓' : '담기'; }
      });
      const methods = of('method');
      trayList.textContent = '';
      methods.forEach(it => trayList.append(chip(it)));
      tray.classList.toggle('has-items', methods.length > 0);
      trayActions.hidden = !methods.length;
      trayCount.textContent = methods.length ? methods.length + '개 담김' : '';

      const n = picked.length;
      cart.hidden = !n;
      if (!n) setCart(false);
      cartCount.textContent = n;
      fillGroups(cart.querySelector('.cart__groups'));

      basketEl.hidden = !n;
      fillGroups(basketEl.querySelector('.basket__groups'));
      copyEl.textContent = '제안 내용 복사';
    }
    function toggle(it, on) {
      const i = picked.indexOf(it);
      if (on === undefined) on = i < 0;
      if (on && i < 0) {
        picked.push(it);
        cartBtn.classList.remove('is-bump'); void cartBtn.offsetWidth; cartBtn.classList.add('is-bump');
      } else if (!on && i >= 0) picked.splice(i, 1);
      render();
    }

    copyEl.addEventListener('click', async () => {
      copyEl.textContent = await copyText(draft()) ? '복사했습니다' : '복사하지 못했습니다';
    });
    const reviewEl = document.getElementById('inquiryReview');
    const reviewStatus = document.getElementById('reviewStatus');
    const confirmBtn = document.getElementById('inquiryConfirm');
    function say(el, msg, error) { el.textContent = msg; el.classList.toggle('is-error', !!error); }
    form.elements.date_from.addEventListener('change', e => {
      const to = form.elements.date_to;
      to.min = e.target.value;
      if (!to.value || to.value < e.target.value) to.value = e.target.value;
    });
    form.elements.date_tbd.addEventListener('change', e => {
      ['date_from', 'date_to'].forEach(n => { form.elements[n].disabled = e.target.checked; });
    });
    form.addEventListener('input', () => { say(statusEl, ''); copyEl.textContent = '제안 내용 복사'; });

    // 1단계: 입력 확인 → 2단계: 내용을 다시 보여 주고 '이대로 보내기'를 눌러야 전송된다
    let pending = null;
    form.addEventListener('submit', e => {
      e.preventDefault();
      const f = form.elements;
      if (f.website.value) return;                       // 자동 입력 프로그램이 채우는 숨은 칸
      const row = {
        org: f.org.value.trim(), name: f.name.value.trim(), contact: f.contact.value.trim(),
        date_tbd: f.date_tbd.checked,
        date_from: f.date_tbd.checked ? null : f.date_from.value, date_to: f.date_tbd.checked ? null : f.date_to.value,
        message: f.message.value.trim(), consent: f.consent.checked,
        programs: of('program').map(it => it.title), methods: of('method').map(it => it.title),
      };
      if (!row.org) { say(statusEl, '소속을 적어 주세요.', true); f.org.focus(); return; }
      if (row.contact.length < 3) { say(statusEl, '회신받을 이메일이나 전화번호를 적어 주세요.', true); f.contact.focus(); return; }
      if (!row.date_tbd && !row.date_from) { say(statusEl, '교육 시작일을 골라 주세요.', true); f.date_from.focus(); return; }
      if (!row.date_tbd && !row.date_to) { say(statusEl, '교육 종료일을 골라 주세요.', true); f.date_to.focus(); return; }
      if (!row.date_tbd && row.date_to < row.date_from) { say(statusEl, '종료일이 시작일보다 빠릅니다.', true); f.date_to.focus(); return; }
      if (!row.message && !picked.length) { say(statusEl, '제안 내용을 적거나 과정·수업 방식을 담아 주세요.', true); f.message.focus(); return; }
      if (!row.consent) { say(statusEl, '개인정보 수집·이용에 동의해 주세요.', true); f.consent.focus(); return; }
      pending = row;
      const lines = [];
      if (row.programs.length) lines.push('관심 있는 과정', ...row.programs.map(t => '- ' + t), '');
      if (row.methods.length) lines.push('관심 있는 수업 방식', ...row.methods.map(t => '- ' + t), '');
      lines.push('보내는 사람: ' + [row.org, row.name].filter(Boolean).join(' '), '연락처: ' + row.contact, '교육 일정: ' + (row.date_tbd ? '미정' : period(row.date_from, row.date_to)));
      if (row.message) lines.push('', row.message);
      reviewEl.querySelector('.inq__review-body').textContent = lines.join('\n');
      say(statusEl, ''); say(reviewStatus, '');
      form.hidden = true; reviewEl.hidden = false;
      reviewEl.querySelector('.inq__review-title').focus({ preventScroll: true });
      reviewEl.scrollIntoView({ block: 'nearest' });
    });
    document.getElementById('inquiryBack').addEventListener('click', () => {
      pending = null; reviewEl.hidden = true; form.hidden = false;
    });
    confirmBtn.addEventListener('click', async () => {
      if (!pending) return;
      confirmBtn.disabled = true; say(reviewStatus, '보내는 중입니다…');
      try {
        const res = await fetch(API, {
          method: 'POST',
          headers: { apikey: API_KEY, 'Content-Type': 'application/json', Prefer: 'return=minimal' },
          body: JSON.stringify(pending),
        });
        if (!res.ok) throw new Error(res.status);
        pending = null;
        reviewEl.hidden = true;
        document.getElementById('inquiryDone').hidden = false;
        picked.length = 0; render();
      } catch {
        say(reviewStatus, '전송하지 못했습니다. 잠시 뒤 다시 시도하시거나 아래 메일·전화로 연락해 주세요.', true);
      } finally { confirmBtn.disabled = false; }
    });
    addBtns.forEach(b => b.addEventListener('click', () => toggle(itemOf(b))));
    cartBtn.addEventListener('click', () => setCart(cartPanel.hidden));
    document.getElementById('trayOpen').addEventListener('click', e => { e.stopPropagation(); setCart(true); });
    cart.querySelector('.cart__go').addEventListener('click', () => setCart(false));
    document.addEventListener('click', e => { if (!cartPanel.hidden && !cart.contains(e.target)) setCart(false); });
    document.addEventListener('keydown', e => { if (e.key === 'Escape') setCart(false); });
    // CONTACT에 들어오면 같은 내용이 화면에 있으므로 떠 있는 제안함은 숨긴다
    const contactEl = document.getElementById('contact');
    if (contactEl) new IntersectionObserver(es => {
      cart.classList.toggle('is-away', es[0].isIntersecting);
      if (es[0].isIntersecting) setCart(false);
    }, { rootMargin: '0px 0px -30% 0px' }).observe(contactEl);

    notes.forEach(n => {
      n.tabIndex = 0; n.setAttribute('role', 'button');
      n.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); toggle(itemOf(n)); } });
    });

    if (!finePointer) {
      notes.forEach(n => n.addEventListener('click', () => toggle(itemOf(n))));   // 터치: 눌러서 담기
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
            if (!moved) toggle(itemOf(note));                                       // 그냥 누르면 담기/빼기
            else if (overTray(ev)) { tx = ty = 0; setPos(); toggle(itemOf(note), true); }   // 칸에 놓으면 담고 제자리로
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
