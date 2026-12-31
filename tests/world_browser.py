"""2.1 world controls, persistence and challenge isolation."""
import os,json,threading,functools
from pathlib import Path
from http.server import ThreadingHTTPServer,SimpleHTTPRequestHandler
from playwright.sync_api import sync_playwright
from ui_helpers import home_click,home_select,level,reset,collapse,zoom_click
root=Path(__file__).resolve().parents[1];out=root/'test-results';out.mkdir(exist_ok=True)
class Quiet(SimpleHTTPRequestHandler):
 def log_message(self,*args):pass
server=ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Quiet,directory=root/'dist'))
threading.Thread(target=server.serve_forever,daemon=True).start()
url=f'http://127.0.0.1:{server.server_port}/';results=[]
def snap(p):return p.evaluate('sproutDebug.snapshot()')
try:
 with sync_playwright() as pw:
  opts=dict(args=['--no-sandbox','--enable-unsafe-swiftshader','--use-angle=swiftshader'])
  if os.environ.get('CHROMIUM_PATH'):opts['executable_path']=os.environ['CHROMIUM_PATH']
  b=pw.chromium.launch(**opts)
  for name,w,h,touch,fb in [('desktop',1280,800,False,False),('portrait',390,844,True,False),('landscape',844,390,True,False),('fallback',390,844,True,True)]:
   p=b.new_page(viewport={'width':w,'height':h},has_touch=touch,is_mobile=touch,device_scale_factor=2 if touch else 1)
   errors=[];p.on('pageerror',lambda e:errors.append(str(e)))
   p.goto(url+'?home'+('&fallback' if fb else ''));p.wait_for_function('window.sproutDebug')
   old=snap(p)['objects']
   for field,button,values in [('time','#timeToggle',['dusk','night']),('weather','#weatherToggle',['rain','mist'])]:
    for v in values:
     home_click(p,button);assert snap(p)['world'][field]==v;assert p.locator('#stage').get_attribute('data-'+field)==v
   home_select(p, '#season', 'autumn');assert snap(p)['objects']==old
   if fb:assert p.locator('#view').evaluate('(e)=>getComputedStyle(e).filter')!='none'
   p.screenshot(path=out/f'world-{name}.png')
   p.wait_for_function('!sproutDebug.snapshot().save.dirty && !sproutDebug.snapshot().save.busy');p.reload();p.wait_for_function('window.sproutDebug');assert snap(p)['world']=={'time':'night','weather':'mist'}
   p.locator('#switchMode').click();assert snap(p)['world']=={'time':'day','weather':'clear'}
   p.locator('#switchMode').click();assert snap(p)['world']=={'time':'night','weather':'mist'};assert snap(p)['objects']==old
   assert not errors,errors;results.append(dict(device=name,status='PASS',mode=snap(p)['mode']));print(results[-1],flush=True);p.close()
  b.close()
finally:
 server.shutdown();(out/'world-results.json').write_text(json.dumps(results,indent=2))
