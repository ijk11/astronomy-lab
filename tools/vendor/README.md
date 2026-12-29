# 사본을 다시 만들 때만 쓰는 곳

앱을 고치거나 배포할 때는 필요 없다. `assets/three.bundle.js` 와 `assets/coast.js` 는 만들어 둔 사본이 저장소에 들어 있다.

three.js 를 올리거나 새 클래스를 쓰려면 이 폴더를 **저장소 밖**에 복사해 놓고 돌린다.

```
npm init -y && npm i three@0.188.0 esbuild@0.28.2 world-atlas topojson-client
node build-three.mjs  <저장소>/assets/three.bundle.js
node build-coast.mjs  <저장소>/assets/coast.js
```

- `three.bundle.js` — three.js r188 (MIT). 쓰는 것만 추려 전역 `THREE` 로 묶었다. ES 모듈은 `file://` 에서 막히므로 쓰지 않는다.
- `coast.js` — Natural Earth 1:50m 육지(공공 영역). 동아시아만 촘촘히 남기고 나머지는 성기게 했다.
