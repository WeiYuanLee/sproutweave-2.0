"""Check route selection, coastal previews and wildlife feedback in both renderers."""
import os,threading,functools
from pathlib import Path
from http.server import ThreadingHTTPServer,SimpleHTTPRequestHandler
from playwright.sync_api import sync_playwright
from ui_helpers import level
root=Path(__file__).resolve().parents[1]
out=root/'test-results';out.mkdir(exist_ok=True)
class Quiet(SimpleHTTPRequestHandler):
 def log_message(self,*args):pass
server=ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Quiet,directory=root/'dist'))
threading.Thread(target=server.serve_forever,daemon=True).start()
def snap(p):return p.evaluate('sproutDebug.snapshot()')
def preview(p,x,z):
 a,b=p.evaluate(f'sproutDebug.cellScreen({x},{z})')
 p.touchscreen.tap(a,b)
 assert snap(p)['pending']=={'x':x,'z':z},snap(p)
def place(p,x,z):
 preview(p,x,z);p.locator('#place').click()
def current(p,id):
 assert p.locator('.worldNav [aria-current=page]').count()==1
 assert p.locator('#'+id).get_attribute('aria-current')=='page'
try:
 with sync_playwright() as pw:
  opts=dict(args=['--no-sandbox','--enable-unsafe-swiftshader','--use-angle=swiftshader'])
  if os.environ.get('CHROMIUM_PATH'):opts['executable_path']=os.environ['CHROMIUM_PATH']
  b=pw.chromium.launch(**opts)
  for fallback in (False,True):
   p=b.new_page(viewport={'width':390,'height':844},has_touch=True,is_mobile=True,device_scale_factor=2)
   errors=[];p.on('pageerror',lambda e:errors.append(str(e)))
   p.goto(f'http://127.0.0.1:{server.server_port}/'+('?fallback' if fallback else ''));p.wait_for_function('window.sproutDebug')
   current(p,'currentNav')
   level(p,'weekly');current(p,'journeyOpenChallenge');p.locator('#journeyOpenChallenge').click();assert p.locator('#journeyDialog').is_visible();p.locator('#journeyClose').click()
   level(p,'exp:sunreef');current(p,'expeditionOpen');p.locator('#expeditionOpen').click();assert p.locator('#expeditionMap').is_visible();p.locator('#expeditionClose').click()
   level(p,'3');current(p,'currentNav');assert '-4,0' in snap(p)['guided'] and '0,0' not in snap(p)['guided']
   preview(p,0,0);assert '非海岸' in p.locator('#hint').inner_text();assert '0 → 0/2' in p.locator('#objective').inner_text()
   p.locator('#place').click();p.locator('#undo').click()
   preview(p,-4,0);assert '0 → 1/2' in p.locator('#objective').inner_text();assert snap(p)['planted']==0
   p.screenshot(path=out/f'guidance-coast-{fallback}.png')
   p.locator('#place').click();place(p,0,-1);place(p,4,0);assert snap(p)['challenge']['stars']==3
   level(p,'6');place(p,0,-1);assert '林鳥' in p.locator('#animalMarker').inner_text();assert len(snap(p)['visitors'])==1
   place(p,2,0);place(p,1,1);assert snap(p)['challenge']['stars']==3;assert '青蛙' in p.locator('#animalMarker').inner_text()
   assert '2/2' in p.locator('#objective').inner_text()
   p.locator('#wildlifeOpen').click();assert p.locator('.wildlife-row').count()==2
   assert '林鳥' in p.locator('#wildlifeList').inner_text() and '青蛙' in p.locator('#wildlifeList').inner_text()
   p.screenshot(path=out/f'guidance-animals-{fallback}.png')
   p.locator('.wildlife-row button').first.click();assert not p.locator('#wildlifeDialog').is_visible();assert p.locator('#animalMarker').is_visible()
   p.locator('#undo').click();assert len(snap(p)['visitors'])==1;assert p.locator('#animalMarker').is_hidden()
   assert not errors,errors
   print('PASS: route, coastal preview, both animal arrivals, locate and undo', 'fallback' if fallback else 'WebGL')
   p.close()
  b.close()
finally:server.shutdown()
