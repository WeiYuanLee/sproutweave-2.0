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
def settled(p,expr):
 # U01: auto critical settlement is only done once the true profile shows
 # it and the save is idle (not dirty/busy, stage not inert).
 p.wait_for_function(f"(()=>{{const s=sproutDebug.snapshot();return ({expr})&&!s.save.dirty&&!s.save.busy&&!document.querySelector('#stage').inert&&document.querySelector('#claim').hidden&&!document.querySelector('#returnHome').hidden}})()")
def earned(p):
 q=snap(p)['profile'];return len(q['challenges'])+len(q['expeditions'])
def tap(p,x,z,touch):
 a,b=p.evaluate(f'sproutDebug.cellScreen({x},{z})')
 (p.touchscreen.tap if touch else p.mouse.click)(a,b)
def build(p,x,z,touch):
 tap(p,x,z,touch);assert snap(p)['pending']=={'x':x,'z':z},(x,z,snap(p));p.locator('#place').click()
def build_solution(p,i,touch):
 for x,z in ([(0,0),(1,0),(2,0)] if i<2 else [(0,0),(1,0),(0,1)]):build(p,x,z,touch)
 assert snap(p)['challenge']['stars']==3
def solve(p,i,touch):
 before=earned(p);level(p, str(i));build_solution(p,i,touch)
 settled(p,f"s.profile.challenges['{i}']?.stars===3")
 # Auto-settled in place: still on the challenge island, seed exactly
 # once, no claim button; next/return shown, leaving is explicit.
 assert not snap(p)['inHome'] and snap(p)['challenge']['index']==i,(i,snap(p)['challenge'])
 assert p.locator('#claim').is_hidden() and p.locator('#returnHome').is_visible() and p.locator('#nextChallenge').is_visible()
 assert earned(p)==before+1,(i,before,earned(p))
 p.locator('#returnHome').click();assert snap(p)['inHome']
def enc_idle(p):
 p.wait_for_function("!sproutDebug.snapshot().save.dirty && !sproutDebug.snapshot().save.busy && !document.querySelector('#stage').inert")
def enc_wait(p,expr):
 p.wait_for_function(f"(()=>{{const s=sproutDebug.snapshot();return !!s.encounter&&({expr})}})()")
def visitor_ids(p):
 s=snap(p);return [v['id'] for v in s['visitors']]+[v['id'] for v in s['visitorScreens']]
def enc_stage(p):
 return snap(p)['profile'].get('encounters',{}).get('returningBird',{}).get('stage')
def close_encounter(p):
 if p.locator('#encounterDialog').is_visible():
  p.locator('#encounterClose').click();p.wait_for_timeout(150)
def encounter_observe_scene(b):
 # H01-H04 newcomer, desktop WebGL: clue first (no bird yet), legal
 # planting forms the forest, leave without disturbing, then observe.
 p=b.new_page(viewport={'width':1280,'height':800});errors=[];p.on('pageerror',lambda e:errors.append(str(e)))
 p.goto(url+'?home');p.wait_for_function('window.sproutDebug');enc_idle(p)
 assert snap(p)['inHome'] and p.locator('#encounterCard').is_visible()
 assert p.locator('#encounterClue').inner_text().strip(),'encounter clue must be visible before trigger'
 assert snap(p)['encounter']['canMeet'] is False,snap(p)['encounter']
 p.screenshot(path=out/'encounter-before-desktop.png')
 build(p,1,0,False);build(p,2,0,False)
 enc_wait(p,"s.encounter.canMeet===true");enc_idle(p)
 assert 'fernfin' in visitor_ids(p),visitor_ids(p)
 p.locator('#encounterOpen').click();p.locator('#encounterDialog').wait_for(state='visible')
 assert p.locator('#encounterTitle').inner_text().strip() and p.locator('#encounterStory').inner_text().strip()
 enc_wait(p,"s.profile.encounters?.returningBird?.stage==='met'");enc_idle(p)
 # Leave without disturbing: nothing is forced, meeting stays open.
 p.locator('#encounterLeave').click();p.wait_for_timeout(200)
 assert p.locator('#encounterDialog').is_hidden() and enc_stage(p)=='met'
 p.locator('#encounterOpen').click();p.locator('#encounterDialog').wait_for(state='visible')
 p.locator('#encounterObserve').click()
 enc_wait(p,"s.profile.encounters?.returningBird?.stage==='returned'");enc_idle(p)
 assert snap(p)['profile']['encounters']['returningBird']['choice']=='observe'
 assert 'fernfin:companion' in visitor_ids(p),visitor_ids(p)
 close_encounter(p);p.screenshot(path=out/'encounter-observe-desktop.png')
 p.reload();p.wait_for_function('window.sproutDebug');enc_idle(p)
 assert enc_stage(p)=='returned' and 'fernfin:companion' in visitor_ids(p),visitor_ids(p)
 p.locator('#encounterOpen').click();p.locator('#encounterDialog').wait_for(state='visible')
 assert p.locator('#encounterJournal').inner_text().strip(),'journal must record encounter/choice/aftermath'
 p.screenshot(path=out/'encounter-journal.png');close_encounter(p)
 assert not errors,errors;results.append(dict(device='encounter-observe-desktop',status='PASS'));print(results[-1],flush=True);p.close()
def encounter_shelter_scene(b):
 # H01-H04 existing all-complete v8 save (no encounters field), fallback
 # 390, reduced-motion + low quality: shelter, then really plant the
 # flower that completes a meadow beside the forest.
 profile={'version':8,'journey':{'daily':[],'weekly':[],'seasonal':[]},
  'journal':{'fernfin':{'season':'autumn','time':'day','weather':'clear'}},
  'expeditions':{k:3 for k in ['sunreef','fernveil','reedmirror','frostbloom','emberreach','maple','stardew','oasis']},
  'season':'autumn','world':{'time':'day','weather':'clear'},
  'settings':{'lang':'zh-Hant','sound':False,'reducedMotion':True,'quality':'low'},
  'records':{},'home':{'stage':2,'objects':[['0,0','tree'],['1,0','tree'],['2,0','tree'],['0,1','flower'],['-1,1','flower']]},
  'challenges':{str(i):{'stars':3,'claimed':True} for i in range(8)},'collections':['fernfin']}
 ctx=b.new_context(viewport={'width':390,'height':844},has_touch=True,is_mobile=True)
 p=ctx.new_page();errors=[];p.on('pageerror',lambda e:errors.append(str(e)))
 p.add_init_script(f"if(!localStorage.getItem('sproutweave.2.profile.v1'))localStorage.setItem('sproutweave.2.profile.v1',{json.dumps(json.dumps(profile))})")
 p.goto(url+'?home&fallback');p.wait_for_function('window.sproutDebug');enc_idle(p)
 assert snap(p)['inHome'] and snap(p)['profile']['home']['stage']==2
 enc_wait(p,"s.encounter.canMeet===true")
 assert 'fernfin' in visitor_ids(p),visitor_ids(p)
 p.screenshot(path=out/'encounter-before-fallback.png')
 p.locator('#encounterOpen').click();p.locator('#encounterDialog').wait_for(state='visible')
 enc_wait(p,"s.profile.encounters?.returningBird?.stage==='met'");enc_idle(p)
 p.locator('#encounterShelter').click()
 enc_wait(p,"s.profile.encounters?.returningBird?.stage==='sheltering'");enc_idle(p)
 assert snap(p)['profile']['encounters']['returningBird']['choice']=='shelter'
 close_encounter(p)
 # Real legal planting: third connected flower completes the meadow
 # directly beside the forest row.
 p.locator('[data-tool=flower]').click();build(p,1,1,True)
 enc_wait(p,"s.profile.encounters?.returningBird?.stage==='returned'&&s.encounter.crossHabitat===true");enc_idle(p)
 assert 'fernfin' in visitor_ids(p),visitor_ids(p)
 p.screenshot(path=out/'encounter-shelter-fallback.png')
 p.reload();p.wait_for_function('window.sproutDebug');enc_idle(p)
 assert enc_stage(p)=='returned' and snap(p)['encounter']['crossHabitat'] is True
 assert ['1,1','flower'] in snap(p)['profile']['home']['objects']
 assert not errors,errors;results.append(dict(device='encounter-shelter-fallback',status='PASS'));print(results[-1],flush=True);ctx.close()
def encounter_failure_scene(b):
 # H04 save failure at the choice: met is already saved, observe under
 # quota rejection must not credit returned or change disk; explicit
 # retry after recovery settles exactly once.
 ctx=b.new_context(viewport={'width':1280,'height':800})
 p=ctx.new_page();errors=[];p.on('pageerror',lambda e:errors.append(str(e)))
 p.add_init_script("window.rejectSave=false;const __set=Storage.prototype.setItem;Storage.prototype.setItem=function(k,v){if(window.rejectSave)throw new DOMException('quota','QuotaExceededError');return __set.call(this,k,v)}")
 p.goto(url+'?home');p.wait_for_function('window.sproutDebug');enc_idle(p)
 build(p,1,0,False);build(p,2,0,False)
 enc_wait(p,"s.encounter.canMeet===true");enc_idle(p)
 p.locator('#encounterOpen').click();p.locator('#encounterDialog').wait_for(state='visible')
 enc_wait(p,"s.profile.encounters?.returningBird?.stage==='met'");enc_idle(p)
 before=p.evaluate("localStorage.getItem('sproutweave.2.profile.v1')")
 p.evaluate('window.rejectSave=true');p.locator('#encounterObserve').click()
 p.wait_for_function("!document.querySelector('#stage').inert");p.wait_for_timeout(400)
 assert enc_stage(p)=='met',('failed observe falsely credited',snap(p)['profile'].get('encounters'))
 assert p.evaluate("localStorage.getItem('sproutweave.2.profile.v1')")==before,'failed observe changed disk'
 p.evaluate('window.rejectSave=false')
 if p.locator('#encounterDialog').is_hidden():p.locator('#encounterOpen').click()
 assert p.locator('#encounterDialog').is_visible()
 p.locator('#encounterObserve').click()
 enc_wait(p,"s.profile.encounters?.returningBird?.stage==='returned'");enc_idle(p)
 assert list(snap(p)['profile']['encounters'].keys())==['returningBird']
 disk=json.loads(p.evaluate("localStorage.getItem('sproutweave.2.profile.v1')"))
 assert disk['encounters']['returningBird']['stage']=='returned'
 close_encounter(p);p.reload();p.wait_for_function('window.sproutDebug');enc_idle(p)
 assert enc_stage(p)=='returned' and 'fernfin:companion' in visitor_ids(p),visitor_ids(p)
 assert not errors,errors;results.append(dict(device='encounter-failure-retry',status='PASS'));print(results[-1],flush=True);ctx.close()
try:
 with sync_playwright() as pw:
  opts=dict(args=['--no-sandbox','--enable-unsafe-swiftshader','--use-angle=swiftshader'])
  if os.environ.get('CHROMIUM_PATH'):opts['executable_path']=os.environ['CHROMIUM_PATH']
  b=pw.chromium.launch(**opts)
  for name,w,h,touch,fallback in [('desktop',1280,800,False,False),('portrait',390,844,True,False),('landscape',844,390,True,False),('fallback',390,844,True,True)]:
   p=b.new_page(viewport={'width':w,'height':h},has_touch=touch,is_mobile=touch,device_scale_factor=2 if touch else 1);errors=[];p.on('pageerror',lambda e:errors.append(str(e)))
   p.goto(url+('?fallback' if fallback else ''));p.wait_for_function('window.sproutDebug')
   solve(p,0,touch);assert snap(p)['inHome'],'auto-settle stays, returnHome goes home (U01)'
   # Re-entry: solving the completed challenge again must not re-award.
   level(p,'0');build_solution(p,0,touch);settled(p,"s.profile.challenges['0']?.stars===3")
   assert not snap(p)['inHome'] and p.locator('#claim').is_hidden() and p.locator('#returnHome').is_visible()
   assert len(snap(p)['profile']['challenges'])==1 and earned(p)==1,(name,snap(p)['profile']['challenges'])
   p.locator('#returnHome').click();assert snap(p)['inHome']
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
  encounter_observe_scene(b);encounter_shelter_scene(b);encounter_failure_scene(b)
  # Corrupt and quota exceptions are tested on isolated browser contexts.
  p=b.new_page();p.add_init_script("localStorage.setItem('sproutweave.2.profile.v1','not-json')");p.goto(url+'?home&fallback');p.wait_for_function('window.sproutDebug');assert '無法讀取' in p.locator('#saveStatus').inner_text();build(p,1,0,False);assert p.evaluate("localStorage.getItem('sproutweave.2.profile.v1')")=='not-json';p.close();results.append(dict(device='corrupt-save',status='PASS'))
  p=b.new_page();p.add_init_script("Storage.prototype.setItem=function(){throw new Error('quota')};");p.goto(url+'?home&fallback');p.wait_for_function('window.sproutDebug');build(p,1,0,False);p.wait_for_function("sproutDebug.snapshot().save.issue==='failed'");assert '儲存失敗' in p.locator('#saveStatus').inner_text();p.close();results.append(dict(device='quota-error',status='PASS'))
  b.close()
finally:
 server.shutdown();(out/'home-results.json').write_text(json.dumps(results,indent=2))
