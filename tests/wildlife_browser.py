"""Actual rendered animation, independent of ecology, in mobile WebGL and 2.5D."""
import os,threading,functools,io,math
from pathlib import Path
from http.server import ThreadingHTTPServer,SimpleHTTPRequestHandler
from playwright.sync_api import sync_playwright
from PIL import Image,ImageChops
from ui_helpers import level
root=Path(__file__).resolve().parents[1];out=root/'test-results';out.mkdir(exist_ok=True)
class Quiet(SimpleHTTPRequestHandler):
 def log_message(self,*args):pass
server=ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Quiet,directory=root/'dist'))
threading.Thread(target=server.serve_forever,daemon=True).start()
def snap(p):return p.evaluate('sproutDebug.snapshot()')
def place(p,x,z):
 a,b=p.evaluate(f'sproutDebug.cellScreen({x},{z})');p.touchscreen.tap(a,b)
 assert snap(p)['pending']=={'x':x,'z':z},snap(p)['pending'];p.locator('#place').click()
try:
 with sync_playwright() as pw:
  opts=dict(args=['--no-sandbox','--enable-unsafe-swiftshader','--use-angle=swiftshader'])
  if os.environ.get('CHROMIUM_PATH'):opts['executable_path']=os.environ['CHROMIUM_PATH']
  b=pw.chromium.launch(**opts)
  for mode in ('WebGL','2.5D','low'):
   p=b.new_page(viewport={'width':390,'height':844},has_touch=True,is_mobile=True,device_scale_factor=2)
   errors=[];p.on('pageerror',lambda e:errors.append(str(e)))
   p.goto(f'http://127.0.0.1:{server.server_port}/'+('?fallback' if mode=='2.5D' else ''))
   p.wait_for_function('window.sproutDebug')
   if mode=='low':
    p.locator('#settingsOpen').click();p.locator('#displayQuality').select_option('low');p.locator('#settingsClose').click()
   level(p,'1')
   for x,z in [(0,0),(1,0),(2,0)]:place(p,x,z)
   state=snap(p);assert state['challenge']['stars']==3 and len(state['visitors'])==1
   assert state['visitors'][0]['kind']=='butterfly'
   # Capture actual rendered frames, not only internal state; wait for arrival label to clear.
   p.locator('#animalMarker').wait_for(state='hidden',timeout=12000)
   frames=[];points=[];wings=[]
   for _ in range(12):
    st=snap(p);points.append(st['visitorScreens'][0]['point']);wings.append(st['behavior'][0]['wing'])
    img=Image.open(io.BytesIO(p.screenshot(clip={'x':0,'y':240,'width':390,'height':330}))).convert('RGB')
    frames.append(img);p.wait_for_timeout(150)
   assert max(math.dist(a,b) for a in points for b in points)>10,points
   assert max(wings)-min(wings)>.5,wings
   assert any(ImageChops.difference(frames[0],f).getbbox() for f in frames[1:])
   frames[0].save(out/f'wildlife-{mode}.gif',save_all=True,append_images=frames[1:],duration=150,loop=0)
   assert snap(p)['challenge']['stars']==3
   # Locator must track moving animal, not fixed habitat cell.
   p.locator('#wildlifeOpen').click();p.locator('.wildlife-row button').first.click()
   p.wait_for_timeout(400);assert p.locator('#animalMarker').is_visible()
   m=p.locator('#animalMarker').bounding_box();point=snap(p)['visitorScreens'][0]['point'];assert abs(m['x']+m['width']/2-point[0])<12
   p.locator('#settingsOpen').click();p.locator('#motionToggle').check();p.locator('#settingsClose').click()
   frozen=snap(p)['behavior'];assert frozen[0]['state']=='rest'
   p.wait_for_timeout(500);assert snap(p)['behavior']==frozen
   p.locator('#settingsOpen').click();p.locator('#motionToggle').uncheck();p.locator('#settingsClose').click()
   p.wait_for_function("sproutDebug.snapshot().behavior[0].state==='roam'")
   level(p,'6')
   for x,z in [(0,-1),(2,0),(1,1)]:place(p,x,z)
   assert snap(p)['challenge']['stars']==3
   p.wait_for_function("sproutDebug.snapshot().behavior.some(a=>a.id.startsWith('frog:')&&a.y>.25)",timeout=10000)
   p.emulate_media(reduced_motion='reduce');p.wait_for_function("sproutDebug.snapshot().behavior.every(a=>a.state==='rest')")
   p.locator('#undo').click();assert len(snap(p)['visitors'])==1
   assert not errors,errors
   print('PASS',mode,'flight pixels, wing articulation, moving locator, frog hop, reduced motion, undo; draw calls',snap(p)['drawCalls'],flush=True)
   p.close()
  b.close()
finally:server.shutdown()
