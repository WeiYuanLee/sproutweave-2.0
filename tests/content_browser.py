"""Settings, locales, rotating challenges, achievements and island image."""
import os,json,threading,functools,subprocess
from pathlib import Path
from http.server import ThreadingHTTPServer,SimpleHTTPRequestHandler
from playwright.sync_api import sync_playwright
from ui_helpers import home_click,home_select,level,reset,collapse,zoom_click
root=Path(__file__).resolve().parents[1];out=root/'test-results';out.mkdir(exist_ok=True)
class Quiet(SimpleHTTPRequestHandler):
 def log_message(self,*args):pass
server=ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Quiet,directory=root/'dist'));threading.Thread(target=server.serve_forever,daemon=True).start()
solutions=json.loads(subprocess.check_output(['node','--input-type=module','-e',"import {rotatingLevel} from './src/content.js';console.log(JSON.stringify(Object.fromEntries(['daily','weekly'].map(k=>[k,rotatingLevel(k).level.solution]))))"],cwd=root))
results=[]
def snap(p):return p.evaluate('sproutDebug.snapshot()')
def settled(p,expr):
 # U01: auto critical settlement is only done once the true profile shows
 # it and the save is idle (not dirty/busy, stage not inert).
 p.wait_for_function(f"(()=>{{const s=sproutDebug.snapshot();return ({expr})&&!s.save.dirty&&!s.save.busy&&!document.querySelector('#stage').inert&&document.querySelector('#claim').hidden&&!document.querySelector('#returnHome').hidden}})()")
def earned(p):
 q=snap(p)['profile'];return len(q['challenges'])+len(q['expeditions'])
def solve(p,solution,touch):
 for x,z in solution:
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
  for name,w,h,touch,force in [('desktop',1280,800,False,False),('portrait',390,844,True,False),('landscape',844,390,True,False),('fallback',390,844,True,True)]:
   p=b.new_page(viewport={'width':w,'height':h},has_touch=touch,is_mobile=touch,device_scale_factor=2 if touch else 1,accept_downloads=True);errors=[];p.on('pageerror',lambda e:errors.append(str(e)))
   p.goto(f'http://127.0.0.1:{server.server_port}/'+('?fallback' if force else ''));p.wait_for_function('window.sproutDebug')
   p.locator('#settingsOpen').click();p.locator('#language').select_option('en');assert p.locator('#settingsTitle').inner_text()=='Settings';p.locator('#soundToggle').check();p.locator('#motionToggle').check();p.locator('#tutorialOpen').click();assert p.locator('#tutorialTitle').inner_text()=='How to play';p.locator('#tutorialClose').click();assert p.locator('#settings').is_visible(),'tutorial returns to settings (P2)';p.locator('#settingsClose').click()
   assert p.locator('#missionTitle').inner_text()=='Forest Sprout'
   for n,(kind,solution) in enumerate(solutions.items(),1):
    level(p, kind);assert snap(p)['challenge']['special']['kind']==kind
    solve(p,solution,touch);collapse(p);settled(p,f'Object.keys(s.profile.records).length==={n}')
    # Auto-settled in place: still on the journey island, no claim button,
    # no seed for daily/weekly; leaving is an explicit returnHome.
    assert not snap(p)['inHome'] and snap(p)['challenge']['special']['kind']==kind,(name,kind,snap(p)['challenge'])
    assert p.locator('#claim').is_hidden() and p.locator('#returnHome').is_visible();assert earned(p)==0,'journey awards no seed (U01)'
    p.locator('#returnHome').click();assert snap(p)['inHome']
   # Re-entry: solving a completed journey again must not re-award or
   # change records/challenges/expeditions.
   kind0,solution0=next(iter(solutions.items()));q1=snap(p)['profile']
   level(p, kind0);assert snap(p)['challenge']['special']['kind']==kind0
   solve(p,solution0,touch);collapse(p);settled(p,'Object.keys(s.profile.records).length===2')
   assert not snap(p)['inHome'] and p.locator('#claim').is_hidden() and p.locator('#returnHome').is_visible()
   q2=snap(p)['profile'];assert earned(p)==0 and q2['records']==q1['records'] and q2['journey']==q1['journey'] and q2['challenges']==q1['challenges'] and q2['expeditions']==q1['expeditions'],(name,q1,q2)
   p.locator('#returnHome').click();assert snap(p)['inHome']
   assert len(snap(p)['profile']['records'])==2 and not snap(p)['profile']['challenges']
   p.locator('#settingsOpen').click();p.locator('#achievementsOpen').click();assert p.locator('#achievementList .known').count()==2;p.screenshot(path=out/f'dev5-achievements-{name}.png');p.locator('#achievementsClose').click();assert p.locator('#settings').is_visible(),'achievements return to settings (P2)';p.locator('#settingsClose').click();p.locator('#switchMode').click()
   collapse(p,False);assert not p.locator('#challengeInfo').is_visible();collapse(p,True);assert p.locator('#challengeInfo').is_visible();p.locator('#switchMode').click();assert snap(p)['inHome'];assert p.locator('#missionTitle').inner_text()=='Sprout Bay'
   with p.expect_download() as d:home_click(p, '#shareIsland')
   d.value.save_as(out/f'dev5-share-{name}.png')
   assert (out/f'dev5-share-{name}.png').read_bytes()[:8]==b'\x89PNG\r\n\x1a\n'
   p.locator('#settingsOpen').click();p.locator('#displayQuality').select_option('2d');p.locator('#settingsClose').click();assert snap(p)['mode']=='2.5D'
   p.wait_for_function('!sproutDebug.snapshot().save.dirty && !sproutDebug.snapshot().save.busy');p.reload();p.wait_for_function('window.sproutDebug');s=snap(p);assert s['inHome'] and s['mode']=='2.5D' and s['profile']['settings']['lang']=='en' and len(s['profile']['records'])==2
   p.locator('#settingsOpen').click();
   if not force:
    p.locator('#displayQuality').select_option('high');assert snap(p)['mode']=='WebGL';p.locator('#displayQuality').select_option('2d');assert snap(p)['mode']=='2.5D'
   p.locator('#language').select_option('zh-Hant');p.locator('#soundToggle').uncheck();p.locator('#motionToggle').uncheck();p.locator('#settingsClose').click();assert p.locator('#missionTitle').inner_text()=='綠芽灣';assert not errors,errors
   p.screenshot(path=out/f'dev5-{name}.png');results.append(dict(device=name,status='PASS',rotating=2,locale='zh-Hant/en'));print(results[-1],flush=True);p.close()
  b.close()
finally:
 server.shutdown();(out/'content-results.json').write_text(json.dumps(results,indent=2))
