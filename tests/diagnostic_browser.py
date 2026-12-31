"""The publicly usable full-island diagnostic never touches the live save."""
import os,threading,functools,json
from pathlib import Path
from http.server import ThreadingHTTPServer,SimpleHTTPRequestHandler
from playwright.sync_api import sync_playwright
from ui_helpers import home_click,home_select,level,reset,collapse,zoom_click
root=Path(__file__).resolve().parents[1]
class Quiet(SimpleHTTPRequestHandler):
 def log_message(self,*args):pass
server=ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Quiet,directory=root/'dist'));threading.Thread(target=server.serve_forever,daemon=True).start()
url=f'http://127.0.0.1:{server.server_port}/'
try:
 with sync_playwright() as pw:
  opts=dict(args=['--no-sandbox','--enable-unsafe-swiftshader','--use-angle=swiftshader'])
  if os.environ.get('CHROMIUM_PATH'):opts['executable_path']=os.environ['CHROMIUM_PATH']
  b=pw.chromium.launch(**opts)
  results=[]
  for mode in ['', '&fallback']:
   p=b.new_page(viewport={'width':390,'height':844},has_touch=True,is_mobile=True,device_scale_factor=2)
   p.add_init_script("""localStorage.setItem('sproutweave.2.profile.v1','real-save-sentinel');window.saveCalls=[];const get=Storage.prototype.getItem,set=Storage.prototype.setItem;Storage.prototype.getItem=function(k){saveCalls.push(['get',k]);return get.call(this,k)};Storage.prototype.setItem=function(k,v){saveCalls.push(['set',k]);return set.call(this,k,v)}""")
   p.goto(url+'?bench&full'+mode);p.wait_for_function('window.sproutDebug')
   snap=lambda:p.evaluate('sproutDebug.snapshot()')
   assert snap()['diagnostic'] and len(snap()['objects'])==59 and snap()['inHome']
   assert '不儲存' in p.locator('#saveStatus').inner_text()
   assert not p.locator('#switchMode').is_visible()
   if not mode:
    p.locator('#quality').click();assert snap()['quality']=='low' and snap()['renderPixels']<=241000
   home_select(p, '#season', 'winter')
   assert p.locator('#homeTools').is_visible(),'season change keeps manager open (P2)'
   p.locator('#homeToolsClose').click();assert p.locator('#homeTools').is_hidden()
   reset(p);p.locator('#doReset').click();assert len(snap()['objects'])==2
   assert p.evaluate("saveCalls.length")==0
   assert p.evaluate("localStorage.getItem('sproutweave.2.profile.v1')")=='real-save-sentinel'
   p.reload();p.wait_for_function('window.sproutDebug');assert len(snap()['objects'])==59
   assert p.evaluate("saveCalls.length")==0
   p.close();results.append({'mode':'fallback' if mode else 'WebGL','status':'PASS'})
  b.close()
  (root/'test-results'/'diagnostic-results.json').write_text(json.dumps(results,indent=2))
  print(results,flush=True)
finally:
 server.shutdown()
