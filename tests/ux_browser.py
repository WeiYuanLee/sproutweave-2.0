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
  # Collapse hotfix: challenge 2 mission card must really shrink when
  # collapsed (client rect, not scrollHeight) at every size/renderer,
  # keeping heading/objective/remainingTools and the 44px toggle usable.
  def mission_h(p):return p.locator('.mission').bounding_box()['height']
  def center_hit(p,sel):
   box=p.locator(sel).bounding_box();assert box,(sel,box)
   hit=p.evaluate("([x,y])=>{const e=document.elementFromPoint(x,y);return e?(e.id||e.className||e.tagName):null}",[box['x']+box['width']/2,box['y']+box['height']/2])
   return hit
  def tap_collapse(p,touch):
   box=p.locator('#collapseMission').bounding_box();x,y=box['x']+box['width']/2,box['y']+box['height']/2
   (p.touchscreen.tap if touch else p.mouse.click)(x,y);p.wait_for_timeout(250)
  for name,w,h,touch,fb in [('compact320',320,568,True,False),('portrait390',390,844,True,False),('landscape844',844,390,True,False),('desktop',1280,800,False,False),('fallback390',390,844,True,True)]:
   p=b.new_page(viewport={'width':w,'height':h},has_touch=touch,is_mobile=touch,device_scale_factor=2 if touch else 1);errors=[];p.on('pageerror',lambda e:errors.append(str(e)))
   p.goto(f'http://127.0.0.1:{server.server_port}/'+('?fallback' if fb else ''));p.wait_for_function('window.sproutDebug')
   level(p,'1');assert p.locator('#missionTitle').inner_text()=='花開小徑'
   # Starts collapsed: essentials visible and truly hittable.
   assert p.locator('#collapseMission').get_attribute('aria-expanded')=='false'
   assert p.locator('#collapseMission').get_attribute('aria-label')=='展開資訊'
   assert p.locator('#challengeInfo').is_hidden()
   for sel in ['#collapseMission','#objective','#remainingTools']:
    assert p.locator(sel).is_visible(),(name,sel)
    box=p.locator(sel).bounding_box();assert 0<=box['x'] and box['x']+box['width']<=w and 0<=box['y'] and box['y']+box['height']<=h,(name,sel,box)
   # The toggle itself must be the true center hit (mission text is
   # pointer-events:none by design so the island stays tappable).
   assert center_hit(p,'#collapseMission')=='collapseMission',(name,center_hit(p,'#collapseMission'))
   h_collapsed=mission_h(p);p.screenshot(path=out/f'ux-collapse-{name}-collapsed.png')
   tap_collapse(p,touch)
   assert p.locator('#collapseMission').get_attribute('aria-expanded')=='true'
   assert p.locator('#collapseMission').get_attribute('aria-label')=='收合資訊'
   for sel in ['#challengeInfo','#objective','#remainingTools']:
    assert p.locator(sel).is_visible(),(name,'expanded',sel)
   # #bar is a 0% fill span at 0 builds: width 0 is correct, not a
   # collapsed card. Verify the progress track is really visible with a
   # non-zero rect and the fill truly starts at 0.
   prog=p.locator('.mission .progress').bounding_box()
   assert prog and prog['width']>0 and prog['height']>0,(name,'progress track',prog)
   bar0=p.evaluate("document.querySelector('#bar').getBoundingClientRect().width")
   assert bar0==0,(name,'bar must start at 0%',bar0)
   # count/score live in the scrollable detail area at compact sizes:
   # scroll them into view inside the mission and prove they render.
   for sel in ['#score','#count']:
    p.evaluate(f"document.querySelector('{sel}').scrollIntoView({{block:'nearest'}})");p.wait_for_timeout(120)
    box=p.locator(sel).bounding_box();assert box and box['width']>0 and box['height']>0,(name,'expanded detail',sel,box)
   p.evaluate("document.querySelector('.mission').scrollTop=0");p.wait_for_timeout(120)
   cbox=p.locator('#collapseMission').bounding_box()
   assert cbox['height']>=44 and center_hit(p,'#collapseMission')=='collapseMission',(name,'toggle 44px hit',cbox)
   # One legal build must actually grow the fill width.
   a,c=p.evaluate('sproutDebug.cellScreen(0,0)');(p.touchscreen.tap if touch else p.mouse.click)(a,c)
   assert snap(p)['pending']=={'x':0,'z':0},(name,snap(p)['pending']);p.locator('#place').click();p.wait_for_timeout(250)
   bar1=p.evaluate("document.querySelector('#bar').getBoundingClientRect().width")
   assert bar1>bar0,(name,'bar must grow after a legal build',bar0,bar1)
   h_expanded=mission_h(p);p.screenshot(path=out/f'ux-collapse-{name}-expanded.png')
   diff=h_expanded-h_collapsed
   assert diff>=(20 if w<=390 else 1),(name,'collapse must shrink card',h_collapsed,h_expanded)
   tap_collapse(p,touch)
   assert p.locator('#collapseMission').get_attribute('aria-expanded')=='false'
   assert p.locator('#challengeInfo').is_hidden()
   h_recollapsed=mission_h(p)
   assert abs(h_recollapsed-h_collapsed)<=2,(name,h_collapsed,h_recollapsed)
   assert not errors,errors
   results.append(dict(device='collapse-'+name,status='PASS',collapsedHeight=round(h_collapsed,1),expandedHeight=round(h_expanded,1),diff=round(diff,1),mode=snap(p)['mode']));print(results[-1],flush=True);p.close()
  b.close()
finally:
 server.shutdown();(out/'ux-results.json').write_text(json.dumps(results,indent=2))
