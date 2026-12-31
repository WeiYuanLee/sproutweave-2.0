"""Home save / reward integration in production browser."""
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
def tap(p,x,z,touch):
 a,b=p.evaluate(f'sproutDebug.cellScreen({x},{z})')
 (p.touchscreen.tap if touch else p.mouse.click)(a,b)
def build(p,x,z,touch):
 tap(p,x,z,touch);assert snap(p)['pending']=={'x':x,'z':z},(x,z,snap(p));p.locator('#place').click()
def solve(p,i,touch):
 level(p, str(i))
 for x,z in ([(0,0),(1,0),(2,0)] if i<2 else [(0,0),(1,0),(0,1)]):build(p,x,z,touch)
 assert snap(p)['challenge']['stars']==3
 p.locator('#claim').click();p.wait_for_function("!document.querySelector('#stage').inert")
try:
 with sync_playwright() as pw:
  opts=dict(args=['--no-sandbox','--enable-unsafe-swiftshader','--use-angle=swiftshader'])
  if os.environ.get('CHROMIUM_PATH'):opts['executable_path']=os.environ['CHROMIUM_PATH']
  b=pw.chromium.launch(**opts)
  for name,w,h,touch,fallback in [('desktop',1280,800,False,False),('portrait',390,844,True,False),('landscape',844,390,True,False),('fallback',390,844,True,True)]:
   p=b.new_page(viewport={'width':w,'height':h},has_touch=touch,is_mobile=touch,device_scale_factor=2 if touch else 1);errors=[];p.on('pageerror',lambda e:errors.append(str(e)))
   p.goto(url+('?fallback' if fallback else ''));p.wait_for_function('window.sproutDebug')
   solve(p,0,touch);assert snap(p)['inHome'],'claim returns home (P2)';p.locator('#switchMode').click();p.locator('#claim').click();p.wait_for_function("!document.querySelector('#stage').inert");assert len(snap(p)['profile']['challenges'])==1 and snap(p)['inHome']
   assert p.locator('#homeManage').is_visible();assert p.locator('#expand').is_disabled();assert p.locator('[data-tool=water]').is_disabled()
   p.locator('[data-tool=rock]').click();build(p,1,0,touch)
   assert ['1,0','rock'] in snap(p)['profile']['home']['objects']
   p.wait_for_function('!sproutDebug.snapshot().save.dirty && !sproutDebug.snapshot().save.busy');p.reload();p.wait_for_function('window.sproutDebug');assert snap(p)['inHome'];assert ['1,0','rock'] in snap(p)['objects']
   p.locator('#switchMode').click();solve(p,2,touch);assert len(snap(p)['profile']['challenges'])==2 and snap(p)['inHome']
   assert ['1,0','rock'] in snap(p)['objects'];home_click(p, '#expand');assert snap(p)['profile']['home']['stage']==1
   p.locator('[data-tool=water]').click();build(p,3,0,touch);assert ['3,0','water'] in snap(p)['objects']
   p.locator('#undo').click();assert ['3,0','water'] not in snap(p)['objects'];build(p,3,0,touch)
   p.locator('[data-tool=inspect]').click();tap(p,3,0,touch);p.locator('#remove').click();assert ['3,0','water'] not in snap(p)['objects']
   p.locator('#undo').click();assert ['3,0','water'] in snap(p)['objects'];p.wait_for_function('!sproutDebug.snapshot().save.dirty && !sproutDebug.snapshot().save.busy');p.reload();p.wait_for_function('window.sproutDebug');assert ['3,0','water'] in snap(p)['objects'];assert snap(p)['profile']['home']['stage']==1
   p.screenshot(path=out/f'dev3-{name}.png');assert not errors,errors;results.append(dict(device=name,status='PASS'));print(results[-1],flush=True);p.close()
  # Corrupt and quota exceptions are tested on isolated browser contexts.
  p=b.new_page();p.add_init_script("localStorage.setItem('sproutweave.2.profile.v1','not-json')");p.goto(url+'?home&fallback');p.wait_for_function('window.sproutDebug');assert '無法讀取' in p.locator('#saveStatus').inner_text();build(p,1,0,False);assert p.evaluate("localStorage.getItem('sproutweave.2.profile.v1')")=='not-json';p.close();results.append(dict(device='corrupt-save',status='PASS'))
  p=b.new_page();p.add_init_script("Storage.prototype.setItem=function(){throw new Error('quota')};");p.goto(url+'?home&fallback');p.wait_for_function('window.sproutDebug');build(p,1,0,False);p.wait_for_function("sproutDebug.snapshot().save.issue==='failed'");assert '儲存失敗' in p.locator('#saveStatus').inner_text();p.close();results.append(dict(device='quota-error',status='PASS'))
  b.close()
finally:
 server.shutdown();(out/'home-results.json').write_text(json.dumps(results,indent=2))
