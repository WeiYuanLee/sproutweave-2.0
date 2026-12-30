"""Max occupancy, legal v1 profile, software WebGL. Run separately from other tests."""
import json,os,threading,functools
from pathlib import Path
from http.server import ThreadingHTTPServer,SimpleHTTPRequestHandler
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parents[1];out=root/'test-results';out.mkdir(exist_ok=True)
class Quiet(SimpleHTTPRequestHandler):
 def log_message(self,*args):pass
server=ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Quiet,directory=root/'dist'));threading.Thread(target=server.serve_forever,daemon=True).start()
profile={'version':1,'home':{'stage':2,'objects':[[f'{x},{z}',('tree' if x< -1 else 'flower' if z>0 else 'water' if x>1 else 'rock')] for x in range(-4,5) for z in range(-3,4) if (x/4.7)**2+(z/3.9)**2<=1]},'challenges':{str(i):{'stars':3,'claimed':True} for i in range(5)},'collections':[]}
results=[]
try:
 with sync_playwright() as p:
  opts=dict(args=['--no-sandbox','--enable-unsafe-swiftshader','--use-angle=swiftshader'])
  if os.environ.get('CHROMIUM_PATH'):opts['executable_path']=os.environ['CHROMIUM_PATH']
  b=p.chromium.launch(**opts)
  for name,w,h,touch in [('desktop',1280,800,False),('portrait',390,844,True),('landscape',844,390,True)]:
   page=b.new_page(viewport={'width':w,'height':h},has_touch=touch,is_mobile=touch,device_scale_factor=2 if touch else 1)
   page.add_init_script("localStorage.setItem('sproutweave.2.profile.v1',"+json.dumps(json.dumps(profile))+")")
   page.goto(f'http://127.0.0.1:{server.server_port}/?home&bench');page.wait_for_function('window.sproutDebug');page.wait_for_timeout(4000);s=page.evaluate('sproutDebug.snapshot()');assert len(s['objects'])==len(profile['home']['objects']),s
   def sample():
    vs=[]
    for _ in range(5):page.wait_for_timeout(1100);vs.append(page.evaluate('sproutDebug.snapshot().fps'))
    return vs
   high=sample();page.screenshot(path=out/f'beta2-full-high-{name}.png');page.locator('#quality').click();page.wait_for_timeout(4000);low=sample();lo=page.evaluate('sproutDebug.snapshot()');assert lo['renderPixels']<=241000;page.screenshot(path=out/f'dev3-full-{name}.png')
   r=dict(device=name,objects=len(s['objects']),high=high,low=low,drawCalls=s['drawCalls'],triangles=s['triangles'],lowDrawCalls=lo['drawCalls'],lowTriangles=lo['triangles'],lowPixels=lo['renderPixels']);results.append(r);print(r,flush=True);page.close()
  b.close()
finally:
 server.shutdown();(out/'home-benchmark.json').write_text(json.dumps(results,indent=2))
