/* sw.js 의 VERSION 을 파일 내용의 지문으로 찍는다. 파일을 고친 뒤 커밋 전에 돌린다.
   실행: node tools/stamp.mjs          찍기
         node tools/stamp.mjs --check  어긋나면 실패(배포 전 검사용) */
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..'), SW = join(ROOT, 'sw.js');
const sw = readFileSync(SW, 'utf8'), list = [...sw.match(/const SHELL = \[([\s\S]*?)\];/)[1].matchAll(/'\.\/([^']+)'/g)].map((m) => m[1]);
const h = createHash('sha256');
for (const f of list) {
  if (!existsSync(join(ROOT, f))) { console.error('SHELL 에 적힌 파일이 없다:', f); process.exit(1); }
  const b = readFileSync(join(ROOT, f)); h.update(f).update(/\.png$/.test(f) ? b : b.toString('utf8').replace(/\r\n/g, '\n'));   // 줄바꿈 설정이 달라도 같은 지문
}
const html = readFileSync(join(ROOT, 'index.html'), 'utf8');
for (const [, f] of html.matchAll(/(?:src|href)="\.\/([^"]+)"/g)) if (!list.includes(f)) { console.error('index.html 이 쓰는데 SHELL 에 없다:', f); process.exit(1); }
const v = `astronomy-lab-${h.digest('hex').slice(0, 12)}`, cur = sw.match(/const VERSION = '([^']+)'/)[1];
if (process.argv.includes('--check')) { console.log(cur === v ? `맞다: ${v}` : `어긋남: sw.js ${cur} / 내용 ${v} — node tools/stamp.mjs 를 돌려라`); process.exit(cur === v ? 0 : 1); }
writeFileSync(SW, sw.replace(cur, v)); console.log('판:', v);
