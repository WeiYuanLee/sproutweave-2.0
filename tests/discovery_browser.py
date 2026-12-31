"""Season migration, collection persistence and guide in actual browser."""
import os,json,threading,functools
from pathlib import Path
from http.server import ThreadingHTTPServer,SimpleHTTPRequestHandler
from playwright.sync_api import sync_playwright
from ui_helpers import home_click,home_select,level,reset,collapse,zoom_click
root=Path(__file__).resolve().parents[1];out=root/'test-results';out.mkdir(exist_ok=True)
class Quiet(SimpleHTTPRequestHandler):
 def log_message(self,*args):pass
server=ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Quiet,directory=root/'dist'));threading.Thread(target=server.serve_forever,daemon=True).start()
profile={'version':1,'home':{'stage':2,'objects':[['-2,-2','tree'],['-2,-1','tree'],['-1,-1','tree'],['0,0','flower'],['1,0','flower'],['2,0','flower'],['0,2','flower'],['1,2','flower'],['2,2','flower'],['1,-1','water'],['2,-1','water'],['3,-1','water'],['4,0','rock']]},'challenges':{str(i):{'stars':3,'claimed':True} for i in range(5)},'collections':[]}
results=[]
def snap(p):return p.evaluate('sproutDebug.snapshot()')
try:
 with sync_playwright() as pw:
  opts=dict(args=['--no-sandbox','--enable-unsafe-swiftshader','--use-angle=swiftshader'])
  if os.environ.get('CHROMIUM_PATH'):opts['executable_path']=os.environ['CHROMIUM_PATH']
  b=pw.chromium.launch(**opts)
  for name,w,h,touch,force in [('desktop',1280,800,False,False),('portrait',390,844,True,False),('landscape',844,390,True,False),('fallback',390,844,True,True)]:
   p=b.new_page(viewport={'width':w,'height':h},has_touch=touch,is_mobile=touch,device_scale_factor=2 if touch else 1);errors=[];p.on('pageerror',lambda e:errors.append(str(e)))
   p.add_init_script("if(!localStorage.getItem('sproutweave.2.profile.v1'))localStorage.setItem('sproutweave.2.profile.v1',"+json.dumps(json.dumps(profile))+")")
   p.goto(f'http://127.0.0.1:{server.server_port}/?home'+('&fallback' if force else ''));p.wait_for_function('window.sproutDebug')
   assert snap(p)['profile']['version']==8;assert len(snap(p)['profile']['collections'])==4
   assert 'mossfawn' in [a['id'] for a in snap(p)['visitors']]
   home_click(p, '#guideOpen');assert p.locator('.species').count()==9;assert p.locator('.known').count()==4;p.locator('#guideClose').click()
   home_select(p, '#season', 'autumn');assert len(snap(p)['profile']['collections'])==5;assert 'mossfawn' not in [a['id'] for a in snap(p)['visitors']]
   home_select(p, '#season', 'winter');assert len(snap(p)['profile']['collections'])==6
   home_select(p, '#season', 'winter');assert len(snap(p)['profile']['collections'])==6
   p.wait_for_function('!sproutDebug.snapshot().save.dirty && !sproutDebug.snapshot().save.busy');p.reload();p.wait_for_function('window.sproutDebug');assert snap(p)['profile']['season']=='winter';assert len(snap(p)['profile']['collections'])==6;assert 'tideloom' in [a['id'] for a in snap(p)['visitors']]
   p.screenshot(path=out/f'dev4-{name}.png');home_click(p, '#guideOpen');assert p.locator('.known').count()==6;p.screenshot(path=out/f'dev4-guide-{name}.png');p.locator('#guideClose').click();assert p.locator('#homeTools').is_visible();p.locator('#homeToolsClose').click()
   p.locator('#switchMode').click();assert not snap(p)['inHome'] and len(snap(p)['profile']['collections'])==6;assert not errors,errors
   results.append(dict(device=name,discovered=6,status='PASS'));print(results[-1],flush=True);p.close()
  b.close()
finally:
 server.shutdown();(out/'discovery-results.json').write_text(json.dumps(results,indent=2))
