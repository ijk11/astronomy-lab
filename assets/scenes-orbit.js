/* scenes-orbit.js — 한 해를 다루는 세 장면: 절기 · 달 · 역법 */
var Orbital = (function () {
  'use strict';
  const A = Astro;
  /** 그 순간이 속한 절기. mode 'ding' 정기법 / 'ping' 평기법 */
  function termAt(jd, mode) {
    const y = A.fromJD(jd).year, f = mode === 'ping' ? A.meanTermsOfYear : A.termsOfYear; let hit = null, next = null;
    for (const yy of [y - 1, y, y + 1]) f(yy).forEach((t, i) => { if (t.jd <= jd) hit = { ...t, i, y: yy }; else if (!next) next = { ...t, i, y: yy }; });
    return { ...hit, next };
  }
  /** 절기 구분법에 따른 월주 */
  function monthPillar(jd, mode) {
    const t = termAt(jd, mode), k = Math.floor(t.i / 2), ys = ((t.y - 1984) % 60 + 60) % 60;
    return A.sexIndex(((ys % 10 % 5) * 2 + 2 + k) % 10, (2 + k) % 12);
  }
  return { termAt, monthPillar };
})();

(function () {
  'use strict';
  const { T, C, RAD, polar, line, setLine, arcPoints, dial, label } = Kit;
  const A = Astro, kst = (jd) => A.fromJD(jd + 9 / 24 + 1e-9), md = (c) => `${c.month}/${c.day}`;

  /* ═════════════════════════ 4. 절기 — 공전 ═════════════════════════ */
  const orbitScene = {
    id: 'orbit', tab: '절기', title: '한 해를 스물넷으로 나누는 두 방법',
    view: { az: 90, el: 64, r: 3.75 },
    build(g) {
      g.add(new T.AmbientLight('#9db8c8', .55)); const pl = new T.PointLight('#fff0d0', 3.2, 0, 0); g.add(pl);
      this.sun = Kit.sun(.2); g.add(this.sun);
      this.ring = dial(3.92, (d) => {
        d.band(2.98, 3.9, 0, 360, 'rgba(40,34,18,.6)'); d.circle(2.98, 'rgba(255,184,61,.7)', 3); d.circle(3.9, 'rgba(255,184,61,.7)', 3);
        const el = { 목: '#8fd0a4', 화: '#ff9a87', 토: '#e2c078', 금: '#d5dde4', 수: '#8fb8ee' };
        for (let k = 0; k < 12; k++) { const b = (2 + k) % 12, B = A.BRANCHES[b]; d.tick(315 + 30 * k + 180, 2.98, 3.9, 'rgba(255,184,61,.85)', 4); d.text(B.cn, 330 + 30 * k + 180, 3.63, .42, el[B.el]); }
        A.TERMS.forEach(([ko, , lon], i) => d.text(ko, lon + 180, 3.19, i % 2 ? .23 : .26, i % 2 ? '#cdbf9b' : '#ffdc98', 'sans', i % 2 ? 550 : 700));
      }, 1536); g.add(this.ring);
      this.spokes = new T.Group(); g.add(this.spokes);
      for (let i = 0; i < 24; i++) this.spokes.add(line([polar(i * 15, .42), polar(i * 15, 2.98)], C.true, i % 2 ? 1.6 : 1, { opacity: i % 2 ? .55 : .25 }));
      this.path = line(arcPoints(2.4, 0, 360), C.line, 2.2, { opacity: .85 }); g.add(this.path);
      this.ping = new T.Group(); this.wedge = new T.Group(); g.add(this.wedge, this.ping);
      this.earth = new T.Group(); this.tilt = new T.Group(); this.spin = Kit.earth(.26, false); this.tilt.add(this.spin); this.tilt.add(line([new T.Vector3(0, -.44, 0), new T.Vector3(0, .44, 0)], '#ffffff', 1.8)); this.earth.add(this.tilt); g.add(this.earth);
      this.lE = label(this.earth, '지구', new T.Vector3(0, .42, 0), { prio: 10 });
      // 네 계절의 지구 — 어디에 있든 축은 같은 쪽으로 기운다
      this.four = new T.Group(); g.add(this.four); const e0 = 23.44 * RAD, axis = new T.Vector3(0, Math.cos(e0), -Math.sin(e0));
      [['춘분', 0], ['하지', 90], ['추분', 180], ['동지', 270]].forEach(([n, l]) => {
        const q = new T.Group(); q.position.copy(polar(l + 180, 2.4)); const t = new T.Group(); t.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), axis);
        const b = Kit.earth(.46, false); b.rotation.y = (l - 127) * RAD; t.add(b, line([new T.Vector3(0, -.82, 0), new T.Vector3(0, .82, 0)], '#ffffff', 3)); q.add(t); this.four.add(q); label(q, n, new T.Vector3(0, -.62, 0), { color: C.true, prio: 8, dy: 10 });
      });
      this.see = line([polar(0), polar(1)], C.true, 1.6, { opacity: .8, dash: .08 }); g.add(this.see);
      this.lp = label(g, '근일점 1월 초', polar(0), { cls: 'sm', prio: 6 }); this.la = label(g, '원일점 7월 초', polar(0), { cls: 'sm', prio: 6 });
    },
    shape(e, peri) {
      const a = 2.4, R = (nu) => a * (1 - e * e) / (1 + e * Math.cos(nu)), at = (nu) => polar(peri + nu / RAD + 180, R(nu));
      return { R, at, M: (M) => at(A.trueAnomaly(M, e)) };
    },
    rebuild(st, o) {
      const e = st.p.big ? .2 : o.e, key = `${st.p.big}|${st.p.ping}|${st.p.wedge}|${o.peri.toFixed(1)}`; this.e = e;
      if (key === this.key) return; this.key = key; const s = this.shape(e, o.peri);
      setLine(this.path, Array.from({ length: 181 }, (_, i) => s.at(i * 2 * RAD)));
      Kit.clear(this.ping); Kit.clear(this.wedge);
      if (st.p.ping) {
        const nu0 = (270 - o.peri) * RAD, E0 = 2 * Math.atan2(Math.sqrt(1 - e) * Math.sin(nu0 / 2), Math.sqrt(1 + e) * Math.cos(nu0 / 2)), M0 = E0 - e * Math.sin(E0);
        for (let i = 0; i < 24; i++) { const p = s.M(M0 + i * 15 * RAD), a = Math.atan2(-p.z, p.x) / RAD; this.ping.add(line([polar(a, .42), polar(a, 2.98)], C.std, i % 2 ? 2 : 1.2, { opacity: i % 2 ? .95 : .5 })); const b = Kit.ball(.035, C.std, 10); b.position.copy(p); this.ping.add(b); }
      }
      if (st.p.wedge) for (const c of [0, Math.PI]) {
        const pts = Array.from({ length: 25 }, (_, i) => s.M(c + (i / 24 - .5) * 30 * RAD)), v = [];
        for (let i = 1; i < pts.length; i++) v.push(0, .01, 0, pts[i - 1].x, .01, pts[i - 1].z, pts[i].x, .01, pts[i].z);
        const geo = new T.BufferGeometry(); geo.setAttribute('position', new T.Float32BufferAttribute(v, 3));
        this.wedge.add(new T.Mesh(geo, new T.MeshBasicMaterial({ color: c ? C.qing : C.local, transparent: true, opacity: .5, side: T.DoubleSide, depthWrite: false })));
      }
      this.lp.move(s.at(0).multiplyScalar(.72)); this.la.move(s.at(Math.PI).multiplyScalar(.72));
    },
    update(R, st) {
      const jd = st.smooth ?? R.jd, o = A.orbit(jd); this.rebuild(st, o); const s = this.shape(this.e, o.peri), M = (o.L0 - o.peri) * RAD, p = s.M(M);
      this.earth.position.copy(p); setLine(this.see, [p, p.clone().multiplyScalar(-.16)]); const four = !!st.p.four; this.four.visible = four; this.earth.visible = this.see.visible = !four; this.lp.show(!four); this.la.show(!four);
      const eps = A.obliquity(jd) * RAD, ax = new T.Vector3(0, Math.cos(eps), -Math.sin(eps)); this.tilt.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), ax);
      this.spin.rotation.y = (o.L0 + 15 * (A.hourOf(R.jd) - 12)) * RAD;
      this.t = Orbital.termAt(R.jd, 'ding'); this.tp = Orbital.termAt(R.jd, 'ping'); this.lE.set(md(R.clock));
    },
    hud(R) {
      const l = A.sunPosition(R.jd).lon;
      return `<b style="color:${C.true}">태양 황경</b><span class="big">${l.toFixed(1)}°</span><span>${this.t.ko}에서 ${Math.floor(R.jd - this.t.jd)}일째 · 월주 ${Fmt.sx(R.ym.month)}</span>`;
    },
    live(R) {
      const y = R.clock.year, a = A.termsOfYear(y), b = A.meanTermsOfYear(y), pm = Orbital.monthPillar(R.jd, 'ping'), diff = pm !== R.ym.month;
      const f = (j) => { const c = kst(j); return `${Fmt.p2(c.month)}.${Fmt.p2(c.day)} <i>${Fmt.hm(c)}</i>`; };
      return `<div class="kv"><div><span>정기법(현행)의 월주</span><b>${Fmt.sx(R.ym.month)}</b></div><div><span style="color:${C.std}">평기법이라면</span><b style="${diff ? `color:${C.std}` : ''}">${Fmt.sx(pm)}</b></div></div>
        <p class="verdict ${diff ? 'split' : ''}">${diff ? '이날은 절기를 나누는 방법에 따라 월주가 갈린다.' : '이날은 어느 방법으로 나누어도 월주가 같다.'} 다음 절기는 ${this.t.next.ko}, ${Math.ceil(this.t.next.jd - R.jd)}일 남았다.</p>
        <details><summary>${y}년 24절기 — 두 방법의 날짜 견주기</summary><table class="tb terms"><tr><th>절기</th><th>정기법</th><th>평기법</th><th>차이</th></tr>
        ${a.map((t, i) => `<tr class="${t.major ? 'mj' : ''}${t.i === this.t.i ? ' on' : ''}"><td>${t.ko}</td><td>${f(t.jd)}</td><td>${f(b[i].jd)}</td><td>${Fmt.sign(t.jd - b[i].jd, 1)}일</td></tr>`).join('')}</table><p class="note">시각은 동경 135° 표준시. 굵은 것이 달을 가르는 열두 절(節)이다. 평기법은 동지에서 동지까지를 똑같이 24등분한 값이다.</p></details>`;
    },
    controls: ['date', { type: 'toggle', key: 'ping', label: '평기법 눈금 함께 보기(파랑)' }, { type: 'toggle', key: 'big', label: '타원을 과장해서 보기' }, { type: 'toggle', key: 'wedge', label: '같은 시간에 쓸고 간 넓이 보기' }, { type: 'toggle', key: 'four', label: '네 계절의 지구 세워 보기' }],
    steps: [
      { t: '달을 가르는 것은 달이 아니라 해다', x: '가운데가 해, 도는 것이 지구다. 바깥 고리의 열두 칸이 寅월부터 丑월까지다. 사주의 월주는 음력 초하루가 아니라 <b>지구가 어느 칸에 들어섰느냐</b>로 정해진다. 해가 바뀌는 문턱도 설날이 아니라 입춘(황경 315°)이다.', do: (s) => { s.p.ping = s.p.big = s.p.wedge = s.p.four = false; }, play: 'year' },
      { t: '계절은 거리 때문이 아니다', x: '네 계절의 지구를 한꺼번에 세웠다. 흰 막대가 자전축이다. 어디에 있든 축은 <b>늘 같은 쪽</b>으로 기울어 있어, 하지에는 북쪽이 해를 향하고 동지에는 등을 돌린다. 오히려 해에 가장 가까운 때는 한겨울인 1월 초다.', do: (s) => { s.p.ping = s.p.big = s.p.wedge = false; s.p.four = true; }, view: { az: 38, el: 20, r: 3.0 } },
      { t: '가까우면 빨리 돈다', x: '두 부채꼴은 같은 30일치다. 케플러의 법칙대로 <b>넓이는 같지만 각도가 다르다</b>. 해에 가까운 겨울에는 같은 시간에 더 많이 돈다. 눈에 보이도록 타원을 실제보다 크게 과장했다.', do: (s) => { s.p.big = s.p.wedge = true; s.p.ping = s.p.four = false; } },
      { t: '평기법 — 시간을 똑같이 나눈다', x: '시헌력 이전에는 동지에서 동지까지를 <b>시간으로</b> 24등분했다(파란 살). 어느 절기든 간격이 15.2일로 같다. 셈하기 쉽지만 해의 실제 위치와는 어긋난다. 겨울 쪽 파란 살이 넓게 벌어진 것을 보라.', do: (s) => { s.p.big = s.p.ping = true; s.p.wedge = s.p.four = false; } },
      { t: '정기법 — 각도를 똑같이 나눈다', x: '시헌력(청 1645, 조선 1654)은 태양 황경 <b>15°마다</b> 절기를 두었다(노란 살). 그래서 겨울 절기 사이는 14.7일, 여름은 15.7일로 길이가 다르다. 과장을 풀면 두 방법의 차이는 최대 이틀 남짓이다.', do: (s) => { s.p.big = false; s.p.ping = true; s.p.wedge = s.p.four = false; } },
      { t: '이틀 차이가 월주를 바꾼다', x: '2026년 5월 6일이다. 정기법으로는 전날 이미 입하가 들어 巳월이지만, 평기법이면 아직 辰월이다. <b>1645년 이전 중국, 1654년 이전 조선의 명식</b>을 지금 만세력으로 세우면 절기 언저리에서 이렇게 달이 어긋날 수 있다.', do: (s) => { s.p.big = false; s.p.ping = true; s.p.wedge = s.p.four = false; }, moment: { clock: [2026, 5, 6, 12, 0], place: 'seoul' } },
    ],
    deep: () => `<p>평기법은 춘분에 해가 실제로 분점에 있지 않다는 약점이 있다. 평기 춘분은 정기 춘분보다 이틀 남짓 늦다. 옛 천문가들도 해가 고르게 가지 않는다는 것을 6세기 무렵부터 알았고 일식 계산에는 반영했지만, 역서의 절기는 평기로 적었다.</p>
      <p>평기 절기는 여기서 실제 동지를 기준으로 셈했다. 당시 역서의 날짜는 그 역법이 쓴 상수의 오차까지 더해져 조금 다를 수 있다.</p>`,
  };

  /* ═════════════════════════ 5. 달 — 삭망과 윤달 ═════════════════════════ */
  const moonScene = {
    id: 'moon', tab: '달', title: '달로 달을 세고, 해로 바로잡는다',
    view: (st) => (st.p.leap ? { az: -60, el: 26, r: 2.75, target: [0, 0, 0] } : { az: 180, el: 58, r: 2.75 }),
    build(g) {
      this.ph = new T.Group(); this.lp = new T.Group(); g.add(this.ph, this.lp);
      const L = new T.DirectionalLight('#fff3dc', 3.1); L.position.set(5, 0, 0); this.ph.add(L, L.target, new T.AmbientLight('#8fa8b8', .28));
      this.spin = Kit.earth(.55); this.ph.add(this.spin);
      this.md = dial(2.75, (d) => {
        d.circle(2.1, 'rgba(217,222,232,.5)', 2); d.circle(2.72, 'rgba(217,222,232,.35)', 1.6);
        [['朔', 0], ['上弦', 90], ['望', 180], ['下弦', 270]].forEach(([s, a]) => d.text(s, a, 2.45, .32, '#eef1f6'));
        for (let i = 0; i < 59; i++) d.tick(i * 360 / 59.06, 2.1, i % 2 ? 2.13 : 2.17, 'rgba(217,222,232,.7)', 1.6);
      }); this.ph.add(this.md); for (const [n, x] of [['초하루', 12], ['상현', 78], ['보름', 192], ['하현', 282]]) label(this.ph, n, polar(x, 2.5), { cls: 'sm', prio: 3 });
      this.moon = new T.Mesh(new T.SphereGeometry(.2, 40, 24), new T.MeshLambertMaterial({ color: '#e3e6ec' })); this.ph.add(this.moon); this.lm = label(this.moon, '달', new T.Vector3(), { prio: 9, dy: -26 });
      const s = Kit.sun(.13); s.position.copy(polar(0, 3.05)); this.ph.add(s); label(s, '해 쪽', new T.Vector3(), { color: C.true, prio: 6, dy: 20 });
      this.eye = line([polar(0), polar(1)], C.line, 1.4, { opacity: .6, dash: .07 }); this.trail = line(arcPoints(2.1, 0, 5), C.moon, 5, { opacity: .8 }); this.ph.add(this.eye, this.trail);
      this.star = line([polar(0, .7), polar(0, 2.05)], C.violet, 2, { opacity: .8, dash: .08 }); this.lstar = label(this.ph, '삭 때 달 뒤에 있던 별', polar(0, 1.5), { color: C.violet, cls: 'sm', prio: 4 }); this.ph.add(this.star);
      this.helix = new T.Group(); this.lp.add(this.helix, new T.AmbientLight('#ffffff', 2.2)); this.hl = [];
      this.cur = Kit.ball(.07, '#ffffff', 16); this.cur.add(Kit.glow('#ffffff', .5, .8)); this.lp.add(this.cur); this.lcur = label(this.cur, '지금', new T.Vector3(), { prio: 12, dy: 24 });
    },
    /** 나선 위의 자리: 한 바퀴 = 동지에서 동지까지의 태양년 */
    helixAt(jd, st) {
      const y0 = this.y0; let y = y0; while (jd >= A.solsticeOf(y)) y++; while (jd < A.solsticeOf(y - 1)) y--;
      const a = A.solsticeOf(y - 1), f = (jd - a) / (A.solsticeOf(y) - a), ang = st.p.pingLeap ? f * 360 : A.mod360(A.sunApparentLongitude(jd) - 270);
      const fr = (ang > 350 && f < .1) ? 0 : (ang < 10 && f > .9) ? 1 : ang / 360;
      return { a: fr * 360, h: (y - y0 + fr) * this.pitch - this.H / 2 };
    },
    rebuild(st, year) {
      const n = st.p.metonic ? 19 : 3, y0 = st.p.metonic ? year : year - 1, key = `${n}|${y0}|${!!st.p.pingLeap}`; if (key === this.key) return; this.key = key;
      Object.assign(this, { n, y0, H: n === 19 ? 3.3 : 2.1, pitch: (n === 19 ? 3.3 : 2.1) / n });
      Kit.clear(this.helix); this.hl.forEach((l) => l.remove()); this.hl = [];
      const r = 1.9, w = this.pitch * (n === 19 ? .74 : .5), mode = st.p.pingLeap ? 'ping' : 'ding';
      for (let k = 0; k < 12; k++) { this.helix.add(line([polar(k * 30, r).setY(-this.H / 2 - .12), polar(k * 30, r).setY(this.H / 2 + .16)], C.true, 1.6, { opacity: .6 })); this.hl.push(label(this.lp, A.TERMS.find((t) => t[2] === (270 + k * 30) % 360)[0], polar(k * 30, r).setY(this.H / 2 + .3), { color: C.true, cls: 'sm', prio: 5, face: n === 3 })); }
      const tone = ['#5e7484', '#8ea3b1']; let q = 0; this.leaps = [];
      for (let y = y0; y < y0 + n; y++) for (const m of A.lunarSui(y, mode)) {
        const v = [], idx = [], N = 10;
        for (let i = 0; i <= N; i++) { const p = this.helixAt(m.start + .25 + (m.end - m.start - .5) * i / N, st), c = polar(p.a, r + (m.leap ? .03 : 0)); v.push(c.x, p.h - w / 2, c.z, c.x, p.h + w / 2, c.z); if (i < N) { const b = i * 2; idx.push(b, b + 1, b + 2, b + 1, b + 3, b + 2); } }
        const geo = new T.BufferGeometry(); geo.setAttribute('position', new T.Float32BufferAttribute(v, 3)); geo.setIndex(idx);
        this.helix.add(new T.Mesh(geo, new T.MeshBasicMaterial({ color: m.leap ? C.local : tone[q++ % 2], transparent: true, opacity: m.leap ? 1 : .72, side: T.DoubleSide })));
        const mid = this.helixAt((m.start + m.end) / 2, st), pos = polar(mid.a, r + .06).setY(mid.h);
        if (m.leap) this.leaps.push(m);
        if (m.leap || n === 3) this.hl.push(label(this.lp, m.leap ? (n === 3 ? `윤${m.num}월` : `${m.year} 윤${m.num}`) : `${m.num}`, pos, { color: m.leap ? C.local : C.line, cls: m.leap ? '' : 'sm bare', prio: m.leap ? 13 : 2, face: true }));
        for (const z of m.zhong) { const p = this.helixAt(z.jd, st), b = Kit.ball(n === 3 ? .045 : .026, C.true, 10); b.position.copy(polar(p.a, r + .02)).setY(p.h); this.helix.add(b); }
      }
    },
    update(R, st) {
      const jd = st.smooth ?? R.jd, leap = !!st.p.leap; this.ph.visible = !leap; this.lp.visible = leap;
      this.ld = A.lunarDate(R.jd); const m = A.moonPosition(jd), s = A.sunApparentLongitude(jd); this.D = A.mod360(m.lon - s);
      if (leap) { this.rebuild(st, this.ld.year); const p = this.helixAt(jd, st); this.cur.position.copy(polar(p.a, 1.98)).setY(p.h); return; }
      const mp = polar(this.D, 2.1, m.lat); this.moon.position.copy(mp); setLine(this.eye, [polar(this.D, .58), mp.clone().multiplyScalar(.88)]);
      setLine(this.trail, arcPoints(2.1, 0, Math.max(1, this.D))); this.spin.rotation.y = 15 * (A.hourOf(R.jd) - 12) * RAD;
      const nm = A.newMoonJD(A.lastNewMoonK(jd)), a = -(A.mod360(s - A.sunApparentLongitude(nm))); setLine(this.star, [polar(a, .7), polar(a, 2.05)]); this.lstar.move(polar(a - 3, 1.5));
    },
    phaseSvg() {
      const D = this.D, k = Math.cos(D * RAD), wax = D < 180, r = 20, e = Math.abs(k) * r;
      // 밝은 쪽 반원 + 명암 경계의 타원
      const lit = wax ? `M22,2A${r},${r} 0 0 1 22,42A${e},${r} 0 0 ${k > 0 ? 0 : 1} 22,2` : `M22,2A${r},${r} 0 0 0 22,42A${e},${r} 0 0 ${k > 0 ? 1 : 0} 22,2`;
      return `<svg class="phase" viewBox="0 0 44 44" aria-hidden="true"><circle cx="22" cy="22" r="${r}" fill="#26323a"/><path d="${lit}" fill="#eef0ea"/></svg>`;
    },
    hud(R, st) {
      const d = this.ld; if (st.p.leap) return `<b style="color:${C.local}">윤달</b><span class="big">${this.leaps.length ? (this.n === 3 ? this.leaps.map((m) => `${m.year} 윤${m.num}월`).join(', ') : `19년에 ${this.leaps.length}번`) : '없음'}</span><span>중기를 품지 못한 달이 윤달이 된다</span>`;
      return `${this.phaseSvg()}<b style="color:${C.moon}">음력</b><span class="big">${d.leap ? '윤' : ''}${d.month}월 ${d.day}일</span><span>${d.days === 30 ? '큰달(30일)' : '작은달(29일)'} · 달나이 ${(R.jd - A.newMoonJD(A.lastNewMoonK(R.jd))).toFixed(1)}일</span>`;
    },
    live(R, st) {
      const d = this.ld, ms = A.lunarYear(d.year, st.p.pingLeap && st.p.leap ? 'ping' : 'ding');
      return `<p class="note">${d.year}년 음력 달력${st.p.pingLeap && st.p.leap ? ' — 평기법으로 셈했을 때' : ''} · 모두 ${ms.length}달, ${ms.reduce((a, m) => a + m.days, 0)}일</p>
        <div class="months">${ms.map((m) => `<div class="${m.leap ? 'leap' : ''}${m.startDay === d.m.startDay ? ' on' : ''}"><b>${m.leap ? '윤' : ''}${m.num}</b><span>${m.days}일</span><span>${m.zhong.map((z) => A.TERMS.find((t) => t[2] === Math.round(z.lon) % 360)[0]).join('·') || '중기 없음'}</span></div>`).join('')}</div>`;
    },
    controls: [{ type: 'seg', label: '보기', opts: [['ph', '달의 위상'], ['l3', '윤달 3년'], ['l19', '19년 주기']], get: (s) => (!s.p.leap ? 'ph' : s.p.metonic ? 'l19' : 'l3'), set: (s, v) => { s.p.leap = v !== 'ph'; s.p.metonic = v === 'l19'; }, view: true },
      'date', { type: 'toggle', key: 'pingLeap', label: '윤달을 평기법으로 셈하기', when: (s) => s.p.leap }],
    steps: [
      { t: '한 달은 해·지구·달이 다시 줄 서는 동안', x: '해는 위쪽에 멈춰 있다. 달이 해와 같은 쪽에 서면 <b>삭</b>, 곧 초하루다. 반대편에 서면 보름이다. 왼쪽 위 그림이 그때 땅에서 보는 달이다. 삭에서 삭까지 평균 <b>29.53일</b>이라 큰달과 작은달이 섞인다.', do: (s) => { s.p.leap = false; }, play: 'month' },
      { t: '달은 27일에 한 바퀴를 돈다. 그런데 왜 29일인가', x: '보라색 선은 삭 때 달 뒤에 있던 별 쪽이다. 달이 그 별로 돌아오는 데는 27.3일이면 되지만, 그사이 지구가 해를 돌아 <b>해의 방향이 27°쯤 옮겨 갔다</b>. 달은 이틀을 더 가야 해를 따라잡는다.', do: (s) => { s.p.leap = false; }, play: 'month' },
      { t: '열두 달은 한 해보다 11일 짧다', x: '한 바퀴가 태양년인 나선에 달을 이어 붙였다. 세로 기둥 열둘은 해가 정하는 <b>중기</b>(동지·대한·우수…)다. 달 열두 개로는 한 바퀴를 채우지 못해 해마다 이음매가 11일씩 밀린다.', do: (s) => { s.p.leap = true; s.p.metonic = s.p.pingLeap = false; }, moment: { clock: [2025, 8, 1, 12, 0], place: 'seoul' } },
      { t: '기둥에 닿지 못한 달이 윤달', x: '달마다 기둥을 하나씩 품어야 제 이름을 얻는다. 우수를 품으면 정월, 춘분을 품으면 2월이다. 밀리고 밀려 <b>기둥 사이에 쏙 들어간 달</b>은 이름을 얻지 못해 앞달의 이름을 빌린다. 붉은 띠가 2025년 윤6월이다.', do: (s) => { s.p.leap = true; s.p.metonic = s.p.pingLeap = false; }, moment: { clock: [2025, 8, 1, 12, 0], place: 'seoul' }, view: { az: 215, el: 12, r: 1.7 } },
      { t: '열아홉 해면 제자리', x: '19태양년은 235달과 겨우 <b>두 시간</b> 차이다. 그래서 윤달을 19년에 일곱 번 두면 해와 달이 다시 만난다. 고대 사분력부터 쓴 이 비율은 그리스에서도 메톤 주기로 알려져 있었다.', do: (s) => { s.p.leap = s.p.metonic = true; s.p.pingLeap = false; } },
      { t: '2033년 — 정기법의 골칫거리', x: '정기법에서는 겨울에 절기 사이가 짧아 <b>한 달에 중기가 둘</b> 들기도 한다. 2033년 겨울이 그렇다. 그 탓에 8월, 11월 다음 달, 이듬해 정월까지 <b>중기 없는 달이 셋</b>이나 나온다. 동지가 든 달을 반드시 11월로 삼는다는 규칙으로 <b>윤11월</b>을 택한다. 평기법으로 바꾸면 중기 없는 달이 하나뿐이라 고를 것이 없다.', do: (s) => { s.p.leap = true; s.p.metonic = s.p.pingLeap = false; }, moment: { clock: [2033, 12, 28, 12, 0], place: 'seoul' }, view: { az: 0, el: 14, r: 1.9 } },
    ],
    deep: () => `<p>음력 달은 사주의 월주와 다르다. 월주는 절기로 갈리므로 윤달이 없다. 태어난 날을 음력으로만 알 때는 윤달인지 아닌지까지 알아야 바른 날짜로 옮길 수 있다.</p>
      <p>초하루는 삭의 <b>순간이 든 날</b>이다. 어느 자오선의 자정으로 하루를 끊느냐에 따라 날짜가 달라지므로 한국(135°)과 중국(120°)의 음력은 드물게 하루, 때로는 한 달까지 어긋난다. 여기서는 어느 해든 현행 규칙(135°)으로 셈하므로 옛 역서와는 다를 수 있다.</p>`,
  };

  /* ═════════════════════════ 6. 역법 — 어긋남의 역사 ═════════════════════════ */
  const TROP = 365.24219;
  const SERIES = [
    { id: 'lichun', name: '입춘 (사주의 새해)', color: C.true }, { id: 'greg', name: '양력 1월 1일', color: C.mean },
    { id: 'seol', name: '음력 설', color: C.local }, { id: 'islam', name: '이슬람력 새해', color: C.qing }, { id: 'egypt', name: '윤일 없는 365일력', color: C.violet },
  ];
  const DRIFT = ['julian', 'taichu', 'yuanjia', 'xuanming', 'daming', 'shoushi', 'shixian'];
  const calOf = (id) => CONTENT.calendars.find((c) => c.id === id);
  const historyScene = {
    id: 'history', tab: '역법', title: '역법은 어긋남과의 싸움이다',
    view: (st) => (st.p.drift ? { az: 215, el: 24, r: 2.35 } : { az: 292, el: 22, r: 2.75 }),
    build(g) {
      this.tw = new T.Group(); this.dr = new T.Group(); g.add(this.tw, this.dr); this.H = 3.6;
      const base = dial(2.5, (d) => { d.circle(1.72, 'rgba(255,184,61,.6)', 2); d.circle(2.48, 'rgba(255,184,61,.45)', 1.6); A.TERMS.forEach(([ko, , lon], i) => { d.tick(lon, 1.72, i % 2 ? 1.8 : 1.86, 'rgba(255,184,61,.8)', 2); d.text(ko, lon, 2.12, .24, i % 2 ? '#cdbf9b' : '#ffdc98', 'sans', i % 2 ? 550 : 700); }); });
      base.position.y = -this.H / 2 - .1; this.tw.add(base);
      const cyl = new T.Mesh(new T.CylinderGeometry(1.68, 1.68, this.H, 64, 1, true), new T.MeshBasicMaterial({ color: '#4d7484', transparent: true, opacity: .1, side: T.DoubleSide, depthWrite: false })); this.tw.add(cyl);
      this.tw.add(line([new T.Vector3(0, -this.H / 2, 0), new T.Vector3(0, this.H / 2, 0)], C.faint, 1.2, { opacity: .5 }));
      this.pts = new T.Group(); this.tw.add(this.pts); this.tl = []; this.dl = [];
      this.now = line(arcPoints(1.72, 0, 360), '#ffffff', 2, { opacity: .8 }); this.tw.add(this.now); this.lnow = label(this.tw, '', polar(230, 1.72), { prio: 11, cls: 'sm' });
      this.rows = DRIFT.map((id, i) => {
        const y = 1.35 - i * .45, G = new T.Group(); G.position.y = y; this.dr.add(G); G.add(line(arcPoints(2, 0, 360), C.faint, 1.4, { opacity: .5 }));
        const arc = line(arcPoints(2, 0, 1), C.local, 7), dot = Kit.ball(.07, C.local, 14); G.add(arc, dot);
        return { id, arc, dot, L: label(dot, '', new T.Vector3(0, 0, 0), { color: C.line, prio: 9 - i, cls: 'sm', dy: -15 }) };
      });
      this.dr.add(line([polar(200, 2).setY(1.6), polar(200, 2).setY(-1.6)], C.true, 3)); this.lz = label(this.dr, '진짜 동지', polar(200, 2).setY(1.95), { color: C.true, prio: 10 });
    },
    rebuild(year) {
      const y0 = Math.floor((year - 15) / 10) * 10; if (y0 === this.y0) return; this.y0 = y0; const n = 60, H = this.H;
      Kit.clear(this.pts); this.tl.forEach((l) => l.remove()); this.tl = [];
      const j0 = A.toJD(y0, 1, 1), h = (j) => (j - j0) / TROP / n * H - H / 2, at = (j) => polar(A.sunApparentLongitude(j), 1.72).setY(h(j)), K = 9 / 24; this.hOf = h;
      const yrs = Array.from({ length: n + 1 }, (_, i) => y0 + i), list = {
        lichun: yrs.map((y) => A.termsOfYear(y)[0].jd), greg: yrs.map((y) => A.toJD(y, 1, 1) - K), seol: yrs.map((y) => A.lunarYear(y)[0].start), egypt: yrs.map((_, i) => j0 + 365 * i - K),
        islam: (() => { const o = []; for (let Y = Math.floor((y0 - 622) * 1.0307); ; Y++) { const j = A.islamicNewYear(Y) - .5; if (j > j0 + n * TROP) break; if (j >= j0) o.push(j); } return o; })(),
      };
      for (const s of SERIES) {
        const G = new T.Group(); G.userData.id = s.id; const js = list[s.id], pts = [];
        js.forEach((j, i) => { // 이웃 점 사이는 원통 면을 따라 잇는다
          const a = A.sunApparentLongitude(j); if (i) { const b = A.sunApparentLongitude(js[i - 1]), d = ((a - b + 540) % 360) - 180, st = Math.max(1, Math.ceil(Math.abs(d) / 6)); for (let k = 1; k <= st; k++) pts.push(polar(b + d * k / st, 1.72).setY(h(js[i - 1]) + (h(j) - h(js[i - 1])) * k / st)); } else pts.push(at(j));
          const b = Kit.ball(.03, s.color, 8); b.position.copy(at(j)); G.add(b); });
        G.add(line(pts, s.color, s.id === 'lichun' || s.id === 'greg' ? 3.4 : 2, { opacity: .8 })); this.pts.add(G);
        const where = at(js[Math.round((js.length - 1) * { lichun: 1, greg: .74, seol: .5, egypt: .92, islam: .62 }[s.id])]), L = label(G, s.name, where.add(new T.Vector3(0, s.id === 'lichun' ? .16 : 0, 0)), { color: s.color, prio: 7 }); L.sid = s.id; this.tl.push(L);
      }
    },
    update(R, st) {
      const dr = !!st.p.drift; this.dr.visible = dr; this.tw.visible = !dr;
      if (!dr) { this.rebuild(R.clock.year); const only = st.p.only; for (const G of this.pts.children) Kit.fade(G, !only || G.userData.id === only ? 1 : .15); this.tl.forEach((l) => l.show(!only || l.sid === only)); this.now.position.y = this.hOf(R.jd); this.lnow.set(R.clock.year + '년').move(polar(248, 1.72).setY(this.hOf(R.jd))); return; }
      const N = st.p.years ?? 1000;
      for (const r of this.rows) { const c = calOf(r.id), d = (c.year - TROP) * N, a = d * .98565 * 4, col = st.p.cal === c.id ? '#ffffff' : Math.abs(d) < 1 ? C.qing : C.local;
        setLine(r.arc, arcPoints(2, 200, 200 + (Math.abs(a) < .3 ? .3 : a))); r.dot.position.copy(polar(200 + a, 2)); r.arc.material.color.set(col); r.dot.material.color.set(col); r.L.set(`${c.id === 'julian' ? '사분력·율리우스력' : c.id === 'shoushi' ? '수시력·그레고리력' : c.name.split(' ·')[0]} ${Fmt.sign(d, 1)}일`); }
    },
    hud(R, st) {
      if (st.p.drift) return `<b style="color:${C.local}">세실의 오차</b><span class="big">${(st.p.years ?? 1000).toLocaleString()}년 뒤</span><span>달력의 동지가 밀린 날수(각도는 4배 과장)</span>`;
      const o = SERIES.find((s) => s.id === st.p.only); return `<b style="color:${o ? o.color : C.line}">${o ? o.name : '다섯 가지 새해'}</b><span class="big">${this.y0}~${this.y0 + 60}</span><span>둘레는 계절, 높이는 해</span>`;
    },
    live(R, st) {
      return `<div class="cals">${CONTENT.calendars.map((c) => { const d = (c.year - TROP) * 1000; return `<details class="cal"${st.p.cal === c.id ? ' open' : ''} data-cal="${c.id}"><summary><b>${c.name}</b>${c.cn ? ` <span class="hj">${c.cn}</span>` : ''}<span class="when">${c.when}</span>${c.korea ? `<em>${c.korea}</em>` : ''}</summary>
        <p>${c.gist}</p><div class="kv"><div><span>한 해</span><b>${c.yearText}일</b></div><div><span>한 달</span><b>${c.monthText ? c.monthText + '일' : '달과 무관'}</b></div><div><span>천 년이면</span><b>${Fmt.sign(d, 1)}일</b></div><div><span>절기 · 초하루</span><b>${c.qi ? `${c.qi} · ${c.shuo}` : '—'}</b></div></div><p class="note">근거: ${c.basis}</p></details>`; }).join('')}</div>`;
    },
    controls: [{ type: 'seg', label: '보기', opts: [['tw', '새해의 탑'], ['dr', '쌓이는 오차']], get: (s) => (s.p.drift ? 'dr' : 'tw'), set: (s, v) => { s.p.drift = v === 'dr'; }, view: true },
      { type: 'seg', label: '새해', when: (s) => !s.p.drift, opts: [['', '모두'], ['lichun', '입춘'], ['greg', '양력'], ['seol', '음력'], ['islam', '이슬람'], ['egypt', '365일']], get: (s) => s.p.only || '', set: (s, v) => { s.p.only = v; } },
      { type: 'slider', label: '연도', when: (s) => !s.p.drift, min: 1700, max: 2100, step: 1, get: (s, R) => R.clock.year, set: (s, v, app) => app.setYear(v), fmt: (v) => v + '년' },
      { type: 'slider', label: '흐른 햇수', when: (s) => s.p.drift, min: 0, max: 2000, step: 10, get: (s) => s.p.years ?? 1000, set: (s, v) => { s.p.years = v; }, fmt: (v) => v.toLocaleString() + '년' }],
    steps: [
      { t: '새해는 계절의 어디에 떨어지는가', x: '원통의 둘레가 한 해의 계절이고, 위로 갈수록 나중 해다. 역법마다 새해 첫날을 점으로 찍어 60년을 쌓았다. <b>곧게 선 줄은 해를 따르는 달력</b>, 비스듬히 감기는 줄은 해를 놓친 달력이다.', do: (s) => { s.p.drift = false; s.p.only = ''; } },
      { t: '순태음력 — 달만 따르면', x: '이슬람력은 달 열둘을 한 해로 치고 윤달을 두지 않는다. 해마다 11일씩 앞당겨져 <b>약 33년이면 계절을 한 바퀴</b> 돈다. 새해가 여름에도 겨울에도 온다.', do: (s) => { s.p.drift = false; s.p.only = 'islam'; } },
      { t: '태음태양력 — 둘 다 붙잡으면', x: '음력 설은 해마다 들쭉날쭉하지만 <b>대한과 우수 사이를 벗어나지 않는다</b>. 밀리면 윤달이 되돌려 놓기 때문이다. 우리가 써 온 역법은 모두 이 부류이고, 그래서 이름은 음력이어도 절반은 양력이다.', do: (s) => { s.p.drift = false; s.p.only = 'seol'; } },
      { t: '사주의 새해는 순수한 태양력', x: '입춘은 황경 315°라는 <b>각도</b>로 정해지니 한 치도 흔들리지 않고 곧게 선다. 연주와 월주는 이 줄을 따른다. 사주가 음력을 쓴다는 말은 반만 맞다. 네 기둥 가운데 달의 위상을 보는 것은 하나도 없다.', do: (s) => { s.p.drift = false; s.p.only = 'lichun'; } },
      { t: '끝수 하나가 천 년을 가른다', x: '1년을 365.25일로 잡으면 천 년 뒤 동지가 <b>8일</b> 어긋난다. 역법을 거듭 고친 까닭이 여기 있다. 태초력에서 대명력을 거쳐 수시력에 이르면 어긋남이 하루 아래로 줄어든다. 아래에서 햇수를 늘려 보라.', do: (s) => { s.p.drift = true; s.p.years = 1000; } },
      { t: '숫자에서 하늘로', x: '수시력은 1년의 길이를 거의 완벽하게 맞혔다. 시헌력이 바꾼 것은 길이가 아니라 <b>방법</b>이다. 절기를 시간이 아닌 태양의 실제 각도로 나누었다. 절기 탭의 노란 살과 파란 살이 그 차이다. 아래 목록에서 역법을 하나씩 열어 보라.', do: (s) => { s.p.drift = true; s.p.years = 2000; } },
    ],
    deep: () => `<h4>한국에서 쓴 역법</h4><p>백제는 원가력을, 신라는 인덕력·대연력·선명력을 썼다. 고려는 건국 뒤 선명력을 이어 쓰다가 원의 수시력으로 옮겨 갔는데, 그 해를 두고는 자료마다 말이 다르다. 조선은 세종 때 한양을 기준으로 한 칠정산을 만들었고(1444), 1654년부터 시헌력을, 1896년 1월 1일부터 태양력을 썼다.</p>
      <p>어긋남은 평균 태양년 365.24219일을 기준으로 셈했다. 1년의 길이 자체도 천 년에 몇 초쯤 달라지므로 먼 과거의 값은 어림이다.</p>`,
  };

  Scenes.push(orbitScene, moonScene, historyScene);
})();
