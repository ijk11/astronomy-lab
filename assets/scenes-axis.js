/* scenes-axis.js — 자전축의 네 가지 움직임: 세차 · 기울기 · 장동 · 극운동
   기준 순간(R)이 아니라 이 장면만의 해(st.p.year 따위)를 흘린다. 비어 있으면 기준 순간의 해를 쓴다. */
(function () {
  'use strict';
  const { T, C, RAD, polar, line, setLine, arcPoints, dial, label } = Kit;
  const A = Astro, STAR = CONTENT.stars, XIU = CONTENT.xiu, UP = new T.Vector3(0, 1, 0);
  const vec = (v, r = 1) => new T.Vector3(v[0] * r, v[1] * r, v[2] * r);
  const yl = (y) => { const r = Math.floor(y + 1e-6); return r > 0 ? `${r}년` : `기원전 ${1 - r}년`; };

  /* 모드마다 흘리는 해의 범위와 빠르기(해/초) */
  const SPAN = { cone: [-10000, 16000, 900], pole: [-10000, 16000, 900], ring: [-3000, 5000, 400], tilt: [-50000, 50000, 5000] };
  const VIEW = {
    cone: { az: 20, el: 20, r: 2.35, target: [0, .42, 0] }, pole: { az: 90, el: -86, r: 1.12, target: [0, 1.75, 0] }, ring: { az: 120, el: 70, r: 3.1 },
    tilt: { az: 270, el: 9, r: 1.95, target: [0, .1, 0] }, nut: { az: 20, el: 22, r: 2.3, target: [0, .4, 0] }, wob: { az: 250, el: 42, r: 2.55, target: [0, .2, 0] },
  };
  const nowYear = (R) => 2000 + (R.jd - 2451545) / 365.25;
  const yearOf = (st, R) => st.p.year ?? nowYear(R);
  const NAMED = [
    ['thuban', '투반', -4000, 0], ['kochab', '코카브(帝星)', -3000, 1000], ['tianshu', '천추(天樞)', 0, 2000], ['polaris', '북극성', 1000, 3000],
    ['errai', '에라이', 3000, 6000], ['alderamin', '알데라민', 6000, 9000], ['deneb', '데네브', 8000, 12000], ['vega', '직녀성(베가)', 11000, 16000],
  ];
  const LINES = [['polaris', 'yildun', 'epsUMi', 'zetUMi', 'kochab', 'pherkad', 'etaUMi', 'zetUMi'], ['alkaid', 'mizar', 'alioth', 'megrez', 'dubhe', 'merak', 'phecda', 'megrez'],
    ['lamDra', 'kapDra', 'thuban', 'iotDra', 'theDra', 'etaDra', 'zetDra'], ['alderamin', 'betCep', 'errai', 'iotCep', 'zetCep', 'alderamin']];
  /* 《元史》 권52 수시력의(授時曆議)에 적힌 동지점의 자리 */
  const RECORDS = [[85, '斗 21도'], [384, '斗 17도'], [433, '斗 14도 끝'], [544, '斗 12도'], [598, '斗 12도'], [724, '斗 9도 반'], [1280, '箕 10도']];
  const NUT = 4000, TILT = 5, MID = 23.3;                    // 과장 배율
  let best = null;                                           // 별마다 북극에 가장 가까워지는 해
  const closest = () => best || (best = NAMED.map(([id, name, a, b]) => { let d = 99, y = a; for (let q = a; q <= b; q += 20) { const r = A.poleDistance(STAR[id], A.axisAt(q)); if (r < d) { d = r; y = q; } } return { id, name, y, d }; }));
  let epsCurve = null;
  const curve = () => epsCurve || (epsCurve = Array.from({ length: 201 }, (_, i) => { const y = -50000 + i * 500; return [y, A.axisAt(y).eps]; }));
  /** 극운동의 본보기 — 1년 주기와 433일 주기가 겹친 꼴(미터). 실측값이 아니다 */
  const wobble = (t) => { const a = t * 2 * Math.PI, b = t * 365.25 / 433 * 2 * Math.PI; return [3.1 * Math.cos(a) + 5.2 * Math.cos(b), 3.1 * Math.sin(a) + 5.2 * Math.sin(b)]; };

  const axisScene = {
    id: 'axis', tab: '자전축', title: '팽이처럼 도는 지구의 축',
    view: (st) => VIEW[st.p.mode || 'cone'],
    build(g) {
      const sun = new T.DirectionalLight('#fff3dc', 2.2); sun.position.set(3, 2, 2); g.add(sun, sun.target, new T.AmbientLight('#a9c4d4', 1.1));
      /* 지구와 축 — 세차를 따라 기운다 */
      this.eq = new T.Group(); g.add(this.eq); this.eq.add(Kit.earth(.62), line([new T.Vector3(0, -1.15, 0), new T.Vector3(0, 2, 0)], '#ffffff', 3), line(arcPoints(1.9, 0, 360), C.mean, 2.2, { opacity: .8 }));
      this.lEq = label(this.eq, '적도', polar(200, 1.96), { color: C.mean, cls: 'sm', prio: 2 });
      this.tip = Kit.ball(.045, '#ffffff', 16); this.tip.add(Kit.glow('#ffffff', .34, .7)); g.add(this.tip); this.lTip = label(this.tip, '천구의 북극', new T.Vector3(), { prio: 12, dy: -20 });
      this.ecl = new T.Group(); g.add(this.ecl); this.ecl.add(line(arcPoints(1.9, 0, 360), C.true, 2.4)); this.lEcl = label(this.ecl, '황도', polar(300, 1.98), { color: C.true, cls: 'sm', prio: 2 });
      this.up = new T.Group(); g.add(this.up); this.up.add(line([new T.Vector3(0, .62, 0), new T.Vector3(0, 2, 0)], C.true, 1.6, { opacity: .7, dash: .07 })); label(this.up, '황도의 북극', new T.Vector3(0, 2, 0), { color: C.true, cls: 'sm', prio: 6 });

      /* 별에 붙은 하늘 — 자리는 J2000 적도 좌표 그대로 두고 묶음째 돌린다 */
      this.sky = new T.Group(); this.sky.matrixAutoUpdate = false; g.add(this.sky);
      const path = Array.from({ length: 131 }, (_, i) => vec(A.celestialPole(-10000 + i * 200), 2));
      this.sky.add(line(path, C.violet, 2.4)); this.tail = line(path.slice(0, 9), C.violet, 7); this.sky.add(this.tail);
      const v = []; for (let i = 1; i < path.length; i++) v.push(0, 0, 0, ...path[i - 1].toArray(), ...path[i].toArray());
      const geo = new T.BufferGeometry(); geo.setAttribute('position', new T.Float32BufferAttribute(v, 3));
      this.cone = new T.Mesh(geo, new T.MeshBasicMaterial({ color: C.violet, transparent: true, opacity: .13, side: T.DoubleSide, depthWrite: false })); this.sky.add(this.cone);
      this.stars = new T.Group(); this.sky.add(this.stars); this.balls = {}; this.names = []; this.marks = new T.Group(); this.stars.add(this.marks);
      for (const id of Object.keys(STAR)) { const n = NAMED.find((q) => q[0] === id), b = Kit.ball(n ? .032 : .019, n ? '#ffffff' : '#c9d4d8', 12); if (n) b.add(Kit.glow('#dfe9ff', .2, .8)); this.stars.add(b); this.balls[id] = b; if (n) this.names.push([id, label(b, n[1], new T.Vector3(), { prio: id === 'polaris' ? 9 : 7, dy: 17 })]); }
      this.segs = LINES.flatMap((q) => q.slice(1).map((b, i) => [q[i], b])); this.cg = new T.BufferGeometry(); this.cg.setAttribute('position', new T.Float32BufferAttribute(new Array(this.segs.length * 6).fill(0), 3));
      const cl = new T.LineSegments(this.cg, new T.LineBasicMaterial({ color: '#8fa3ab', transparent: true, opacity: .55 })); cl.frustumCulled = false; this.marks.add(cl);
      this.big = label(this.balls.alioth, '북두칠성', new T.Vector3(), { cls: 'sm', prio: 4, dy: 17 });
      for (let y = -8000; y <= 14000; y += 2000) { const b = Kit.ball(.014, C.violet, 8); b.position.copy(vec(A.celestialPole(y), 2)); this.marks.add(b); label(b, y > 0 ? `${y}` : y ? `전 ${-y}` : '기원', new T.Vector3(), { color: C.violet, cls: 'sm bare', prio: 3, dy: -11 }); }

      /* 28수(별에 붙음) 와 절기(분점에 붙음) */
      this.ring = new T.Group(); g.add(this.ring);
      const a0 = A.axisAt(2000), lon = XIU.map((x) => A.eclipticOf(A.starVector(x.slice(2), 2000), a0).lon), cell = XIU.map((x, i) => ({ s: x[0], a: lon[i] })).filter((c) => c.s !== '觜').map((c) => (c.s === '參' ? { ...c, s: '觜參' } : c));
      this.ring.add(dial(2.72, (d) => {
        d.band(1.96, 2.7, 0, 360, 'rgba(30,44,50,.75)'); d.circle(1.96, 'rgba(223,231,226,.5)', 2); d.circle(2.7, 'rgba(223,231,226,.5)', 2);
        cell.forEach((c, i) => { const w = A.mod360(cell[(i + 1) % cell.length].a - c.a), n = c.s.length; d.tick(c.a, 1.96, 2.7, 'rgba(223,231,226,.65)', 2); d.text(c.s, c.a + w / 2, 2.34, Math.min(.27, w * RAD * 2.2 * .92 / n), '#e9eee9'); });
      }, 1536));
      this.qi = dial(1.88, (d) => {
        d.band(1.02, 1.86, 0, 360, 'rgba(40,34,18,.72)'); d.circle(1.02, 'rgba(255,184,61,.6)', 2); d.circle(1.86, 'rgba(255,184,61,.6)', 2);
        for (let k = 0; k < 12; k++) { d.tick(315 + 30 * k, 1.02, 1.86, 'rgba(255,184,61,.8)', 3); d.text(A.BRANCHES[(2 + k) % 12].cn, 330 + 30 * k, 1.24, .25, '#f1dfb8'); }
        A.TERMS.forEach(([ko, , l], i) => d.text(ko, l, 1.66, i % 2 ? .155 : .165, i % 2 ? '#ffdc98' : '#d8c79c', 'sans', 650));
      }, 1280); this.ring.add(this.qi);
      this.ptr = new T.Group(); this.ring.add(this.ptr); this.ptr.add(line([polar(270, .66).setY(.02), polar(270, 2.74).setY(.02)], C.true, 4)); this.lSol = label(this.ptr, '동지점', polar(260, 3.3), { color: C.true, cls: 'bare', prio: 12 });
      this.gap = line(arcPoints(1.91, 0, 3, .02), C.violet, 7); this.ring.add(this.gap);
      for (const [y, n] of [[-450, '전 450'], [462, '462'], [1281, '1281']]) { const a = 270 - A.axisAt(y).prec; this.ring.add(line([polar(a, 1.96).setY(.015), polar(a, 2.8).setY(.015)], C.violet, 2.4)); label(this.ring, n, polar(y < 0 ? a + 4 : a, y === 462 ? 3.42 : 3.0), { color: C.violet, cls: 'sm bare', prio: 5 }); }

      /* 기울기 */
      this.tilt = new T.Group(); g.add(this.tilt); this.tb = new T.Group(); this.tilt.add(this.tb); this.tb.add(Kit.earth(1), line([new T.Vector3(0, -1.5, 0), new T.Vector3(0, 1.75, 0)], '#ffffff', 3)); this.trop = [0, 1, 2, 3].map((i) => { const l = line(arcPoints(1, 0, 360), i < 2 ? C.true : C.mean, 2.4); this.tb.add(l); return l; });
      this.lTr = label(this.tb, '북회귀선', new T.Vector3(), { color: C.true, cls: 'sm', prio: 6 }); this.lPo = label(this.tb, '북극권', new T.Vector3(), { color: C.mean, cls: 'sm', prio: 5 });
      this.tilt.add(line([new T.Vector3(0, 1, 0), new T.Vector3(0, 1.75, 0)], C.faint, 1.6, { dash: .06 }));
      const at = (e, r) => { const q = (MID + (e - MID) * TILT) * RAD; return new T.Vector3(r * Math.sin(q), r * Math.cos(q), 0); };
      for (const e of [22.1, 24.5]) { this.tilt.add(line([at(e, 1.3), at(e, 1.82)], C.violet, 2.4)); label(this.tilt, `${e}°`, at(e, 1.95), { color: C.violet, prio: 8 }); }
      this.tilt.add(line(Array.from({ length: 21 }, (_, i) => at(22.1 + i * .12, 1.66)), C.violet, 5, { opacity: .6 }));
      const s = Kit.sun(.08); s.position.set(1.72, 0, 0); this.tilt.add(s, line([new T.Vector3(1.6, 0, 0), new T.Vector3(1.04, 0, 0)], C.true, 2, { dash: .06 })); label(s, '하지의 해', new T.Vector3(), { color: C.true, cls: 'sm', prio: 6, dy: 22 });

      /* 장동 */
      this.nut = new T.Group(); g.add(this.nut); this.nb = new T.Group(); this.nut.add(this.nb); this.nb.add(Kit.earth(.62), line([new T.Vector3(0, -1.1, 0), new T.Vector3(0, 2, 0)], '#ffffff', 3));
      const mean = polar(90, 1, 90 - 23.44); this.nut.add(line([mean.clone().multiplyScalar(.62), mean.clone().multiplyScalar(2.05)], C.violet, 1.8, { dash: .07 })); label(this.nut, '평균 축', mean.clone().multiplyScalar(1.25), { color: C.violet, cls: 'sm', prio: 6 });
      this.nTip = Kit.ball(.05, '#ffffff', 16); this.nut.add(this.nTip); label(this.nTip, '흔들리는 축', new T.Vector3(0, .3, 0), { prio: 9, dy: -14 }); this.nTrail = line([mean, UP], C.violet, 3); this.nut.add(this.nTrail);
      this.nut.add(line(arcPoints(1.5, 0, 360), C.true, 1.8, { opacity: .6 })); label(this.nut, '황도면', polar(320, 1.56), { color: C.true, cls: 'sm', prio: 3 });
      this.mo = new T.Group(); this.nut.add(this.mo); const mt = new T.Group(); mt.rotation.x = 5.145 * RAD; this.mo.add(mt); mt.add(line(arcPoints(1.5, 0, 360), C.moon, 3)); label(mt, '달의 길', polar(90, 1.58), { color: C.moon, prio: 7 });
      const nd = Kit.ball(.045, C.moon, 12); nd.position.copy(polar(0, 1.5)); this.mo.add(nd); label(nd, '두 길이 만나는 점', new T.Vector3(), { color: C.moon, cls: 'sm', prio: 8, dy: 17 });

      /* 극운동 — 북극점 둘레의 땅. 1 m = 0.2 */
      this.wob = new T.Group(); g.add(this.wob);
      this.wob.add(dial(2.4, (d) => { d.band(0, 2.36, 0, 360, 'rgba(196,214,222,.20)'); [1, 2].forEach((r) => d.circle(r, 'rgba(223,231,226,.6)', 2)); d.circle(2.36, 'rgba(223,231,226,.35)', 2); [0, 90, 180, 270].forEach((a) => d.tick(a, 0, 2.36, 'rgba(223,231,226,.25)', 1.6)); }));
      label(this.wob, '5m', polar(300, 1), { cls: 'sm', prio: 3 }); label(this.wob, '10m', polar(300, 2), { cls: 'sm', prio: 3 }); label(this.wob, '한국 쪽', polar(127, 2.5), { color: C.local, prio: 6 }); label(this.wob, '런던 쪽', polar(0, 2.5), { cls: 'sm', prio: 5 });
      this.wob.add(line([polar(127, 2.05), polar(127, 2.36)], C.local, 3));
      this.wT = line([polar(0), polar(1)], C.violet, 3); this.wP = new T.Group(); this.wP.add(line([new T.Vector3(0, 0, 0), new T.Vector3(0, 1.35, 0)], '#ffffff', 3), Kit.ball(.055, '#ffffff', 14)); label(this.wP, '자전축', new T.Vector3(0, 1.45, 0), { prio: 9 }); this.wob.add(this.wT, this.wP);
    },
    update(R, st) {
      const m = st.p.mode || 'cone', on = (o, ...k) => { o.visible = k.includes(m); };
      on(this.eq, 'cone', 'ring'); on(this.tip, 'cone', 'pole'); on(this.ecl, 'cone'); on(this.up, 'cone', 'pole'); on(this.sky, 'cone', 'pole'); on(this.cone, 'cone'); on(this.stars, 'cone', 'pole'); on(this.ring, 'ring'); on(this.tilt, 'tilt'); on(this.nut, 'nut'); on(this.wob, 'wob');
      if (m === 'nut') {
        const y = st.p.ny ?? nowYear(R), jd = 2451545 + (y - 2000) * 365.25, dir = (n) => polar(90 - n.psi * NUT / 3600, 2, 90 - 23.44 - n.eps * NUT / 3600);
        this.n = A.nutation(jd); const p = dir(this.n); this.nTip.position.copy(p); this.nb.quaternion.setFromUnitVectors(UP, p.clone().normalize()); this.mo.rotation.y = this.n.omega * RAD;
        setLine(this.nTrail, Array.from({ length: 241 }, (_, i) => dir(A.nutation(jd - (240 - i) * 28.35)))); return;       // 지난 18.6년
      }
      if (m === 'wob') {
        const t = st.p.wy ?? 6.4, P = (q) => { const [x, y] = wobble(q); return new T.Vector3(x * .2, .01, -y * .2); };
        this.w = wobble(t); this.wP.position.copy(P(t)); setLine(this.wT, Array.from({ length: 161 }, (_, i) => P(t - 6.4 * (1 - i / 160)))); return;
      }
      const y = yearOf(st, R), ax = this.ax = A.axisAt(y);
      if (m === 'tilt') {
        const e = MID + (ax.eps - MID) * TILT; this.tb.rotation.z = -e * RAD;
        const circ = (lat) => arcPoints(1.008 * Math.cos(lat * RAD), 0, 360, 1.008 * Math.sin(lat * RAD), 60); [e, -e, 90 - e, e - 90].forEach((l, i) => setLine(this.trop[i], circ(l)));
        this.lTr.move(polar(270, 1.04, e)); this.lPo.move(polar(270, 1.04, 90 - e)); return;
      }
      const p = polar(90 - ax.prec, 2, 90 - ax.eps); this.tip.position.copy(p); this.eq.quaternion.setFromUnitVectors(UP, p.clone().normalize());
      this.lEq.show(m === 'cone');
      if (m === 'ring') {
        const a = -ax.prec, b = A.axisAt(1281).prec; this.qi.rotation.y = this.ptr.rotation.y = a * RAD; const d = Math.abs(ax.prec - b) < .4 ? .4 : ax.prec - b; setLine(this.gap, arcPoints(1.91, 270 - b, 270 - b - d, .02)); this.sol = A.solsticeMansion(ax, XIU); return;
      }
      const X = ax.X, E = ax.E, Y = ax.Y; this.sky.matrix.set(X[0], X[1], X[2], 0, E[0], E[1], E[2], 0, -Y[0], -Y[1], -Y[2], 0, 0, 0, 0, 1); this.sky.matrixWorldNeedsUpdate = true;
      setLine(this.tail, Array.from({ length: 13 }, (_, i) => vec(A.celestialPole(y - 1800 + i * 150), 2))); this.marks.visible = m === 'pole'; this.big.show(m === 'pole'); this.names.forEach(([id, L]) => L.show(m === 'pole' || id === 'polaris' || id === 'vega'));
      for (const [id, s] of Object.entries(STAR)) this.balls[id].position.copy(vec(A.starVector(s, y), 2));
      const q = this.cg.attributes.position; this.segs.forEach(([a, b], i) => { const u = this.balls[a].position, w = this.balls[b].position; q.setXYZ(i * 2, u.x, u.y, u.z); q.setXYZ(i * 2 + 1, w.x, w.y, w.z); }); q.needsUpdate = true;
      this.near = NAMED.map(([id, n]) => ({ n, d: A.poleDistance(STAR[id], ax) })).sort((a, b) => a.d - b.d)[0];
    },
    hud(R, st) {
      const m = st.p.mode || 'cone', y = yl(yearOf(st, R));
      if (m === 'nut') return `<b style="color:${C.violet}">장동 (4천 배 과장)</b><span class="big">${Math.floor(st.p.ny ?? nowYear(R))}년</span><span>기울기 ${Fmt.sign(this.n.eps, 1)}″ · 황경 ${Fmt.sign(this.n.psi, 1)}″</span>`;
      if (m === 'wob') return `<b style="color:${C.violet}">극운동 (본보기 그림)</b><span class="big">${Math.hypot(...this.w).toFixed(1)}m</span><span>평균 자리에서 벗어난 거리</span>`;
      if (m === 'tilt') return `<b style="color:${C.violet}">자전축 기울기</b><span class="big">${this.ax.eps.toFixed(2)}°</span><span>${y} · 변화를 5배 과장</span>`;
      if (m === 'ring') return `<b style="color:${C.true}">동지점의 별자리</b><span class="big"><span class="hj">${this.sol.cn}</span> ${this.sol.du.toFixed(1)}도</span><span>${y}</span>`;
      return `<b style="color:${C.violet}">세차</b><span class="big">${y}</span><span>${this.near.n}까지 ${this.near.d.toFixed(1)}°</span>`;
    },
    live(R, st) {
      const m = st.p.mode || 'cone', y = yearOf(st, R), kv = (...q) => `<div class="kv">${q.map(([a, b]) => `<div><span>${a}</span><b>${b}</b></div>`).join('')}</div>`;
      if (m === 'nut') { const s = this.n.psi / 3548.2 * 1440; return kv(['황경 장동 Δψ', `${Fmt.sign(this.n.psi, 1)}″`], ['경사 장동 Δε', `${Fmt.sign(this.n.eps, 1)}″`], ['절기 시각에 주는 영향', Fmt.min(-s, 1)], ['주기', '18.6년']) + '<p class="note">장동으로 태양 황경이 커지면 절기는 그만큼 일찍 든다. 이 앱의 절기 시각에는 모두 들어 있다.</p>'; }
      if (m === 'wob') return kv(['한 바퀴', '약 433일'], ['함께 도는 흔들림', '1년'], ['커졌다 작아지는 주기', '약 6.4년'], ['이 그림의 최대 폭', '8.3m']) + '<p class="note">실측값이 아니라 두 흔들림을 대표 세기로 겹친 본보기다. 실제 세기는 해마다 다르고, 433일짜리 흔들림은 2015년 이후 크게 잦아들었다.</p>';
      if (m === 'tilt') {
        const W = 340, H = 140, x = (q) => 34 + (q + 50000) / 1e5 * (W - 40), Y = (e) => 116 - (e - 22) / 2.7 * 104;
        return `<svg class="chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="앞뒤 5만 년의 자전축 기울기 곡선"><g class="ax">${[22, 23, 24].map((e) => `<line x1="34" x2="${W - 6}" y1="${Y(e)}" y2="${Y(e)}"/><text x="30" y="${Y(e) + 3.5}" text-anchor="end">${e}°</text>`).join('')}${[-40000, -20000, 0, 20000, 40000].map((q) => `<text x="${x(q)}" y="${H - 4}" text-anchor="middle">${q ? `${q < 0 ? '전 ' : ''}${Math.abs(q) / 1e4}만` : '기원'}</text>`).join('')}</g>
          <path d="${curve().map(([a, e], i) => `${i ? 'L' : 'M'}${x(a).toFixed(1)},${Y(e).toFixed(1)}`).join('')}" stroke="${C.violet}" stroke-width="2.6"/><line class="now" x1="${x(y)}" x2="${x(y)}" y1="6" y2="${H - 18}"/><circle cx="${x(y)}" cy="${Y(this.ax.eps)}" r="4" fill="${C.violet}"/></svg>`
          + kv(['북회귀선의 위도', `${this.ax.eps.toFixed(2)}°`], ['북극권의 위도', `${(90 - this.ax.eps).toFixed(2)}°`]);
      }
      if (m === 'ring') return kv(['1281년 동지점에서', `${Fmt.sign(-(this.ax.prec - A.axisAt(1281).prec), 1)}°`], ['한 해에 물러나는 각', `${((A.axisAt(y + 50).prec - A.axisAt(y - 50).prec) * 36).toFixed(1)}″`], ['태양년(동지→동지)', '365.2422일'], ['항성년(별→같은 별)', '365.2564일'])
        + `<details open><summary>옛 기록과 견주기</summary><table class="tb"><tr><th>해</th><th>기록된 동지점</th><th>셈한 값</th></tr>${RECORDS.map(([q, t]) => { const s = A.solsticeMansion(A.axisAt(q), XIU); return `<tr><td>${q}년</td><td><span class="hj">${t[0]}</span>${t.slice(1)}</td><td><span class="hj">${s.cn}</span> ${s.du.toFixed(1)}도</td></tr>`; }).join('')}</table><p class="note">기록은 《원사》 권52. 한 바퀴를 365.2575도로 나눈 옛 도수다. 오래된 것은 2~3도 어긋나지만 1280년 곽수경의 값은 0.2도쯤 다를 뿐이다.</p></details>`;
      return `<table class="tb"><tr><th>별</th><th>북극에 가장 가까운 때</th><th>그때</th><th>${yl(y)}</th></tr>${closest().map((q) => `<tr class="${q.name === this.near.n ? 'on' : ''}"><td>${q.name}</td><td>${(q.y > 0 ? '' : '기원전 ') + Math.abs(Math.round(q.y / 100) * 100) + '년'} 무렵</td><td>${q.d.toFixed(1)}°</td><td>${A.poleDistance(STAR[q.id], this.ax).toFixed(1)}°</td></tr>`).join('')}</table>`;
    },
    controls: [
      { type: 'seg', label: '보기', opts: [['cone', '세차'], ['pole', '북극성'], ['ring', '동지점'], ['tilt', '기울기'], ['nut', '장동'], ['wob', '극운동']], get: (s) => s.p.mode || 'cone', set: (s, v) => { s.p.mode = v; s.p.year = null; }, view: true },
      ...Object.entries({ long: ['cone', 'pole'], ring: ['ring'], tilt: ['tilt'] }).map(([, ms]) => ({ type: 'slider', label: '해', min: SPAN[ms[0]][0], max: SPAN[ms[0]][1], step: ms[0] === 'tilt' ? 100 : 10, when: (s) => ms.includes(s.p.mode || 'cone'), get: (s, R) => yearOf(s, R), set: (s, v) => { s.p.year = v; }, fmt: yl })),
      { type: 'slider', label: '해', min: 2000, max: 2060, step: .1, when: (s) => s.p.mode === 'nut', get: (s, R) => s.p.ny ?? nowYear(R), set: (s, v) => { s.p.ny = v; }, fmt: (v) => `${Math.floor(v)}년` },
      { type: 'slider', label: '흐른 시간', min: 0, max: 12.8, step: .02, when: (s) => s.p.mode === 'wob', get: (s) => s.p.wy ?? 6.4, set: (s, v) => { s.p.wy = v; }, fmt: (v) => `${(+v).toFixed(1)}년` },
    ],
    plays: (st) => [{ tilt: 'tilt', nut: 'nut', wob: 'wob' }[st.p.mode] || 'eon'],
    /** 재생 — 기준 순간은 그대로 두고 이 장면의 해만 흘린다 */
    flow(kind, dt, st, R) {
      if (kind === 'nut') { const y = (st.p.ny ?? nowYear(R)) + dt * 2.5; st.p.ny = y > 2060 ? 2000 : y; return; }
      if (kind === 'wob') { const y = (st.p.wy ?? 6.4) + dt * .6; st.p.wy = y > 12.8 ? 0 : y; return; }
      const [a, b, v] = SPAN[st.p.mode || 'cone'], y = yearOf(st, R) + dt * v; st.p.year = y > b ? a : y;
    },
    steps: [
      { t: '축은 팽이처럼 돈다', x: '흰 막대가 자전축이다. 해와 달이 불룩한 적도를 잡아당기면 축은 바로 서지 않고 <b>옆으로 비껴 돈다</b>. 기울기를 거의 지킨 채 하늘에 커다란 원을 그리며, 한 바퀴에 약 <b>2만 6천 년</b>이 걸린다. 이것이 세차(歲差)다. 지구의 자전과는 반대 방향이다.', mode: 'cone', play: 'eon' },
      { t: '북극성은 별 이름이 아니라 자리 이름', x: '땅에서 북쪽 하늘을 올려다본 모습이다. 축이 가리키는 곳이 보라색 원을 따라 옮겨 간다. 피라미드를 짓던 기원전 2800년 무렵에는 <b>투반</b>이 북극에 있었다. 지금의 북극성은 2100년 무렵 가장 가까워졌다가 멀어지고, 1만 3600년 무렵에는 직녀성이 북극 근처의 밝은 별이 된다.', mode: 'pole', play: 'eon' },
      { t: '동지점이 별자리를 거슬러 간다', x: '바깥 고리는 별에 붙은 <b>28수</b>, 안쪽 고리는 해의 길을 나눈 절기다. 축이 돌면 안쪽 고리가 통째로 서쪽으로 미끄러진다. 약 <b>72년에 1°</b>다. 동지에 해가 서는 자리는 기원전 450년 무렵 牛, 수시력 때 箕 10도였고 지금은 尾에 들어섰다. 보라색 눈금은 기원전 450년, 조충지(462년), 수시력(1281년) 때의 동지점이다.', mode: 'ring', play: 'eon' },
      { t: '한 해의 길이가 둘이 된다', x: '해가 동지에서 동지로 돌아오는 동안 동지점도 마중 나온다. 그래서 같은 별로 돌아오는 항성년이 태양년보다 <b>20분</b> 길다. 우희·하승천·조충지가 이 차이를 역법에 세웠고, 수시력은 하늘 한 바퀴를 365.2575도, 한 해를 365.2425일로 따로 두어 <b>66년 남짓에 1도</b>로 보았다. 실제로는 71년쯤이다(옛 1도는 1°보다 조금 작다).', mode: 'ring', year: 1281 },
      { t: '그래도 월주는 흔들리지 않는다', x: '열두 달의 칸은 별이 아니라 <b>동지점과 춘분점에 붙어</b> 함께 미끄러진다. 절기가 별자리가 아니라 춘분점에서 잰 각도이기 때문이다. 그래서 子월은 언제나 한겨울이고, 바뀌는 것은 그때 해 뒤에 놓인 별뿐이다. 지금 보이는 것은 4000년의 모습이다.', mode: 'ring', year: 4000, play: 'eon' },
      { t: '기울기도 천천히 오르내린다', x: '축의 기울기는 약 <b>4만 1천 년</b>을 주기로 22.1°와 24.5° 사이를 오간다. 기원전 7400년 무렵 24.2°로 가장 컸고 지금은 줄어드는 중이다. 기울기가 크면 여름은 더 덥고 겨울은 더 추우며, 회귀선과 북극권의 위도도 함께 움직인다. 세차는 빼고 기울기만 그렸다.', mode: 'tilt', play: 'tilt' },
      { t: '장동 — 달이 만드는 잔떨림', x: '달의 길은 황도와 5° 어긋나 있고, 두 길이 만나는 점이 <b>18.6년</b>에 한 바퀴를 돈다. 당기는 방향이 그만큼 바뀌니 축도 작은 타원을 그리며 끄덕인다. 기울기로 9″, 황경으로 17″쯤이라 눈으로는 볼 수 없다. 그래도 셈에서 빼먹으면 <b>절기 시각이 최대 7분 남짓</b> 틀린다.', mode: 'nut', play: 'nut' },
      { t: '극운동 — 땅이 축 위에서 미끄러진다', x: '앞의 셋은 축이 하늘에서 움직이는 것이고, 이것은 <b>땅에 대해서</b> 축이 옮겨 가는 것이다. 북극점에 서 있으면 축이 발밑에서 몇 미터짜리 나선을 그린다. 약 433일과 1년짜리 흔들림이 겹쳐 6년 남짓마다 커졌다 작아진다. 경도와 위도를 바꾸지만 시각으로는 100분의 몇 초라 사주에는 아무 영향이 없다.', mode: 'wob', play: 'wob' },
    ].map((q) => ({ ...q, do: (s) => { s.p.mode = q.mode; s.p.year = q.year ?? null; s.p.ny = s.p.wy = null; } })),
    deep: () => `<p>네 움직임은 크기가 다르다. 세차는 한 해에 50″, 기울기는 0.5″, 장동은 18.6년에 ±9~17″, 극운동은 0.3″ 안쪽이다. 화면의 세차와 28수는 실제 비율이고, 기울기는 변화만 5배, 장동은 4천 배로 과장했다.</p>
      <p>28수의 폭도 세차 때문에 달라진다. 觜와 參의 기준별은 13세기에 적경의 앞뒤가 뒤바뀌어, 청나라가 시헌력을 만들 때 두 자리의 차례를 두고 큰 논쟁이 벌어졌다. 여기서는 한나라 이래의 기준별을 쓰고 둘을 한 칸에 적었다.</p>
      <p>먼 과거와 미래의 자리는 장기 세차 모형으로 셈했다. 별의 고유운동도 넣었다. 28수의 고리는 2000년의 자리로 그렸고, 숫자는 그해의 자리에서 바로 셈한다.</p>`,
  };

  Scenes.splice(Scenes.findIndex((s) => s.id === 'orbit') + 1, 0, axisScene);
})();
