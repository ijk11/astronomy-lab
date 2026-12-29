import { readFileSync, writeFileSync } from 'node:fs';
import { feature } from 'topojson-client';
const rd=(f)=>{const t=JSON.parse(readFileSync('node_modules/world-atlas/'+f));return feature(t,t.objects.land);};
const polys=(fc)=>fc.features.flatMap(f=>f.geometry.type==='Polygon'?[f.geometry.coordinates]:f.geometry.coordinates);
const inB=([x,y])=>x>112&&x<147&&y>20&&y<47;
// 50m 자료: 동아시아는 그대로, 나머지는 Douglas–Peucker 로 성기게
function dp(pts,eps){ if(pts.length<3)return pts; const keep=new Uint8Array(pts.length); keep[0]=keep[pts.length-1]=1;
  const st=[[0,pts.length-1]]; while(st.length){const[a,b]=st.pop();let m=0,mi=-1;const[ax,ay]=pts[a],[bx,by]=pts[b];const dx=bx-ax,dy=by-ay,L=Math.hypot(dx,dy);
    for(let i=a+1;i<b;i++){const[x,y]=pts[i];const d=L<1e-9?Math.hypot(x-ax,y-ay):Math.abs(dy*(x-ax)-dx*(y-ay))/L; const e=inB(pts[i])?eps.near:eps.far; const r=d/e; if(r>m){m=r;mi=i;}}
    if(m>1){keep[mi]=1;st.push([a,mi],[mi,b]);}} return pts.filter((_,i)=>keep[i]);}
const out=[];
for(const p of polys(rd('land-50m.json'))) for(const [k,ring] of p.entries()){
  const xs=ring.map(q=>q[0]),ys=ring.map(q=>q[1]); const size=Math.max(Math.max(...xs)-Math.min(...xs),Math.max(...ys)-Math.min(...ys));
  const near=ring.some(inB); if(size<(near?0.12:1.6))continue;
  const s=dp(ring,{near:.02,far:.22}); if(s.length<4)continue;
  // 델타 부호화 (0.01도)
  let px=0,py=0; const d=[]; for(const[x,y]of s){const X=Math.round(x*100),Y=Math.round(y*100);d.push(X-px,Y-py);px=X;py=Y;} out.push(d);
}
const n=out.reduce((a,r)=>a+r.length/2,0);
writeFileSync(process.argv[2],`/* 해안선 — Natural Earth 1:50m (공공 영역). 고리마다 [Δ경도, Δ위도, …] × 0.01°. 동아시아만 촘촘히 남겼다. */\nvar COAST = ${JSON.stringify(out)};\n`);
console.log(out.length,'rings',n,'pts');
