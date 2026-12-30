"""Capture unbranded actual gameplay thumbnails from the original 59-cell test scene.
Requires a production Pages build and Python Playwright Chromium. Dimensions are candidate
ratios only; the private Playables Portal determines final accepted asset sizes.
"""
import os,json,threading,functools
from http.server import ThreadingHTTPServer,SimpleHTTPRequestHandler
from pathlib import Path
from playwright.sync_api import sync_playwright
ROOT=Path(__file__).resolve().parents[1]
OUT=ROOT/'release'/'metadata';OUT.mkdir(parents=True,exist_ok=True)
class Quiet(SimpleHTTPRequestHandler):
 def log_message(self,*args):pass
server=ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Quiet,directory=ROOT/'dist'));threading.Thread(target=server.serve_forever,daemon=True).start()
url=f'http://127.0.0.1:{server.server_port}/?bench&full'
results=[]
try:
 with sync_playwright() as pw:
  opts=dict(args=['--no-sandbox','--enable-unsafe-swiftshader','--use-angle=swiftshader'])
  if os.environ.get('CHROMIUM_PATH'):opts['executable_path']=os.environ['CHROMIUM_PATH']
  browser=pw.chromium.launch(**opts)
  for name,w,h in [('landscape',1280,720),('square',720,720),('portrait',720,1280)]:
   p=browser.new_page(viewport={'width':w,'height':h},device_scale_factor=1)
   p.goto(url);p.wait_for_function('window.sproutDebug')
   state=p.evaluate('sproutDebug.snapshot()');assert state['mode']=='WebGL' and len(state['objects'])==59
   p.locator('[data-tool=inspect]').click()
   if name=='landscape':p.locator('#zoomIn').click()
   if name=='portrait':
    # A steeper, turned camera shows a taller silhouette in the narrow crop.
    p.mouse.move(w/2,h/2);p.mouse.down();p.mouse.move(w/2-110,h/2+105,steps=8);p.mouse.up();p.locator('#zoomIn').click()
   # Hide only UI overlays for marketing imagery; use the actual game's rendered scene.
   p.add_style_tag(content='#stage > :not(#view){visibility:hidden!important}')
   p.wait_for_timeout(1100)
   image=OUT/f'thumbnail-{name}.jpg';p.screenshot(path=image,type='jpeg',quality=90)
   results.append(dict(file=image.name,width=w,height=h,bytes=image.stat().st_size,source='actual high quality game scene, UI hidden'))
   p.close()
  browser.close()
finally:
 server.shutdown()
(OUT/'thumbnail-report.json').write_text(json.dumps(results,indent=2)+'\n')
print(json.dumps(results,indent=2))
