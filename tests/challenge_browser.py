"""Eight solvable challenges exercised with actual pointer taps in WebGL and fallback."""
import os, json, threading, functools
from pathlib import Path
from http.server import ThreadingHTTPServer,SimpleHTTPRequestHandler
from playwright.sync_api import sync_playwright
from ui_helpers import home_click,home_select,level,reset,collapse,zoom_click
root=Path(__file__).resolve().parents[1];out=root/'test-results';out.mkdir(exist_ok=True)
class Quiet(SimpleHTTPRequestHandler):
 def log_message(self,*args): pass
server=ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Quiet,directory=root/'dist'))
threading.Thread(target=server.serve_forever,daemon=True).start()
solutions=[[(0,0),(1,0),(2,0)],[(0,0),(1,0),(2,0)],[(0,0),(1,0),(0,1)],[(-4,0),(0,-1),(4,0)],[(0,0),(0,1),(2,1)],[(0,0),(1,1),(2,1)],[(0,-1),(2,0),(1,1)],[(0,-1),(2,-1),(1,0),(1,1)]]
results=[]
def snap(page):return page.evaluate('sproutDebug.snapshot()')
try:
 with sync_playwright() as p:
  opts=dict(args=['--no-sandbox','--enable-unsafe-swiftshader','--use-angle=swiftshader'])
  if os.environ.get('CHROMIUM_PATH'):opts['executable_path']=os.environ['CHROMIUM_PATH']
  b=p.chromium.launch(**opts)
  for name,w,h,touch,force in [('desktop',1280,800,False,False),('portrait',390,844,True,False),('landscape',844,390,True,False),('fallback',390,844,True,True)]:
   page=b.new_page(viewport={'width':w,'height':h},has_touch=touch,is_mobile=touch,device_scale_factor=2 if touch else 1)
   errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
   page.goto(f'http://127.0.0.1:{server.server_port}/'+('?fallback' if force else ''));page.wait_for_function('window.sproutDebug')
   for i,solution in enumerate(solutions):
    level(page, str(i))
    for j,(x,z) in enumerate(solution):
     a,bb=page.evaluate(f'sproutDebug.cellScreen({x},{z})')
     (page.touchscreen.tap if touch else page.mouse.click)(a,bb)
     s=snap(page);assert s['pending']=={'x':x,'z':z},(name,i,j,s['pending'],s['selected'],(a,bb))
     page.locator('#place').click()
     assert snap(page)['planted']==j+1,(name,i,j,snap(page))
    s=snap(page);assert s['challenge']['stars']==3,(name,i,s)
    if i==7:page.screenshot(path=out/f'dev2-{name}.png')
    page.locator('#undo').click();assert snap(page)['challenge']['stars']==0
    page.keyboard.press('Escape');assert snap(page)['tool']=='inspect'
   assert not errors,errors
   results.append(dict(device=name,levels=8,stars=24,undo='PASS',status='PASS'));print(results[-1],flush=True);page.close()
  b.close()
finally:
 server.shutdown();(out/'challenge-results.json').write_text(json.dumps(results,indent=2))
