/* scenes-calendar.js — 역법: 하늘의 세 바퀴(자전·삭망·공전)를 달력이 어떻게 맞추는가
   보기 다섯: sky 궤도 위의 달력 · gap 윤일 · syz 초하루 · tw 새해의 탑 · dr 쌓이는 오차
   기준 순간(R)은 건드리지 않는다. 이 장면의 시간은 st.p.t(첫 새해부터 흐른 날) · st.p.n · st.p.lift · st.p.years 에 둔다.
   sky 말고는 모두 〈높이 = 시간〉이다. 지구의 자리는 태양 황경 + 180°. */
(function () {
  'use strict';
  const { T, C, RAD, polar, line, setLine, arcPoints, dial, label } = Kit;
  const A = Astro, K = 9 / 24, UP = new T.Vector3(0, 1, 0), TROP = 365.24219, SYN = 29.530588861;
  const sunL = (jd) => A.sunApparentLongitude(jd), earthA = (jd) => sunL(jd) + 180, diff = (a, b) => ((a - b + 540) % 360 + 360) % 360 - 180;
  const V3 = (x, y, z) => new T.Vector3(x, y, z), modeOf = (st) => st.p.mode || 'sky';

  /* ── 달력 넷 — 새해와 달을 하늘의 순간으로 옮긴다 ── */
  const KIND = {
    greg: { name: '양력', color: C.mean, sees: '해만 본다. 달은 이름만 남았다', year: (y) => A.toJD(y, 1, 1) - K,
      months: (y) => Array.from({ length: 12 }, (_, i) => ({ a: A.toJD(y, i + 1, 1) - K, b: (i < 11 ? A.toJD(y, i + 2, 1) : A.toJD(y + 1, 1, 1)) - K, name: `${i + 1}` })) },
    islam: { name: '이슬람력', color: C.qing, sees: '달만 본다. 계절은 버린다', year: (y, i, y0) => A.newMoonJD(islamK(y0) + 12 * i),
      months: (y, i, y0) => Array.from({ length: 12 }, (_, m) => ({ a: A.newMoonJD(islamK(y0) + 12 * i + m), b: A.newMoonJD(islamK(y0) + 12 * i + m + 1), name: `${m + 1}` })) },
    seol: { name: '음력', color: C.local, sees: '달로 달을 세고 해로 바로잡는다', year: (y) => A.lunarYear(y)[0].start,
      months: (y) => A.lunarYear(y).map((m) => ({ a: m.start, b: m.end, name: `${m.leap ? '윤' : ''}${m.num}`, leap: m.leap })) },
    saju: { name: '절기력(사주)', color: C.true, sees: '해의 각도만 본다. 날수도 세지 않는다', year: (y) => A.termsOfYear(y)[0].jd,
      months: (y) => { const t = A.termsOfYear(y), n = A.termsOfYear(y + 1)[0].jd; return Array.from({ length: 12 }, (_, m) => ({ a: t[2 * m].jd, b: m < 11 ? t[2 * m + 2].jd : n, name: A.BRANCHES[(2 + m) % 12].cn })); } },
  };
  /** 그해에 처음 드는 이슬람력 1월 1일에 가장 가까운 삭 */
  function islamK(y) {
    let Y = Math.floor((y - 622) * 1.0307) - 1; while (A.islamicNewYear(Y) - .5 < A.toJD(y, 1, 1)) Y++;
    return A.lastNewMoonK(A.islamicNewYear(Y) + .5);
  }
  const YEARS = 8, TMAX = 3000, y0Of = (jd) => A.fromJD(jd + K).year;
  const cache = new Map();
  /** 첫 새해부터 여덟 해 남짓의 새해들과 달들 */
  function plan(kind, y0) {
    const key = kind + y0; if (cache.has(key)) return cache.get(key);
    const k = KIND[kind], years = Array.from({ length: YEARS + 2 }, (_, i) => { const jd = k.year(y0 + i, i, y0); return { jd, ang: earthA(jd), months: k.months(y0 + i, i, y0).map((m) => ({ ...m, a0: earthA(m.a), sw: ((sunL(m.b) - sunL(m.a)) % 360 + 360) % 360 })) }; });
    cache.set(key, years); return years;
  }
  /** 윤달이 든 마지막 해가 다 차는 날 */
  function leapEnd(y0) { const p = plan('seol', y0); let i = 7; while (i > 0 && !p[i].months.some((m) => m.leap)) i--; return Math.floor(p[i + 1].jd - p[0].jd - .5); }

  /* ── 윤일: 같은 날짜의 지구가 첫해 자리에서 며칠치 벗어났는가 ── */
  const GAP = [
    { id: 'egypt', name: '365일력', color: C.violet, days: (n) => 365 * n }, { id: 'julian', name: '율리우스력', color: C.moon, days: (n) => 365 * n + Math.floor(n / 4) },
    { id: 'greg', name: '그레고리력', color: C.mean, days: (n) => A.dayNumber(2001 + n, 1, 1) - A.dayNumber(2001, 1, 1) },
  ];
  const gapOf = (g, n) => g.days(n) - n * TROP;

  /* ── 탑과 오차 ── */
  const SERIES = [
    { id: 'lichun', name: '입춘 (사주의 새해)', color: C.true }, { id: 'greg', name: '양력 1월 1일', color: C.mean },
    { id: 'seol', name: '음력 설', color: C.local }, { id: 'islam', name: '이슬람력 새해', color: C.qing }, { id: 'egypt', name: '윤일 없는 365일력', color: C.violet },
  ];
  const DRIFT = ['julian', 'taichu', 'yuanjia', 'xuanming', 'daming', 'shoushi', 'shixian'], calOf = (id) => CONTENT.calendars.find((c) => c.id === id);
  const VIEW = { sky: { az: 90, el: 56, r: 3.75, target: [0, 0, .42] }, gap: { az: 270, el: 13, r: 2.65, target: [0, .42, 0] }, syz: { az: -52, el: 20, r: 1.95, target: [1.05, .3, 0] }, tw: { az: 112, el: 24, r: 2.75 }, dr: { az: 215, el: 24, r: 2.35 } };
  const RO = 2.25, RM = .43;

  const scene = {
    id: 'history', tab: '역법', title: '역법은 하늘의 세 바퀴를 맞추는 일', view: (st) => VIEW[modeOf(st)],
    build(g) { this.G = {}; for (const m of Object.keys(VIEW)) { this.G[m] = new T.Group(); g.add(this.G[m]); } this.buildSky(this.G.sky); this.buildGap(this.G.gap); this.buildSyz(this.G.syz); this.buildTower(this.G.tw); this.buildDrift(this.G.dr); },
    update(R, st) { const m = modeOf(st); for (const [k, o] of Object.entries(this.G)) o.visible = k === m; this[{ sky: 'drawSky', gap: 'drawGap', syz: 'drawSyz', tw: 'drawTower', dr: 'drawDrift' }[m]](R, st); },

    /* ═══ 궤도 위의 달력 ═══ */
    buildSky(g) {
      g.add(new T.AmbientLight('#9db8c8', .6), new T.PointLight('#fff0d0', 3, 0, 0), Kit.sun(.2));
      g.add(dial(3.42, (d) => {                             // 해가 정하는 자리: 움직이지 않는다
        d.band(2.95, 3.4, 0, 360, 'rgba(40,34,18,.6)'); d.circle(2.95, 'rgba(255,184,61,.6)', 2.4); d.circle(3.4, 'rgba(255,184,61,.6)', 2.4);
        A.TERMS.forEach(([ko, , lon], i) => { d.tick(lon + 180, 2.95, i % 2 ? 2.99 : 3.04, 'rgba(255,184,61,.9)', 3); d.text(ko, lon + 180, 3.19, i % 2 ? .19 : .23, i % 2 ? '#b8ab8b' : '#ffdc98', 'sans', i % 2 ? 550 : 700); });
      }, 1536));
      g.add(line(arcPoints(RO, 0, 360), C.faint, 1.4, { opacity: .7 }));
      this.slices = Array.from({ length: 13 }, () => { const m = new T.Mesh(new T.BufferGeometry(), new T.MeshBasicMaterial({ transparent: true, side: T.DoubleSide, depthWrite: false })); m.rotation.x = -Math.PI / 2; g.add(m); return { m, key: '', L: label(g, '', V3(0, 0, 0), { cls: 'num', prio: 5 }) }; });
      // 삭마다 남기는 발자국: 해–달–지구가 한 줄로 선 순간
      this.marks = Array.from({ length: 14 }, () => { const o = new T.Group(), l = line([polar(0, .42), polar(0, RO)], C.moon, 1.8, { opacity: .85 }), b = Kit.ball(.05, C.moon, 12), e = Kit.ball(.035, '#8fc3d8', 10); b.position.copy(polar(0, RO - RM)); e.position.copy(polar(0, RO)); o.add(l, b, e); g.add(o); o.userData.l = l; return o; });
      this.gates = Array.from({ length: YEARS + 1 }, (_, i) => { const l = line([polar(0, RO - .2), polar(0, 2.95)], '#ffffff', 4); g.add(l); return { l, L: label(l, `${i + 1}`, polar(0, 3.62), { cls: 'sm', prio: i ? 9 : 11 }) }; });
      this.trail = line(arcPoints(RO, 0, 5), '#ffffff', 4, { opacity: .9 }); this.short = line(arcPoints(2.55, 0, 5), C.violet, 6); this.lshort = label(g, '', V3(0, 0, 0), { color: C.violet, prio: 12 }); g.add(this.trail, this.short);
      this.sys = new T.Group(); this.sys.add(line(arcPoints(RM, 0, 360), C.moon, 1.4, { opacity: .55 })); this.tilt = new T.Group(); this.tilt.quaternion.setFromUnitVectors(UP, polar(90, 1, 66.56)); this.globe = Kit.earth(.17); this.tilt.add(this.globe);
      this.moon = new T.Mesh(new T.SphereGeometry(.075, 24, 16), new T.MeshLambertMaterial({ color: '#f0f2f5', emissive: '#4a525c' })); this.sys.add(this.tilt, this.moon); g.add(this.sys);
      this.lmoon = label(this.moon, '달', V3(0, 0, 0), { cls: 'sm', prio: 8, dy: -16 }); this.learth = label(this.sys, '지구', V3(0, 0, 0), { cls: 'sm', prio: 7, dy: 26 });
    },
    drawSky(R, st) {
      const kind = st.p.kind || '', k = KIND[kind || 'greg'], y0 = y0Of(R.jd), P = plan(kind || 'greg', y0), t = st.p.t ?? 40, jd = P[0].jd + t;
      let i = 0; while (i < YEARS && P[i + 1].jd <= jd) i++;
      const Y = P[i], a = earthA(jd), s = sunL(jd), mo = A.moonPosition(jd); this.S = { kind, k, P, i, t, jd, y0 }; this.lmoon.show(!kind); this.learth.show(!kind);
      this.sys.position.copy(polar(a, RO)); this.moon.position.copy(polar(mo.lon, RM, mo.lat)); this.globe.rotation.y = (t % 1) * 2 * Math.PI; 
      setLine(this.trail, arcPoints(RO, Y.ang, Y.ang + Math.max(.3, jd - Y.jd > 180 ? ((a - Y.ang) % 360 + 360) % 360 || 360 : ((a - Y.ang + 180) % 360 + 360) % 360 - 180))); this.trail.material.color.set(kind ? k.color : '#ffffff');
      this.slices.forEach((q, n) => {                       // 달 칸 — 지나온 만큼만 열린다
        const m = Y.months[n], on = !!(kind && m && m.a <= jd); q.m.visible = on; q.L.show(on && jd - m.a > 14); if (!on) return; if (m.b > jd) this.S.m = m;
        const sw = m.b <= jd ? m.sw : Math.max(.2, ((s - sunL(m.a)) % 360 + 360) % 360), key = m.a0.toFixed(3) + '|' + sw.toFixed(2) + kind; if (key === q.key) return; q.key = key;
        q.m.geometry.dispose(); q.m.geometry = new T.RingGeometry(.5, 1.72, Math.max(4, Math.ceil(sw / 2)), 1, m.a0 * RAD, sw * RAD);
        q.m.material.color.set(m.leap ? '#ffffff' : k.color); q.m.material.opacity = m.leap ? .85 : n % 2 ? .22 : .42; q.L.set(m.leap ? m.name + '월' : m.name).move(polar(m.a0 + sw / 2, 1.42)); q.L.prio = m.leap ? 10 : 5; q.L.el.style.setProperty('--c', m.leap ? '#ffffff' : C.line);
      });
      let n = A.lastNewMoonK(Y.jd + .01); if (A.newMoonJD(n) < Y.jd - .01) n++;
      this.marks.forEach((o) => { const j = A.newMoonJD(n++); o.visible = j <= jd && (i >= YEARS || j < P[i + 1].jd - .01); if (o.visible) { o.rotation.y = earthA(j) * RAD; o.userData.l.visible = kind !== 'greg' && kind !== 'saju'; } });
      const far = i > 0 && (kind === 'islam' || Math.abs(diff(P[i].ang, P[0].ang)) > 3);
      this.gates.forEach((q, j) => { const on = kind && P[j].jd <= jd; q.l.visible = !!on; if (!on) return; q.l.rotation.y = P[j].ang * RAD; q.l.material.color.set(k.color); q.L.show(!j || (j === i && far)); q.L.set(j ? `${j + 1}번째 새해` : i && !far ? `새해 ${i + 1}번 모두` : '첫 새해'); q.L.el.style.setProperty('--c', k.color); });
      // 새해가 첫 새해에서 옮겨 간 만큼
      const part = (jd - Y.jd) / (P[i + 1].jd - Y.jd), end = i ? P[i].ang : part > .985 ? a : null; let d = 0; if (end != null) { d = kind === 'islam' ? this.unwrap(P, i, end) : diff(end, P[0].ang); }
      this.S.shift = i ? d : null; const show = kind && end != null && Math.abs(d) > 2; this.short.visible = !!show; this.lshort.show(show); if (show) { setLine(this.short, arcPoints(2.55, P[0].ang, P[0].ang + d)); this.lshort.set(`${Math.abs(d).toFixed(0)}° ${i ? (d < 0 ? '당겨짐' : '늦춰짐') : '모자람'}`).move(polar(P[0].ang + d / 2, 3.62)); }
    },
    /** 한 해에 11°쯤씩 물러나는 각을 이어 더한다 */
    unwrap(P, i, end) { let s = 0; for (let j = 1; j <= i; j++) s += diff(P[j].ang, P[j - 1].ang); return i ? s : diff(end, P[0].ang); },

    /* ═══ 윤일 ═══ */
    buildGap(g) {
      this.gx = .62; this.gH = 3; const X = (d, y) => V3(d * this.gx, y, (d * this.gx) ** 2 * .06); this.gAt = X;
      const lo = -this.gH / 2, hi = this.gH / 2, arc = (y) => Array.from({ length: 33 }, (_, i) => X(-3.6 + i * .225, y));
      g.add(line(arc(lo), C.faint, 5, { opacity: .8 })); g.add(line(arc(hi), C.faint, 1.4, { opacity: .5 }));
      for (let d = -3; d <= 3; d++) g.add(line([X(d, lo), X(d, hi)], d ? C.faint : C.true, d ? 1.2 : 4, { opacity: d ? .45 : 1 }));
      for (let d = -3; d <= 3; d++) if (d) label(g, `${d > 0 ? '+' : '−'}${Math.abs(d)}일`, X(d, lo - .17), { cls: 'sm bare', prio: 4 });
      label(g, '출발선 (첫해의 자리)', X(0, lo - .2), { color: C.true, prio: 11 }); label(g, '지구가 가는 쪽 →', X(2.4, hi + .22), { cls: 'sm', prio: 5 });
      this.lyr = label(g, '', X(-2.9, hi + .2), { cls: 'sm', prio: 6 });
      this.gl = GAP.map((q) => { const l = line([V3(0, 0, 0), V3(0, .1, 0)], q.color, 3.4), G = new T.Group(); g.add(l, G); return { q, l, G, L: label(g, q.name, V3(0, 0, 0), { color: q.color, prio: 9 }) }; }); this.jump = new T.Group(); g.add(this.jump); this.gk = '';
    },
    drawGap(R, st) {
      const N = Math.round(st.p.n ?? 12); this.N = N; if (this.gk === N) return; this.gk = N; const y = (n) => -this.gH / 2 + n / N * this.gH; Kit.clear(this.jump); this.lyr.set(`↑ ${N}년 뒤`);
      for (const o of this.gl) {
        Kit.clear(o.G); const pts = [], few = N <= 40; let last = null;
        for (let n = 0; n <= N; n++) { const d = gapOf(o.q, n); if (Math.abs(d) > 3.6) break; const p = this.gAt(d, y(n)); pts.push(p); last = { p, d, n };
          if (few) { const b = Kit.ball(n === N ? .075 : .045, o.q.color, 12); b.position.copy(p); o.G.add(b); }
          if (few && n && o.q.id === 'greg' && d > gapOf(o.q, n - 1)) this.jump.add(line([pts[n - 1], p], C.local, 6)); }
        if (pts.length > 1) setLine(o.l, pts); o.L.set(last.n < N ? `${o.q.name} — 화면 밖으로` : `${o.q.name} ${Fmt.sign(last.d, 2)}일`).move(last.p.clone().add(V3(0, o.q.id === 'greg' ? .2 : o.q.id === 'julian' ? -.05 : -.28, 0)));
        o.L.pos.x += o.q.id === 'julian' ? 1.3 : 0;
      }
    },

    /* ═══ 초하루: 평삭과 정삭 ═══ */
    buildSyz(g) {
      this.sN = 37; this.sH = 2.5; const lo = -this.sH / 2 - .1, hi = this.sH / 2 + .1, r = 2.1; this.sr = r;
      const L = new T.DirectionalLight('#fff3dc', 3); L.position.set(5, 0, 0); g.add(L, L.target, new T.AmbientLight('#8fa8b8', .5)); const e = Kit.earth(.42); g.add(e); label(e, '지구', V3(0, 0, 0), { prio: 8, dy: 44 });
      const sheet = new T.Mesh(new T.PlaneGeometry(1.9, hi - lo), new T.MeshBasicMaterial({ color: C.true, transparent: true, opacity: .13, side: T.DoubleSide, depthWrite: false })); sheet.position.set(1.65, 0, 0); g.add(sheet);
      g.add(line([V3(r, lo, 0), V3(r, hi, 0)], C.true, 3)); label(g, '해와 나란한 자리 = 진짜 삭', V3(r, hi + .14, 0), { color: C.true, prio: 11 });
      for (const y of [lo, 0, hi]) g.add(line(arcPoints(r, -28, 28, y), C.moon, y ? 1.4 : 2, { opacity: .5 })); const s = Kit.sun(.13); s.position.set(3, 0, 0); g.add(s); label(s, '해 쪽', V3(0, 0, 0), { color: C.true, prio: 7, dy: 22 });
      this.sl = line([V3(0, 0, 0), V3(1, 0, 0)], C.moon, 2, { opacity: .7 }); this.sd = Array.from({ length: this.sN }, () => { const b = Kit.ball(.045, C.moon, 12); g.add(b); return b; }); g.add(this.sl); this.lmax = label(g, '', V3(0, 0, 0), { prio: 9, color: C.local }); this.sk = '';
    },
    drawSyz(R, st) {
      const y0 = y0Of(R.jd), ding = !!st.p.ding, key = y0 + '|' + ding; if (key === this.sk) return; this.sk = key; const k0 = A.lastNewMoonK(A.toJD(y0, 1, 1)) + 1, dn = (j) => Math.floor(j + K + .5);
      let miss = 0, mx = { d: 0 }; const pts = this.sd.map((b, i) => {
        const tr = A.newMoonJD(k0 + i), j = ding ? tr : A.meanNewMoonJD(k0 + i), d = diff(A.moonPosition(j).lon, sunL(j)), p = polar(d, this.sr).setY(-this.sH / 2 + i / (this.sN - 1) * this.sH); const off = dn(j) !== dn(tr); miss += off; if (Math.abs(d) > Math.abs(mx.d)) mx = { d, p, h: (j - tr) * 24 };
        b.position.copy(p); b.material.color.set(off ? C.local : ding ? C.true : C.moon); return p; });
      setLine(this.sl, pts); this.Z = { miss, mx, y0, ding }; this.lmax.show(!ding).set(`${Math.abs(mx.d).toFixed(1)}° ${mx.d < 0 ? '못 미침' : '지나침'}`).move(polar(mx.d * 2.9, this.sr).setY((mx.p || pts[0]).y));
    },

    /* ═══ 새해의 탑 ═══ */
    buildTower(g) {
      this.H = 3.6; this.tw = new T.Group(); g.add(this.tw);
      const base = dial(2.5, (d) => { d.circle(1.72, 'rgba(255,184,61,.6)', 2); d.circle(2.48, 'rgba(255,184,61,.45)', 1.6); A.TERMS.forEach(([ko, , lon], i) => { d.tick(lon + 180, 1.72, i % 2 ? 1.8 : 1.86, 'rgba(255,184,61,.8)', 2); d.text(ko, lon + 180, 2.12, .24, i % 2 ? '#cdbf9b' : '#ffdc98', 'sans', i % 2 ? 550 : 700); }); });
      base.position.y = -this.H / 2 - .1; this.tw.add(base); this.tw.add(line([V3(0, -this.H / 2, 0), V3(0, this.H / 2, 0)], C.true, 2.4, { opacity: .7 }));
      this.coil = line(Array.from({ length: 60 * 48 + 1 }, (_, i) => polar(i * 7.5, 1.7).setY(-this.H / 2 + i / (60 * 48) * this.H)), '#7fa3b3', 1, { opacity: .3 }); this.tw.add(this.coil);
      this.pts = new T.Group(); this.tw.add(this.pts); this.tl = []; this.tsun = Kit.sun(.13); this.te = Kit.ball(.07, '#8fd0ea', 16); this.tw.add(this.tsun, this.te);
      this.now = line(arcPoints(1.72, 0, 360), '#ffffff', 2, { opacity: .8 }); this.tw.add(this.now); this.lnow = label(this.te, '', V3(0, 0, 0), { prio: 11, cls: 'sm', dy: -16 });
    },
    stackYears(year) {
      const y0 = Math.floor((year - 15) / 10) * 10; if (y0 === this.y0) return; this.y0 = y0; const n = 60, H = this.H;
      Kit.clear(this.pts); this.tl.forEach((l) => l.remove()); this.tl = [];
      const j0 = A.toJD(y0, 1, 1), h = (j) => (j - j0) / TROP / n * H - H / 2, at = (j) => polar(earthA(j), 1.72).setY(h(j)); this.hOf = h; this.coil.rotation.y = earthA(j0) * RAD;
      const yrs = Array.from({ length: n + 1 }, (_, i) => y0 + i), list = {
        lichun: yrs.map((y) => A.termsOfYear(y)[0].jd), greg: yrs.map((y) => A.toJD(y, 1, 1) - K), seol: yrs.map((y) => A.lunarYear(y)[0].start), egypt: yrs.map((_, i) => j0 + 365 * i - K),
        islam: (() => { const o = []; for (let Y = Math.floor((y0 - 622) * 1.0307); ; Y++) { const j = A.islamicNewYear(Y) - .5; if (j > j0 + n * TROP) break; if (j >= j0) o.push(j); } return o; })(),
      };
      for (const s of SERIES) {
        const G = new T.Group(); G.userData.id = s.id; const js = list[s.id], pts = [];
        js.forEach((j, i) => { // 이웃 점 사이는 원통 면을 따라 잇는다
          const a = earthA(j); if (i) { const b = earthA(js[i - 1]), d = diff(a, b), st = Math.max(1, Math.ceil(Math.abs(d) / 6)); for (let k = 1; k <= st; k++) pts.push(polar(b + d * k / st, 1.72).setY(h(js[i - 1]) + (h(j) - h(js[i - 1])) * k / st)); } else pts.push(at(j));
          const b = Kit.ball(.03, s.color, 8); b.position.copy(at(j)); G.add(b); });
        G.add(line(pts, s.color, s.id === 'lichun' || s.id === 'greg' ? 3.4 : 2, { opacity: .8 })); this.pts.add(G);
        const where = at(js[Math.round((js.length - 1) * { lichun: 1, greg: .74, seol: .5, egypt: .92, islam: .62 }[s.id])]), L = label(G, s.name, where.add(V3(0, s.id === 'lichun' ? .16 : 0, 0)), { color: s.color, prio: 7 }); L.sid = s.id; this.tl.push(L);
      }
      this.lk = null;
    },
    drawTower(R, st) {
      this.stackYears(R.clock.year); const only = st.p.only, k = Math.max(.002, Math.min(1, st.p.lift ?? 1));
      for (const G of this.pts.children) Kit.fade(G, !only || G.userData.id === only ? 1 : .15); this.tl.forEach((l) => l.show(!only || l.sid === only));
      if (this.lk !== k) { this.lk = k; this.tw.scale.y = k; for (const G of this.pts.children) for (const b of G.children) if (b.geometry.type === 'SphereGeometry') b.scale.y = 1 / k; this.tsun.scale.y = this.te.scale.y = 1 / k; }
      const y = this.hOf(R.jd); this.now.position.y = this.tsun.position.y = y; this.te.position.copy(polar(earthA(R.jd), 1.72)).setY(y); this.lnow.set(`${R.clock.year}년 지구`);
    },

    /* ═══ 쌓이는 오차 ═══ */
    buildDrift(g) {
      this.rows = DRIFT.map((id, i) => {
        const y = 1.35 - i * .45, G = new T.Group(); G.position.y = y; g.add(G); G.add(line(arcPoints(2, 0, 360), C.faint, 1.4, { opacity: .5 }));
        const arc = line(arcPoints(2, 0, 1), C.local, 7), dot = Kit.ball(.07, C.local, 14); G.add(arc, dot);
        return { id, arc, dot, L: label(dot, '', V3(0, 0, 0), { color: C.line, prio: 9 - i, cls: 'sm', dy: -15 }) };
      });
      g.add(line([polar(200, 2).setY(1.6), polar(200, 2).setY(-1.6)], C.true, 3)); label(g, '진짜 동지', polar(200, 2).setY(1.95), { color: C.true, prio: 10 });
    },
    drawDrift(R, st) {
      const N = st.p.years ?? 1000;
      for (const r of this.rows) { const c = calOf(r.id), d = (c.year - TROP) * N, a = d * .98565 * 4, col = st.p.cal === c.id ? '#ffffff' : Math.abs(d) < 1 ? C.qing : C.local;
        setLine(r.arc, arcPoints(2, 200, 200 + (Math.abs(a) < .3 ? .3 : a))); r.dot.position.copy(polar(200 + a, 2)); r.arc.material.color.set(col); r.dot.material.color.set(col); r.L.set(`${c.id === 'julian' ? '사분력·율리우스력' : c.id === 'shoushi' ? '수시력·그레고리력' : c.name.split(' ·')[0]} ${Fmt.sign(d, 1)}일`); }
    },

    hud(R, st) {
      const m = modeOf(st);
      if (m === 'dr') return `<b style="color:${C.local}">세실의 오차</b><span class="big">${Math.round(st.p.years ?? 1000).toLocaleString()}년 뒤</span><span>달력의 동지가 밀린 날수(각도는 4배 과장)</span>`;
      if (m === 'gap') return `<b style="color:${C.mean}">그레고리력의 어긋남</b><span class="big">${Fmt.sign(gapOf(GAP[2], this.N), 2)}일</span><span>${this.N}년 뒤 같은 날짜 · 높이는 해</span>`;
      if (m === 'syz') { const z = this.Z; return `<b style="color:${C.moon}">${z.ding ? '정삭 — 실제 달' : '평삭 — 평균 달'}</b><span class="big">${z.ding ? '모두 한 줄' : `최대 ${Math.abs(z.mx.h).toFixed(1)}시간`}</span><span>${z.ding ? '초하루마다 달이 해와 나란하다' : `${this.sN}달 중 ${z.miss}달은 초하루 날짜가 다르다`}</span>`; }
      if (m === 'tw') { const o = SERIES.find((s) => s.id === st.p.only); return `<b style="color:${o ? o.color : C.line}">${o ? o.name : '다섯 가지 새해'}</b><span class="big">${this.y0}~${this.y0 + 60}</span><span>둘레는 계절, 높이는 해</span>`; }
      const s = this.S, d = Math.floor(s.t + 1e-6);
      if (!s.kind) return `<b>하늘의 세 시계</b><span class="big">${d}일째</span><span>자전 ${d}번 · 삭망 ${(s.t / SYN).toFixed(2)}바퀴 · 공전 ${(s.t / TROP).toFixed(2)}바퀴</span>`;
      const day = Math.floor(s.jd + K + .5) - Math.floor(s.m.a + K + .5) + 1;
      return `<b style="color:${s.k.color}">${s.k.name}</b><span class="big">${s.i + 1}년째 ${s.kind === 'saju' ? `<span class="hj">${s.m.name}</span>월 ${day}일째` : `${s.m.name}월 ${day}일`}</span><span>${s.shift == null ? s.k.sees : `새해가 첫 자리에서 ${Math.abs(s.shift) < .05 ? '옮겨 가지 않았다' : Fmt.sign(s.shift, 1) + '°'}`}</span>`;
    },
    live(R, st) {
      let top = ''; const s = this.S;
      if (modeOf(st) === 'sky' && s && s.kind) { const sh = (i) => (s.kind === 'islam' ? this.unwrap(s.P, i, 0) : diff(s.P[i].ang, s.P[0].ang));
        top = `<table class="tb"><tr><th>${s.k.name}</th><th>한 해의 날수</th><th>달의 수</th><th>새해가 옮겨 간 각</th></tr>${s.P.slice(0, YEARS).map((p, i) => `<tr class="${i === s.i ? 'on' : ''}"><td>${i + 1}년째</td><td>${s.kind === 'saju' ? (s.P[i + 1].jd - p.jd).toFixed(2) : Math.floor(s.P[i + 1].jd + K + .5) - Math.floor(p.jd + K + .5)}일</td><td>${p.months.length}</td><td>${i ? Fmt.sign(sh(i), 1) + '°' : '기준'}</td></tr>`).join('')}</table>`; }
      const eye = (c) => (c.qi ? `달은 ${c.shuo === '정삭' ? '실제 삭' : '평균 걸음'}, 해는 ${c.qi === '정기' ? '실제 각도' : '평균 걸음'}` : '해만 (달은 보지 않는다)');
      return `${top}<div class="cals">${CONTENT.calendars.map((c) => { const d = (c.year - TROP) * 1000; return `<details class="cal"${st.p.cal === c.id ? ' open' : ''} data-cal="${c.id}"><summary><b>${c.name}</b>${c.cn ? ` <span class="hj">${c.cn}</span>` : ''}<span class="when">${c.when}</span>${c.korea ? `<em>${c.korea}</em>` : ''}</summary>
        <p>${c.gist}</p><div class="kv"><div><span>한 해</span><b>${c.yearText}일</b></div><div><span>한 달</span><b>${c.monthText ? c.monthText + '일' : '달과 무관'}</b></div><div><span>천 년이면</span><b>${Fmt.sign(d, 1)}일</b></div><div><span>절기 · 초하루</span><b>${c.qi ? `${c.qi} · ${c.shuo}` : '—'}</b></div></div><p class="note">하늘에서 보는 것: ${eye(c)}<br>근거: ${c.basis}</p></details>`; }).join('')}</div>`;
    },
    controls: [
      { type: 'seg', label: '보기', opts: [['sky', '궤도 위의 달력'], ['gap', '윤일'], ['syz', '초하루'], ['tw', '새해의 탑'], ['dr', '쌓이는 오차']], get: modeOf, set: (s, v) => { s.p.mode = v; if (v === 'sky' && !s.p.kind) { s.p.kind = 'seol'; s.p.t = 354; } }, view: true },
      { type: 'seg', label: '달력', when: (s) => modeOf(s) === 'sky', opts: [['greg', '양력'], ['islam', '이슬람력'], ['seol', '음력'], ['saju', '절기력(사주)']], get: (s) => s.p.kind || '', set: (s, v) => { s.p.kind = v; } },
      { type: 'slider', label: '흐른 날', when: (s) => modeOf(s) === 'sky', min: 0, max: TMAX, step: 1, get: (s) => s.p.t ?? 40, set: (s, v) => { s.p.t = v; }, fmt: (v) => `${Math.floor(v).toLocaleString()}일` },
      { type: 'slider', label: '쌓은 햇수', when: (s) => modeOf(s) === 'gap', min: 4, max: 400, step: 4, get: (s) => s.p.n ?? 12, set: (s, v) => { s.p.n = v; }, fmt: (v) => `${Math.round(v)}년` },
      { type: 'toggle', key: 'ding', label: '실제 달로 초하루 잡기(정삭)', when: (s) => modeOf(s) === 'syz' },
      { type: 'seg', label: '새해', when: (s) => modeOf(s) === 'tw', opts: [['', '모두'], ['lichun', '입춘'], ['greg', '양력'], ['seol', '음력'], ['islam', '이슬람'], ['egypt', '365일']], get: (s) => s.p.only || '', set: (s, v) => { s.p.only = v; } },
      { type: 'slider', label: '시간을 높이로 펼치기', when: (s) => modeOf(s) === 'tw', min: 0, max: 1, step: .01, get: (s) => Math.min(1, s.p.lift ?? 1), set: (s, v) => { s.p.lift = v; }, fmt: (v) => `${Math.round(v * 100)}%` },
      { type: 'slider', label: '연도', when: (s) => modeOf(s) === 'tw', min: 1700, max: 2100, step: 1, get: (s, R) => R.clock.year, set: (s, v, app) => app.setYear(v), fmt: (v) => v + '년' },
      { type: 'slider', label: '흐른 햇수', when: (s) => modeOf(s) === 'dr', min: 0, max: 2000, step: 10, get: (s) => s.p.years ?? 1000, set: (s, v) => { s.p.years = v; }, fmt: (v) => Math.round(v).toLocaleString() + '년' },
    ],
    plays: (st) => ({ sky: ['month', 'year'], gap: ['eon'], syz: [], tw: ['lift'], dr: ['eon'] })[modeOf(st)],
    flow(kind, dt, st) {
      const p = st.p, m = modeOf(st);
      if (kind === 'lift') { p.lift = (p.lift ?? 1) >= 1.5 ? 0 : (p.lift ?? 1) + dt * .22; return; }   // 다 세운 뒤 잠시 머문다
      if (m === 'gap') { const n = (p.n ?? 12) + dt * Math.max(3, (p.n ?? 12) * .35); p.n = n > 400 ? 4 : n; return; }
      if (m === 'dr') { const y = (p.years ?? 1000) + dt * 180; p.years = y > 2000 ? 0 : y; return; }
      const t = (p.t ?? 40) + dt * (kind === 'month' ? 5 : 45); p.t = t > TMAX ? 0 : t;
    },
    steps: [
      { t: '하늘에는 시계가 셋 있다', x: '지구가 한 번 돌면 <b>하루</b>, 해·달·지구가 다시 한 줄로 서면 <b>한 달</b>, 지구가 해를 한 바퀴 돌면 <b>한 해</b>다. 재생을 누르면 한 줄로 설 때마다 흰 살이 하나씩 남는다. 역법은 이 세 바퀴를 하나의 숫자판에 담으려는 일이다.', p: { kind: '', t: 100 }, view: { az: 90, el: 40, r: 3.5, target: [0, 0, .5] }, play: 'month' },
      { t: '열두 번 줄을 서도 한 바퀴가 못 된다', x: '한 칸이 한 달이다. 삭에서 삭까지 29.53일씩 열두 칸을 채우면 354일. 지구는 아직 출발한 자리에 닿지 못했다. 보라색으로 남은 <b>11°, 곧 11일</b>이 모든 역법의 골칫거리다. 세 시계는 서로 나누어떨어지지 않는다.', p: { kind: 'islam', t: 354 } },
      { t: '첫째 답 — 모자란 채로 새해를 연다', x: '이슬람력은 열두 달이 차면 그 자리에서 새해를 맞는다. 그래서 새해가 해마다 11°씩 <b>궤도를 거슬러</b> 간다. 여덟 해면 석 달 가까이 앞당겨지고, 약 33년이면 계절을 한 바퀴 돈다. 실제로는 초승달을 보고 달을 열므로 삭보다 하루 이틀 늦다.', p: { kind: 'islam', t: 2870 }, play: 'year' },
      { t: '둘째 답 — 한 달을 더 넣어 되돌린다', x: '음력도 해마다 11°씩 물러난다. 그러다 너무 밀리면 <b>열세 번째 달</b>을 끼워 단숨에 19°쯤 되돌아온다. 흰 칸이 윤달이고, 한 바퀴를 넘겨 겹친 만큼 되돌아간다. 새해는 대한과 우수 사이를 오가고, 드물게 넘어도 하루쯤이다. 달로 달을 세고 해로 바로잡는 셈이다.', p: { kind: 'seol', t: 'leap' }, play: 'year' },
      { t: '셋째 답 — 달을 버리고 해만 따른다', x: '양력의 달은 한 해를 열둘로 자른 칸일 뿐이다. 흰 점이 삭이 든 자리인데, 칸의 경계와 <b>아무 상관 없이</b> 놓인다. 대신 새해는 해마다 거의 같은 자리에 온다. ‘거의’가 문제다. 다음 대목에서 그 출발선을 크게 들여다본다.', p: { kind: 'greg', t: 364 }, play: 'year' },
      { t: '출발선을 크게 보면 — 윤일', x: '365일이 지났을 때 지구는 출발선에서 <b>0.24일</b>치 모자란 곳에 있다. 거리로 약 62만 km, 지구 지름의 49배쯤이다. 위로 갈수록 나중 해다. 네 해를 밀린 뒤 붉은 선처럼 하루를 더해 되돌린다. 햇수를 400년까지 늘리면 율리우스력은 앞으로 새고, 그레고리력은 제자리로 온다.', p: { mode: 'gap', n: 12 }, play: 'eon' },
      { t: '넷째 답 — 날을 세지 않고 각도를 잰다', x: '사주의 연월은 지구가 <b>30°를 지날 때마다</b> 한 칸씩 넘어간다. 칸은 노란 절기 고리에 못 박혀 있어 여덟 해를 돌아도 새해가 꼼짝하지 않는다. 윤달도 윤일도 필요 없다. 달은 아예 보지 않으니, 사주가 음력을 쓴다는 말은 연월에는 맞지 않는다.', p: { kind: 'saju', t: 2915 }, play: 'year' },
      { t: '평균의 달에서 진짜 달로', x: '달은 타원을 돌아 빨라졌다 느려졌다 한다. 옛 역법은 고르게 걷는 <b>평균 달</b>로 초하루를 잡았다(평삭). 그 순간 진짜 달이 있던 자리를 세 해 동안 아래에서 위로 쌓으니, 해와 나란한 선을 <b>앞뒤로 7°까지</b> 넘나든다. 붉은 점은 초하루 날짜가 아예 달라지는 달이다. 아래 단추로 실제 달을 따르면(정삭) 모두 한 줄에 선다.', p: { mode: 'syz', ding: false } },
      { t: '궤도를 들어 올리면 탑이 된다', x: '시간을 높이로 삼아 궤도를 위로 펼쳤다. 가운데 노란 줄이 해, 감긴 실이 지구가 지나온 길이다. 새해마다 점을 찍으면 답의 차이가 한눈에 보인다. <b>곧게 선 줄은 해를 지킨 달력</b>, 비스듬히 감기는 줄은 놓친 달력, 지그재그는 윤달로 붙잡은 음력이다.', p: { mode: 'tw', only: '', lift: 1 }, play: 'lift' },
      { t: '끝수 하나가 천 년을 가른다', x: '1년을 365.25일로 잡으면 천 년 뒤 동지가 <b>8일</b> 어긋난다. 역법을 거듭 고친 까닭이다. 태초력에서 대명력을 거쳐 수시력에 이르면 어긋남이 하루 아래로 줄어든다. 시헌력이 바꾼 것은 길이가 아니라 <b>방법</b>이다. 해도 평균이 아닌 실제 각도로 재기 시작했다. 아래 목록에서 하나씩 열어 보라.', p: { mode: 'dr', years: 1000 }, play: 'eon' },
    ].map((q) => ({ ...q, do: (s) => { Object.assign(s.p, { mode: 'sky', kind: '' }, q.p); if (s.p.t === 'leap') s.p.t = leapEnd(y0Of(s.jd)); } })),
    deep: () => `<h4>그림의 약속</h4><p>지구와 달의 자리는 그 순간의 실제 방향이다. 다만 해·지구·달의 크기와 거리는 비율대로가 아니다. 비율대로라면 달의 궤도는 지구 궤도의 400분의 1쯤이라 점으로도 보이지 않는다. 첫 새해는 위에 적힌 기준 순간의 해에서 잡았다.</p>
      <h4>한국에서 쓴 역법</h4><p>백제는 원가력을, 신라는 인덕력·대연력·선명력을 썼다. 고려는 건국 뒤 선명력을 이어 쓰다가 원의 수시력으로 옮겨 갔는데, 그 해를 두고는 자료마다 말이 다르다. 조선은 세종 때 한양을 기준으로 한 칠정산을 만들었고(1444), 1654년부터 시헌력을, 1896년 1월 1일부터 태양력을 썼다.</p>
      <p>어긋남은 평균 태양년 365.24219일을 기준으로 셈했다. 1년의 길이 자체도 천 년에 몇 초쯤 달라지므로 먼 과거의 값은 어림이다.</p>`,
  };

  Scenes.push(scene);
})();
