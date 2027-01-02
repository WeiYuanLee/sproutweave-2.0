"""2.3 behavior, rare species, collection journal and reduced motion."""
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
profile={'version':1,'home':{'stage':2,'objects':[['-2,-2','tree'],['-2,-1','tree'],['-1,-1','tree'],['0,0','flower'],['1,0','flower'],['2,0','flower'],['0,2','flower'],['1,2','flower'],['2,2','flower'],['1,-1','water'],['2,-1','water'],['3,-1','water'],['4,0','rock']]},'challenges':{str(i):{'stars':3,'claimed':True} for i in range(5)},'collections':[]}
def snap(p):return p.evaluate('sproutDebug.snapshot()')
try:
 with sync_playwright() as pw:
  opts=dict(args=['--no-sandbox','--enable-unsafe-swiftshader','--use-angle=swiftshader'])
  if os.environ.get('CHROMIUM_PATH'):opts['executable_path']=os.environ['CHROMIUM_PATH']
  b=pw.chromium.launch(**opts)
  for name,w,h,touch,fb in [('desktop',1280,800,False,False),('portrait',390,844,True,False),('landscape',844,390,True,False),('fallback',390,844,True,True)]:
   p=b.new_page(viewport={'width':w,'height':h},has_touch=touch,is_mobile=touch,device_scale_factor=2 if touch else 1);errors=[];p.on('pageerror',lambda e:errors.append(str(e)))
   p.add_init_script("if(!localStorage.getItem('sproutweave.2.profile.v1'))localStorage.setItem('sproutweave.2.profile.v1',"+json.dumps(json.dumps(profile))+")")
   p.goto(url+'?home'+('&fallback' if fb else ''));p.wait_for_function('window.sproutDebug')
   before=snap(p);assert before['profile']['version']==8 and len(before['behavior'])==4
   p.wait_for_function('(old)=>JSON.stringify(sproutDebug.snapshot().behavior)!==JSON.stringify(old)',arg=before['behavior'],timeout=14000)
   home_click(p, '#weatherToggle');assert 'rainnewt' in [v['id'] for v in snap(p)['visitors']]
   assert snap(p)['profile']['journal']['rainnewt']['weather']=='rain'
   home_select(p, '#season', 'autumn');home_click(p, '#timeToggle')
   assert 'amberglow' in [v['id'] for v in snap(p)['visitors']]
   home_select(p, '#season', 'winter');home_click(p, '#timeToggle')
   s=snap(p);assert 'moonheron' in [v['id'] for v in s['visitors']];assert len(s['profile']['collections'])==9
   assert s['profile']['journal']['moonheron']['time']=='night';assert s['objects']==before['objects']
   home_click(p, '#guideOpen');assert p.locator('.species').count()==9;assert p.locator('.known').count()==9
   assert p.locator('[data-visitor=moonheron]').inner_text()=='休息'
   p.screenshot(path=out/f'living-stories-guide-{name}.png');p.locator('#guideClose').click();assert p.locator('#homeTools').is_visible(),'guide returns to home manager (P2)';p.locator('#homeToolsClose').click()
   p.locator('#settingsOpen').click();p.locator('#motionToggle').check();p.locator('#settingsClose').click()
   reduced=snap(p)['behavior'];assert all(x['x']==0 and x['z']==0 for x in reduced)
   p.wait_for_timeout(750);assert snap(p)['behavior']==reduced
   p.wait_for_function('!sproutDebug.snapshot().save.dirty && !sproutDebug.snapshot().save.busy');p.reload();p.wait_for_function('window.sproutDebug');assert len(snap(p)['profile']['journal'])==9
   p.locator('#switchMode').click();assert not snap(p)['inHome'] and not snap(p)['behavior'];assert len(snap(p)['profile']['collections'])==9
   assert not errors,errors;results.append(dict(device=name,mode=snap(p)['mode'],species=9,reduced_motion='PASS',status='PASS'));print(results[-1],flush=True);p.close()
  b.close()
finally:
 server.shutdown();(out/'behavior-results.json').write_text(json.dumps(results,indent=2))
