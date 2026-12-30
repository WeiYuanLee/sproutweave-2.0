"""Repeat real camera interactions on the 59-tile diagnostic. Default 900s (15 minutes).
Use SOAK_SECONDS=30 for a short smoke; software WebGL, not device hardware qualification.
"""
import os,json,threading,functools,time
from pathlib import Path
from http.server import ThreadingHTTPServer,SimpleHTTPRequestHandler
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parents[1];out=root/'test-results';out.mkdir(exist_ok=True)
duration=max(5,int(os.environ.get('SOAK_SECONDS','900')))
class Quiet(SimpleHTTPRequestHandler):
 def log_message(self,*args):pass
server=ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Quiet,directory=root/'dist'));threading.Thread(target=server.serve_forever,daemon=True).start()
url=f'http://127.0.0.1:{server.server_port}/';result={'duration_requested':duration,'status':'FAIL'}
try:
 with sync_playwright() as pw:
  opts=dict(args=['--no-sandbox','--enable-unsafe-swiftshader','--use-angle=swiftshader'])
  if os.environ.get('CHROMIUM_PATH'):opts['executable_path']=os.environ['CHROMIUM_PATH']
  b=pw.chromium.launch(**opts)
  p=b.new_page(viewport={'width':1280,'height':800})
  errors=[];p.on('pageerror',lambda e:errors.append(str(e)))
  p.goto(url+'?bench&full');p.wait_for_function('window.sproutDebug')
  snap=lambda:p.evaluate('sproutDebug.snapshot()')
  assert snap()['diagnostic'] and snap()['mode']=='WebGL' and len(snap()['objects'])==59
  p.locator('#quality').click();p.wait_for_timeout(4000)
  before=snap();end=time.monotonic()+duration;frames=[];cycles=0;start=time.monotonic()
  while time.monotonic()<end:
   # Repeated real pointer orbit, zoom, reset; no programmatic mutation of game state.
   p.mouse.move(640,400);p.mouse.down();p.mouse.move(760,425,steps=8);p.mouse.up()
   assert abs(snap()['yaw']-before['yaw'])>.2
   p.locator('#zoomIn').click();assert snap()['zoom']>1
   p.locator('#home').click();assert snap()['zoom']==1 and len(snap()['objects'])==59
   p.wait_for_timeout(500);frames.append(snap()['fps']);cycles+=1
   if cycles%10==0:print('cycles',cycles,'elapsed',round(time.monotonic()-start),'fps',frames[-1],flush=True)
  assert not errors,errors
  result.update(status='PASS',seconds=round(time.monotonic()-start,1),cycles=cycles,fps_min=min(frames),fps_max=max(frames),fps_samples=frames,objects=len(snap()['objects']),render_pixels=snap()['renderPixels'])
  p.close();b.close()
finally:
 server.shutdown();(out/'soak-results.json').write_text(json.dumps(result,indent=2));print(result,flush=True)
