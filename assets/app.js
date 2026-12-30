/* app.js — 상태, 화면 갱신, 시간 흘리기, 시점 옮기기, PWA 등록.
   모든 변화는 state 를 고치고 refresh() 를 부르는 한 길로만 일어난다. */
var App = (function () {
  'use strict';
  const A = Astro, $ = (id) => document.getElementById(id), KEY = 'astronomy-lab.v1';
  const now = () => Date.now() / 864e5 + 2440587.5;
  const state = { scene: 'clock', step: {}, place: 'seoul', lon: 127.5, boundary: 'ja23', basis: 'app', jd: now(), p: {}, smooth: null };
  const params = {};                                        // 장면마다 따로 갖는 설정
  let saved = null, R = null, playing = null, dirty = true;

  const placeOf = () => { const q = CONTENT.places.find((x) => x.id === state.place) || CONTENT.places[0]; return q.id === 'custom' ? { ...q, name: `동경 ${state.lon.toFixed(1)}°`, lon: state.lon } : q; };
  const scene = () => Scenes.find((s) => s.id === state.scene);
  const read = () => { R = A.readMoment(state.jd, placeOf(), state.boundary); };

  /* ── 상태 바꾸기 ── */
  function setClock(y, m, d, h, mi) { state.jd = A.clockToUT(y, m, d, h, mi, placeOf()); }
  /** 고장을 바꾸면 〈시계 시각〉을 지킨다 — 태어난 시각은 그대로 두고 자리만 옮기는 셈 */
  function setPlace(id, lon) { const c = R.clock; state.place = id; if (lon != null) state.lon = lon; setClock(c.year, c.month, c.day, c.hour, c.minute + c.second / 60); }
  function setYear(y) { const c = R.clock; setClock(y, c.month, Math.min(c.day, 28), c.hour, c.minute); }
  function forget() { saved = null; }
  function goMoment(m) { state.place = m.place; setClock(...m.clock); }

  function save() { try { const keep = saved || { jd: state.jd, place: state.place }; localStorage.setItem(KEY, JSON.stringify({ scene: state.scene, step: state.step, boundary: state.boundary, basis: state.basis, lon: state.lon, ...keep, at: Date.now() })); } catch { /* 저장이 막혀 있어도 앱은 돈다 */ } }
  function restore() { try { const s = JSON.parse(localStorage.getItem(KEY)); if (!s) return; const fresh = Date.now() - s.at < 6 * 36e5; for (const k of ['boundary', 'basis', 'lon', 'place']) if (s[k] != null) state[k] = s[k]; if (Scenes.some((q) => q.id === s.scene)) state.scene = s.scene; if (fresh && Number.isFinite(s.jd)) state.jd = s.jd; } catch { /* 깨진 저장값은 버린다 */ } }

  /* ── 3D ── */
  let gl = null, world, cam, orb, roots = {}, tween = null, W = 1, H = 1;
  function init3d() {
    const T = THREE, stage = $('stage'); Kit.setLayer($('labels'));
    try { gl = new T.WebGLRenderer({ antialias: true, powerPreference: 'low-power' }); } catch { $('nogl').hidden = false; $('play').hidden = $('home').hidden = true; return; }
    gl.setClearColor('#0e1518'); gl.domElement.setAttribute('role', 'img'); gl.domElement.setAttribute('aria-label', '돌려 볼 수 있는 3D 그림'); stage.prepend(gl.domElement);
    world = new T.Scene(); world.add(Kit.stars()); cam = new T.PerspectiveCamera(36, 1, .05, 200);
    orb = new T.OrbitControls(cam, gl.domElement); Object.assign(orb, { enableDamping: true, dampingFactor: .12, enablePan: false, minDistance: 1.6, maxDistance: 34 });
    orb.addEventListener('change', () => { dirty = true; }); orb.addEventListener('start', () => { tween = null; });
    new ResizeObserver(() => { const r = stage.getBoundingClientRect(); if (!r.width || !r.height) return; const old = fit(); W = r.width; H = r.height; size(); const k = fit() / old; if (Number.isFinite(k)) cam.position.sub(orb.target).multiplyScalar(k).add(orb.target); dirty = true; }).observe(stage);
  }
  /** 반지름 1 이 화면에 꽉 차는 거리 */
  const BAR = 46;                                            // 아래 재생 단추가 차지하는 높이
  const fit = () => { const k = Math.tan(cam.fov * Math.PI / 360); return 1 / Math.sin(Math.min(Math.atan(k * Math.max(.3, (H - BAR) / H)), Math.atan(k * cam.aspect))); };
  function size() {
    gl.setPixelRatio(Math.min(devicePixelRatio || 1, 2)); gl.setSize(W, H, false); cam.aspect = W / H;
    cam.setViewOffset(W, H, 0, BAR / 2, W, H); cam.updateProjectionMatrix();   // 그림의 중심을 단추 위쪽 공간의 가운데로
  }
  function root(s) { if (!roots[s.id]) { const g = new THREE.Group(); world.add(g); s.build(g); roots[s.id] = g; } return roots[s.id]; }
  function look(v, quick) {
    if (!gl) return; if (typeof v === 'function') v = v(state, R);
    const t = new THREE.Vector3(...(v.target || [0, 0, 0])), d = v.r * fit();
    if (quick || matchMedia('(prefers-reduced-motion:reduce)').matches) { orb.target.copy(t); cam.position.copy(Kit.polar(v.az, d, v.el)).add(t); orb.update(); tween = null; dirty = true; return; }
    const rel = cam.position.clone().sub(orb.target), d0 = rel.length(), el0 = Math.asin(rel.y / d0) / Kit.RAD; let az0 = Math.atan2(-rel.z, rel.x) / Kit.RAD;
    az0 = v.az + ((az0 - v.az + 540) % 360 + 360) % 360 - 180;
    tween = { t0: performance.now(), az0, el0, d0, tg0: orb.target.clone(), v, d, t };
  }
  const stepView = () => { const s = scene(), q = s.steps[state.step[s.id] || 0]; return q.view || s.view; };

  let last = 0, liveAt = 0;
  function frame(ts) {
    requestAnimationFrame(frame); const dt = Math.min(.1, (ts - last) / 1000 || 0); last = ts;
    if (playing) advance(dt);
    if (!gl) return;
    if (tween) { const k = Math.min(1, (ts - tween.t0) / 800), e = k < .5 ? 4 * k ** 3 : 1 - (-2 * k + 2) ** 3 / 2, m = (a, b) => a + (b - a) * e; orb.target.lerpVectors(tween.tg0, tween.t, e); cam.position.copy(Kit.polar(m(tween.az0, tween.v.az), m(tween.d0, tween.d), m(tween.el0, tween.v.el))).add(orb.target); dirty = true; if (k >= 1) tween = null; }
    orb.update();
    if (dirty) { dirty = false; gl.render(world, cam); const h = $('hud'), b = H - 52; Kit.layoutLabels(cam, W, H, [[0, 0, h.offsetLeft + h.offsetWidth + 4, h.offsetTop + h.offsetHeight], [0, b, $('play').offsetWidth + 14, H], [W - 84, b, W, H]]); }
  }

  /* ── 시간 흘리기 ── */
  const SPEED = { day: 1 / 20, month: 2.2, year: 16 }, PLAY = { clock: ['day', 'year'], dial: ['day', 'year'], eot: ['year'], orbit: ['year'], moon: ['month', 'year'], history: [] }, PNAME = { day: '하루 재생', month: '한 달 재생', year: '한 해 재생', eon: '세월 재생', lift: '탑 세우기', tilt: '기울기 재생', nut: '장동 재생', wob: '극운동 재생' };
  function advance(dt) {
    if (scene().flow) { scene().flow(playing.kind, dt, state, R); return refresh(true); }   // 기준 순간은 건드리지 않는다
    forget();
    if (playing.kind === 'year') { playing.acc += dt * SPEED.year; state.smooth = playing.base + playing.acc; state.jd = playing.base + Math.floor(playing.acc); }   // 시계 시각은 지키고 날짜만 넘긴다
    else { state.jd += dt * SPEED[playing.kind]; state.smooth = null; }
    if (state.jd > A.toJD(2100, 1, 1)) return play(null);
    refresh(true);
  }
  function play(kind) { playing = kind && (!playing || playing.kind !== kind) ? { kind, base: state.jd, acc: 0 } : null; if (!playing) state.smooth = null; drawPlay(); refresh(); }
  function drawPlay() {
    const s = scene(), q = s.steps[state.step[s.id] || 0];
    $('play').innerHTML = (s.plays ? s.plays(state) : state.scene === 'moon' && state.p.leap ? ['year'] : PLAY[s.id]).map((k) => `<button class="pill${q.play === k ? ' hint' : ''}" data-act="play" data-v="${k}" aria-pressed="${playing?.kind === k}">${playing?.kind === k ? '멈춤' : PNAME[k]}</button>`).join('');
  }

  /* ── 갱신 ── */
  const put = (el, html) => { if (el._h !== html) { el._h = html; el.innerHTML = html; } };
  function refresh(quick) {
    read(); const s = scene(), c = R.clock;
    if (gl) { const g = root(s); for (const [k, v] of Object.entries(roots)) v.visible = k === s.id; s.update(R, state); void g; dirty = true; put($('hud'), s.hud(R, state)); }
    put($('moment'), `<b>${Fmt.date(c)} ${Fmt.hm(c)}</b><span>${R.place.name}</span>`);
    const t = performance.now(); if (quick && t - liveAt < 160) return; liveAt = t;
    if (gl) { const el = $('live'), open = [...el.querySelectorAll('details')].map((d) => d.open), html = '<h3>' + ({ history: '역대 역법', eot: '한 해의 균시차', orbit: '월주와 절기', axis: '축의 자리', moon: '음력 달력', dial: '읽은 값', clock: '같은 순간을 네 가지로 읽으면' })[s.id] + '</h3>' + s.live(R, state); if (el._h !== html) { const same = el._s === s.id; el._s = s.id; put(el, html); if (same) el.querySelectorAll('details').forEach((d, i) => { d.open = open[i] ?? d.open; }); } }
    syncControls(); if (!playing) save();
  }

  /* ── 조작부 ── */
  const doy = (c) => A.dayNumber(c.year, c.month, c.day) - A.dayNumber(c.year, 1, 1) + 1;
  const BUILTIN = {
    time: { type: 'slider', label: '시각', min: 0, max: 1439, step: 1, get: () => R.clock.hour * 60 + R.clock.minute, set: (s, v) => { const c = R.clock; setClock(c.year, c.month, c.day, 0, v); }, fmt: () => Fmt.hm(R.clock), moment: true },
    date: { type: 'slider', label: '날짜', min: 1, max: 365, step: 1, get: () => doy(R.clock), set: (s, v) => { const c = R.clock; setClock(c.year, 1, v, c.hour, c.minute); }, fmt: () => `${R.clock.month}월 ${R.clock.day}일`, moment: true },
    lon: { type: 'slider', label: '고장의 경도', min: 110, max: 145, step: .1, get: () => R.place.lon, set: (s, v) => setPlace('custom', v), fmt: () => `${R.place.lon.toFixed(1)}° ${state.place === 'custom' ? '' : R.place.name}`, moment: true },
    boundary: { type: 'seg', label: '하루가 바뀌는 때', opts: [['ja23', '子初 밤 11시'], ['midnight', '子正 자정']], get: () => state.boundary, set: (s, v) => { state.boundary = v; }, note: '자평진전 당시 기준은 언제나 자정이다.' },
  };
  let ctls = [];
  const ctlDef = (c) => (typeof c === 'string' ? BUILTIN[c] : c);
  function drawControls() {
    ctls = scene().controls.map(ctlDef).filter((c) => !c.when || c.when(state));
    $('ctl').innerHTML = '<h3>직접 움직여 보기</h3>' + ctls.map((c, i) => {
      if (c.type === 'slider') return `<label class="ctl"><span class="hd"><span>${c.label}</span><b data-o="${i}"></b></span><input type="range" data-i="${i}" min="${c.min}" max="${c.max}" step="${c.step}"></label>`;
      if (c.type === 'toggle') return `<button class="tog" role="switch" data-act="tog" data-v="${i}"><i></i>${c.label}</button>`;
      return `<div class="ctl" role="group" aria-label="${c.label}"><span class="hd"><span>${c.label}</span></span><div class="seg">${c.opts.map(([v, n]) => `<button data-act="seg" data-i="${i}" data-v="${v}">${n}</button>`).join('')}</div>${c.note ? `<span class="note">${c.note}</span>` : ''}</div>`;
    }).join('');
    syncControls();
  }
  function syncControls() {
    ctls.forEach((c, i) => {
      if (c.type === 'slider') { const el = document.querySelector(`#ctl input[data-i="${i}"]`), v = c.get(state, R); if (el && document.activeElement !== el || !el?._drag) el.value = v; const o = document.querySelector(`#ctl [data-o="${i}"]`); if (o) o.textContent = c.fmt(v); }
      else if (c.type === 'toggle') document.querySelector(`#ctl .tog[data-v="${i}"]`)?.setAttribute('aria-checked', !!state.p[c.key]);
      else document.querySelectorAll(`#ctl .seg [data-i="${i}"]`).forEach((b) => b.setAttribute('aria-pressed', b.dataset.v === String(c.get(state))));
    });
  }

  /* ── 이야기 한 걸음 ── */
  function drawStep() {
    const s = scene(), i = state.step[s.id] || 0, q = s.steps[i], n = s.steps.length, lastOne = i === n - 1, next = Scenes[(Scenes.indexOf(s) + 1) % Scenes.length];
    $('title').textContent = s.title;
    $('step').innerHTML = `<h2>${q.t}</h2><p>${q.x}</p>${q.moment ? `<div class="moved">이 대목을 위해 순간을 옮겼습니다. <button data-act="back">내 순간으로 돌아가기</button></div>` : ''}
      <div class="nav"><button class="btn" data-act="step" data-v="${i - 1}" ${i ? '' : 'disabled'}>이전</button><div class="dots">${s.steps.map((_, k) => `<button data-act="step" data-v="${k}" aria-label="${k + 1}번째 대목" aria-current="${k === i}"></button>`).join('')}</div>
      ${lastOne ? `<button class="btn pri" data-act="scene" data-v="${next.id}">${next.tab}</button>` : `<button class="btn pri" data-act="step" data-v="${i + 1}">다음</button>`}</div>`;
    $('deep').innerHTML = `<h3>더 깊이</h3>${s.deep()}<details><summary>자료와 근거</summary><dl>${CONTENT.sources.map(([a, b]) => `<dt>${a}</dt><dd>${b}</dd>`).join('')}</dl><p class="note">사주의 길흉은 다루지 않습니다. 입력한 값은 이 기기 밖으로 나가지 않습니다.</p></details>`;
  }
  function goStep(i, quick) {
    const s = scene(); state.step[s.id] = Math.max(0, Math.min(s.steps.length - 1, i)); const q = s.steps[state.step[s.id]];
    playing = null; state.smooth = null;
    if (q.moment) { if (!saved) saved = { jd: state.jd, place: state.place }; goMoment(q.moment); } else if (saved) { state.jd = saved.jd; state.place = saved.place; saved = null; }
    q.do(state); refresh(); drawStep(); drawControls(); drawPlay(); $('body').scrollTop = 0; look(stepView(), quick);
  }
  function goScene(id, quick) {
    params[state.scene] = state.p; state.scene = id; state.p = params[id] || {};
    document.querySelectorAll('#tabs button').forEach((b) => b.setAttribute('aria-selected', b.dataset.v === id));
    goStep(state.step[id] || 0, quick);
  }

  /* ── 손짓 ── */
  const ICON = {
    clock: '<circle cx="12" cy="12" r="9"/><path d="M12 12V5M12 12l5 3"/>', dial: '<path d="M3 10a9 9 0 0 0 18 0zM12 19V10M7 10c0 4 2 7 5 8.500M17 10c0 4-2 7-5 8.500"/>',
    eot: '<path d="M12 11c-3-2-4-7 0-7s3 5 0 7c-5 3-5 10 0 10s5-7 0-10z"/>', orbit: '<ellipse cx="12" cy="12" rx="9.500" ry="6"/><circle cx="10" cy="12" r="2"/><circle cx="20" cy="9" r="1.200"/>',
    axis: '<circle cx="12" cy="14" r="6.500"/><path d="M8.500 22.500 15.800 4M10 3.500c2-1.600 8-1.200 9.500 1.200"/>',
    moon: '<path d="M15 3.500A9 9 0 1 0 20.500 15 7.500 7.500 0 0 1 15 3.500z"/>', history: '<ellipse cx="12" cy="5" rx="7" ry="2.500"/><path d="M5 5v14c0 1.400 3 2.500 7 2.500s7-1.100 7-2.500V5M5 10c4 4 10 0 14 4"/>',
  };
  const ACT = {
    basis: (v) => { state.basis = v; refresh(); }, play: (v) => play(v), step: (v) => goStep(+v), scene: (v) => goScene(v),
    back: () => { if (saved) { state.jd = saved.jd; state.place = saved.place; saved = null; } refresh(); document.querySelector('.moved')?.remove(); },
    tog: (v) => { const k = ctls[v].key; state.p[k] = !state.p[k]; refresh(); }, seg: (v, el) => { const c = ctls[el.dataset.i]; c.set(state, v); if (playing) play(null); else refresh(); drawControls(); drawPlay(); if (c.view) look(scene().view); },
  };
  function sheet(v) { $('app').dataset.sheet = v; }

  function dialog() {
    const d = $('dlg'), fill = () => { const c = R.clock; $('fd').value = `${String(c.year).padStart(4, '0')}-${Fmt.p2(c.month)}-${Fmt.p2(c.day)}`; $('ft').value = Fmt.hm(c); $('fp').value = state.place; note(); };
    const note = () => { const q = CONTENT.places.find((x) => x.id === $('fp').value), y = +$('fd').value.slice(0, 4), m = +$('fd').value.slice(5, 7), dd = +$('fd').value.slice(8); const st = A.standardTimeFor(y || 2000, m || 1, dd || 1, 12, 0, q.region);
      $('fnote').textContent = (q.note ? q.note + '. ' : '') + (st.pre ? '표준시가 없던 때라 입력한 시각을 해시계 시각(진태양시)으로 읽습니다.' : `그날의 시계는 동경 ${st.meridian}°에 맞춰져 있었습니다${st.dst ? '(서머타임 포함)' : ''}.`); };
    $('fp').innerHTML = CONTENT.places.map((q) => `<option value="${q.id}">${q.name}${q.id === 'custom' ? '' : ` · 동경 ${q.lon.toFixed(1)}°`}</option>`).join('');
    $('pre').innerHTML = CONTENT.moments.map((m, i) => `<button type="button" data-m="${i}">${m.name}<small>${m.sub}</small></button>`).join('');
    $('moment').onclick = () => { play(null); fill(); d.showModal(); };
    $('fp').onchange = $('fd').onchange = note;
    const done = () => { forget(); document.querySelector('.moved')?.remove(); refresh(); look(stepView()); };
    $('fnow').onclick = () => { state.jd = now(); state.place = $('fp').value; d.close(); done(); };
    $('pre').onclick = (e) => { const b = e.target.closest('[data-m]'); if (b) { goMoment(CONTENT.moments[b.dataset.m]); d.close(); done(); } };
    d.addEventListener('close', () => { if (d.returnValue === 'ok' && $('fd').value && $('ft').value) { const [y, m, dd] = $('fd').value.split('-').map(Number), [h, mi] = $('ft').value.split(':').map(Number); state.place = $('fp').value; setClock(y, m, dd, h, mi); done(); } d.returnValue = ''; });
  }

  function start() {
    restore(); read(); init3d();
    $('tabs').innerHTML = Scenes.map((s) => `<button role="tab" data-act="scene" data-v="${s.id}"><svg viewBox="0 0 24 24" aria-hidden="true">${ICON[s.id]}</svg>${s.tab}</button>`).join('');
    document.addEventListener('click', (e) => { const b = e.target.closest('[data-act]'); if (b) ACT[b.dataset.act](b.dataset.v, b); });
    $('ctl').addEventListener('input', (e) => { const i = e.target.dataset.i; if (i == null || e.target.type !== 'range') return; const c = ctls[i]; if (playing) play(null); if (c.moment) { forget(); document.querySelector('.moved')?.remove(); } e.target._drag = true; c.set(state, +e.target.value, { setYear }); refresh(); });
    $('ctl').addEventListener('change', (e) => { e.target._drag = false; syncControls(); });
    $('live').addEventListener('click', (e) => { const d = e.target.closest('summary')?.parentElement; if (d?.dataset.cal) { state.p.cal = d.open ? '' : d.dataset.cal; if (gl) { scene().update(R, state); dirty = true; } } });
    $('home').onclick = () => look(stepView());
    let y0 = null, moved = false; const grip = $('grip'), order = ['min', 'half', 'full'], shift = (k) => sheet(order[Math.max(0, Math.min(2, order.indexOf($('app').dataset.sheet) + k))]);
    grip.addEventListener('pointerdown', (e) => { y0 = e.clientY; moved = false; grip.setPointerCapture(e.pointerId); });
    grip.addEventListener('pointerup', (e) => { const dy = y0 == null ? 0 : e.clientY - y0; y0 = null; if (Math.abs(dy) > 24) { moved = true; shift(dy < 0 ? 1 : -1); } });
    grip.onclick = () => { if (moved) { moved = false; return; } sheet({ half: 'full', full: 'min', min: 'half' }[$('app').dataset.sheet]); };
    document.addEventListener('visibilitychange', () => { if (document.hidden && playing) play(null); });
    dialog();
    if (gl) { const r = $('stage').getBoundingClientRect(); W = r.width; H = r.height; size(); }
    goScene(state.scene, true); requestAnimationFrame(frame);
    if ('serviceWorker' in navigator && location.protocol.startsWith('http')) navigator.serviceWorker.register('./sw.js').catch(() => { /* 등록이 막혀도 앱은 돈다 */ });
  }
  start();
  return { state, setYear, goScene, goStep, play, refresh, look, get R() { return R; }, get cam() { return cam; } };
})();
