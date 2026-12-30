/* 계산 엔진을 바깥 기준과 대조한다.  실행: node tools/selftest.mjs
   기준: node 에 들어 있는 ICU(한국 음력 dangi·이슬람력·Asia/Seoul 표준시 이력)와 공표된 절기 시각 */
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const load = (f, name) => new Function(readFileSync(join(ROOT, 'assets', f), 'utf8') + `;return ${name};`)();
const A = load('astro.js', 'Astro');

let pass = 0, fail = 0;
const ok = (name, good, info = '') => { good ? pass++ : fail++; console.log(`${good ? '  ok  ' : '  FAIL'} ${name}${info ? '  — ' + info : ''}`); };
const eq = (name, got, want) => ok(name, String(got) === String(want), String(got) === String(want) ? '' : `${got} (기대: ${want})`);
const seoul = { lon: 126.978, lat: 37.566, region: 'KR' };
const p2 = (n) => String(n).padStart(2, '0');
const hm = (c) => `${p2(c.hour)}:${p2(c.minute)}`;

console.log('\n[1] 2026년 절기(KST, 공표값과 ±1분)');
{
  const want = { 입춘: '2-4 05:02', 우수: '2-19 00:51', 경칩: '3-5 22:58', 청명: '4-5 03:39', 곡우: '4-20 10:39',
    하지: '6-21 17:24', 입추: '8-7 20:42', 처서: '8-23 11:18', 추분: '9-23 09:05', 동지: '12-22 05:50' };
  for (const t of A.termsOfYear(2026)) if (want[t.ko]) {
    const [md, tm] = want[t.ko].split(' '), [mo, d] = md.split('-').map(Number), [h, mi] = tm.split(':').map(Number);
    const diff = (t.jd + 9 / 24 - A.toJD(2026, mo, d + (h + mi / 60) / 24)) * 1440;
    ok(t.ko, Math.abs(diff) <= 1.5, `${diff.toFixed(1)}분`);
  }
}

console.log('\n[2] 균시차');
{
  const e = (m, d) => A.equationOfTime(A.toJD(2025, m, d + 0.5));
  ok('2월 11일 무렵 최소 −14.2분', Math.abs(e(2, 11) + 14.2) < 0.15, e(2, 11).toFixed(2));
  ok('11월 3일 무렵 최대 +16.4분', Math.abs(e(11, 3) - 16.45) < 0.15, e(11, 3).toFixed(2));
  ok('두 원인으로 나누면 이심률 ±7.7분 · 기울기 ±9.9분', (() => {
    let a = 0, b = 0; for (let i = 0; i < 366; i++) { const q = A.eotParts(A.toJD(2025, 1, 1 + i)); a = Math.max(a, Math.abs(q.ecc)); b = Math.max(b, Math.abs(q.obl)); }
    return Math.abs(a - 7.66) < 0.1 && Math.abs(b - 9.87) < 0.15; })());
}

console.log('\n[3] 삭과 윤달 — ICU dangi 와 대조');
{
  ok('2000-01-06 18:14 UT 삭', Math.abs(A.newMoonJD(0) - A.toJD(2000, 1, 6 + (18 + 14 / 60) / 24)) * 1440 < 1.5);
  const f = new Intl.DateTimeFormat('en-u-ca-dangi', { timeZone: 'UTC', month: 'numeric', day: 'numeric' });
  const read = (dn) => f.format(new Date((dn - 2440588) * 864e5));
  let n = 0; const bad = [];
  for (let y = 1912; y <= 2050; y++) for (const m of A.lunarYear(y)) {
    n++; const got = read(m.startDay), want = `${m.num}${m.leap ? 'bis' : ''}/1`;
    if (got !== want) bad.push(`${y} ${want}≠${got}`);
  }
  // 2017년 2월의 삭은 23:58 KST — 자정 2분 전이다. ICU 의 근사식은 이것을 다음 날로 넘긴다.
  ok(`1912~2050년 ${n}개 달의 첫날·번호·윤달`, bad.every((b) => b.startsWith('2017 2/1')), bad.length ? `어긋남 ${bad.length}: ${bad.slice(0, 8).join(', ')}` : '모두 같다');
  const leap = (y) => { const m = A.lunarYear(y).find((q) => q.leap); return m ? m.num : 0; };
  eq('윤달: 2020·2023·2025·2028·2031·2033', [2020, 2023, 2025, 2028, 2031, 2033].map(leap), [4, 2, 6, 5, 3, 11]);
  let c = 0; for (let y = 2001; y <= 2019; y++) c += A.lunarYear(y).length;
  eq('19년은 235달(7윤)', c, 235);
}

console.log('\n[4] 표준시 이력 — ICU Asia/Seoul 과 대조');
{
  const f = new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Seoul', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
  let bad = [], n = 0;
  for (let y = 1909; y <= 2026; y++) for (let d = 0; d < 365; d += 3) {
    const jd = A.toJD(y, 1, 1 + d + 0.17), c = A.utToClock(jd, seoul), p = Object.fromEntries(f.formatToParts(new Date((jd - 2440587.5) * 864e5)).map((q) => [q.type, q.value]));
    n++; if (`${p.month}-${p.day} ${p.hour}:${p.minute}` !== `${p2(c.month)}-${p2(c.day)} ${hm(c)}`) bad.push(`${y}+${d}: ${hm(c)}≠${p.hour}:${p.minute}`);
  }
  ok(`1909~2026년 ${n}개 시점`, bad.length === 0, bad.slice(0, 6).join(', '));
  const r = A.clockToUT(1988, 7, 1, 12, 0, seoul); eq('시계→세계시→시계', hm(A.utToClock(r, seoul)), '12:00');
}

console.log('\n[5] 시각 읽기와 네 기둥');
{
  const r = A.readMoment(A.clockToUT(2026, 3, 10, 23, 30, seoul), seoul, 'ja23');
  eq('표준시 23:30 은 子시', A.BRANCHES[r.std.hourBranch].cn, '子');
  eq('같은 순간 진태양시는 22:47 亥시', hm(r.app) + A.BRANCHES[r.app.hourBranch].cn, '22:47亥');
  ok('경도 보정 −32.1분', Math.abs(r.lonMin + 32.09) < 0.05, r.lonMin.toFixed(2));
  const day = (y, m, d) => A.sexCn(A.readMoment(A.clockToUT(y, m, d, 12, 0, seoul), seoul).std.dayP);
  eq('2000-01-01 戊午일', day(2000, 1, 1), '戊午');
  const ym = (h, mi) => { const q = A.yearMonthPillars(A.clockToUT(2026, 2, 4, h, mi, seoul)); return A.sexCn(q.year) + A.sexCn(q.month); };
  eq('2026 입춘 전', ym(4, 59), '乙巳己丑'); eq('2026 입춘 뒤', ym(5, 6), '丙午庚寅');
  const w = A.readMoment(A.clockToUT(1957, 7, 1, 12, 0, seoul), seoul);
  ok('1957년 여름 정오: 자오선 142.5°, 보정 −62분', w.st.meridian === 142.5 && Math.abs(w.lonMin + 62.1) < 0.1);
  const sy = { lon: 120.58, lat: 30, region: 'CN' }, q = A.readMoment(A.clockToUT(1739, 5, 1, 12, 0, sy), sy);
  eq('표준시 이전의 입력은 해시계 시각', hm(q.app), '12:00'); ok('표준시 항목은 없다', q.std === null);
}

console.log('\n[6] 절기 사이의 길이 · 평기');
{
  const t = A.termsOfYear(2026), g = t.slice(1).map((x, i) => x.jd - t[i].jd);
  ok('정기: 14.7~15.8일', Math.min(...g) > 14.6 && Math.max(...g) < 15.8, `${Math.min(...g).toFixed(2)}~${Math.max(...g).toFixed(2)}`);
  const m = A.meanTermsOfYear(2026), diff = t.map((x, i) => x.jd - m[i].jd);
  ok('평기와의 차이는 최대 2~2.5일', Math.max(...diff.map(Math.abs)) > 1.8 && Math.max(...diff.map(Math.abs)) < 2.6, diff.map((x) => x.toFixed(1)).join(' '));
  ok('동지에서는 같다', Math.abs(diff[21]) < 1e-6);
}

console.log('\n[7] 이슬람력 설날');
{
  const f = new Intl.DateTimeFormat('en-u-ca-islamic-civil', { timeZone: 'UTC', month: 'numeric', day: 'numeric' });
  ok('1400~1460년 1월 1일', Array.from({ length: 61 }, (_, i) => 1400 + i).every((Y) => f.format(new Date((A.islamicNewYear(Y) - 2440588) * 864e5)).startsWith('1/1')));
}

{
  try {
    const C = load('content.js', 'CONTENT');
    console.log('\n[8] 역법 상수');
    const near = (id, y, m) => { const c = C.calendars.find((q) => q.id === id); ok(`${c.name} ${c.year.toFixed(5)} / ${c.month ? c.month.toFixed(6) : '—'}`, Math.abs(c.year - y) < 1e-4 && (!m || Math.abs(c.month - m) < 2e-6)); };
    // 孫郁興(2015) 「中國各朝曆法及其基數變遷」 의 표에서 읽은 값
    near('sifen', 365.25, 29.530851); near('taichu', 365.2501624, 29.5308642); near('yuanjia', 365.2467, 29.530585);
    near('daming', 365.24281); near('shoushi', 365.2425, 29.530593);
  } catch (e) { if (e.code !== 'ENOENT') throw e; }
}
console.log('\n[9] 자전축 — 현대 식, 그리고 원나라의 실측과 대조');
{
  const { xiu, stars } = load('content.js', 'CONTENT'), AX = A.axisAt;
  const iau = (y) => { const T = (y - 2000) / 100; return (5028.796195 * T + 1.1054348 * T * T) / 3600; };
  ok('세차: IAU 2006 식과 1000~3000년 0.001° 안', [1000, 1500, 2500, 3000].every((y) => Math.abs(AX(y).prec - iau(y)) < 1e-3));
  ok('황도 경사각: 기존 식과 1000~3000년 0.001° 안', [1000, 1500, 2026, 2500, 3000].every((y) => Math.abs(AX(y).eps - A.obliquity(A.toJD(y, 1, 1))) < 1e-3));
  // 元史 권52 〈周天列宿度〉 至元所測 — 1280년의 28수 폭(옛 도수). 觜 5분, 參 11도 10분
  const W = [12.1, 9.2, 16.3, 5.6, 6.5, 19.1, 10.4, 25.2, 7.2, 11.35, 8.95, 15.4, 17.1, 8.6, 16.6, 11.8, 15.6, 11.3, 17.4, .05, 11.1, 33.3, 2.2, 13.3, 6.3, 17.25, 18.75, 17.3];
  const ra = xiu.map((x) => A.raOf(x.slice(2), AX(1280))), d = W.map((w, i) => (((ra[(i + 1) % 28] - ra[i] + 540) % 360) - 180) * 365.2575 / 360 - w);
  ok('1280년 28수의 폭: 원사의 실측과 모두 0.2도 안', d.every((v) => Math.abs(v) < .2), `가장 큰 차 ${Math.max(...d.map(Math.abs)).toFixed(2)}도`);
  const s = A.solsticeMansion(AX(1280), xiu); ok('수시력의 동지점 箕 10도', s.cn === '箕' && Math.abs(s.du - 10) < .5, s.cn + s.du.toFixed(2));
  const n = A.solsticeMansion(AX(-450), xiu); ok('기원전 5세기 동지점은 牛의 첫머리', n.cn === '牛' && n.du < 1, n.cn + n.du.toFixed(2));
  const near = (id, a, b) => { let r = 99, y = a; for (let q = a; q <= b; q += 5) { const e = A.poleDistance(stars[id], AX(q)); if (e < r) { r = e; y = q; } } return [y, r]; };
  const p = near('polaris', 1900, 2300), t = near('thuban', -3500, -2000);
  ok('북극성은 2100년 무렵 0.46°까지', Math.abs(p[0] - 2101) < 15 && Math.abs(p[1] - .46) < .02, `${p[0]}년 ${p[1].toFixed(2)}°`);
  ok('투반은 기원전 2800년 무렵 0.2° 안', Math.abs(t[0] + 2790) < 60 && t[1] < .2, `${t[0]}년 ${t[1].toFixed(2)}°`);
  // 장동을 뺀 절기 시각의 차 = Δψ / 태양의 하루 걸음
  let mx = 0; for (let j = 2451545; j < 2451545 + 6800; j += 5) mx = Math.max(mx, Math.abs(A.nutation(j).psi)); ok('장동은 절기를 최대 7분 남짓 옮긴다', mx / 3548.2 * 1440 > 6.9 && mx / 3548.2 * 1440 < 7.8, (mx / 3548.2 * 1440).toFixed(1) + '분');
}
console.log('\n[10] 궤도 위의 달력 — 본문에 적은 수치');
{
  const L = A.sunApparentLongitude, d = (a, b) => ((a - b + 540) % 360 + 360) % 360 - 180, ys = Array.from({ length: 401 }, (_, i) => 1700 + i);
  const seol = ys.map((y) => L(A.lunarYear(y)[0].start)), out = seol.filter((l) => l < 300 || l > 330);
  ok('설은 대한~우수, 넘어도 1.1° 안', out.length < 20 && out.every((l) => l > 330 && l < 331.1), `401년에 ${out.length}번 넘음`);
  const st = seol.slice(1).map((l, i) => d(l, seol[i])), back = st.filter((x) => x < 0), fwd = st.filter((x) => x > 0);
  ok('설은 11°쯤 물러나고 윤달 뒤 19°쯤 돌아온다', back.every((x) => x > -11.8 && x < -10.4) && fwd.every((x) => x > 18.4 && x < 19.4));
  ok('입춘 새해는 제자리', ys.every((y) => Math.abs(d(L(A.termsOfYear(y)[0].jd), 315)) < .01));
  let h = 0, tr = 0, me = 0; for (let k = -1200; k < 1230; k++) { const t = A.newMoonJD(k), m = A.meanNewMoonJD(k), e = (j) => Math.abs(d(A.moonPosition(j).lon, L(j))); h = Math.max(h, Math.abs(t - m) * 24); tr = Math.max(tr, e(t)); me = Math.max(me, e(m)); }
  ok('진짜 삭에는 달과 해가 나란하다', tr < .1, tr.toFixed(3) + '°');
  ok('평삭은 14시간 남짓, 7° 남짓까지 어긋난다', h > 13.5 && h < 14.6 && me > 7 && me < 7.6, `${h.toFixed(1)}시간 ${me.toFixed(1)}°`);
  const g = (n) => A.dayNumber(2001 + n, 1, 1) - A.dayNumber(2001, 1, 1) - n * 365.24219, all = Array.from({ length: 401 }, (_, n) => g(n));
  ok('그레고리력은 400년 동안 −1.4~+0.8일, 끝에는 0.12일', Math.min(...all) > -1.4 && Math.max(...all) < .8 && Math.abs(g(400) - .124) < 1e-3);
  const km = .24219 * 2 * Math.PI * 149597870.7 / 365.25636; ok('0.24일은 약 62만 km, 지구 지름의 49배', Math.abs(km - 623252) < 500 && Math.round(km / 12742) === 49);
}
console.log(`\n통과 ${pass} · 실패 ${fail}`);
process.exit(fail ? 1 : 0);
