"""2.2: five expedition solutions, biome identity, reward isolation and persistence."""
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
missions=[('maple','maple',[(-1,-1),(1,1),(1,2),(2,2)]),('stardew','stardew',[(0,0),(1,0),(2,1)]),('oasis','oasis',[(-4,-2),(-1,-1)]),('sunreef','tropical',[(-1,-1),(2,1),(3,1)]),('fernveil','forest',[(-1,-1),(1,1)]),('reedmirror','wetland',[(-3,0),(3,0)]),('frostbloom','snow',[(0,0),(0,1),(0,3)]),('emberreach','volcanic',[(0,-1),(2,-1),(1,0),(1,1)])]
try:
 with sync_playwright() as pw:
  opts=dict(args=['--no-sandbox','--enable-unsafe-swiftshader','--use-angle=swiftshader'])
  if os.environ.get('CHROMIUM_PATH'):opts['executable_path']=os.environ['CHROMIUM_PATH']
  b=pw.chromium.launch(**opts)
  for name,w,h,touch,fb in [('desktop',1280,800,False,False),('portrait',390,844,True,False),('landscape',844,390,True,False),('fallback',390,844,True,True)]:
   p=b.new_page(viewport={'width':w,'height':h},has_touch=touch,is_mobile=touch,device_scale_factor=2 if touch else 1);errors=[];p.on('pageerror',lambda e:errors.append(str(e)))
   p.goto(url+'?home'+('&fallback' if fb else ''));p.wait_for_function('window.sproutDebug');old=snap(p)['objects']
   p.locator('#homeExpeditionOpen').click();assert p.locator('.expedition-card').count()==8;p.screenshot(path=out/f'expedition-map-{name}.png');p.locator('.expedition-card').first.click();assert snap(p)['biome']=='maple';assert not snap(p)['inHome']
   for i,(id,biome,solution) in enumerate(missions):
    level(p, 'exp:'+id);s=snap(p);assert s['challenge']['special']=={'kind':'expedition','id':id};assert s['biome']==biome;assert p.locator('#stage').get_attribute('data-biome')==biome
    for x,z in solution:
     if p.locator('#collapseMission').get_attribute('aria-expanded')=='true':collapse(p)
     sx,sy=p.evaluate(f'sproutDebug.cellScreen({x},{z})');(p.touchscreen.tap if touch else p.mouse.click)(sx,sy)
     assert snap(p)['pending']=={'x':x,'z':z},(id,x,z,snap(p)['pending']);p.locator('#place').click()
    assert snap(p)['challenge']['stars']==3
    if name in ['portrait','fallback']:p.screenshot(path=out/f'expedition-{biome}-{name}.png')
    collapse(p);p.locator('#claim').click();p.wait_for_function("!document.querySelector('#stage').inert");assert snap(p)['inHome'];p.locator('#switchMode').click();p.locator('#claim').click();p.wait_for_function("!document.querySelector('#stage').inert");assert len(snap(p)['profile']['expeditions'])==i+1 and snap(p)['inHome']
    p.locator('#switchMode').click();p.locator('#undo').click();assert not snap(p)['challenge']['complete'];assert p.locator('#claim').is_hidden()
   assert not snap(p)['profile']['records'] and not snap(p)['profile']['challenges']
   p.locator('#switchMode').click();assert snap(p)['inHome'] and snap(p)['objects']==old and snap(p)['biome']=='home';assert '8' in p.locator('#homeStock').inner_text()
   home_click(p, '#expand');assert snap(p)['profile']['home']['stage']==1
   p.wait_for_function('!sproutDebug.snapshot().save.dirty && !sproutDebug.snapshot().save.busy');p.reload();p.wait_for_function('window.sproutDebug');assert len(snap(p)['profile']['expeditions'])==8 and snap(p)['profile']['home']['stage']==1
   assert not errors,errors;results.append(dict(device=name,mode=snap(p)['mode'],solved=8,rewards=8,status='PASS'));print(results[-1],flush=True);p.close()
  b.close()
finally:
 server.shutdown();(out/'expedition-results.json').write_text(json.dumps(results,indent=2))
