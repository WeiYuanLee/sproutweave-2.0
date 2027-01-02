"""Mobile-first shell acceptance: compact mission, contextual tools, navigation and hit testing."""
import os,json,threading,functools
from pathlib import Path
from http.server import ThreadingHTTPServer,SimpleHTTPRequestHandler
from playwright.sync_api import sync_playwright
from ui_helpers import level,home_click
root=Path(__file__).resolve().parents[1];out=root/'test-results';out.mkdir(exist_ok=True)
class Quiet(SimpleHTTPRequestHandler):
 def log_message(self,*args):pass
server=ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Quiet,directory=root/'dist'));threading.Thread(target=server.serve_forever,daemon=True).start()
results=[]
def snap(p):return p.evaluate('sproutDebug.snapshot()')
def settled(p,expr):
 # U01: auto critical settlement is only done once the true profile shows
 # it and the save is idle (not dirty/busy, stage not inert).
 p.wait_for_function(f"(()=>{{const s=sproutDebug.snapshot();return ({expr})&&!s.save.dirty&&!s.save.busy&&!document.querySelector('#stage').inert&&document.querySelector('#claim').hidden&&!document.querySelector('#returnHome').hidden}})()")
def earned(p):
 q=snap(p)['profile'];return len(q['challenges'])+len(q['expeditions'])
try:
 with sync_playwright() as pw:
  opts=dict(args=['--no-sandbox','--enable-unsafe-swiftshader','--use-angle=swiftshader'])
  if os.environ.get('CHROMIUM_PATH'):opts['executable_path']=os.environ['CHROMIUM_PATH']
  b=pw.chromium.launch(**opts)
  for name,w,h,touch,fb in [('desktop',1280,800,False,False),('portrait',390,844,True,False),('landscape',844,390,True,False),('compact',320,746,True,True),('fallback',390,844,True,True)]:
   p=b.new_page(viewport={'width':w,'height':h},has_touch=touch,is_mobile=touch,device_scale_factor=2 if touch else 1);errors=[];p.on('pageerror',lambda e:errors.append(str(e)))
   p.goto(f'http://127.0.0.1:{server.server_port}/'+('?fallback' if fb else ''));p.wait_for_function('window.sproutDebug')
   level(p,'1');assert p.locator('#missionTitle').inner_text()=='花開小徑';assert p.locator('#challengeInfo').is_hidden()
   assert p.locator('.worldNav button:visible').count()==4
   assert p.locator('.toolbar [data-tool]:visible').count()==2 and p.locator('[data-tool=flower]').is_visible()
   assert p.locator('#quality').is_hidden() and p.locator('.telemetry').is_hidden() and p.locator('#reset').is_hidden()
   m=p.locator('.mission').bounding_box();assert m['height']<(260 if w>h else 215),(name,m)
   if w<h:assert m['height']/h<.27,(name,m)
   for x,z in [(0,0),(1,0),(2,0)]:
    a,c=p.evaluate(f'sproutDebug.cellScreen({x},{z})');assert p.evaluate("(xy)=>document.elementFromPoint(...xy)?.tagName", [a,c])=='CANVAS',(name,a,c)
   p.screenshot(path=out/f'ux-challenge-{name}.png')
   p.locator('#collapseMission').click();assert p.locator('#challengeInfo').is_visible();p.locator('#collapseMission').click()
   # Round 0 first solve, round 1 re-entry: both auto-settle in place
   # with no claim button and the seed awarded exactly once (U01).
   for replay_idx in range(2):
    if replay_idx:level(p,'1')
    for x,z in [(0,0),(1,0),(2,0)]:
     a,c=p.evaluate(f'sproutDebug.cellScreen({x},{z})');(p.touchscreen.tap if touch else p.mouse.click)(a,c);assert snap(p)['pending']=={'x':x,'z':z},(name,replay_idx,x,z,snap(p)['pending']);p.locator('#place').click()
    assert snap(p)['challenge']['stars']==3;settled(p,"s.profile.challenges['1']?.stars===3")
    assert not snap(p)['inHome'] and snap(p)['challenge']['index']==1,(name,replay_idx,snap(p)['challenge'])
    assert p.locator('#claim').is_hidden() and p.locator('#returnHome').is_visible() and p.locator('#nextChallenge').is_visible()
    assert earned(p)==1 and len(snap(p)['profile']['challenges'])==1,(name,replay_idx,earned(p))
    p.locator('#returnHome').click();assert snap(p)['inHome'],'auto-settle stays, returnHome goes home (U01)'
   assert p.locator('#homeTools').is_hidden()
   p.screenshot(path=out/f'ux-home-{name}.png');p.locator('#homeManage').click();assert p.locator('#guideOpen').is_visible() and p.locator('#season').is_visible();p.screenshot(path=out/f'ux-home-tools-{name}.png');p.locator('#homeToolsClose').click()
   p.locator('#homeExpeditionOpen').click();assert p.locator('.expedition-card').count()==8;assert p.evaluate("[...document.querySelectorAll('.expedition-card')].map(e=>e.dataset.expeditionId)")==['sunreef','fernveil','reedmirror','frostbloom','emberreach','maple','stardew','oasis'];p.locator('#expeditionClose').click()
   p.locator('#journeyOpen').click();assert p.locator('.journey-card').count()==3;p.locator('#journeyClose').click()
   p.locator('#cameraToggle').click();assert p.locator('#zoomIn').is_visible();p.locator('#zoomIn').click();assert snap(p)['zoom']>1;p.locator('#home').click();assert snap(p)['zoom']==1
   p.locator('#settingsOpen').click();assert p.locator('#reset').is_visible() and p.locator('#displayQuality').is_visible();p.locator('#settingsClose').click()
   assert not errors,errors;results.append(dict(device=name,status='PASS',missionHeight=m['height'],mission_fraction=round(m['height']/h,3),mode=snap(p)['mode']));print(results[-1],flush=True);p.close()
  b.close()
finally:
 server.shutdown();(out/'ux-results.json').write_text(json.dumps(results,indent=2))
