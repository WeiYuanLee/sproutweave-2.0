"""79-cell expanded full diagnostic, independent of real saves."""
import os,json,threading,functools
from pathlib import Path
from http.server import ThreadingHTTPServer,SimpleHTTPRequestHandler
from playwright.sync_api import sync_playwright
from ui_helpers import home_click,home_select,level,reset,collapse,zoom_click
root=Path(__file__).resolve().parents[1];out=root/'test-results';out.mkdir(exist_ok=True)
class Quiet(SimpleHTTPRequestHandler):
 def log_message(self,*args):pass
server=ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Quiet,directory=root/'dist'));threading.Thread(target=server.serve_forever,daemon=True).start()
results=[]
try:
 with sync_playwright() as pw:
  opts=dict(args=['--no-sandbox','--enable-unsafe-swiftshader','--use-angle=swiftshader'])
  if os.environ.get('CHROMIUM_PATH'):opts['executable_path']=os.environ['CHROMIUM_PATH']
  b=pw.chromium.launch(**opts)
  for name,w,h,touch,fb in [('desktop',1280,800,False,False),('portrait',390,844,True,False),('landscape',844,390,True,False),('fallback',390,844,True,True)]:
   p=b.new_page(viewport={'width':w,'height':h},has_touch=touch,is_mobile=touch,device_scale_factor=2 if touch else 1)
   p.add_init_script("localStorage.setItem('sproutweave.2.profile.v1','real-save-sentinel');window.saveCalls=[];const get=Storage.prototype.getItem,set=Storage.prototype.setItem;Storage.prototype.getItem=function(k){saveCalls.push(['get',k]);return get.call(this,k)};Storage.prototype.setItem=function(k,v){saveCalls.push(['set',k]);return set.call(this,k,v)}")
   p.goto(f'http://127.0.0.1:{server.server_port}/?bench&full&expanded'+('&fallback' if fb else ''));p.wait_for_function('window.sproutDebug')
   s=p.evaluate('sproutDebug.snapshot()');assert s['diagnostic'] and s['capacity']==79 and len(s['objects'])==79
   p.wait_for_timeout(4000)
   def sample():
    a=[]
    for _ in range(5):p.wait_for_timeout(1100);a.append(p.evaluate('sproutDebug.snapshot().fps'))
    return a
   high=sample();collapse(p);p.screenshot(path=out/f'expanded-high-{name}.png');low=None
   if not fb:
    p.locator('#quality').click();p.wait_for_timeout(4000);low=sample();assert p.evaluate('sproutDebug.snapshot().renderPixels')<=241000
    p.screenshot(path=out/f'expanded-low-{name}.png')
   assert p.evaluate("saveCalls.length")==0
   r=dict(device=name,objects=79,high=high,low=low,drawCalls=s['drawCalls'],triangles=s['triangles'],status='PASS');results.append(r);print(r,flush=True);p.close()
  b.close()
finally:
 server.shutdown();(out/'expanded-benchmark.json').write_text(json.dumps(results,indent=2))
