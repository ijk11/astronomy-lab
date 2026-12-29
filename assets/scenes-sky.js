/* scenes-sky.js — 하루를 다루는 세 장면: 시각 · 해시계 · 균시차
   장면 하나는 { id, tab, title, view, build, update, hud, live, controls, steps, deep } 를 갖는다.
   update 는 순간(R)과 설정(st)만 보고 그림을 다시 놓는다. 시간을 스스로 흘리지 않는다. */
var Scenes = [];
var Fmt = {
  p2: (n) => String(n).padStart(2, '0'),
  hm: (c) => `${Fmt.p2(c.hour)}:${Fmt.p2(c.minute)}`,
  date: (c) => `${c.year}. ${c.month}. ${c.day}.`,
  sign: (v, d = 0) => { const s = Math.abs(v).toFixed(d); return (+s === 0 ? '' : v < 0 ? '−' : '+') + s; },
  min: (v, d = 0) => Fmt.sign(v, d) + '분',
  /** 전통 시각 읽기 — 14:20 → 未正 一刻 (96각법: 한 시진 = 初 4각 + 正 4각) */
  trad(h) {
    const b = Astro.branchOfHour(h), half = Math.floor(h) % 2 === 1 ? '初' : '正', q = Math.floor((h % 1) * 4);
    return `${Astro.BRANCHES[b].cn}${half} ${['初', '一', '二', '三'][q]}刻`;
  },
  br: (b) => `<span class="hj">${Astro.BRANCHES[b].cn}</span>`,
  sx: (i) => `<span class="hj">${Astro.sexCn(i)}</span>`,
};

(function () {
  'use strict';
  const { T, C, RAD, polar, line, setLine, arcPoints, dial, sector, label } = Kit;
  const A = Astro;

  /* ═════════════════════════ 1. 시각 — 자오선과 두 개의 해 ═════════════════════════ */
  const BASIS = {
    std: { name: '현대 표준시', color: C.std },
    lmt: { name: '지방 평균태양시', color: C.mean },
    app: { name: '진태양시 보정', color: C.true },
    qing: { name: '자평진전 당시', color: C.qing },
  };
  const CITIES = [['북경', 116.391], ['산음', 120.58], ['한양', 126.978]];
  const reading = (R, b) => ({ std: R.std, lmt: R.lmt, app: R.app, qing: R.qing })[b];

  const clockScene = {
    id: 'clock', tab: '시각', title: '한 순간, 네 개의 시각',
    view: { az: 180, el: 66, r: 2.84, target: [.3, 0, 0] },
    build(g) {
      this.light = new T.DirectionalLight('#fff3dc', 3.1); g.add(this.light, this.light.target, new T.AmbientLight('#a9c4d4', .95));
      this.spin = new T.Group(); this.spin.add(Kit.earth(1)); g.add(this.spin);

      // 바깥 글자판: 평균태양 = 시계의 24시간
      this.dMean = dial(2.62, (d) => {
        d.band(2.12, 2.6, 0, 360, 'rgba(24,44,60,.62)');
        d.circle(2.12, 'rgba(159,208,245,.55)', 2); d.circle(2.6, 'rgba(159,208,245,.8)', 2.5);
        for (let i = 0; i < 96; i++) d.tick(i * 3.75, 2.6, i % 4 ? 2.55 : 2.49, 'rgba(159,208,245,.8)', i % 4 ? 1.5 : 2.5);
        for (let h = 0; h < 24; h++) d.text(h, (h - 12) * 15, 2.33, h % 6 ? .15 : .2, h % 6 ? '#a9c9e0' : '#e6f3fc', 'sans', h % 6 ? 500 : 700);
      });
      // 안쪽 글자판: 진짜 해 = 열두 시진
      this.dTrue = dial(2.12, (d) => {
        d.band(1.42, 2.08, 0, 360, 'rgba(58,42,16,.58)');
        d.circle(1.42, 'rgba(255,184,61,.6)', 2); d.circle(2.08, 'rgba(255,184,61,.8)', 2.5);
        for (let b = 0; b < 12; b++) {
          d.tick((2 * b - 12) * 15 - 15, 1.42, 2.08, 'rgba(255,184,61,.75)', 2.5);
          d.text(A.BRANCHES[b].cn, (2 * b - 12) * 15, 1.74, .32, b === 6 ? '#ffe7b8' : '#f3cf8c');
        }
        for (let i = 0; i < 96; i++) d.tick(i * 3.75, 1.42, i % 4 ? 1.46 : 1.51, 'rgba(255,184,61,.7)', 1.5);
      });
      this.hiMean = sector(2.12, 2.6, -15, 15, C.std, .34); this.hiTrue = sector(1.42, 2.08, -15, 15, C.true, .34);
      g.add(this.dMean, this.dTrue); this.dMean.add(this.hiMean); this.dTrue.add(this.hiTrue);
      this.dTrue.position.y = .004;

      // 두 개의 해
      this.sunT = Kit.sun(.13); this.sunM = Kit.meanSun(.13); g.add(this.sunT, this.sunM);
      this.sunM.position.copy(polar(0, 3.0));
      this.drop = line([polar(0, 3), polar(0, 3)], C.true, 1.5, { opacity: .7, dash: .06 }); g.add(this.drop);
      this.rayT = line([polar(0, 1), polar(0, 3)], C.true, 1.5, { opacity: .5 }); this.rayM = line([polar(0, 1), polar(0, 2.86)], C.mean, 1.5, { opacity: .45, dash: .07 });
      g.add(this.rayT, this.rayM);
      this.lT = label(this.sunT, '진짜 해', new T.Vector3(0, .2, 0), { color: C.true, prio: 8, dy: -8 });
      this.lM = label(this.sunM, '평균태양', new T.Vector3(0, 0, 0), { color: C.mean, prio: 6, dy: 22 });

      // 바늘: 자오선 + 글자판을 가리키는 살
      const needle = (color, r1, w) => {
        const n = new T.Group(); n.add(line(Kit.meridianPoints(0, 1.008), color, w)); const hand = line([polar(0, 1.0), polar(0, r1)], color, w); hand.renderOrder = 5; n.add(hand);
        const tip = new T.Mesh(new T.ConeGeometry(.05, .15, 12), new T.MeshBasicMaterial({ color, transparent: true })); tip.rotation.z = -Math.PI / 2; tip.position.x = r1; n.add(tip);
        n.userData.hand = hand; n.userData.tip = tip; g.add(n); return n;
      };
      this.nStd = needle(C.std, 2.5, 3.4); this.nLoc = needle(C.local, 2.02, 3.8);
      this.lStd = label(this.nStd, '', polar(0, 2.78), { color: C.std, prio: 9 });
      this.lLoc = label(this.nLoc, '', polar(0, 2.3), { color: C.local, prio: 10 });
      this.cities = CITIES.map(([name, lon]) => {
        const n = new T.Group(); n.add(line(Kit.meridianPoints(0, 1.006), C.qing, 2, { opacity: .8 }), line([polar(0, 1), polar(0, 2.06)], C.qing, 2, { opacity: .8 })); g.add(n);
        return { n, lon, name, l: label(n, name, polar(0, 2.26), { color: C.qing, prio: 5 }) };
      });

      // 두 가지 차이
      this.aLon = line(arcPoints(1.22, 0, 8), C.local, 6, { order: 6 }); this.aEot = line(arcPoints(2.8, 0, 3), C.true, 6, { order: 6 }); g.add(this.aLon, this.aEot);
      this.lLon = label(g, '', polar(0, 1.22), { color: C.local, prio: 7, cls: 'sm' }); this.lEot = label(g, '', polar(0, 2.8), { color: C.true, prio: 7, cls: 'sm' });

      // 하루가 바뀌는 선
      this.edge = line([polar(0, 1.05), polar(0, 2.6)], '#ffffff', 2.4, { dash: .08, order: 6 }); g.add(this.edge);
      this.lEdge = label(g, '', polar(0, 2), { prio: 4, cls: 'sm' });
    },
    update(R, st) {
      const b = st.basis, base = 15 * (A.hourOf(R.jd) - 12), thT = -R.eot / 4, dec = A.sunPosition(R.jd).dec;
      const real = b === 'qing', hasStd = !R.st.pre;
      this.spin.rotation.y = base * RAD;
      const sp = polar(thT, 3, dec); this.sunT.position.copy(sp); this.light.position.copy(sp);
      const foot = polar(thT, 3 * Math.cos(dec * RAD)); setLine(this.drop, [sp, foot]); setLine(this.rayT, [polar(thT, 1), foot]);
      this.dTrue.rotation.y = thT * RAD;

      const thS = hasStd ? base + R.st.meridian : 0, thL = base + R.place.lon;
      this.nStd.rotation.y = thS * RAD; this.nLoc.rotation.y = thL * RAD;
      this.nStd.visible = hasStd && !real;
      const onMean = b === 'std' || b === 'lmt';
      Kit.fade(this.nStd, b === 'std' ? 1 : .4); Kit.fade(this.nLoc, b === 'std' ? .45 : 1);
      Kit.fade(this.dMean, onMean ? 1 : .35); Kit.fade(this.dTrue, onMean ? .22 : 1);
      this.dMean.visible = this.sunM.visible = this.rayM.visible = !real;
      const r1 = b === 'lmt' ? 2.5 : 2.02;
      setLine(this.nLoc.userData.hand, [polar(0, 1), polar(0, r1)]); this.nLoc.userData.tip.position.x = r1;

      const cur = reading(R, b);
      this.hiMean.visible = onMean && !!cur; this.hiTrue.visible = !onMean;
      if (cur) (onMean ? this.hiMean : this.hiTrue).rotation.y = (2 * cur.hourBranch - 12) * 15 * RAD;

      this.lStd.set(hasStd ? `동경 ${R.st.meridian}° ${Fmt.hm(R.std)}` : '').show(hasStd && !real);
      this.lLoc.set(`${R.place.name} ${Fmt.hm(b === 'lmt' || b === 'std' ? R.lmt : R.app)}`).move(polar(0, b === 'lmt' ? 2.78 : 2.28));

      const showLon = hasStd && (b === 'lmt' || b === 'app') && Math.abs(R.lonMin) > .5, showEot = b === 'app';
      this.aLon.visible = showLon; this.lLon.show(showLon); this.aEot.visible = showEot; this.lEot.show(showEot);
      if (showLon) { setLine(this.aLon, arcPoints(1.22, thS, thL)); this.lLon.set(`경도차 ${Fmt.min(R.lonMin)}`).move(polar((thS + thL) / 2, 1.22)); }
      if (showEot) { setLine(this.aEot, arcPoints(2.8, 0, thT)); this.lEot.set(`균시차 ${Fmt.min(R.eot, 1)}`).move(polar(thT + (thT < 0 ? -9 : 9), 2.8)); }

      for (const c of this.cities) {
        const on = real && Math.abs(c.lon - R.place.lon) > .4; c.n.visible = on;
        if (on) { c.n.rotation.y = (base + c.lon) * RAD; c.l.set(`${c.name} ${Fmt.hm(A.fromJD(R.app.jd + (c.lon - R.place.lon) / 360 + 1e-9))}`); }
      }
      const mid = real || st.boundary === 'midnight', ea = ((mid ? 24 : 23) - 12) * 15 + (onMean ? 0 : thT), er = onMean ? 2.6 : 2.08;
      setLine(this.edge, [polar(ea, 1.03), polar(ea, er)]);
      this.lEdge.set(mid ? '子正 — 날이 바뀐다' : '子初 — 날이 바뀐다').move(polar(ea, er + .16));
    },
    hud(R, st) {
      const c = reading(R, st.basis), B = BASIS[st.basis];
      if (!c) return `<b style="color:${B.color}">${B.name}</b><span class="big">없음</span><span>이때는 표준시가 없었다</span>`;
      return `<b style="color:${B.color}">${B.name}</b><span class="big">${Fmt.hm(c)}</span><span>${Fmt.br(c.hourBranch)}시 · 일주 ${Fmt.sx(c.dayP)} · 시주 ${Fmt.sx(c.hourP)}</span>`;
    },
    live(R, st) {
      const row = (b) => {
        const c = reading(R, b), B = BASIS[b];
        const d = c && R.std ? Math.round((c.jd - R.std.jd) * 1440) : null;
        return `<button class="row${st.basis === b ? ' on' : ''}" data-act="basis" data-v="${b}" style="--c:${B.color}">
          <span class="nm">${B.name}</span>
          ${c ? `<span class="tm">${Fmt.hm(c)}</span><span class="df">${d === null || b === 'std' ? '' : Fmt.min(d)}</span><span class="gz">${Fmt.br(c.hourBranch)}시</span><span class="gz2">${Fmt.sx(c.dayP)} ${Fmt.sx(c.hourP)}</span>`
          : '<span class="none">표준시가 없던 때다</span>'}</button>`;
      };
      const eq = R.std ? `<p class="eq"><span style="color:${C.std}">${Fmt.hm(R.std)}</span> <span style="color:${C.local}">${Fmt.min(R.lonMin, 1)}</span> <span style="color:${C.true}">${Fmt.min(R.eot, 1)}</span> = <b>${Fmt.hm(R.app)}</b></p>
        <p class="note">(${R.place.lon.toFixed(1)}° − ${R.st.meridian}°) × 4분 = 경도 보정, 거기에 그날의 균시차를 더하면 진태양시다.${R.st.dst ? ' 서머타임은 표준자오선을 15° 동쪽으로 옮긴 것과 같다.' : ''}</p>` : '<p class="note">표준시가 없던 때라 입력한 시각을 그 고장의 해시계 시각으로 읽는다. 보정할 것이 없다.</p>';
      const same = new Set(['std', 'lmt', 'app', 'qing'].map((b) => reading(R, b)).filter(Boolean).map((c) => c.dayP + '-' + c.hourP)).size === 1;
      return `<div class="rows"><div class="row head"><span class="nm">읽는 기준</span><span class="tm">시각</span><span class="df">차이</span><span class="gz">시진</span><span class="gz2">일주·시주</span></div>${['std', 'lmt', 'app', 'qing'].map(row).join('')}</div>${eq}
        <p class="verdict ${same ? '' : 'split'}">${same ? '이 순간은 어느 기준으로 읽어도 일주와 시주가 같다.' : '이 순간은 기준에 따라 일주나 시주가 갈린다.'} 년주 ${Fmt.sx(R.ym.year)} · 월주 ${Fmt.sx(R.ym.month)}은 태양의 위치로만 정해지므로 기준과 무관하다.</p>`;
    },
    controls: ['time', 'date', 'lon', 'boundary'],
    steps: [
      { t: '하루는 지구가 해 앞에서 한 바퀴 도는 일이다', x: '북극 위에서 내려다본 지구다. 글자판은 해를 향해 멈춰 있고 지구가 그 안에서 돈다. 내 고장의 자오선이 <b>해와 마주 서면 午의 한가운데</b>, 등지면 子의 한가운데다. 시각이란 이 바늘이 어디를 가리키느냐이다.', do: (s) => { s.basis = 'app'; }, play: 'day' },
      { t: '현대 표준시 — 동경 135°에 선 시계', x: '손목시계의 바늘은 내 고장이 아니라 <b>동경 135°</b>(일본 아카시를 지나는 선)에 꽂혀 있다. 게다가 진짜 해가 아니라 <b>평균태양</b>, 곧 일 년 내내 고르게 움직인다고 꾸민 가상의 해를 본다. 온 나라가 같은 시각을 쓰려고 만든 약속이다.', do: (s) => { s.basis = 'std'; } },
      { t: '첫째 보정 — 내 자오선으로 옮긴다', x: '지구는 1°를 도는 데 4분 걸린다. 서울은 135°보다 약 8° 서쪽이므로 해를 <b>32분 늦게</b> 만난다. 파란 바늘에서 붉은 바늘까지의 부채꼴이 그 차이다. 아래에서 경도를 바꾸면 부채꼴이 함께 열리고 닫힌다.', do: (s) => { s.basis = 'lmt'; } },
      { t: '둘째 보정 — 가상의 해를 진짜 해로', x: '진짜 해는 평균태양보다 앞서거나 뒤처진다. 이 차이가 <b>균시차</b>이고, 날짜에 따라 −14분에서 +16분까지 달라진다. 두 보정을 마친 것이 <b>진태양시</b>, 곧 그 고장 해시계가 가리키는 시각이다. ‘한 해 재생’을 누르면 진짜 해가 평균태양 둘레를 오간다.', do: (s) => { s.basis = 'app'; } },
      { t: '자평진전의 시대에는 보정이 없었다', x: '심효첨이 진사가 된 1739년의 산음(지금의 소흥)이다. 표준시도 평균태양도 쓰이지 않았으니 파란 바늘이 사라진다. <b>그 고장의 해가 곧 시각</b>이고, 고장마다 시각이 달랐다. 한양은 북경보다 42분쯤 빨랐다. 오늘의 ‘진태양시 보정’은 시계를 그 시절의 시각으로 되돌리는 셈이다.', do: (s) => { s.basis = 'qing'; }, moment: { clock: [1739, 5, 1, 13, 20], place: 'shanyin' } },
      { t: '하루는 어디에서 바뀌는가', x: '子시는 밤 11시부터 새벽 1시까지라 자정을 품고 있다. 밤 11시(<span class="hj">子初</span>)에 일주를 넘기는 방식과 자정(<span class="hj">子正</span>)에 넘기는 방식이 갈린다. 청의 역서에서 하루는 자정에 바뀌었고, 그래서 23~24시를 <b>야자시</b>로 따로 불렀다. 흰 점선을 바꿔 가며 일주를 견주어 보라.', do: (s) => { s.basis = 'std'; }, moment: { clock: [2026, 6, 10, 23, 40], place: 'seoul' } },
      { t: '표준시 자체도 옮겨 다녔다', x: '1957년 여름의 정오다. 당시 표준자오선은 127.5°였고 서머타임으로 한 시간을 더 당겨, 시계는 사실상 <b>동경 142.5°</b>에 맞춰져 있었다. 그래서 서울의 해는 한 시간 넘게 늦다. 옛 출생 시각을 다룰 때 ‘무조건 −30분’이 틀리는 까닭이다.', do: (s) => { s.basis = 'app'; }, moment: { clock: [1957, 7, 15, 12, 0], place: 'seoul' } },
    ],
    deep: () => `<h4>표준시가 바뀌어 온 길</h4><table class="tb"><tr><th>기간</th><th>표준자오선</th><th>서울의 경도 보정</th></tr>
      <tr><td>~1908. 3.</td><td>없음</td><td>그 고장의 해가 시각</td></tr><tr><td>1908. 4. 1.~</td><td>127.5°</td><td>−2분</td></tr><tr><td>1912. 1. 1.~</td><td>135°</td><td>−32분</td></tr>
      <tr><td>1954. 3. 21.~</td><td>127.5°</td><td>−2분</td></tr><tr><td>1961. 8. 10.~</td><td>135°</td><td>−32분</td></tr></table>
      <p>서머타임은 1948~51, 1955~60, 1987~88년에 있었다. 그동안은 여기에 60분을 더 뺀다.</p>
      <h4>‘자평진전 당시’에 대하여</h4><p>이 기준은 책에 적힌 문구가 아니라 <b>그 시대의 시각 제도</b>를 재현한 것이다. 시헌력은 1645년부터 청이 끝날 때까지 진태양시로 셈했고, 하루의 경계는 자정이었다. 밤 시각은 물시계로 이어 쟀지만 그 물시계도 해에 맞추었다.</p>
      <p>23시 이후의 시주는 유파에 따라 다음 날 일간으로 세우기도 한다. 여기서는 그날의 일간을 쓴다.</p>`,
  };
  clockScene.BASIS = BASIS;

  /* ═════════════════════════ 2. 해시계 — 앙부일구 ═════════════════════════ */
  /** 시간각 H(서쪽 +)·적위 → 지평 좌표(x 동, y 천정, z 남) */
  function sky(H, dec, lat) {
    const h = H * RAD, d = dec * RAD, p = lat * RAD;
    return new T.Vector3(-Math.cos(d) * Math.sin(h), Math.sin(p) * Math.sin(d) + Math.cos(p) * Math.cos(d) * Math.cos(h),
      -(Math.cos(p) * Math.sin(d) - Math.sin(p) * Math.cos(d) * Math.cos(h)));
  }
  const dialScene = {
    id: 'dial', tab: '해시계', title: '앙부일구가 재는 시각',
    view: { az: -90, el: 50, r: 1.75, target: [0, .1, 0] },
    build(g) {
      this.light = new T.DirectionalLight('#fff0d0', 2.6); g.add(this.light, new T.AmbientLight('#a9c0cc', .9));
      const bowl = new T.Mesh(new T.SphereGeometry(1.012, 64, 32, 0, 2 * Math.PI, Math.PI / 2, Math.PI / 2), new T.MeshLambertMaterial({ color: '#33454a', side: T.BackSide })); g.add(bowl);
      const out = new T.Mesh(new T.SphereGeometry(1.06, 64, 32, 0, 2 * Math.PI, Math.PI / 2, Math.PI / 2), new T.MeshLambertMaterial({ color: '#22312f' })); g.add(out);
      const rim = new T.Mesh(new T.RingGeometry(1.0, 1.22, 96), new T.MeshLambertMaterial({ color: '#2b3b3d', side: T.DoubleSide })); rim.rotation.x = -Math.PI / 2; g.add(rim);
      const rd = dial(1.22, (d) => { d.circle(1.01, 'rgba(223,231,226,.6)', 2); d.circle(1.21, 'rgba(223,231,226,.5)', 2);
        [['東', 0], ['北', 90], ['西', 180], ['南', 270]].forEach(([s, a]) => d.text(s, a, 1.11, .13, '#dfe7e2'));
        for (let i = 0; i < 24; i++) if (i % 6) d.tick(i * 15, 1.03, 1.08, 'rgba(223,231,226,.6)', 2); }); rd.position.y = .003; g.add(rd);
      this.net = new T.Group(); g.add(this.net);
      this.sun = Kit.sun(.055); g.add(this.sun); this.lSun = label(this.sun, '해', new T.Vector3(), { color: C.true, prio: 5, dy: -20 });
      this.path = line([polar(0), polar(1)], C.true, 1.6, { opacity: .55 }); this.ray = line([polar(0), polar(1)], C.true, 1.4, { opacity: .7, dash: .05 });
      this.shadow = line([polar(0), polar(1)], '#0a0f10', 7, { order: 4 }); this.spot = Kit.ball(.03, '#ffffff', 16); this.spot.renderOrder = 8;
      this.ana = line([polar(0), polar(1)], C.std, 3, { order: 5 });
      g.add(this.path, this.ray, this.shadow, this.spot, this.ana);
      this.lSpot = label(this.spot, '', new T.Vector3(), { color: '#ffffff', prio: 10, dy: -18 }); this.lAna = label(g, '', new T.Vector3(), { color: C.std, prio: 9, cls: 'sm', dy: 16 });
      this.rod = new T.Mesh(new T.ConeGeometry(.028, 1, 12), new T.MeshLambertMaterial({ color: '#e8d9b0' })); g.add(this.rod);
      this.lat = null;
    },
    net_(lat) {                                             // 위도가 바뀌면 시각선·절기선을 다시 새긴다
      for (const l of this.nl || []) l.remove();
      Kit.clear(this.net); this.nl = []; const E = 23.44;
      const inside = (H, d) => { const s = sky(H, d, lat).multiplyScalar(-.998); return s.y < -.004 ? s : null; };
      const runs = (pts, color, w, o) => { let r = []; const out = () => { if (r.length > 1) this.net.add(line(r, color, w, { opacity: o })); r = []; }; for (const p of pts) p ? r.push(p) : out(); out(); };
      for (let H = -105; H <= 105; H += 15) { const edge = H % 30 !== 0; runs(Array.from({ length: 25 }, (_, i) => inside(H, -E + 2 * E * i / 24)), H === 0 ? '#ffffff' : C.line, H === 0 ? 3 : edge ? 2 : 1.2, H === 0 ? 1 : edge ? .75 : .35); }
      for (let k = -6; k <= 6; k++) { const d = Math.asin(Math.sin(E * RAD) * Math.sin(k * 15 * RAD)) / RAD, big = k % 6 === 0; runs(Array.from({ length: 73 }, (_, i) => inside(-108 + 3 * i, d)), big ? C.true : C.line, big ? 2 : 1, big ? .85 : .35); }
      for (let b = 3; b <= 9; b++) { const H = (2 * b - 12) * 15; let p = null; for (let d = -29; d < 24 && !p; d += 1) { const s = sky(H, d, lat).multiplyScalar(-.97); if (s.y < -.06) p = s; } if (p) this.nl.push(label(this.net, A.BRANCHES[b].cn, p, { cls: 'hj', color: '#f3cf8c', prio: 4 })); }
      for (const [n, d] of [['동지', -E], ['춘·추분', 0], ['하지', E]]) { const p = inside(d < 0 ? 38 : d ? 62 : 52, d); if (p) this.nl.push(label(this.net, n, p, { color: C.true, cls: 'sm', prio: 3 })); }
      const pole = new T.Vector3(0, Math.sin(lat * RAD), -Math.cos(lat * RAD)); this.base = pole.clone().multiplyScalar(-1);
      this.rod.position.copy(this.base).multiplyScalar(.5); this.rod.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), pole);
      this.lat = lat;
    },
    update(R, st) {
      const lat = R.place.lat; if (this.lat !== lat) this.net_(lat);
      const dec = A.sunPosition(R.jd).dec, H = (R.app.h - 12) * 15, s = sky(H, dec, lat), up = s.y > .01; this.up = up;
      this.sun.position.copy(s).multiplyScalar(1.72); this.light.position.copy(s); this.light.intensity = up ? 2.6 : .15;
      const arc = []; for (let h = -180; h <= 180; h += 3) { const q = sky(h, dec, lat); if (q.y > -.01) arc.push(q.multiplyScalar(1.72)); } if (arc.length > 1) setLine(this.path, arc);
      this.sun.visible = s.y > -.25; for (const o of [this.ray, this.shadow, this.spot]) o.visible = up;
      if (up) {
        const tip = s.clone().multiplyScalar(-.992); setLine(this.ray, [this.sun.position, tip]); this.spot.position.copy(tip);
        const a = this.base.clone().normalize(), b = s.clone().multiplyScalar(-1), w = a.angleTo(b), pts = [];
        for (let i = 0; i <= 24; i++) { const t = i / 24; pts.push(a.clone().multiplyScalar(Math.sin((1 - t) * w)).addScaledVector(b, Math.sin(t * w)).divideScalar(Math.sin(w) || 1).multiplyScalar(.99)); }
        setLine(this.shadow, pts); this.lSpot.set(`${Fmt.trad(R.app.h)}`);
      }
      const on = !!st.p.ana; this.ana.visible = on; this.lAna.show(on);
      if (on) {
        const key = `${(R.jd % 1).toFixed(5)}|${R.clock.year}|${R.place.lon}|${lat}`;
        if (key !== this.anaKey) {
          this.anaKey = key; const j0 = R.jd - Math.floor(R.jd - A.toJD(R.clock.year, 1, 1)), all = [];   // 하루 중 같은 순간을 지킨 채 1월 초로
          for (let i = 0; i <= 366; i += 3) { const j = j0 + i, h = (A.hourOf(j + R.place.lon / 360 + A.equationOfTime(j) / 1440) - 12) * 15, q = sky(h, A.sunPosition(j).dec, lat); all.push(q.y > .005 ? q.multiplyScalar(-.99) : null); }
          const gap = all.indexOf(null), roll = gap < 0 ? all : [...all.slice(gap), ...all.slice(0, gap)]; const good = roll.filter(Boolean); this.anaOk = good.length > 2;
          if (this.anaOk) { setLine(this.ana, good); this.lAna.move(good.reduce((m, p) => (p.y < m.y ? p : m))); }
        }
        this.ana.visible = this.anaOk; this.lAna.set(`시계 ${Fmt.hm(R.clock)}의 그림자 한 해치`).show(this.anaOk);
      }
    },
    hud(R) {
      return this.up ? `<b style="color:${C.true}">해시계</b><span class="big">${Fmt.hm(R.app)}</span><span><span class="hj">${Fmt.trad(R.app.h)}</span>${R.std ? ` · 시계는 ${Fmt.hm(R.std)}` : ''}</span>`
        : `<b style="color:${C.true}">해시계</b><span class="big">밤</span><span>해가 없으면 앙부일구도 쉰다</span>`;
    },
    live(R) {
      const s = A.sunPosition(R.jd), t = Orbital.termAt(R.jd, 'ding');
      const noon = R.std ? (12 - (R.app.h - R.std.h)) : null, wrap = (h) => ((h % 24) + 24) % 24;
      return `<div class="kv"><div><span>해시계(진태양시)</span><b>${Fmt.hm(R.app)}</b></div><div><span>${R.std ? '시계(표준시)' : '표준시'}</span><b>${R.std ? Fmt.hm(R.std) : '없던 때'}</b></div>
        <div><span>해가 정남에 오는 때</span><b>${noon === null ? '12:00' : (() => { const h = wrap(noon); return `${Fmt.p2(Math.floor(h))}:${Fmt.p2(Math.floor(h % 1 * 60))}`; })()}</b></div><div><span>그림자가 놓인 절기</span><b>${t.ko} 뒤</b></div>
        <div><span>해의 적위</span><b>${Fmt.sign(s.dec, 1)}°</b></div><div><span>북극고도 = 위도</span><b>${R.place.lat.toFixed(1)}°</b></div></div>`;
    },
    controls: ['time', 'date', { type: 'toggle', key: 'ana', label: '같은 시계 시각의 그림자를 한 해 동안 모으기' }],
    steps: [
      { t: '하늘을 뒤집어 담은 솥', x: '앙부일구는 하늘 반구를 그대로 뒤집은 오목한 해시계다. 영침 끝은 정확히 반구의 중심에 있어, 그 끝의 그림자는 <b>해의 정반대 자리</b>에 떨어진다. 해가 하늘에 그리는 길이 솥 안에 거꾸로 새겨지는 것이다.', do: (s) => { s.p.ana = false; }, play: 'day' },
      { t: '세로선은 시각, 가로선은 절기', x: '세로선은 시각이고 흰 굵은 선이 정오, 곧 午正이다. 가로선 열셋은 절기다. 겨울 해는 낮아 그림자가 길고(동지선), 여름 해는 높아 짧다(하지선). <b>하나의 그림자 점이 하루 중 어디인지와 한 해 중 어디인지를 함께</b> 가리킨다.', do: (s) => { s.p.ana = false; }, view: { az: -90, el: 66, r: 1.3, target: [0, -.1, 0] } },
      { t: '시계 정오에 그림자는 정오선에 없다', x: '표준시 12시 정각의 그림자다. 흰 정오선이 아니라 아직 <b>아침 쪽</b>에 있다. 서울의 해는 12시 30분 무렵이 되어야 정남에 온다. 해시계는 고장 난 것이 아니라 표준시가 아닌 진태양시를 보여 줄 뿐이다.', do: (s) => { s.p.ana = false; }, moment: { clock: [2026, 4, 15, 12, 0], place: 'seoul' }, view: { az: -90, el: 74, r: 1.2, target: [0, -.2, .12] } },
      { t: '한 해를 모으면 8자가 된다', x: '날마다 시계 12시에 그림자 끝을 찍으면 이런 8자(아날렘마)가 그려진다. 정오선에서 <b>떨어진 평균 거리가 경도차</b>(32분)이고, 8자의 <b>좌우 폭이 균시차</b>다. 진태양시 보정의 두 항목이 한 그림에 들어 있다.', do: (s) => { s.p.ana = true; }, moment: { clock: [2026, 4, 15, 12, 0], place: 'seoul' }, view: { az: -90, el: 78, r: 1.05, target: [0, -.25, .06] }, play: 'year' },
      { t: '표준시가 127.5°였다면', x: '1910년 봄, 대한제국의 표준시(127.5°)로 본 정오다. 8자가 <b>정오선 위에 거의 올라앉는다</b>. 경도차가 2분뿐이라 남는 것은 균시차밖에 없다.', do: (s) => { s.p.ana = true; }, moment: { clock: [1910, 4, 15, 12, 0], place: 'seoul' }, view: { az: -90, el: 78, r: 1.05, target: [0, -.25, .06] } },
    ],
    deep: () => `<p>영침은 북극을 향해 그 고장의 위도만큼 기울어 있다. 그래서 다른 위도로 가져가면 맞지 않는다. 조선 후기 앙부일구에는 <span class="hj">北極高 三十七度二十分</span>처럼 한양의 북극고도가 새겨져 있다. 고장을 바꾸면 이 모형의 영침과 선도 새로 새겨진다.</p>
      <p>하루는 시헌력 이전에는 100각, 이후에는 96각이었다. 96각이면 한 시진이 여덟 각, 한 각이 지금의 15분이다. 화면의 <span class="hj">未正 一刻</span> 같은 표기는 이 96각법을 따른다.</p>`,
  };

  /* ═════════════════════════ 3. 균시차 — 두 가지 원인 ═════════════════════════ */
  const wrap180 = (x) => ((x + 540) % 360 + 360) % 360 - 180;
  function model(jd, e, eps) {                              // 이심률·경사각을 마음대로 바꾼 해
    const o = A.orbit(jd), M = (o.L0 - o.peri) * RAD, nu = A.trueAnomaly(M, e), lam = o.peri + nu / RAD, l = lam * RAD, q = eps * RAD;
    const ra = Math.atan2(Math.cos(q) * Math.sin(l), Math.cos(l)) / RAD, dec = Math.asin(Math.sin(q) * Math.sin(l)) / RAD;
    return { L0: o.L0, lam, ra, dec, ecc: wrap180(o.L0 - lam) * 4, obl: wrap180(lam - ra) * 4 };
  }
  const realE = (jd) => A.orbit(jd).e, realEps = (jd) => A.obliquity(jd);
  function curve(st, year) {
    const e = st.p.e, eps = st.p.eps, key = `${e}|${eps}|${year}`;
    if (curve.key !== key) { curve.key = key; const j = A.toJD(year, 1, 1.5); curve.data = Array.from({ length: 74 }, (_, i) => { const q = j + i * 5; return { d: i * 5, ...model(q, e ?? realE(q), eps ?? realEps(q)) }; }); }
    return curve.data;
  }
  function chart(R, st) {
    const data = curve(st, R.clock.year), W = 340, H = 150, x = (d) => 26 + d / 366 * (W - 32);
    const mx = Math.max(18, ...data.map((q) => Math.max(Math.abs(q.ecc), Math.abs(q.obl), Math.abs(q.ecc + q.obl)))) * 1.08, y = (v) => 72 - v / mx * 62;
    const path = (f) => data.map((q, i) => `${i ? 'L' : 'M'}${x(q.d).toFixed(1)},${y(f(q)).toFixed(1)}`).join('');
    const day = R.jd - A.toJD(R.clock.year, 1, 1), tick = mx > 60 ? 60 : mx > 30 ? 30 : 10, now = model(R.jd, st.p.e ?? realE(R.jd), st.p.eps ?? realEps(R.jd));
    return `<svg class="chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="한 해의 균시차 곡선"><g class="ax">
      ${[-tick, 0, tick].map((v) => `<line x1="26" x2="${W - 6}" y1="${y(v)}" y2="${y(v)}"/><text x="22" y="${y(v) + 3.5}" text-anchor="end">${v > 0 ? '+' : v < 0 ? '−' : ''}${Math.abs(v)}</text>`).join('')}
      ${[1, 4, 7, 10].map((m) => `<text x="${x((m - 1) * 30.44)}" y="${H - 3}">${m}월</text>`).join('')}</g>
      <path d="${path((q) => q.ecc)}" stroke="${C.local}" stroke-width="1.6" stroke-dasharray="5 3"/><path d="${path((q) => q.obl)}" stroke="${C.violet}" stroke-width="1.6" stroke-dasharray="2 3"/>
      <path d="${path((q) => q.ecc + q.obl)}" stroke="${C.true}" stroke-width="2.6"/><line class="now" x1="${x(day)}" x2="${x(day)}" y1="6" y2="${H - 16}"/><circle cx="${x(day)}" cy="${y(now.ecc + now.obl)}" r="4" fill="${C.true}"/></svg>
      <p class="legend"><span style="--c:${C.true}">균시차</span><span style="--c:${C.local}">궤도가 타원이라서</span><span style="--c:${C.violet}">축이 기울어서</span></p>`;
  }
  const eotScene = {
    id: 'eot', tab: '균시차', title: '해는 왜 고르게 가지 않는가',
    view: { az: -62, el: 24, r: 2.75 },
    build(g) {
      g.add(new T.AmbientLight('#b8ccd6', 1.2)); this.light = new T.DirectionalLight('#fff3dc', 2.4); g.add(this.light);
      this.globe = new T.Group(); this.globe.add(Kit.earth(.42, false)); g.add(this.globe);
      const ball = new T.Mesh(new T.SphereGeometry(2, 48, 32), new T.MeshBasicMaterial({ color: '#4d7484', transparent: true, opacity: .07, side: T.DoubleSide, depthWrite: false })); g.add(ball);
      for (let h = 0; h < 12; h++) { const a = h * 15; g.add(line(Array.from({ length: 73 }, (_, i) => polar(a, 2, i * 5)), C.faint, 1, { opacity: .22 })); }
      g.add(line(arcPoints(2, 0, 360), C.mean, 2.6)); this.lEq = label(g, '적도', polar(35, 2.06), { color: C.mean, prio: 2 });
      this.ecl = line(arcPoints(2, 0, 360), C.true, 2.6); g.add(this.ecl); this.lEcl = label(g, '황도', polar(0, 2), { color: C.true, prio: 2 });
      g.add(line([new T.Vector3(0, -2.35, 0), new T.Vector3(0, 2.35, 0)], C.faint, 1.4, { opacity: .7 })); label(g, '북극', new T.Vector3(0, 2.42, 0), { prio: 1 });
      this.sunT = Kit.sun(.095); this.sunM = Kit.meanSun(.1); this.gho = Kit.ball(.05, C.local, 16); g.add(this.sunT, this.sunM, this.gho);
      this.hc = line([polar(0), polar(1)], C.true, 1.6, { opacity: .7, dash: .06 }); this.a1 = line(arcPoints(2.1, 0, 2), C.local, 6); this.a2 = line(arcPoints(2.2, 0, 2), C.violet, 6); g.add(this.hc, this.a1, this.a2);
      this.fig = new T.Group(); this.figL = line([polar(0), polar(1)], C.line, 2.4, { opacity: .85 }); this.fig.add(this.figL); g.add(this.fig);
      this.lT = label(this.sunT, '진짜 해', new T.Vector3(), { color: C.true, prio: 9, dy: -20 }); this.lM = label(this.sunM, '평균태양', new T.Vector3(), { color: C.mean, prio: 8, dy: 24 });
      this.l1 = label(g, '', polar(0), { color: C.local, prio: 6, cls: 'sm' }); this.l2 = label(g, '', polar(0), { color: C.violet, prio: 6, cls: 'sm' });
      this.seasons = [['춘분', 0], ['하지', 90], ['추분', 180], ['동지', 270]].map(([n, l]) => ({ l, L: label(g, n, polar(0), { cls: 'sm', prio: 1 }) }));
    },
    update(R, st) {
      const e = st.p.e ?? realE(R.jd), eps = st.p.eps ?? realEps(R.jd), m = model(R.jd, e, eps); this.m = m;
      if (st.p.e == null && st.p.eps == null) { const q = A.eotParts(R.jd); m.ecc = q.ecc; m.obl = q.obl; }   // 가정이 없을 때는 다른 장면과 같은 정밀값을 적는다
      const onEcl = (l, r = 2) => { const q = l * RAD, p = eps * RAD; return polar(Math.atan2(Math.cos(p) * Math.sin(q), Math.cos(q)) / RAD, r, Math.asin(Math.sin(p) * Math.sin(q)) / RAD); };
      if (this.epsKey !== eps) { this.epsKey = eps; setLine(this.ecl, Array.from({ length: 121 }, (_, i) => onEcl(i * 3))); this.lEcl.move(onEcl(55, 2.08)); this.seasons.forEach((s) => s.L.move(onEcl(s.l, 2.16))); }
      this.sunT.position.copy(polar(m.ra, 2, m.dec)); this.sunM.position.copy(polar(m.L0, 2)); this.gho.position.copy(onEcl(m.L0)); this.light.position.copy(this.sunT.position);
      this.globe.rotation.y = (m.L0 + 15 * (A.hourOf(R.jd) - 12)) * RAD;
      setLine(this.hc, Array.from({ length: 19 }, (_, i) => polar(m.ra, 2.01, m.dec * (1 - i / 18))));
      const near = (a, b) => b + wrap180(a - b), la = near(m.lam, m.L0), ra = near(m.ra, m.L0);
      setLine(this.a1, arcPoints(2.1, m.L0, la)); setLine(this.a2, arcPoints(2.2, la, ra));
      this.l1.set(`타원 ${Fmt.min(m.ecc, 1)}`).move(polar(m.L0 - 13, 2.1)); this.l2.set(`기울기 ${Fmt.min(m.obl, 1)}`).move(polar(m.L0 + 14, 2.2));
      const key = `${st.p.e}|${st.p.eps}|${R.clock.year}`;
      if (key !== this.figKey) { this.figKey = key; setLine(this.figL, curve(st, R.clock.year).map((q) => polar(wrap180(q.ra - q.L0), 2.005, q.dec))); }
      this.fig.rotation.y = m.L0 * RAD; this.fig.visible = st.p.fig !== false;
    },
    hud(R, st) {
      const v = this.m.ecc + this.m.obl, what = st.p.e != null || st.p.eps != null;
      return `<b style="color:${C.true}">균시차${what ? ' (가정)' : ''}</b><span class="big">${Fmt.min(v, 1)}</span><span>${Math.abs(v) < .3 ? '진짜 해와 평균태양이 나란하다' : v > 0 ? '진짜 해가 먼저 남중한다' : '진짜 해가 늦게 남중한다'}</span>`;
    },
    live(R, st) {
      return `${chart(R, st)}<p class="eq"><span style="color:${C.local}">${Fmt.min(this.m.ecc, 1)}</span> <span style="color:${C.violet}">${Fmt.min(this.m.obl, 1)}</span> = <b>${Fmt.min(this.m.ecc + this.m.obl, 1)}</b></p>`;
    },
    controls: ['date',
      { type: 'seg', label: '만약에', opts: [['real', '실제'], ['ecc', '안 기울었다면'], ['obl', '원 궤도라면'], ['big', '타원 과장']],
        get: (s) => (s.p.e == null && s.p.eps == null ? 'real' : s.p.eps === 0 && s.p.e == null ? 'ecc' : s.p.e === 0 && s.p.eps == null ? 'obl' : s.p.e === .1 && s.p.eps == null ? 'big' : ''),
        set: (s, v) => { s.p.e = { real: null, ecc: null, obl: 0, big: .1 }[v]; s.p.eps = v === 'ecc' ? 0 : null; } },
      { type: 'slider', label: '궤도 이심률', min: 0, max: .2, step: .001, get: (s, R) => s.p.e ?? +realE(R.jd).toFixed(3), set: (s, v) => { s.p.e = v; }, fmt: (v) => v.toFixed(3) },
      { type: 'slider', label: '자전축 기울기', min: 0, max: 60, step: .5, get: (s, R) => s.p.eps ?? 23.5, set: (s, v) => { s.p.eps = v; }, fmt: (v) => v.toFixed(1) + '°' }],
    steps: [
      { t: '해는 기울어진 길을 걷는다', x: '지구를 가운데 두고 본 하늘이다. 해는 하루에 1°쯤 동쪽으로 옮겨 가며 한 해에 하늘을 한 바퀴 돈다. 그 길이 <b>황도</b>이고, 지구 자전축이 23.4° 기울어서 황도도 적도와 어긋나 있다. 시계가 따르는 <b>평균태양</b>은 황도가 아니라 적도 위를 한결같은 빠르기로 간다.', do: (s) => { s.p.e = s.p.eps = null; }, play: 'year' },
      { t: '첫째 원인 — 궤도가 타원이다', x: '기울기를 0으로 지웠다. 그래도 두 해는 나란하지 않다. 지구가 1월 초 해에 가까울 때는 빨리, 7월 초 멀 때는 느리게 돌기 때문이다. 한 해에 한 번 오르내리며 최대 <b>7.7분</b>이다.', do: (s) => { s.p.e = null; s.p.eps = 0; } },
      { t: '둘째 원인 — 길이 기울었다', x: '이번에는 궤도를 완전한 원으로 바꿨다. 황도 위를 고르게 가도, 시각을 재는 <b>적도에 내려 비추면</b> 분점 근처에서는 짧고 지점 근처에서는 길어진다. 한 해에 두 번 오르내리며 최대 <b>9.9분</b>이다.', do: (s) => { s.p.e = 0; s.p.eps = null; } },
      { t: '둘을 더하면 균시차', x: '한 번 출렁이는 물결과 두 번 출렁이는 물결을 더하면 저 비뚤한 곡선이 된다. 2월 중순 <b>−14분</b>, 11월 초 <b>+16분</b>. 4월 15일·6월 13일·9월 1일·12월 25일 무렵에는 0이라 그날만은 해시계와 평균태양시가 같다.', do: (s) => { s.p.e = s.p.eps = null; }, play: 'year' },
      { t: '하늘에 새겨진 8자', x: '평균태양 자리에 서서 보면 진짜 해는 이 8자를 한 해에 한 바퀴 돈다. 위아래는 계절에 따른 높이, 좌우는 균시차다. 아래 손잡이로 이심률과 기울기를 바꾸면 8자가 물방울이나 직선으로 변한다. <b>8자의 모양이 곧 그 행성의 궤도</b>인 셈이다.', do: (s) => { s.p.e = s.p.eps = null; }, view: (st, R) => { const L = A.orbit(R.jd).L0, t = polar(L, 2); return { az: L, el: 8, r: 1.3, target: [t.x, t.y, t.z] }; } },
    ],
    deep: () => `<p>균시차는 고장과 무관하다. 온 지구가 같은 날 같은 값을 쓴다. 경도 보정이 <b>어디에 있느냐</b>의 문제라면 균시차는 <b>언제냐</b>의 문제다.</p>
      <p>값도 영원하지 않다. 근일점이 옮겨 가고 기울기가 변해 수백 년이면 몇 분이 달라진다. 이 앱은 그 순간의 태양 위치에서 바로 셈하므로 1739년에는 1739년의 값을 쓴다.</p>`,
  };

  Scenes.push(clockScene, dialScene, eotScene);
})();
