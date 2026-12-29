/* content.js — 고장·예시·역대 역법 자료. 계산이나 화면 코드는 넣지 않는다.
   역법마다 basis 에 근거를 적는다. 근거를 못 달면 넣지 않는다. */
var CONTENT = (function () {
  'use strict';

  const places = [
    { id: 'seoul', name: '서울', lon: 126.978, lat: 37.566, region: 'KR' },
    { id: 'busan', name: '부산', lon: 129.075, lat: 35.180, region: 'KR' },
    { id: 'daegu', name: '대구', lon: 128.601, lat: 35.871, region: 'KR' },
    { id: 'daejeon', name: '대전', lon: 127.385, lat: 36.350, region: 'KR' },
    { id: 'gwangju', name: '광주', lon: 126.852, lat: 35.160, region: 'KR' },
    { id: 'gangneung', name: '강릉', lon: 128.876, lat: 37.752, region: 'KR' },
    { id: 'jeju', name: '제주', lon: 126.531, lat: 33.500, region: 'KR' },
    { id: 'dokdo', name: '독도', lon: 131.866, lat: 37.241, region: 'KR' },
    { id: 'shanyin', name: '산음(소흥)', lon: 120.580, lat: 30.000, region: 'CN', note: '자평진전을 쓴 심효첨의 고향' },
    { id: 'beijing', name: '북경(완평)', lon: 116.391, lat: 39.913, region: 'CN', note: '청 역서의 기준 자오선이자, 자평진전의 서문을 쓴 호공보가 그 원고를 얻은 곳' },
    { id: 'custom', name: '경도 직접 고르기', lon: 127.5, lat: 37.5, region: 'KR' },
  ];

  /* 눌러서 바로 가 보는 순간들. clock 은 그 고장의 시계(표준시가 없던 때는 해시계) 시각 */
  const moments = [
    { name: '균시차 최대', sub: '11월 3일 정오', clock: [2026, 11, 3, 12, 0], place: 'seoul' },
    { name: '균시차 최소', sub: '2월 11일 정오', clock: [2026, 2, 11, 12, 0], place: 'seoul' },
    { name: '1957년 여름', sub: '127.5° + 서머타임', clock: [1957, 7, 15, 12, 0], place: 'seoul' },
    { name: '1988년 여름', sub: '135° + 서머타임', clock: [1988, 7, 15, 12, 0], place: 'seoul' },
    { name: '1739년 산음', sub: '표준시가 없던 때', clock: [1739, 5, 1, 13, 20], place: 'shanyin' },
    { name: '子시 경계', sub: '밤 11시 40분', clock: [2026, 6, 10, 23, 40], place: 'seoul' },
  ];

  /* year 세실(歲實, 1년의 길이) · month 삭책(朔策, 한 달의 길이) */
  const calendars = [
    {
      id: 'egypt', name: '이집트 민용력', cn: '', when: '기원전 3천년기~', kind: '태양력(윤년 없음)',
      year: 365, month: null, yearText: '365', korea: '',
      gist: '한 해를 365일로 못 박았다. 단순하지만 4년에 하루씩 계절에서 밀려나 1,460여 년 만에 한 바퀴를 돈다.',
      basis: '통설',
    },
    {
      id: 'julian', name: '율리우스력', cn: '', when: '기원전 45~', kind: '태양력',
      year: 365.25, month: null, yearText: '365 + 1/4', korea: '',
      gist: '4년마다 윤일을 하루 둔다. 128년에 하루꼴로 계절보다 느려진다.',
      basis: '통설',
    },
    {
      id: 'sifen', name: '고대 사분력', cn: '四分曆', when: '전국시대~한 초', kind: '태음태양력',
      year: 365.25, month: 29 + 499 / 940, yearText: '365 + 1/4', monthText: '29 + 499/940', qi: '평기', shuo: '평삭', korea: '',
      gist: '1년의 끝수가 꼭 4분의 1이라 사분력이라 한다. 19년에 윤달 일곱(235달)을 두면 해와 달이 맞아떨어진다.',
      basis: '孫郁興(2015) 표',
    },
    {
      id: 'taichu', name: '태초력 · 삼통력', cn: '太初曆', when: '기원전 104~', kind: '태음태양력',
      year: 365 + 385 / 1539, month: 29 + 43 / 81, yearText: '365 + 385/1539', monthText: '29 + 43/81', qi: '평기', shuo: '평삭', korea: '',
      gist: '중기(中氣)가 없는 달을 윤달로 삼는 원칙과 寅월을 정월로 하는 틀이 여기서 자리 잡았다.',
      basis: '孫郁興(2015) 표',
    },
    {
      id: 'yuanjia', name: '원가력', cn: '元嘉曆', when: '445~', kind: '태음태양력',
      year: 365 + 75 / 304, month: 29 + 399 / 752, yearText: '365 + 75/304', monthText: '29 + 399/752', qi: '평기', shuo: '평삭',
      korea: '백제', gist: '남조 송의 하승천이 만들었다. 백제가 썼고, 무령왕릉 지석의 일진에도 그 자취가 남아 있다.',
      basis: '孫郁興(2015) 표 · 국민대신문 「한국의 역법 이야기」',
    },
    {
      id: 'daming', name: '대명력', cn: '大明曆', when: '510~ (462년 완성)', kind: '태음태양력',
      year: 365 + 9589 / 39491, month: 29 + 2090 / 3939, yearText: '365 + 9589/39491', monthText: '29 + 2090/3939', qi: '평기', shuo: '평삭', korea: '',
      gist: '조충지가 세차(歲差)를 처음 역법에 넣고, 19년 7윤을 버리고 391년 144윤으로 고쳤다.',
      basis: '孫郁興(2015) 표(세실)',
    },
    {
      id: 'linde', name: '인덕력', cn: '麟德曆', when: '665~', kind: '태음태양력',
      year: 365 + 328 / 1340, month: 29 + 711 / 1340, yearText: '365 + 328/1340', monthText: '29 + 711/1340', qi: '평기', shuo: '정삭',
      korea: '신라 674년~', gist: '실제 달의 삭으로 초하루를 잡는 정삭(定朔)이 자리를 굳혔다. 그래서 큰달이 잇달아 오기도 한다.',
      basis: '통설(당서 역지의 상수)',
    },
    {
      id: 'xuanming', name: '선명력', cn: '宣明曆', when: '822~', kind: '태음태양력',
      year: 365 + 2055 / 8400, month: 29 + 4457 / 8400, yearText: '365 + 2055/8400', monthText: '29 + 4457/8400', qi: '평기', shuo: '정삭',
      korea: '통일신라 말~고려', gist: '당은 70년쯤 쓰고 말았지만 고려는 수백 년을 썼다. 오래 쓰는 동안 오차가 쌓였다.',
      basis: '통설(당서 역지의 상수) · 한국민족문화대백과',
    },
    {
      id: 'shoushi', name: '수시력 · 대통력', cn: '授時曆', when: '1281~ / 명 1368~', kind: '태음태양력',
      year: 365.2425, month: 29.530593, yearText: '365.2425', monthText: '29.530593', qi: '평기', shuo: '정삭',
      korea: '고려 말~조선 전기', gist: '곽수경이 큰 규표로 동짓날 그림자를 재어 얻은 값이다. 301년 뒤 나온 그레고리력과 1년 길이가 같다.',
      basis: '孫郁興(2015) 표 · 한국민족문화대백과',
    },
    {
      id: 'chiljeong', name: '칠정산 내편', cn: '七政算', when: '1444~', kind: '태음태양력',
      year: 365.2425, month: 29.530593, yearText: '365.2425', monthText: '29.530593', qi: '평기', shuo: '정삭',
      korea: '조선 세종', gist: '수시력의 방법을 한양에서 다시 셈했다. 해 뜨고 지는 시각이 비로소 서울 것이 되었다.',
      basis: '우리역사넷 · 한국민족문화대백과',
    },
    {
      id: 'gregorian', name: '그레고리력', cn: '', when: '1582~', kind: '태양력',
      year: 365.2425, month: null, yearText: '365 + 97/400', korea: '1896년~ (지금)',
      gist: '400년에 윤일 97번. 약 3천 년에 하루 어긋난다. 조선은 1896년 1월 1일부터 썼다.',
      basis: '통설 · 한국민족문화대백과',
    },
    {
      id: 'shixian', name: '시헌력', cn: '時憲曆', when: '1645~1911', kind: '태음태양력',
      year: 365.2421875, month: 29.530593, yearText: '365.2421875', monthText: '29.530593', qi: '정기', shuo: '정삭',
      korea: '조선 1654~1895년', gist: '절기를 시간이 아니라 태양이 간 각도로 나누는 정기법으로 바꾸고, 하루를 100각에서 96각으로 고쳤다. 자평진전이 쓰인 때의 역법이다.',
      basis: '한국민족문화대백과(정기법·96각) · Y.T. Liu(진태양시) · 상수는 통설. 1742년에 365.24233442로 고쳤다',
    },
  ];

  /* 한국에서 쓴 차례 — 해가 겹치거나 불분명한 곳은 글로 밝힌다 */
  const sources = [
    ['절기·균시차·삭', 'Jean Meeus, Astronomical Algorithms 2판 (축약 VSOP87, 25·28·47·49장)'],
    ['표준시 이력', 'IANA tz database(Asia/Seoul)와 1909~2026년을 대조'],
    ['음력·윤달', 'ICU 한국 음력과 1912~2050년을 대조. 현행 규칙(동경 135° 자정)으로 셈한다'],
    ['역대 역법 상수', '孫郁興, 「中國各朝曆法及其基數變遷」, 中華科技史學會學刊 20 (2015)'],
    ['청대 시각 기준', 'Yuk Tung Liu, Rules for the Chinese Calendar — 시헌력은 북경의 진태양시로 셈했다'],
    ['조선의 역법', '한국민족문화대백과사전 「역법」·「시헌력」·「앙부일구」, 우리역사넷'],
    ['자평진전', '胡焜倬 서문(乾隆 41년, 1776) — 山陰 沈孝瞻, 乾隆 己未(1739) 진사'],
    ['해안선', 'Natural Earth 1:50m (공공 영역)'],
  ];

  return { places, moments, calendars, sources };
})();
