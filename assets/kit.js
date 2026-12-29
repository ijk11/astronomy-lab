/* kit.js — 3D 장면들이 함께 쓰는 연장.
   각도 약속: 위(+Y)에서 내려다볼 때 반시계 방향이 +, 0° 는 +X.
   지구 경도·적경·황경이 모두 이 방향으로 늘어난다. */
var Kit = (function () {
  'use strict';
  const T = THREE, RAD = Math.PI / 180;

  const C = {
    true: '#ffb83d',    // 진짜 해 · 진태양시
    mean: '#9fd0f5',    // 평균태양 · 평균태양시
    std: '#5b9dff',     // 표준자오선 · 표준시
    local: '#ff7d68',   // 내 고장의 자오선
    qing: '#63d3a6',    // 자평진전 당시
    line: '#dfe7e2',    // 새김선
    faint: '#6f8188',
    moon: '#d9dee8',
    violet: '#c39bf2',
  };

  /** 각도(도)와 고도(도) → 좌표 */
  const polar = (a, r = 1, el = 0) => new T.Vector3(
    r * Math.cos(el * RAD) * Math.cos(a * RAD), r * Math.sin(el * RAD), -r * Math.cos(el * RAD) * Math.sin(a * RAD));

  /* ── 굵은 선 ── */
  const lineMats = new Set();
  function line(points, color, width = 2, opt = {}) {
    const g = new T.LineGeometry();
    g.setPositions(flat(points));
    const m = new T.LineMaterial({ color, linewidth: width, transparent: true, opacity: opt.opacity ?? 1,
      dashed: !!opt.dash, dashSize: opt.dash || 1, gapSize: opt.gap || opt.dash || 1, depthTest: opt.depthTest ?? true, depthWrite: false });
    lineMats.add(m);
    const l = new T.Line2(g, m);
    if (opt.dash) l.computeLineDistances();
    if (opt.order) l.renderOrder = opt.order;
    l.userData.opacity = opt.opacity ?? 1;
    return l;
  }
  const flat = (pts) => { const a = []; for (const p of pts) a.push(p.x, p.y, p.z); return a; };
  /** 선의 점들을 새로 놓는다 */
  function setLine(l, points) {
    l.geometry.dispose();
    l.geometry = new T.LineGeometry();
    l.geometry.setPositions(flat(points));
    if (l.material.dashed) l.computeLineDistances();
  }
  function arcPoints(r, a0, a1, y = 0, n) {
    n = n || Math.max(6, Math.ceil(Math.abs(a1 - a0) / 2));
    return Array.from({ length: n + 1 }, (_, i) => { const p = polar(a0 + (a1 - a0) * i / n, r); p.y = y; return p; });
  }

  /* ── 글자판: 평면에 캔버스를 입힌 투명한 원판 ── */
  function dial(R, draw, px = 1024) {
    const cv = document.createElement('canvas'); cv.width = cv.height = px;
    const g = cv.getContext('2d'), k = px / 2 / R, c = px / 2;
    const api = {
      g, k,
      at: (a, r) => [c + r * k * Math.cos(a * RAD), c - r * k * Math.sin(a * RAD)],
      circle(r, style, w) { g.beginPath(); g.arc(c, c, r * k, 0, 7); g.strokeStyle = style; g.lineWidth = w; g.stroke(); },
      band(r0, r1, a0, a1, style) {
        g.beginPath(); g.arc(c, c, r1 * k, -a0 * RAD, -a1 * RAD, a1 > a0); g.arc(c, c, r0 * k, -a1 * RAD, -a0 * RAD, a1 <= a0);
        g.closePath(); g.fillStyle = style; g.fill();
      },
      tick(a, r0, r1, style, w) { g.beginPath(); g.moveTo(...api.at(a, r0)); g.lineTo(...api.at(a, r1)); g.strokeStyle = style; g.lineWidth = w; g.stroke(); },
      /** 글자의 위쪽이 바깥을 향한다 */
      text(s, a, r, size, style, font = 'serif', weight = 600) {
        const [x, y] = api.at(a, r); g.save(); g.translate(x, y); g.rotate((90 - a) * RAD);
        g.font = `${weight} ${size * k}px ${FONT[font]}`; g.fillStyle = style; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(s, 0, 0); g.restore();
      },
    };
    draw(api);
    const t = new T.CanvasTexture(cv); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8;
    const m = new T.Mesh(new T.PlaneGeometry(2 * R, 2 * R),
      new T.MeshBasicMaterial({ map: t, transparent: true, side: T.DoubleSide, depthWrite: false }));
    m.rotation.x = -Math.PI / 2;
    const grp = new T.Group(); grp.add(m); grp.userData.mesh = m;
    return grp;
  }
  const FONT = {
    serif: '"Noto Serif KR","Source Han Serif K","Nanum Myeongjo",Batang,"Apple SD Gothic Neo",serif',
    sans: 'Pretendard,-apple-system,"Segoe UI","Malgun Gothic","Apple SD Gothic Neo",sans-serif',
  };
  /** 부채꼴 띠 */
  function sector(r0, r1, a0, a1, color, opacity = 0.3) {
    const m = new T.Mesh(new T.RingGeometry(r0, r1, Math.max(8, Math.ceil(Math.abs(a1 - a0) / 2)), 1, a0 * RAD, (a1 - a0) * RAD),
      new T.MeshBasicMaterial({ color, transparent: true, opacity, side: T.DoubleSide, depthWrite: false }));
    m.rotation.x = -Math.PI / 2;
    const g = new T.Group(); g.add(m); g.userData.mesh = m; return g;
  }

  /* ── 빛나는 공 ── */
  let glowTex;
  function glow(color, size, opacity = 1) {
    if (!glowTex) {
      const cv = document.createElement('canvas'); cv.width = cv.height = 128; const g = cv.getContext('2d');
      const r = g.createRadialGradient(64, 64, 0, 64, 64, 64);
      r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(.22, 'rgba(255,255,255,.55)'); r.addColorStop(.5, 'rgba(255,255,255,.14)'); r.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = r; g.fillRect(0, 0, 128, 128); glowTex = new T.CanvasTexture(cv);
    }
    const s = new T.Sprite(new T.SpriteMaterial({ map: glowTex, color, transparent: true, opacity, blending: T.AdditiveBlending, depthWrite: false }));
    s.scale.setScalar(size); return s;
  }
  function ball(r, color, seg = 24) { return new T.Mesh(new T.SphereGeometry(r, seg, seg / 2 | 0), new T.MeshBasicMaterial({ color, transparent: true })); }
  function sun(r) { const g = new T.Group(); g.add(ball(r, '#ffd98a', 32), glow(C.true, r * 7)); return g; }
  /** 평균태양 — 실제로는 없는 해라서 속 빈 고리로 그린다 */
  function meanSun(r) {
    const g = new T.Group(), circ = (f) => Array.from({ length: 41 }, (_, i) => f(i / 40 * 2 * Math.PI));
    g.add(line(circ((t) => new T.Vector3(r * Math.cos(t), r * Math.sin(t), 0)), C.mean, 2));
    g.add(line(circ((t) => new T.Vector3(0, r * Math.cos(t), r * Math.sin(t))), C.mean, 2));
    g.add(line(circ((t) => new T.Vector3(r * Math.cos(t), 0, r * Math.sin(t))), C.mean, 2));
    g.add(ball(r * .28, C.mean, 12));
    return g;
  }

  /* ── 지구 ── */
  let earthTex, coastGeo;
  function decodeCoast() {
    return COAST.map((d) => { const out = []; let x = 0, y = 0; for (let i = 0; i < d.length; i += 2) { x += d[i]; y += d[i + 1]; out.push([x / 100, y / 100]); } return out; });
  }
  const lonlat = (lon, lat, r = 1) => polar(lon, r, lat);
  function earth(r, detail = true) {
    if (!earthTex) {
      const W = 2048, H = 1024, cv = document.createElement('canvas'); cv.width = W; cv.height = H; const g = cv.getContext('2d');
      const sea = g.createLinearGradient(0, 0, 0, H); sea.addColorStop(0, '#1d4354'); sea.addColorStop(.5, '#174a62'); sea.addColorStop(1, '#1d4354');
      g.fillStyle = sea; g.fillRect(0, 0, W, H);
      const X = (l) => (l + 180) / 360 * W, Y = (l) => (90 - l) / 180 * H;
      const rings = decodeCoast(), seg = [];
      g.fillStyle = '#c2c092'; g.beginPath();
      for (const q of rings) { q.forEach(([a, b], i) => (i ? g.lineTo(X(a), Y(b)) : g.moveTo(X(a), Y(b)))); g.closePath(); }
      g.fill('evenodd');
      // 15° 눈금 = 한 시간
      g.strokeStyle = 'rgba(223,231,226,.20)'; g.lineWidth = 1.5;
      for (let l = -180; l < 180; l += 15) { g.beginPath(); g.moveTo(X(l), Y(80)); g.lineTo(X(l), Y(-80)); g.stroke(); }
      g.strokeStyle = 'rgba(223,231,226,.32)'; g.beginPath(); g.moveTo(0, H / 2); g.lineTo(W, H / 2); g.stroke();
      earthTex = new T.CanvasTexture(cv); earthTex.colorSpace = T.SRGBColorSpace; earthTex.anisotropy = 8;
      for (const q of rings) for (let i = 1; i < q.length; i++) {
        if (Math.abs(q[i][0] - q[i - 1][0]) > 20 || (q[i][1] < -89 && q[i - 1][1] < -89)) continue;
        const a = lonlat(q[i - 1][0], q[i - 1][1], 1.0015), b = lonlat(q[i][0], q[i][1], 1.0015); seg.push(a.x, a.y, a.z, b.x, b.y, b.z);
      }
      coastGeo = new T.BufferGeometry(); coastGeo.setAttribute('position', new T.Float32BufferAttribute(seg, 3));
    }
    const g = new T.Group();
    g.add(new T.Mesh(new T.SphereGeometry(1, detail ? 72 : 36, detail ? 48 : 24), new T.MeshLambertMaterial({ map: earthTex })));
    if (detail) g.add(new T.LineSegments(coastGeo, new T.LineBasicMaterial({ color: '#eef3e6', transparent: true, opacity: .5 })));
    g.scale.setScalar(r);
    return g;
  }
  /** 지표를 따라가는 반쪽 자오선 */
  const meridianPoints = (lon, r = 1.006) => Array.from({ length: 61 }, (_, i) => lonlat(lon, -90 + i * 3, r));

  /* ── 별 — 씨앗을 고정해 늘 같은 하늘을 그린다 ── */
  function stars(n = 900, R = 60) {
    let s = 20261; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
    const p = [], c = [];
    for (let i = 0; i < n; i++) {
      const u = rnd() * 2 - 1, t = rnd() * 2 * Math.PI, q = Math.sqrt(1 - u * u); p.push(R * q * Math.cos(t), R * u, R * q * Math.sin(t));
      const b = .25 + .75 * rnd() ** 3, w = rnd(); c.push(b * (w > .7 ? 1 : .85), b * .92, b * (w < .3 ? 1 : .86));
    }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setAttribute('color', new T.Float32BufferAttribute(c, 3));
    return new T.Points(g, new T.PointsMaterial({ size: 1.7, sizeAttenuation: false, vertexColors: true, transparent: true, opacity: .8, depthWrite: false }));
  }

  /* ── 이름표: 3D 자리에 붙는 HTML 글자 ── */
  const labels = [];
  let layer = null;
  const setLayer = (el) => { layer = el; };
  /** opt: color, cls, prio(큰 것이 이긴다), globe(이 반지름의 공 뒤로 가면 숨긴다), face(원통 뒤쪽 면이면 숨긴다) */
  function label(parent, text, pos, opt = {}) {
    const el = document.createElement('div'); el.className = 'lb ' + (opt.cls || ''); el.textContent = text;
    if (opt.color) el.style.setProperty('--c', opt.color);
    el.style.visibility = 'hidden';
    layer.appendChild(el);
    const L = { el, parent, pos: pos.clone(), prio: opt.prio || 0, globe: opt.globe || 0, on: true, w: 0, h: 0, dirty: true, dy: opt.dy || 0, face: !!opt.face,
      set(t) { if (el.textContent !== t) { el.textContent = t; L.dirty = true; } return L; },
      move(p) { L.pos.copy(p); return L; }, show(b) { L.on = !!b; return L; },
      remove() { el.remove(); const i = labels.indexOf(L); if (i >= 0) labels.splice(i, 1); } };
    labels.push(L); return L;
  }
  const _v = new T.Vector3(), _w = new T.Vector3(), _d = new T.Vector3(), _c = new T.Vector3();
  function shown(o) { while (o) { if (!o.visible) return false; o = o.parent; } return true; }
  /** reserved: 이름표가 침범하지 않을 네모들 [x0,y0,x1,y1] */
  function layoutLabels(camera, W, H, reserved = []) {
    const placed = [...reserved];
    const list = labels.slice().sort((a, b) => b.prio - a.prio);
    for (const L of list) {
      let vis = L.on && shown(L.parent);
      if (vis) {
        if (L.dirty || !L.w) { L.w = L.el.offsetWidth; L.h = L.el.offsetHeight; L.dirty = false; }
        L.parent.updateWorldMatrix(true, false);
        _w.copy(L.pos).applyMatrix4(L.parent.matrixWorld);
        if (L.face && (L.pos.x * camera.position.x + L.pos.z * camera.position.z) < 0) vis = false;   // 원통의 뒤쪽 면
        if (L.globe) {                                    // 공에 가리는가
          _d.copy(_w).sub(camera.position); const len = _d.length(); _d.divideScalar(len);
          _c.setFromMatrixPosition(L.parent.matrixWorld).sub(camera.position);
          const t = _c.dot(_d), d2 = _c.lengthSq() - t * t, r2 = L.globe * L.globe;
          if (d2 < r2 && t - Math.sqrt(r2 - d2) < len - 0.02) vis = false;
        }
        _v.copy(_w).project(camera); if (_v.z > 1) vis = false;
        if (vis) {
          const x = (_v.x + 1) / 2 * W, y = (1 - _v.y) / 2 * H + L.dy;
          vis = false;
          if (x > -8 && x < W + 8 && y > -8 && y < H + 8) {
            // 중요한 이름표는 자리가 겹치면 둘레로 한 걸음 비켜 본다. 나머지는 숨긴다.
            const dx = L.w / 2 + 12, dy = L.h + 3;
            let bx, by;
            for (const [ox, oy] of L.prio >= 6 ? [[0, 0], [dx, 0], [-dx, 0], [0, dy], [0, -dy], [dx, dy], [-dx, dy], [dx, -dy], [-dx, -dy]] : [[0, 0]]) {
              bx = Math.max(4, Math.min(W - L.w - 4, x - L.w / 2 + ox)); by = Math.max(2, y - L.h / 2 + oy);
              if (!placed.some((q) => bx < q[2] && bx + L.w > q[0] && by < q[3] && by + L.h > q[1])) { vis = true; break; }
            }
            if (vis) { placed.push([bx - 2, by - 1, bx + L.w + 2, by + L.h + 1]); L.el.style.transform = `translate(${bx.toFixed(1)}px,${by.toFixed(1)}px)`; }
          }
        }
      }
      const v = vis ? 'visible' : 'hidden'; if (L.el.style.visibility !== v) L.el.style.visibility = v;
    }
  }

  /** 묶음 전체의 짙기를 바꾼다(처음 정한 값에 곱한다) */
  function fade(obj, k) {
    obj.traverse((o) => {
      if (!o.material) return;
      if (o.userData.base === undefined) o.userData.base = o.material.opacity;
      o.material.transparent = true; o.material.opacity = o.userData.base * k;
    });
  }
  function clear(group) {
    for (const o of [...group.children]) { group.remove(o); o.traverse((q) => { q.geometry && q.geometry.dispose(); if (q.material) { q.material.map && q.material.map !== earthTex && q.material.map !== glowTex && q.material.map.dispose(); q.material.dispose(); } }); }
  }

  return { T, C, RAD, polar, line, setLine, arcPoints, dial, sector, glow, ball, sun, meanSun, earth, lonlat, meridianPoints, stars, label, labels, setLayer, layoutLabels, fade, clear, FONT };
})();
