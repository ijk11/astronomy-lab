"""실제 크롬으로 앱을 눌러 본다. 준비: pip install playwright (브라우저는 깔려 있는 크롬을 쓴다)

    python tools/verify.py            검사
    python tools/verify.py --shots 폴더   장면마다 휴대폰 크기 화면도 찍는다

모든 장면의 모든 대목을 넘기고, 재생 속도를 재고, 인터넷을 끊은 채 다시 열어 본다.
"""
import functools, http.server, os, sys, threading
from playwright.sync_api import sync_playwright

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.stdout.reconfigure(encoding="utf-8")
shots = sys.argv[sys.argv.index("--shots") + 1] if "--shots" in sys.argv else None


class Quiet(http.server.SimpleHTTPRequestHandler):
    extensions_map = {**http.server.SimpleHTTPRequestHandler.extensions_map, ".js": "text/javascript", ".webmanifest": "application/manifest+json"}

    def log_message(self, *a):
        pass


srv = http.server.ThreadingHTTPServer(("127.0.0.1", 0), functools.partial(Quiet, directory=ROOT))
threading.Thread(target=srv.serve_forever, daemon=True).start()
url = f"http://127.0.0.1:{srv.server_port}/"
fails = 0


def ok(name, good, info=""):
    global fails
    fails += not good
    print(("  ok   " if good else "  FAIL ") + name + (f"  — {info}" if info != "" else ""))


with sync_playwright() as p:
    br = p.chromium.launch(channel="chrome", headless=True, args=["--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"])
    ctx = br.new_context(viewport={"width": 390, "height": 844}, device_scale_factor=2, has_touch=True, is_mobile=True, locale="ko-KR", timezone_id="Asia/Seoul")
    page = ctx.new_page()
    page.set_default_timeout(5000)
    errs = []
    page.on("pageerror", lambda e: errs.append(str(e)))
    page.on("console", lambda m: errs.append(m.text) if m.type == "error" else None)
    page.goto(url)
    page.wait_for_function("window.App && App.R")
    print("그림:", page.evaluate("(()=>{const g=document.querySelector('canvas').getContext('webgl2'),e=g.getExtension('WEBGL_debug_renderer_info');return e?g.getParameter(e.UNMASKED_RENDERER_WEBGL):'?'})()"))

    scenes = page.evaluate("Scenes.map(s=>[s.id,s.tab,s.steps.length])")
    for sid, tab, n in scenes:
        page.click(f"#tabs [data-v={sid}]")
        bad = []
        for i in range(n):
            page.evaluate(f"App.goStep({i},true)")
            page.wait_for_timeout(120)
            r = page.evaluate("""()=>({title:document.querySelector('.step h2')?.textContent, hud:document.querySelector('#hud .big')?.textContent,
              labels:[...document.querySelectorAll('.lb')].filter(e=>e.style.visibility==='visible').length,
              nan:/NaN|undefined|null|Infinity/.test(document.getElementById('app').innerText),
              wide:document.documentElement.scrollWidth>innerWidth||document.getElementById('body').scrollWidth>document.getElementById('body').clientWidth+1})""")
            if not r["title"] or not r["hud"] or r["labels"] < 2 or r["nan"] or r["wide"]:
                bad.append((i + 1, r))
            if shots:
                os.makedirs(shots, exist_ok=True)
                page.screenshot(path=os.path.join(shots, f"{sid}-{i + 1}.png"))
        ok(f"{tab}: 대목 {n}개", not bad, bad or "")

    print("\n재생")
    for sid, kind in [("clock", "day"), ("dial", "year"), ("eot", "year"), ("orbit", "year"), ("moon", "month")]:
        page.evaluate(f"App.goScene('{sid}',true);App.goStep(0,true)")
        r = page.evaluate("""async(k)=>{const j=App.R.jd;let n=0,on=true;const f=()=>{n++;on&&requestAnimationFrame(f)};requestAnimationFrame(f);App.play(k);
          await new Promise(r=>setTimeout(r,1000));on=false;const d=App.R.jd-j;App.play(null);return{fps:n,d}}""", kind)
        ok(f"{sid} {kind}", r["d"] > 0, f"{r['fps']:.0f}fps, {r['d']:.2f}일 흐름")

    for step, kind, key in [(0, "eon", "year"), (5, "tilt", "year"), (6, "nut", "ny"), (7, "wob", "wy")]:
        page.evaluate(f"App.goScene('axis',true);App.goStep({step},true)")
        r = page.evaluate("""async([k,p])=>{const j=App.R.jd;let n=0,on=true;const f=()=>{n++;on&&requestAnimationFrame(f)};requestAnimationFrame(f);App.play(k);
          await new Promise(r=>setTimeout(r,1000));on=false;const y=App.state.p[p];App.play(null);return{fps:n,y,same:App.R.jd===j}}""", [kind, key])
        ok(f"axis {kind}", r["y"] is not None and r["same"], f"{r['fps']:.0f}fps, {r['y']:.1f}, 기준 순간 그대로 {r['same']}")

    for step, kind, key in [(0, "month", "t"), (3, "year", "t"), (5, "eon", "n"), (8, "lift", "lift"), (9, "eon", "years")]:
        page.evaluate(f"App.goScene('history',true);App.goStep({step},true)")
        r = page.evaluate("""async([k,p])=>{const j=App.R.jd,a=App.state.p[p];let n=0,on=true;const f=()=>{n++;on&&requestAnimationFrame(f)};requestAnimationFrame(f);App.play(k);
          await new Promise(r=>setTimeout(r,1500));on=false;const y=App.state.p[p];App.play(null);return{fps:n/1.5,a,y,same:App.R.jd===j}}""", [kind, key])
        ok(f"history {kind} {key}", r["y"] != r["a"] and r["same"], f"{r['fps']:.0f}fps, {r['a']} → {r['y']:.2f}, 기준 순간 그대로 {r['same']}")

    print("\n조작")
    page.evaluate("App.goScene('clock',true);App.goStep(0,true)")
    page.click("#moment")
    page.fill("#fd", "1988-07-15"); page.fill("#ft", "23:10"); page.select_option("#fp", "busan"); page.click("dialog [value=ok]")
    page.wait_for_timeout(150)                              # close 이벤트는 한 박자 늦게 온다
    r = page.evaluate("({m:document.getElementById('moment').innerText,mer:App.R.st.meridian,dst:App.R.st.dst})")
    ok("기준 순간 입력", "1988. 7. 15. 23:10" in r["m"] and "부산" in r["m"] and r["mer"] == 150 and r["dst"], r["m"].replace("\n", " "))
    page.evaluate("App.goStep(6,true)"); page.click("[data-act=back]")
    ok("옮긴 순간에서 되돌아오기", "1988. 7. 15." in page.inner_text("#moment"))
    page.evaluate("(()=>{const e=document.querySelector('#ctl input[data-i=\"2\"]');e.value=120;e.dispatchEvent(new Event('input',{bubbles:true}))})()")
    r = page.evaluate("({lon:App.R.place.lon,c:App.R.clock.hour*60+App.R.clock.minute})")
    ok("경도를 바꿔도 시계 시각은 그대로", r["lon"] == 120 and r["c"] == 23 * 60 + 10, r)

    page.set_viewport_size({"width": 812, "height": 375})
    r = page.evaluate("""()=>{const bad=[],b=document.getElementById('body');for(const s of Scenes){App.goScene(s.id,true);for(let i=0;i<s.steps.length;i++){App.goStep(i,true);
      if(b.scrollWidth>b.clientWidth+1)bad.push(s.id+(i+1))}}return bad}""")
    ok("가로 화면에서 글이 넘치지 않음", not r, r or "")
    page.set_viewport_size({"width": 390, "height": 844})

    print("\n오프라인")
    page.evaluate("navigator.serviceWorker.ready.then(()=>1)")
    page.wait_for_timeout(500)
    keys = page.evaluate("caches.keys().then(async k=>[k,(await (await caches.open(k[0])).keys()).length])")
    ok("껍데기 캐시", keys[1] >= 16, keys)
    srv.shutdown(); srv.server_close(); ctx.set_offline(True)
    try:
        page.reload(); page.wait_for_function("window.App && App.R", timeout=8000)
        ok("서버를 끄고 다시 열기", page.locator("#tabs button").count() == 7)
    except Exception as e:
        ok("서버를 끄고 다시 열기", False, str(e)[:200])
    ok("콘솔 오류 없음", not errs, errs[:5] or "")
    br.close()
print(f"\n실패 {fails}")
sys.exit(1 if fails else 0)
