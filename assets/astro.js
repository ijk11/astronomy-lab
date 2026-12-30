/* ══════════════════════════════════════════════════════════════════════════
   astro.js — 계산 엔진. 화면(DOM)·3D 와 무관하며 node 에서도 그대로 돈다.

   1. 천문    태양 황경(축약 VSOP87) · ΔT · 율리우스일 · 24절기 · 균시차   ← saju-board 와 같은 식
   2. 달      삭(朔)의 순간 · 달의 황경 (Meeus 47·49장)
   3. 간지    십간·십이지·60갑자
   4. 표준시  대한민국 표준시·서머타임 이력, 시계 ↔ 세계시
   5. 읽기    한 순간을 네 가지 시각 기준으로 읽기, 네 기둥
   6. 역법    평기·정기 절기, 태음태양력의 달과 윤달, 이슬람력 등의 설날
   7. 자전축  장기 세차, 황도 경사각, 28수에서 본 동지점, 장동
   ══════════════════════════════════════════════════════════════════════ */
var Astro = (function () {
'use strict';

/* ══════════════════════════ 1. 천문 ══════════════════════════ */
const DEG = Math.PI / 180;

/* 축약 VSOP87 지구 계수: [진폭 A(1e-8 rad), 위상 B(rad), 각속도 C(rad/천년)] */
const VSOP_L = [
  /* L0 */[
    [175347046, 0, 0], [3341656, 4.6692568, 6283.07585], [34894, 4.6261, 12566.1517],
    [3497, 2.7441, 5753.3849], [3418, 2.8289, 3.5231], [3136, 3.6277, 77713.7715],
    [2676, 4.4181, 7860.4194], [2343, 6.1352, 3930.2097], [1324, 0.7425, 11506.7698],
    [1273, 2.0371, 529.691], [1199, 1.1096, 1577.3435], [990, 5.233, 5884.927],
    [902, 2.045, 26.298], [857, 3.508, 398.149], [780, 1.179, 5223.694],
    [753, 2.533, 5507.553], [505, 4.583, 18849.228], [492, 4.205, 775.523],
    [357, 2.92, 0.067], [317, 5.849, 11790.629], [284, 1.899, 796.298],
    [271, 0.315, 10977.079], [243, 0.345, 5486.778], [206, 4.806, 2544.314],
    [205, 1.869, 5573.143], [202, 2.458, 6069.777], [156, 0.833, 213.299],
    [132, 3.411, 2942.463], [126, 1.083, 20.775], [115, 0.645, 0.98],
    [103, 0.636, 4694.003], [102, 0.976, 15720.839], [102, 4.267, 7.114],
    [99, 6.21, 2146.17], [98, 0.68, 155.42], [86, 5.98, 161000.69],
    [85, 1.3, 6275.96], [85, 3.67, 71430.7], [80, 1.81, 17260.15],
    [79, 3.04, 12036.46], [75, 1.76, 5088.63], [74, 3.5, 3154.69],
    [74, 4.68, 801.82], [70, 0.83, 9437.76], [62, 3.98, 8827.39],
    [61, 1.82, 7084.9], [57, 2.78, 6286.6], [56, 4.39, 14143.5],
    [56, 3.47, 6279.55], [52, 0.19, 12139.55], [52, 1.33, 1748.02],
    [51, 0.28, 5856.48], [49, 0.49, 1194.45], [41, 5.37, 8429.24],
    [41, 2.4, 19651.05], [39, 6.17, 10447.39], [37, 6.04, 10213.29],
    [37, 2.57, 1059.38], [36, 1.71, 2352.87], [36, 1.78, 6812.77],
    [33, 0.59, 17789.85], [30, 0.44, 83996.85], [30, 2.74, 1349.87],
    [25, 3.16, 4690.48],
  ],
  /* L1 */[
    [628331966747, 0, 0], [206059, 2.678235, 6283.07585], [4303, 2.6351, 12566.1517],
    [425, 1.59, 3.523], [119, 5.796, 26.298], [109, 2.966, 1577.344],
    [93, 2.59, 18849.23], [72, 1.14, 529.69], [68, 1.87, 398.15],
    [67, 4.41, 5507.55], [59, 2.89, 5223.69], [56, 2.17, 155.42],
    [45, 0.4, 796.3], [36, 0.47, 775.52], [29, 2.65, 7.11],
    [21, 5.34, 0.98], [19, 1.85, 5486.78], [19, 4.97, 213.3],
    [17, 2.99, 6275.96], [16, 0.03, 2544.31], [16, 1.43, 2146.17],
    [15, 1.21, 10977.08], [12, 2.83, 1748.02], [12, 3.26, 5088.63],
    [12, 5.27, 1194.45], [12, 2.08, 4694], [11, 0.77, 553.57],
    [10, 1.3, 6286.6], [10, 4.24, 1349.87], [9, 2.7, 242.73],
    [9, 5.64, 951.72], [8, 5.3, 2352.87], [6, 2.65, 9437.76],
    [6, 4.67, 4690.48],
  ],
  /* L2 */[
    [52919, 0, 0], [8720, 1.0721, 6283.0758], [309, 0.867, 12566.152],
    [27, 0.05, 3.52], [16, 5.19, 26.3], [16, 3.68, 155.42],
    [10, 0.76, 18849.23], [9, 2.06, 77713.77], [7, 0.83, 775.52],
    [5, 4.66, 1577.34], [4, 1.03, 7.11], [4, 3.44, 5573.14],
    [3, 5.14, 796.3], [3, 6.05, 5507.55], [3, 1.19, 242.73],
    [3, 6.12, 529.69], [3, 0.31, 398.15], [3, 2.28, 553.57],
    [2, 4.38, 5223.69], [2, 3.75, 0.98],
  ],
  /* L3 */[
    [289, 5.844, 6283.076], [35, 0, 0], [17, 5.49, 12566.15],
    [3, 5.2, 155.42], [1, 4.72, 3.52], [1, 5.3, 18849.23], [1, 5.97, 242.73],
  ],
  /* L4 */[[114, 3.142, 0], [8, 4.13, 6283.08], [1, 3.84, 12566.15]],
  /* L5 */[[1, 3.14, 0]],
];

const VSOP_R = [
  /* R0 */[
    [100013989, 0, 0], [1670700, 3.0984635, 6283.07585], [13956, 3.05525, 12566.1517],
    [3084, 5.1985, 77713.7715], [1628, 1.1739, 5753.3849], [1576, 2.8469, 7860.4194],
    [925, 5.453, 11506.77], [542, 4.564, 3930.21], [472, 3.661, 5884.927],
    [346, 0.964, 5507.553], [329, 5.9, 5223.694], [307, 0.299, 5573.143],
    [243, 4.273, 11790.629], [212, 5.847, 1577.344], [186, 5.022, 10977.079],
    [175, 3.012, 18849.228], [110, 5.055, 5486.778], [98, 0.89, 6069.78],
    [86, 5.69, 15720.84], [86, 1.27, 161000.69], [65, 0.27, 17260.15],
    [63, 0.92, 529.69], [57, 2.01, 83996.85], [56, 5.24, 71430.7],
    [49, 3.25, 2544.31], [47, 2.58, 775.52], [45, 5.54, 9437.76],
    [43, 6.01, 6275.96], [39, 5.36, 4694], [38, 2.39, 8827.39],
    [37, 0.83, 19651.05], [37, 4.9, 12139.55], [36, 1.67, 12036.46],
    [35, 1.84, 2942.46], [33, 0.24, 7084.9], [32, 0.18, 5088.63],
    [32, 1.78, 398.15], [28, 1.21, 6286.6], [28, 1.9, 6279.55], [26, 4.59, 10447.39],
  ],
  /* R1 */[
    [103019, 1.10749, 6283.07585], [1721, 1.0644, 12566.1517], [702, 3.142, 0],
    [32, 1.02, 18849.23], [31, 2.84, 5507.55], [25, 1.32, 5223.69],
    [18, 1.42, 1577.34], [10, 5.91, 10977.08], [9, 1.42, 6275.96], [9, 0.27, 5486.78],
  ],
  /* R2 */[
    [4359, 5.7846, 6283.0758], [124, 5.579, 12566.152], [12, 3.14, 0],
    [9, 3.63, 77713.77], [6, 1.87, 5573.14], [3, 5.47, 18849.23],
  ],
  /* R3 */[[145, 4.273, 6283.076], [7, 3.92, 12566.15]],
  /* R4 */[[4, 2.56, 6283.08]],
];

function vsopSum(series, tau) {
  let total = 0;
  for (let i = series.length - 1; i >= 0; i--) {
    let s = 0;
    for (const [a, b, c] of series[i]) s += a * Math.cos(b + c * tau);
    total = total * tau + s;
  }
  return total * 1e-8;
}

/** 역법상 날짜(TT) → 태양의 겉보기 황경(도, 0~360) */
function sunApparentLongitude(jde) {
  const tau = (jde - 2451545.0) / 365250;       // 율리우스 천년
  const T = tau * 10;                            // 율리우스 세기
  const L = vsopSum(VSOP_L, tau);                // 지구 태양중심 황경(rad)
  const R = vsopSum(VSOP_R, tau);                // 동경(AU)

  let theta = (L / DEG) + 180;                   // 태양 지구중심 황경(도)
  theta -= 0.09033 / 3600;                       // VSOP87 → FK5 보정

  // 장동 Δψ (Meeus 22. 간이식, 오차 0.5″ 이내)
  const omega = (125.04452 - 1934.136261 * T) * DEG;
  const Ls = (280.4665 + 36000.7698 * T) * DEG;
  const Lm = (218.3165 + 481267.8813 * T) * DEG;
  const dPsi = (-17.20 * Math.sin(omega) - 1.32 * Math.sin(2 * Ls)
    - 0.23 * Math.sin(2 * Lm) + 0.21 * Math.sin(2 * omega)) / 3600;

  // 광행차
  const aberration = -20.4898 / 3600 / R;

  return mod360(theta + dPsi + aberration);
}

function mod360(x) { return ((x % 360) + 360) % 360; }

/* ── ΔT = TT − UT (Espenak & Meeus 다항식) ───────────────────────────── */
function deltaT(year, month) {
  const y = year + (month - 0.5) / 12;
  let u, t;
  if (y < -500) { u = (y - 1820) / 100; return -20 + 32 * u * u; }
  if (y < 500) { u = y / 100; return 10583.6 - 1014.41 * u + 33.78311 * u ** 2 - 5.952053 * u ** 3 - 0.1798452 * u ** 4 + 0.022174192 * u ** 5 + 0.0090316521 * u ** 6; }
  if (y < 1600) { u = (y - 1000) / 100; return 1574.2 - 556.01 * u + 71.23472 * u ** 2 + 0.319781 * u ** 3 - 0.8503463 * u ** 4 - 0.005050998 * u ** 5 + 0.0083572073 * u ** 6; }
  if (y < 1700) { t = y - 1600; return 120 - 0.9808 * t - 0.01532 * t ** 2 + t ** 3 / 7129; }
  if (y < 1800) { t = y - 1700; return 8.83 + 0.1603 * t - 0.0059285 * t ** 2 + 0.00013336 * t ** 3 - t ** 4 / 1174000; }
  if (y < 1860) { t = y - 1800; return 13.72 - 0.332447 * t + 0.0068612 * t ** 2 + 0.0041116 * t ** 3 - 0.00037436 * t ** 4 + 0.0000121272 * t ** 5 - 0.0000001699 * t ** 6 + 0.000000000875 * t ** 7; }
  if (y < 1900) { t = y - 1860; return 7.62 + 0.5737 * t - 0.251754 * t ** 2 + 0.01680668 * t ** 3 - 0.0004473624 * t ** 4 + t ** 5 / 233174; }
  if (y < 1920) { t = y - 1900; return -2.79 + 1.494119 * t - 0.0598939 * t ** 2 + 0.0061966 * t ** 3 - 0.000197 * t ** 4; }
  if (y < 1941) { t = y - 1920; return 21.20 + 0.84493 * t - 0.076100 * t ** 2 + 0.0020936 * t ** 3; }
  if (y < 1961) { t = y - 1950; return 29.07 + 0.407 * t - t ** 2 / 233 + t ** 3 / 2547; }
  if (y < 1986) { t = y - 1975; return 45.45 + 1.067 * t - t ** 2 / 260 - t ** 3 / 718; }
  if (y < 2005) { t = y - 2000; return 63.86 + 0.3345 * t - 0.060374 * t ** 2 + 0.0017275 * t ** 3 + 0.000651814 * t ** 4 + 0.00002373599 * t ** 5; }
  if (y < 2050) { t = y - 2000; return 62.92 + 0.32217 * t + 0.005589 * t ** 2; }
  if (y < 2150) { return -20 + 32 * ((y - 1820) / 100) ** 2 - 0.5628 * (2150 - y); }
  u = (y - 1820) / 100; return -20 + 32 * u * u;
}

/* ── 율리우스일 ↔ 달력 ────────────────────────────────────────────────── */
/** 그레고리력 날짜(소수 일 포함) → 율리우스일. 1582-10-15 이전은 율리우스력. */
function toJD(y, m, d) {
  let Y = y, M = m;
  if (M <= 2) { Y -= 1; M += 12; }
  const gregorian = (y > 1582) || (y === 1582 && (m > 10 || (m === 10 && d >= 15)));
  const A = Math.floor(Y / 100);
  const B = gregorian ? 2 - A + Math.floor(A / 4) : 0;
  return Math.floor(365.25 * (Y + 4716)) + Math.floor(30.6001 * (M + 1)) + d + B - 1524.5;
}

function fromJD(jd) {
  const z = Math.floor(jd + 0.5);
  const f = jd + 0.5 - z;
  let a = z;
  if (z >= 2299161) {
    const alpha = Math.floor((z - 1867216.25) / 36524.25);
    a = z + 1 + alpha - Math.floor(alpha / 4);
  }
  const b = a + 1524, c = Math.floor((b - 122.1) / 365.25);
  const dd = Math.floor(365.25 * c), e = Math.floor((b - dd) / 30.6001);
  const day = b - dd - Math.floor(30.6001 * e) + f;
  const month = e < 14 ? e - 1 : e - 13;
  const year = month > 2 ? c - 4716 : c - 4715;
  const dayInt = Math.floor(day);
  let frac = day - dayInt;
  let hour = Math.floor(frac * 24);
  let minute = Math.floor((frac * 24 - hour) * 60);
  let second = Math.round((((frac * 24 - hour) * 60) - minute) * 60);
  if (second >= 60) { second -= 60; minute += 1; }
  if (minute >= 60) { minute -= 60; hour += 1; }
  return { year, month, day: dayInt, hour, minute, second };
}

/** 민간 날짜(0시 기준)의 정수 일련번호 — 일진 계산용 */
function dayNumber(y, m, d) { return Math.floor(toJD(y, m, d) + 0.5); }

/* ── 절기 순간 구하기 ─────────────────────────────────────────────────── */
/** 목표 황경(도)에 태양이 도달하는 순간의 율리우스일(UT 기준) */
function solarTermJD(targetLon, guessJD) {
  let jde = guessJD;
  for (let i = 0; i < 40; i++) {
    let diff = sunApparentLongitude(jde) - targetLon;
    if (diff > 180) diff -= 360;
    if (diff < -180) diff += 360;
    const step = -diff / 0.9856473;           // 하루에 약 0.9856° 전진
    jde += step;
    if (Math.abs(step) < 1e-7) break;
  }
  const c = fromJD(jde);
  return jde - deltaT(c.year, c.month) / 86400;   // TT → UT
}

/* 24절기: 입춘(315°)부터 15°씩. 짝수 번째가 절(節), 홀수 번째가 중기(中氣). */
const TERMS = [
  ['입춘', '立春', 315], ['우수', '雨水', 330], ['경칩', '驚蟄', 345], ['춘분', '春分', 0],
  ['청명', '淸明', 15], ['곡우', '穀雨', 30], ['입하', '立夏', 45], ['소만', '小滿', 60],
  ['망종', '芒種', 75], ['하지', '夏至', 90], ['소서', '小暑', 105], ['대서', '大暑', 120],
  ['입추', '立秋', 135], ['처서', '處暑', 150], ['백로', '白露', 165], ['추분', '秋分', 180],
  ['한로', '寒露', 195], ['상강', '霜降', 210], ['입동', '立冬', 225], ['소설', '小雪', 240],
  ['대설', '大雪', 255], ['동지', '冬至', 270], ['소한', '小寒', 285], ['대한', '大寒', 300],
];
/** 월지를 가르는 12절(節)만: 입춘·경칩·청명·입하·망종·소서·입추·백로·한로·입동·대설·소한 */
const MAJOR_TERMS = TERMS.filter((_, i) => i % 2 === 0);

const termCache = new Map();
/** 해당 연도의 24절기 순간(UT 율리우스일) 배열 — 입춘부터 대한까지 */
function termsOfYear(year) {
  if (termCache.has(year)) return termCache.get(year);
  const out = TERMS.map(([ko, hanja, lon], i) => {
    // 입춘 ~ 대한이 한 해를 이루므로, 황경 315·330·345 는 해당 연도 2월 전후,
    // 0° 이후는 같은 해 3월 이후에 온다.
    const approxMonth = i < 3 ? 2 + i * 0.5 : (lon / 30) + 3.3;
    const guess = toJD(year, 1, 1) + approxMonth * 30.44;
    return { ko, hanja, lon, jd: solarTermJD(lon, guess), major: i % 2 === 0 };
  });
  termCache.set(year, out);
  return out;
}

/* ── 균시차(均時差) = 진태양시 − 평균태양시 ──────────────────────────── */
/** 반환 단위: 분 */
function equationOfTime(jde) {
  const tau = (jde - 2451545.0) / 365250;
  const T = tau * 10;
  const L0 = mod360(280.4664567 + 360007.6982779 * tau + 0.03032028 * tau ** 2
    + tau ** 3 / 49931 - tau ** 4 / 15300 - tau ** 5 / 2000000);

  const omega = (125.04452 - 1934.136261 * T) * DEG;
  const Ls = (280.4665 + 36000.7698 * T) * DEG;
  const Lm = (218.3165 + 481267.8813 * T) * DEG;
  const dPsi = (-17.20 * Math.sin(omega) - 1.32 * Math.sin(2 * Ls)
    - 0.23 * Math.sin(2 * Lm) + 0.21 * Math.sin(2 * omega)) / 3600;
  const dEps = (9.20 * Math.cos(omega) + 0.57 * Math.cos(2 * Ls)
    + 0.10 * Math.cos(2 * Lm) - 0.09 * Math.cos(2 * omega)) / 3600;
  const eps0 = 23 + 26 / 60 + 21.448 / 3600 - (46.8150 * T + 0.00059 * T ** 2
    - 0.001813 * T ** 3) / 3600;
  const eps = (eps0 + dEps) * DEG;

  const lambda = sunApparentLongitude(jde) * DEG;
  const alpha = mod360(Math.atan2(Math.cos(eps) * Math.sin(lambda), Math.cos(lambda)) / DEG);

  let E = L0 - 0.0057183 - alpha + dPsi * Math.cos(eps);
  while (E > 180) E -= 360;
  while (E < -180) E += 360;
  return E * 4;   // 도 → 분
}

/** 황도 경사각(도) */
function obliquity(jd) {
  const T = (jd - 2451545) / 36525;
  return 23.4392911 - (46.8150 * T + 0.00059 * T * T - 0.001813 * T ** 3) / 3600;
}
/** 태양의 황경·적경·적위(도) */
function sunPosition(jd) {
  const lon = sunApparentLongitude(jd), e = obliquity(jd) * DEG, l = lon * DEG;
  return {
    lon, eps: e / DEG,
    ra: mod360(Math.atan2(Math.cos(e) * Math.sin(l), Math.cos(l)) / DEG),
    dec: Math.asin(Math.sin(e) * Math.sin(l)) / DEG,
  };
}
/** 지구 궤도 이심률과 〈지구에서 본〉 태양 근지점의 황경(도, 그 날의 분점) */
function orbit(jd) {
  const T = (jd - 2451545) / 36525;
  return {
    e: 0.016708634 - 0.000042037 * T - 0.0000001267 * T * T,
    peri: mod360(282.93735 + 1.71946 * T + 0.00046 * T * T),
    L0: mod360(280.46646 + 36000.76983 * T + 0.0003032 * T * T),
  };
}
/** 평균근점이각 M(rad) → 진근점이각 ν(rad) */
function trueAnomaly(M, e) {
  let E = M;
  for (let i = 0; i < 12; i++) E -= (E - e * Math.sin(E) - M) / (1 - e * Math.cos(E));
  return 2 * Math.atan2(Math.sqrt(1 + e) * Math.sin(E / 2), Math.sqrt(1 - e) * Math.cos(E / 2));
}
/** 균시차를 두 원인으로 나눈다(분). 합은 total 과 정확히 같다. */
function eotParts(jd) {
  const o = orbit(jd), M = (o.L0 - o.peri) * DEG;
  let c = (trueAnomaly(M, o.e) - M) / DEG;                 // 중심차(도)
  c = ((c + 540) % 360) - 180;
  const total = equationOfTime(jd), ecc = -c * 4;
  return { total, ecc, obl: total - ecc };
}

/* ══════════════════════════ 2. 달 ══════════════════════════ */
const S = (deg) => Math.sin(deg * DEG);

/** 달의 겉보기 황경·황위(도). 주요항만 — 오차 0.1° 안팎이라 그림에만 쓴다. */
function moonPosition(jd) {
  const T = (jd - 2451545) / 36525;
  const L = 218.3164477 + 481267.88123421 * T, D = 297.8501921 + 445267.1114034 * T;
  const M = 357.5291092 + 35999.0502909 * T, m = 134.9633964 + 477198.8675055 * T;
  const F = 93.2720950 + 483202.0175233 * T;
  const lon = L + 6.288774 * S(m) + 1.274027 * S(2 * D - m) + 0.658314 * S(2 * D) + 0.213618 * S(2 * m)
    - 0.185116 * S(M) - 0.114332 * S(2 * F) + 0.058793 * S(2 * D - 2 * m) + 0.057066 * S(2 * D - M - m)
    + 0.053322 * S(2 * D + m) + 0.045758 * S(2 * D - M) - 0.040923 * S(M - m) - 0.034720 * S(D)
    - 0.030383 * S(M + m) + 0.015327 * S(2 * D - 2 * F);
  const lat = 5.128122 * S(F) + 0.280602 * S(m + F) + 0.277693 * S(m - F) + 0.173237 * S(2 * D - F);
  return { lon: mod360(lon), lat };
}

/** k 번째 삭(k=0 은 2000-01-06)의 순간, 세계시 율리우스일 */
const nmCache = new Map();
function newMoonJD(k) {
  if (nmCache.has(k)) return nmCache.get(k);
  const T = k / 1236.85, T2 = T * T, T3 = T2 * T, T4 = T3 * T;
  let j = 2451550.09766 + 29.530588861 * k + 0.00015437 * T2 - 0.00000015 * T3 + 0.00000000073 * T4;
  const E = 1 - 0.002516 * T - 0.0000074 * T2;
  const M = 2.5534 + 29.1053567 * k - 0.0000014 * T2 - 0.00000011 * T3;
  const m = 201.5643 + 385.81693528 * k + 0.0107582 * T2 + 0.00001238 * T3 - 0.000000058 * T4;
  const F = 160.7108 + 390.67050284 * k - 0.0016118 * T2 - 0.00000227 * T3 + 0.000000011 * T4;
  const O = 124.7746 - 1.56375588 * k + 0.0020672 * T2 + 0.00000215 * T3;
  j += -0.4072 * S(m) + 0.17241 * E * S(M) + 0.01608 * S(2 * m) + 0.01039 * S(2 * F)
    + 0.00739 * E * S(m - M) - 0.00514 * E * S(m + M) + 0.00208 * E * E * S(2 * M)
    - 0.00111 * S(m - 2 * F) - 0.00057 * S(m + 2 * F) + 0.00056 * E * S(2 * m + M)
    - 0.00042 * S(3 * m) + 0.00042 * E * S(M + 2 * F) + 0.00038 * E * S(M - 2 * F)
    - 0.00024 * E * S(2 * m - M) - 0.00017 * S(O) - 0.00007 * S(m + 2 * M)
    + 0.00004 * S(2 * m - 2 * F) + 0.00004 * S(3 * M) + 0.00003 * S(m + M - 2 * F)
    + 0.00003 * S(2 * m + 2 * F) - 0.00003 * S(m + M + 2 * F) + 0.00003 * S(m - M + 2 * F)
    - 0.00002 * S(m - M - 2 * F) - 0.00002 * S(3 * m + M) + 0.00002 * S(4 * m);
  for (const [a, b, c] of [
    [299.77, 0.107408, 325], [251.88, 0.016321, 165], [251.83, 26.651886, 164], [349.42, 36.412478, 126],
    [84.66, 18.206239, 110], [141.74, 53.303771, 62], [207.14, 2.453732, 60], [154.84, 7.30686, 56],
    [34.52, 27.261239, 47], [207.19, 0.121824, 42], [291.34, 1.844379, 40], [161.72, 24.198154, 37],
    [239.56, 25.513099, 35], [331.55, 3.592518, 23]]) j += c * 1e-6 * S(a + b * k);
  const c = fromJD(j), out = j - deltaT(c.year, c.month) / 86400;
  nmCache.set(k, out);
  return out;
}
/** k 번째 평균 삭(평삭) — 해와 달이 고르게 걷는다고 본 순간, 세계시 율리우스일 */
function meanNewMoonJD(k) {
  const T = k / 1236.85, j = 2451550.09766 + 29.530588861 * k + 0.00015437 * T * T - 0.00000015 * T ** 3, c = fromJD(j);
  return j - deltaT(c.year, c.month) / 86400;
}
/** 이 순간이거나 그보다 앞선 마지막 삭의 번호 */
function lastNewMoonK(jd) {
  let k = Math.floor((jd - 2451550.1) / 29.530588861) + 1;
  while (newMoonJD(k) > jd) k--;
  return k;
}

/* ══════════════════════════ 3. 간지 ══════════════════════════ */
const STEMS = [
  ['갑','甲','목'],['을','乙','목'],['병','丙','화'],['정','丁','화'],['무','戊','토'],
  ['기','己','토'],['경','庚','금'],['신','辛','금'],['임','壬','수'],['계','癸','수'],
].map(([ko, cn, el]) => ({ ko, cn, el }));
const BRANCHES = [
  ['자','子','수'],['축','丑','토'],['인','寅','목'],['묘','卯','목'],['진','辰','토'],['사','巳','화'],
  ['오','午','화'],['미','未','토'],['신','申','금'],['유','酉','금'],['술','戌','토'],['해','亥','수'],
].map(([ko, cn, el]) => ({ ko, cn, el }));
const sexName = (i) => STEMS[i % 10].ko + BRANCHES[i % 12].ko;
const sexCn = (i) => STEMS[i % 10].cn + BRANCHES[i % 12].cn;
/** 천간·지지 번호 → 60갑자 번호 */
function sexIndex(stem, branch) {
  for (let i = 0; i < 60; i++) if (i % 10 === stem && i % 12 === branch) return i;
  return -1;
}

/* ══════════════════════════ 4. 표준시 ══════════════════════════ */
/** 대한민국 표준시 이력 — [시작(현지 시계 기준), 끝, UTC 오프셋(시), 설명] */
const KR_TZ_HISTORY = [
  [[1908, 4, 1, 0], [1912, 1, 1, 0], 8.5, '대한제국 칙령 — 동경 127.5°'],
  [[1912, 1, 1, 0], [1954, 3, 21, 0], 9.0, '조선총독부 고시 — 동경 135°'],
  [[1954, 3, 21, 0], [1961, 8, 10, 0], 8.5, '동경 127.5° 환원'],
  [[1961, 8, 10, 0], [9999, 1, 1, 0], 9.0, '동경 135° (현행)'],
];

/** 대한민국 일광절약시간(서머타임) 구간 — [시작, 끝] 현지 시계 기준 */
const KR_DST = [
  [[1948, 6, 1, 0], [1948, 9, 13, 0]], [[1949, 4, 3, 0], [1949, 9, 11, 0]],
  [[1950, 4, 1, 0], [1950, 9, 10, 0]], [[1951, 5, 6, 0], [1951, 9, 9, 0]],
  [[1955, 5, 5, 0], [1955, 9, 9, 0]], [[1956, 5, 20, 0], [1956, 9, 30, 0]],
  [[1957, 5, 5, 0], [1957, 9, 22, 0]], [[1958, 5, 4, 0], [1958, 9, 21, 0]],
  [[1959, 5, 3, 0], [1959, 9, 20, 0]], [[1960, 5, 1, 0], [1960, 9, 18, 0]],
  [[1987, 5, 10, 2], [1987, 10, 11, 3]], [[1988, 5, 8, 2], [1988, 10, 9, 3]],
];

const stampOf = (y, m, d, h, mi = 0) => ((((y * 100 + m) * 100 + d) * 100 + h) * 100 + mi);
const inRange = (s, a, b) => s >= stampOf(...a) && s < stampOf(...b);

/**
 * 어떤 현지 시계 시각에 어떤 표준시가 쓰였는가.
 * region 'KR' 은 이력을 모두 따르고, 'CN' 은 1949년부터의 동경 120° 만 다룬다
 * (1912~49년의 지역별 시간대와 중국 서머타임은 넣지 않았다).
 * pre=true 이면 표준시라는 것이 아직 없던 때다.
 */
function standardTimeFor(y, m, d, h, mi, region) {
  const s = stampOf(y, m, d, h, mi);
  if (region === 'CN') {
    if (y < 1949) return { pre: true, offset: null, meridian: null, dst: false, label: '표준시 이전' };
    return { pre: false, offset: 8, base: 8, meridian: 120, dst: false, label: '중국 표준시 — 동경 120°' };
  }
  if (s < stampOf(1908, 4, 1, 0)) {
    return { pre: true, offset: null, meridian: null, dst: false, label: '표준시 이전' };
  }
  const era = KR_TZ_HISTORY.find(([a, b]) => inRange(s, a, b));
  const dst = KR_DST.some(([a, b]) => inRange(s, a, b));
  const offset = era[2] + (dst ? 1 : 0);
  return { pre: false, offset, base: era[2], meridian: offset * 15, dst, label: era[3] };
}

/** 지방 진태양시(JD 꼴) → 세계시 */
function apparentToUT(jdLocal, lon) {
  let ut = jdLocal - lon / 360;
  for (let i = 0; i < 3; i++) ut = jdLocal - lon / 360 - equationOfTime(ut) / 1440;
  return ut;
}
/** 시계(표준시가 없던 때는 해시계)가 가리킨 시각 → 세계시 율리우스일 */
function clockToUT(y, m, d, h, mi, place) {
  const st = standardTimeFor(y, m, d, h, mi, place.region), local = toJD(y, m, d + (h + mi / 60) / 24);
  return st.pre ? apparentToUT(local, place.lon) : local - st.offset / 24;
}
/** 세계시 → 그 고장의 시계가 가리키던 시각 */
function utToClock(jd, place) {
  const tries = place.region === 'CN' ? [8] : [9, 10, 8.5, 9.5];
  for (const off of tries) {
    const c = fromJD(jd + off / 24 + 1e-9);
    const st = standardTimeFor(c.year, c.month, c.day, c.hour, c.minute, place.region);
    if (!st.pre && st.offset === off) return { jd: jd + off / 24, ...c, st };
  }
  const local = jd + place.lon / 360 + equationOfTime(jd) / 1440, c = fromJD(local + 1e-9);
  return { jd: local, ...c, st: standardTimeFor(1700, 1, 1, 0, 0, place.region) };
}

/* ══════════════════════════ 5. 읽기 ══════════════════════════ */
const hourOf = (jdLocal) => { const f = (jdLocal + 0.5) % 1; return (f < 0 ? f + 1 : f) * 24; };
const branchOfHour = (h) => Math.floor(((h + 1) % 24) / 2);

/** 년주·월주 — 태양 황경으로만 정해지므로 시각 기준과 무관하다 */
function yearMonthPillars(jd) {
  let y = fromJD(jd).year;
  // 해가 바뀐 직후의 세계시 날짜 차이까지 안전하게 가른다
  while (jd >= termsOfYear(y + 1)[0].jd) y++;
  while (jd < termsOfYear(y)[0].jd) y--;
  const year = ((y - 1984) % 60 + 60) % 60;
  const span = termsOfYear(y).filter((t) => t.major);
  let mi = 0;
  span.forEach((t, i) => { if (jd >= t.jd) mi = i; });
  return { solarYear: y, year, month: sexIndex(((year % 10 % 5) * 2 + 2 + mi) % 10, (2 + mi) % 12), enter: span[mi] };
}
/** 일주·시주 — 어느 시계를, 어느 하루 경계로 읽느냐에 달렸다 */
function dayHourPillars(jdLocal, boundary) {
  const h = hourOf(jdLocal), hb = branchOfHour(h);
  const shift = boundary === 'ja23' && h >= 23 ? 1 : 0;
  const day = ((Math.floor(jdLocal + 0.5) + shift + 49) % 60 + 60) % 60;
  // 시간(時干)은 일간에서 난다. 자정 경계의 야자시(23~24시)는 새 날의 子시를 앞당겨 쓰는 셈이라
  // 유파에 따라 다음 날 일간으로 시간을 세우기도 한다. 여기서는 그날 일간을 쓴다(saju-board 와 같다).
  const hour = sexIndex(((day % 10 % 5) * 2 + hb) % 10, hb);
  return { dayP: day, hourP: hour, hourBranch: hb, nightJa: h >= 23 };
}

/**
 * 한 순간(세계시)을 그 고장에서 네 가지로 읽는다.
 *   std   표준시 — 표준자오선 위의 평균태양이 정한 시각
 *   lmt   지방 평균태양시 — 내 자오선 위의 평균태양
 *   app   지방 진태양시 — 내 자오선 위의 진짜 해 (해시계)
 */
function readMoment(jd, place, boundary = 'ja23') {
  const clock = utToClock(jd, place), eot = equationOfTime(jd);
  const lmt = jd + place.lon / 360, app = lmt + eot / 1440;
  const pack = (local, b) => ({ jd: local, ...fromJD(local + 1e-9), h: hourOf(local), ...dayHourPillars(local, b) });
  return {
    jd, place, eot, st: clock.st,
    lonMin: clock.st.pre ? null : (place.lon - clock.st.meridian) * 4,
    clock: pack(clock.jd, boundary),
    std: clock.st.pre ? null : pack(clock.jd, boundary),
    lmt: pack(lmt, boundary), app: pack(app, boundary),
    qing: pack(app, 'midnight'),
    ym: yearMonthPillars(jd),
  };
}

/* ══════════════════════════ 6. 역법 ══════════════════════════ */
/** 동지(y년 12월)의 순간 */
const solsticeOf = (y) => termsOfYear(y)[21].jd;

/** 평기: 동지에서 다음 동지까지를 시간으로 24등분. y년 입춘~대한 */
function meanTermsOfYear(y) {
  const out = [];
  const a = solsticeOf(y - 1), b = solsticeOf(y), c = solsticeOf(y + 1);
  TERMS.forEach(([ko, hanja, lon], i) => {
    const n = i + 3;                                        // 동지에서 몇 번째
    out.push({ ko, hanja, lon, major: i % 2 === 0, jd: n <= 24 ? a + (b - a) * n / 24 : b + (c - b) * (n - 24) / 24 });
  });
  return out;
}

/**
 * 태음태양력의 달. 동지가 든 달을 11월로 잡고, 동지달에서 동지달까지 열세 달이면
 * 중기가 없는 첫 달을 윤달로 둔다(무중치윤). 날짜는 offset 시간대의 자정으로 끊는다.
 * mode: 'ding' 정기법(현행) / 'ping' 평기법(1645·1654년 이전 방식)
 */
const suiCache = new Map();
function lunarSui(y, mode = 'ding', offset = 9) {
  const key = y + mode + offset;
  if (suiCache.has(key)) return suiCache.get(key);
  const dn = (jd) => Math.floor(jd + offset / 24 + 0.5);
  const s0 = solsticeOf(y - 1), s1 = solsticeOf(y);
  let k0 = lastNewMoonK(s0 + 1.5); while (dn(newMoonJD(k0)) > dn(s0)) k0--;
  let k1 = lastNewMoonK(s1 + 1.5); while (dn(newMoonJD(k1)) > dn(s1)) k1--;
  const n = k1 - k0;
  const src = mode === 'ping'
    ? Array.from({ length: 13 }, (_, i) => ({ jd: s0 + (s1 - s0) * i / 12, lon: mod360(270 + 30 * i) }))
    : [...termsOfYear(y - 1).slice(21), ...termsOfYear(y).slice(0, 22)]
      .filter((t) => t.lon % 30 === 0).map((t) => ({ jd: t.jd, lon: t.lon }));
  const months = [];
  let num = 11, year = y - 1, leapDone = false;
  for (let i = 0; i < n; i++) {
    const a = newMoonJD(k0 + i), b = newMoonJD(k0 + i + 1), sd = dn(a), ed = dn(b);
    const zhong = src.filter((z) => dn(z.jd) >= sd && dn(z.jd) < ed);
    let leap = false;
    if (n === 13 && !leapDone && i > 0 && zhong.length === 0) { leap = true; leapDone = true; }
    else if (i > 0) { num++; if (num > 12) { num = 1; year++; } }
    months.push({ start: a, end: b, startDay: sd, days: ed - sd, num, leap, year, zhong });
  }
  suiCache.set(key, months);
  return months;
}
/** 음력 y년의 정월~섣달 */
function lunarYear(y, mode = 'ding', offset = 9) {
  return [...lunarSui(y, mode, offset), ...lunarSui(y + 1, mode, offset)].filter((m) => m.year === y);
}
/** 어떤 순간의 음력 날짜 */
function lunarDate(jd, offset = 9) {
  const day = Math.floor(jd + offset / 24 + 0.5), y = fromJD(jd).year;
  for (const yy of [y, y - 1, y + 1]) {
    const m = lunarYear(yy, 'ding', offset).find((q) => day >= q.startDay && day < q.startDay + q.days);
    if (m) return { year: yy, month: m.num, leap: m.leap, day: day - m.startDay + 1, days: m.days, m };
  }
  return null;
}
/** 이슬람력(표 방식, 민용 기원) Y년 1월 1일의 일련번호 */
const islamicNewYear = (Y) => (Y - 1) * 354 + Math.floor((3 + 11 * Y) / 30) + 1948440;

/* ══════════════════════════ 7. 자전축 ══════════════════════════ */
/* 장기 세차 — Vondrák, Capitaine & Wallace (2011), A&A 534 A22. 서기 2000년 앞뒤 20만 년까지 쓴다.
   [주기(세기), cos 계수 둘, sin 계수 둘]. 단위는 각초. 계수는 ERFA ltpecl·ltpequ 에서 옮겼다. */
const LTP_ECL = { pol: [[5851.607687, -0.1189, -0.00028913, 0.000000101], [-1600.8863, 1.1689818, -0.0000002, -0.000000437]], per: [
  [708.15, -5486.751211, -684.66156, 667.66673, -5523.863691], [2309, -17.127623, 2446.28388, -2354.886252, -549.74745],
  [1620, -617.517403, 399.671049, -428.152441, -310.998056], [492.2, 413.44294, -356.652376, 376.202861, 421.535876],
  [1183, 78.614193, -186.387003, 184.778874, -36.776172], [622, -180.732815, -316.800070, 335.321713, -145.278396],
  [882, -87.676083, 198.296701, -185.138669, -34.74445], [547, 46.140315, 101.135679, -120.97283, 22.885731]] };
const LTP_EQU = { pol: [[5453.282155, 0.4252841, -0.00037173, -0.000000152], [-73750.93035, -0.7675452, -0.00018725, 0.000000231]], per: [
  [256.75, -819.940624, 75004.344875, 81491.287984, 1558.515853], [708.15, -8444.676815, 624.033993, 787.163481, 7774.939698],
  [274.2, 2600.009459, 1251.136893, 1251.296102, -2219.534038], [241.45, 2755.17563, -1102.212834, -1257.950837, -2523.969396],
  [2309, -167.659835, -2660.66498, -2966.79973, 247.850422], [492.2, 871.855056, 699.291817, 639.744522, -846.485643],
  [396.1, 44.769698, 153.16722, 131.600209, -1393.124055], [288.9, -512.313065, -950.865637, -445.040117, 368.526116],
  [231.1, -819.415595, 499.754645, 584.522874, 749.045012], [1610, -538.071099, -145.18821, -89.756563, 444.704518],
  [620, -189.793622, 558.116553, 524.42963, 235.934465], [157.87, -402.922932, -23.923029, -13.549067, 374.049623],
  [220.3, 179.516345, -165.405086, -210.157124, -171.33018], [1200, -9.814756, 9.344131, -44.919798, -22.899655]] };
const AS = DEG / 3600, EPS0 = 84381.406 * AS;
function ltpSum(q, year) {
  const t = (year - 2000) / 100; let a = 0, b = 0;
  for (const [P, c1, c2, s1, s2] of q.per) { const w = 2 * Math.PI * t / P, c = Math.cos(w), s = Math.sin(w); a += c * c1 + s * s1; b += c * c2 + s * s2; }
  for (let i = 3, x = 0, y = 0; i >= 0; i--) { x = x * t + q.pol[0][i]; y = y * t + q.pol[1][i]; if (!i) { a += x; b += y; } }
  return [a * AS, b * AS];
}
const dot3 = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross3 = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const unit3 = (a) => { const n = Math.hypot(...a); return a.map((v) => v / n); };
/** 그해의 천구 북극과 황도의 극 — J2000 적도 좌표의 단위 벡터 */
function celestialPole(year) { const [x, y] = ltpSum(LTP_EQU, year); return [x, y, Math.sqrt(1 - x * x - y * y)]; }
function eclipticPole(year) { const [p, q] = ltpSum(LTP_ECL, year), w = Math.sqrt(1 - p * p - q * q), s = Math.sin(EPS0), c = Math.cos(EPS0); return [p, -q * c - w * s, -q * s + w * c]; }

/**
 * 그해 자전축의 자리.
 *   X·Y·Z   별에 붙은 황도 좌표계의 세 축(J2000 적도 좌표). Z 는 그해 황도의 극이고,
 *           X 는 2000년의 춘분점을 황도가 기운 만큼만 최소한으로 옮긴 것이다. 그래서 별은 거의 멈춰 있다.
 *   eps     황도 경사각(도)
 *   prec    춘분점이 2000년 자리에서 서쪽으로 물러난 각(도, 앞선 해는 음수)
 */
function axisAt(year) {
  const P = celestialPole(year), E = eclipticPole(year), E0 = [0, -Math.sin(EPS0), Math.cos(EPS0)];
  const v = cross3(E0, E), c = dot3(E0, E), X0 = [1, 0, 0], vx = cross3(v, X0), k = dot3(v, X0) / (1 + c);
  const X = unit3(X0.map((q, i) => q * c + vx[i] + v[i] * k)), Y = cross3(E, X), G = unit3(cross3(P, E));
  const eq = Math.atan2(dot3(G, Y), dot3(G, X)) / DEG, guess = (year - 2000) * 50.29 / 3600;
  return { year, P, E, G, X, Y, eps: Math.acos(dot3(P, E)) / DEG, prec: -eq + 360 * Math.round((guess + eq) / 360) };
}
/** 고유운동까지 넣은 별의 방향. star = [적경, 적위, μα*, μδ](도, 0.001″/년, 1991.25년 기준) */
function starVector(star, year) {
  const a = star[0] * DEG, d = star[1] * DEG, t = (year - 1991.25) * AS / 1000, u = star[2] * t, w = star[3] * t;
  return unit3([Math.cos(d) * Math.cos(a) - Math.sin(a) * u - Math.sin(d) * Math.cos(a) * w, Math.cos(d) * Math.sin(a) + Math.cos(a) * u - Math.sin(d) * Math.sin(a) * w, Math.sin(d) + Math.cos(d) * w]);
}
/** 별에 붙은 황도 좌표(도). ax = axisAt(year) */
function eclipticOf(v, ax) { return { lon: mod360(Math.atan2(dot3(v, ax.Y), dot3(v, ax.X)) / DEG), lat: Math.asin(dot3(v, ax.E)) / DEG }; }
/** 별과 북극 사이의 각(도) */
const poleDistance = (star, ax) => Math.acos(Math.min(1, dot3(starVector(star, ax.year), ax.P))) / DEG;
/** 그해 분점으로 잰 적경(도) */
function raOf(star, ax) { const v = starVector(star, ax.year); return mod360(Math.atan2(dot3(v, cross3(ax.P, ax.G)), dot3(v, ax.G)) / DEG); }
/** 동지점(적경 270°)이 28수의 어디에 있나. du 는 거성에서 잰 옛 도수(한 바퀴 365.2575도, 수시력) */
function solsticeMansion(ax, xiu) {
  let hit = null;
  xiu.forEach((x, i) => { const d = mod360(270 - raOf(x.slice(2), ax)); if (!hit || d < hit.deg) hit = { i, cn: x[0], ko: x[1], deg: d }; });
  hit.du = hit.deg * 365.2575 / 360; return hit;
}
/** 장동(각초) — Meeus 22장의 간이식. omega 는 달 궤도 승교점의 황경(도) */
function nutation(jd) {
  const T = (jd - 2451545) / 36525, O = 125.04452 - 1934.136261 * T, Ls = 280.4665 + 36000.7698 * T, Lm = 218.3165 + 481267.8813 * T, K = (d) => Math.cos(d * DEG);
  return { omega: mod360(O), psi: -17.20 * S(O) - 1.32 * S(2 * Ls) - 0.23 * S(2 * Lm) + 0.21 * S(2 * O), eps: 9.20 * K(O) + 0.57 * K(2 * Ls) + 0.10 * K(2 * Lm) - 0.09 * K(2 * O) };
}

const place = (lon, lat, region = 'KR') => ({ lon, lat, region });

return {
  DEG, mod360, TERMS, STEMS, BRANCHES, KR_TZ_HISTORY, KR_DST,
  sunApparentLongitude, sunPosition, obliquity, orbit, trueAnomaly, deltaT, toJD, fromJD, dayNumber,
  termsOfYear, meanTermsOfYear, solsticeOf, equationOfTime, eotParts,
  moonPosition, newMoonJD, meanNewMoonJD, lastNewMoonK,
  sexName, sexCn, sexIndex, hourOf, branchOfHour,
  standardTimeFor, clockToUT, utToClock, apparentToUT, readMoment, yearMonthPillars, dayHourPillars,
  lunarSui, lunarYear, lunarDate, islamicNewYear, place,
  celestialPole, eclipticPole, axisAt, starVector, eclipticOf, poleDistance, raOf, solsticeMansion, nutation,
};
})();
if (typeof module !== 'undefined' && module.exports) module.exports = Astro;
