"""2.6-dev.3 long-run stability: full79 diagnostic island, default 30 minutes.

Reproducible command (CI does not run this; runner time limits):
  SW_LONG_RUN=1 python tests/longrun_browser.py
  SW_LONG_MINUTES=30 SW_LONG_QUALITY=high|low|fallback
Samples every minute: RAF fps, frame-time P50/P95, JS heap (when exposed),
drawCalls/triangles/renderPixels, page errors, saveCalls (diagnostic must
stay 0). Exercises pan/zoom, season switch, visibility pause/resume.
Writes test-results/longrun-results.json and 0/15/30min screenshots.
"""
import os, json, threading, functools, statistics, time
from pathlib import Path
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from playwright.sync_api import sync_playwright
import sys; sys.path.insert(0, str(Path(__file__).parent))
from ui_helpers import zoom_click

root = Path(__file__).resolve().parents[1]
out = root / 'test-results'; out.mkdir(exist_ok=True)
minutes = float(os.getenv('SW_LONG_MINUTES', '30'))
quality = os.getenv('SW_LONG_QUALITY', 'high')

class Quiet(SimpleHTTPRequestHandler):
    def log_message(self, *a): pass

server = ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Quiet, directory=root / 'dist'))
threading.Thread(target=server.serve_forever, daemon=True).start()
url = f'http://127.0.0.1:{server.server_port}/?bench&full&expanded' + ('&fallback' if quality == 'fallback' else '')
samples, errors = [], []
try:
    with sync_playwright() as pw:
        opts = dict(args=['--no-sandbox', '--enable-unsafe-swiftshader', '--use-angle=swiftshader'])
        if os.environ.get('CHROMIUM_PATH'): opts['executable_path'] = os.environ['CHROMIUM_PATH']
        b = pw.chromium.launch(**opts)
        p = b.new_page(viewport={'width': 390, 'height': 844}, has_touch=True, is_mobile=True, device_scale_factor=2)
        p.on('pageerror', lambda e: errors.append(str(e)))
        p.add_init_script("""localStorage.setItem('sproutweave.2.profile.v1','real-save-sentinel');
          window.saveCalls=[];window.contextLost=0;
          const get=Storage.prototype.getItem,set=Storage.prototype.setItem;window.__origGet=get;
          Storage.prototype.getItem=function(k){saveCalls.push(['get',k]);return get.call(this,k)};
          Storage.prototype.setItem=function(k,v){saveCalls.push(['set',k]);return set.call(this,k,v)};
          addEventListener('webglcontextlost',()=>contextLost++,true)""")
        p.goto(url); p.wait_for_function('window.sproutDebug'); p.wait_for_timeout(2000)
        if quality == 'low': p.locator('#quality').click()
        p.screenshot(path=out / 'longrun-0min.png')
        start = time.monotonic()
        for minute in range(int(minutes) + 1):
            frames = p.evaluate("""() => new Promise(res => {const ts=[];let last=performance.now();
              const tick=t=>{ts.push(t-last);last=t;if(ts.length<120)requestAnimationFrame(tick);else res(ts)};
              requestAnimationFrame(tick)})""")
            snap = p.evaluate('sproutDebug.snapshot()')
            heap = p.evaluate('performance.memory ? performance.memory.usedJSHeapSize : null')
            row = dict(minute=minute, fps=snap['fps'],
                       frame_p50_ms=round(statistics.median(frames[1:]), 2),
                       frame_p95_ms=round(sorted(frames[1:])[int(len(frames[1:]) * .95)], 2),
                       heap_bytes=heap, drawCalls=snap['drawCalls'], triangles=snap['triangles'],
                       renderPixels=snap['renderPixels'], objects=len(snap['objects']),
                       saveCalls=p.evaluate('saveCalls.length'), contextLost=p.evaluate('contextLost'), mode=snap['mode'], errors=list(errors))
            samples.append(row); print(row, flush=True)
            assert snap['capacity'] == 79 and len(snap['objects']) == 79
            assert row['saveCalls'] == 0 and row['contextLost'] == 0 and not errors, row
            assert snap['mode'] == ('2.5D' if quality == 'fallback' else 'WebGL'), snap['mode']
            if minute in (15, 30): p.screenshot(path=out / f'longrun-{minute}min.png')
            if minute >= minutes: break
            # interaction cycle: pan/zoom, season, pause/resume
            p.mouse.move(195, 420); p.mouse.down(); p.mouse.move(255, 460, steps=8); p.mouse.up()
            zoom_click(p, '#zoomIn'); zoom_click(p, '#home')
            if minute % 5 == 0:
                p.locator('#homeManage').click()
                p.locator('#season').select_option(['spring', 'summer', 'autumn', 'winter'][minute % 4])
                p.locator('#homeToolsClose').click()
                p.evaluate("""window.__swTestHidden=true;
                  Object.defineProperty(document,'hidden',{configurable:true,get:()=>window.__swTestHidden});
                  document.dispatchEvent(new Event('visibilitychange'))""")
                clock1 = p.evaluate('sproutDebug.snapshot().art.clock')
                p.wait_for_timeout(1000)
                clock2 = p.evaluate('sproutDebug.snapshot().art.clock')
                assert clock1 == clock2, (clock1, clock2)
                p.evaluate("""window.__swTestHidden=false;
                  document.dispatchEvent(new Event('visibilitychange'))""")
                p.wait_for_function(f'sproutDebug.snapshot().art.clock > {clock2}', timeout=5000)
            wait = start + (minute + 1) * 60 - time.monotonic()
            if wait > 0: p.wait_for_timeout(int(wait * 1000))
        assert p.evaluate('saveCalls.length') == 0
        assert p.evaluate("window.__origGet ? __origGet.call(localStorage,'sproutweave.2.profile.v1') : null") == 'real-save-sentinel'
        p.evaluate('delete document.hidden')
        b.close()
finally:
    server.shutdown()
    (out / 'longrun-results.json').write_text(json.dumps(
        dict(minutes=minutes, quality=quality, samples=samples, errors=errors), indent=2))
print('PASS longrun', minutes, 'min', quality, 'samples', len(samples))
