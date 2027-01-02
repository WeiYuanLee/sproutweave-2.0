"""2.5 UTC journey, seasonal auto-settle (U01), re-entry without re-award, migration, persistence."""
import os,json,threading,functools,subprocess
from pathlib import Path
from http.server import ThreadingHTTPServer,SimpleHTTPRequestHandler
from playwright.sync_api import sync_playwright
from ui_helpers import home_click,home_select,level,reset,collapse,zoom_click
root=Path(__file__).resolve().parents[1];out=root/'test-results';out.mkdir(exist_ok=True)
class Quiet(SimpleHTTPRequestHandler):
 def log_message(self,*args):pass
server=ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Quiet,directory=root/'dist'));threading.Thread(target=server.serve_forever,daemon=True).start()
r=json.loads(subprocess.check_output(['node','--input-type=module','-e',"import {rotatingLevel} from './src/content.js';console.log(JSON.stringify(rotatingLevel('seasonal')))"],cwd=root))
results=[]
profile={'version':7,'journal':{},'expeditions':{},'season':'spring','world':{'time':'day','weather':'clear'},'settings':{'lang':'en','sound':False,'reducedMotion':True,'quality':'high'},'records':{'daily-20000':3,'weekly-2800':2},'home':{'stage':0,'objects':[['0,0','tree'],['0,1','flower']]},'challenges':{},'collections':[]}
def snap(p):return p.evaluate('sproutDebug.snapshot()')
def settled(p,expr):
 # U01: auto critical settlement is only done once the true profile shows
 # it and the save is idle (not dirty/busy, stage not inert).
 p.wait_for_function(f"(()=>{{const s=sproutDebug.snapshot();return ({expr})&&!s.save.dirty&&!s.save.busy&&!document.querySelector('#stage').inert&&document.querySelector('#claim').hidden&&!document.querySelector('#returnHome').hidden}})()")
def earned(p):
 q=snap(p)['profile'];return len(q['challenges'])+len(q['expeditions'])
def solve_seasonal(p,touch):
 collapse(p)
 for x,z in r['level']['solution']:
  for attempt in range(6):
   a,bb=p.evaluate(f'sproutDebug.cellScreen({x},{z})');(p.touchscreen.tap if touch else p.mouse.click)(a,bb)
   if snap(p)['pending']=={'x':x,'z':z}:break
   tool=snap(p)['tool'];p.locator('[data-tool='+tool+']').click();p.locator('#view canvas').focus()
   for _ in range(9):p.keyboard.press('ArrowLeft')
  assert snap(p)['pending']=={'x':x,'z':z},(x,z,snap(p)['pending']);p.locator('#place').click()
 assert snap(p)['challenge']['stars']==3
try:
 with sync_playwright() as pw:
  opts=dict(args=['--no-sandbox','--enable-unsafe-swiftshader','--use-angle=swiftshader'])
  if os.environ.get('CHROMIUM_PATH'):opts['executable_path']=os.environ['CHROMIUM_PATH']
  b=pw.chromium.launch(**opts)
  for name,w,h,touch,fb in [('desktop',1280,800,False,False),('portrait',390,844,True,False),('landscape',844,390,True,False),('fallback',390,844,True,True)]:
   p=b.new_page(viewport={'width':w,'height':h},has_touch=touch,is_mobile=touch,device_scale_factor=2 if touch else 1);errors=[];p.on('pageerror',lambda e:errors.append(str(e)))
   p.add_init_script("if(!localStorage.getItem('sproutweave.2.profile.v1'))localStorage.setItem('sproutweave.2.profile.v1',"+json.dumps(json.dumps(profile))+")")
   p.goto(f'http://127.0.0.1:{server.server_port}/?home'+('&fallback' if fb else ''));p.wait_for_function('window.sproutDebug')
   assert snap(p)['profile']['version']==8 and snap(p)['profile']['journey']=={'daily':[[20000,20000]],'weekly':[[2800,2800]],'seasonal':[]}
   p.locator('#journeyOpen').click();assert p.locator('#journeyList button').count()==3 and p.locator('#seasonStamps .known').count()==0
   assert p.locator('#journeyTitle').inner_text()=='Journey';assert p.locator('.journey-card[data-kind="seasonal"]').inner_text().count('UTC')==1
   p.screenshot(path=out/f'journey-start-{name}.png');p.locator('.journey-card[data-kind="seasonal"]').click()
   assert snap(p)['challenge']['special']=={'kind':'seasonal','id':r['id']} and snap(p)['biome']==r['level']['biome']
   solve_seasonal(p,touch);collapse(p);settled(p,"s.profile.records['"+r['id']+"']===3")
   # Auto-settled in place: still on the seasonal island, no claim button,
   # journey awards no seed; leaving is an explicit returnHome.
   assert not snap(p)['inHome'] and snap(p)['challenge']['special']=={'kind':'seasonal','id':r['id']},(name,snap(p)['challenge'])
   assert p.locator('#claim').is_hidden() and p.locator('#returnHome').is_visible();assert earned(p)==0,'journey awards no seed (U01)'
   p.locator('#returnHome').click();assert snap(p)['inHome']
   q1=snap(p)['profile']
   # Re-entry: solving the completed seasonal again must not re-award or
   # change records/journey/challenges/expeditions.
   p.locator('#journeyOpen').click();p.locator('.journey-card[data-kind="seasonal"]').click()
   assert snap(p)['challenge']['special']=={'kind':'seasonal','id':r['id']}
   solve_seasonal(p,touch);collapse(p);settled(p,"s.profile.records['"+r['id']+"']===3")
   assert not snap(p)['inHome'] and p.locator('#claim').is_hidden() and p.locator('#returnHome').is_visible()
   q2=snap(p)['profile'];assert earned(p)==0 and q2['records']==q1['records'] and q2['journey']==q1['journey'] and q2['challenges']==q1['challenges'] and q2['expeditions']==q1['expeditions'],(name,q1,q2)
   p.locator('#returnHome').click();assert snap(p)['inHome']
   token=int(r['id'].split('-')[1]);q=snap(p)['profile'];assert q['records'][r['id']]==3 and q['journey']['seasonal']==[[token,token]] and not q['challenges'] and not q['expeditions']
   p.locator('#journeyOpen').click();assert p.locator('#seasonStamps .known').count()==1 and '★★★' in p.locator('.journey-card[data-kind="seasonal"]').inner_text()
   p.screenshot(path=out/f'journey-complete-{name}.png');p.locator('#journeyAchievements').click();assert p.locator('#achievementList article').count()==12 and p.locator('#achievementList .known').count()==2;p.locator('#achievementsClose').click();assert p.locator('#journeyDialog').is_visible(),'achievements return to journey (P2)';p.locator('#journeyClose').click()
   assert snap(p)['inHome'];p.wait_for_function('!sproutDebug.snapshot().save.dirty && !sproutDebug.snapshot().save.busy');p.reload();p.wait_for_function('window.sproutDebug');assert snap(p)['inHome'] and snap(p)['profile']['journey']['seasonal']==[[token,token]]
   p.locator('#settingsOpen').click();p.locator('#language').select_option('zh-Hant');p.locator('#journeySettings').click();assert p.locator('#journeyTitle').inner_text()=='長期旅程' and p.locator('#seasonStamps .known').count()==1;p.locator('#journeyClose').click()
   assert not errors,errors;results.append(dict(device=name,status='PASS',period=r['id'],biome=r['level']['biome'],migration='v7 to v8',stamps=1));print(results[-1],flush=True);p.close()
  b.close()
finally:
 server.shutdown();(out/'journey-results.json').write_text(json.dumps(results,indent=2))
