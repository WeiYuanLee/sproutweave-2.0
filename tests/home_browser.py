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

def card_hit(p):
 # Encounter card + open button fully in viewport and really hittable.
 r=p.evaluate("""(()=>{const c=document.querySelector('#encounterCard').getBoundingClientRect(),b=document.querySelector('#encounterOpen');const br=b.getBoundingClientRect();const hit=document.elementFromPoint(br.x+br.width/2,br.y+br.height/2);return{card:{x:c.x,y:c.y,w:c.width,h:c.height},vw:innerWidth,vh:innerHeight,hit:hit===b}})()""")
 assert r['card']['x']>=0 and r['card']['y']>=0 and r['card']['x']+r['card']['w']<=r['vw'] and r['card']['y']+r['card']['h']<=r['vh'],r
 assert r['hit'],('encounterOpen centre not hittable',r)
def set_season(p,value):
 home_select(p,'#season',value);enc_idle(p)
 if p.locator('#homeTools').is_visible():p.locator('#homeToolsClose').click()
def toggle_time(p):
 home_click(p,'#timeToggle');enc_idle(p)
 if p.locator('#homeTools').is_visible():p.locator('#homeToolsClose').click()
def remove_cell(p,x,z,touch):
 p.locator('[data-tool=inspect]').click();tap(p,x,z,touch)
 sel=snap(p)['selected'];assert sel and sel['x']==x and sel['z']==z,(x,z,sel)
 p.locator('#remove').click();enc_idle(p)
def companion_sample(p):
 # True rendered sample: companion in visitorScreens, point in viewport,
 # and a behavior frame exists for it (not only a debug flag).
 p.wait_for_function("(()=>{const s=sproutDebug.snapshot();return s.visitorScreens.some(v=>v.id==='fernfin:companion')&&s.behavior.some(v=>v.id==='fernfin:companion')})()")
 s=snap(p);pt=[v['point'] for v in s['visitorScreens'] if v['id']=='fernfin:companion'][0]
 vw,vh=p.evaluate('[innerWidth,innerHeight]')
 assert 0<=pt[0]<=vw and 0<=pt[1]<=vh,(pt,vw,vh)
def encounter_observe_scene(b):
 # H01-H04 newcomer, desktop WebGL: clue first (no bird yet), legal
 # planting forms the forest, leave without disturbing, then observe.
 p=b.new_page(viewport={'width':1280,'height':800});errors=[];p.on('pageerror',lambda e:errors.append(str(e)))
 p.goto(url+'?home');p.wait_for_function('window.sproutDebug');enc_idle(p);assert not errors,('home first load pageerror',errors)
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
 # ESC closes the dialog and focus returns to the opener, not lost.
 p.keyboard.press('Escape');p.wait_for_timeout(200)
 assert p.locator('#encounterDialog').is_hidden()
 assert p.evaluate("document.activeElement?.id")=='encounterOpen',p.evaluate("document.activeElement?.id")
 p.locator('#encounterOpen').click();p.locator('#encounterDialog').wait_for(state='visible')
 p.locator('#encounterObserve').click()
 # Observe only records the choice: waiting, no companion, no instant reward.
 enc_wait(p,"s.profile.encounters?.returningBird?.stage==='waiting'");enc_idle(p)
 assert snap(p)['profile']['encounters']['returningBird']['choice']=='observe'
 assert 'fernfin:companion' not in visitor_ids(p),visitor_ids(p)
 close_encounter(p);p.screenshot(path=out/'encounter-waiting-desktop.png')
 # Wrong season: present-tense clue, cannot choose, bird not claimed present.
 set_season(p,'summer')
 assert snap(p)['encounter']['clue']=='season',snap(p)['encounter']
 assert snap(p)['encounter'].get('canChoose') is False,snap(p)['encounter']
 assert 'fernfin:companion' not in visitor_ids(p)
 set_season(p,'spring');enc_wait(p,"s.encounter.birdPresent===true")
 # Reasonable inferred revisit: change time of day, then really observe.
 toggle_time(p)
 if p.locator('#observeToggle').get_attribute('aria-pressed')!='true':p.locator('#observeToggle').click()
 enc_wait(p,"s.profile.encounters?.returningBird?.stage==='returned'");enc_idle(p)
 assert 'fernfin:companion' in visitor_ids(p),visitor_ids(p)
 companion_sample(p)
 visits=snap(p)['profile']['encounters']['returningBird']['visits']
 p.screenshot(path=out/'encounter-observe-desktop.png')
 p.reload();p.wait_for_function('window.sproutDebug');enc_idle(p);assert not errors,errors
 assert enc_stage(p)=='returned' and 'fernfin:companion' in visitor_ids(p),visitor_ids(p)
 p.locator('#encounterOpen').click();p.locator('#encounterDialog').wait_for(state='visible')
 assert p.locator('#encounterJournal').inner_text().strip(),'journal must record encounter/choice/aftermath'
 p.screenshot(path=out/'encounter-journal.png');close_encounter(p)
 # Dismantle the forest: history stays, present clue/companion do not lie.
 remove_cell(p,2,0,False)
 assert 'fernfin:companion' not in visitor_ids(p),visitor_ids(p)
 assert snap(p)['encounter']['clue']!='returnedObserve',snap(p)['encounter']
 assert enc_stage(p)=='returned'
 p.locator('[data-tool=tree]').click();build(p,2,0,False);enc_idle(p)
 assert 'fernfin:companion' in visitor_ids(p),visitor_ids(p)
 assert snap(p)['profile']['encounters']['returningBird']['visits']==visits,'restore must not duplicate the return'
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
 p.goto(url+'?home&fallback');p.wait_for_function('window.sproutDebug');enc_idle(p);assert not errors,('old v8 home first load pageerror',errors)
 assert snap(p)['inHome'] and snap(p)['profile']['home']['stage']==2
 card_hit(p)
 enc_wait(p,"s.encounter.canMeet===true")
 assert 'fernfin' in visitor_ids(p),visitor_ids(p)
 p.screenshot(path=out/'encounter-before-fallback.png')
 p.locator('#encounterOpen').click();p.locator('#encounterDialog').wait_for(state='visible')
 enc_wait(p,"s.profile.encounters?.returningBird?.stage==='met'");enc_idle(p)
 p.locator('#encounterShelter').click()
 enc_wait(p,"s.profile.encounters?.returningBird?.stage==='sheltering'");enc_idle(p)
 assert snap(p)['profile']['encounters']['returningBird']['choice']=='shelter'
 p.keyboard.press('Escape');p.wait_for_timeout(200);assert p.locator('#encounterDialog').is_hidden()
 # Far-away flower (legal stage-2 cell, adjacent to no tree/existing
 # flower) must NOT complete the shelter: improvement has to land on
 # the real forest-edge meadow.
 p.locator('[data-tool=flower]').click();build(p,3,1,True);enc_idle(p);p.wait_for_timeout(300)
 assert enc_stage(p)=='sheltering',('far flower falsely completed shelter',snap(p)['profile']['encounters'])
 assert snap(p)['encounter']['crossHabitat'] is False,snap(p)['encounter']
 # Third connected flower beside the forest row is the real improvement.
 build(p,1,1,True)
 enc_wait(p,"s.profile.encounters?.returningBird?.stage==='returned'&&s.encounter.crossHabitat===true");enc_idle(p)
 assert 'fernfin' in visitor_ids(p),visitor_ids(p)
 p.screenshot(path=out/'encounter-shelter-fallback.png')
 p.reload();p.wait_for_function('window.sproutDebug');enc_idle(p)
 assert enc_stage(p)=='returned' and snap(p)['encounter']['crossHabitat'] is True
 assert ['1,1','flower'] in snap(p)['profile']['home']['objects']
 # HUD hit/viewport at 320 portrait and landscape.
 p.set_viewport_size({'width':320,'height':568});p.wait_for_timeout(300);card_hit(p)
 p.set_viewport_size({'width':844,'height':390});p.wait_for_timeout(300);card_hit(p)
 p.screenshot(path=out/'encounter-shelter-landscape.png')
 assert not errors,errors;results.append(dict(device='encounter-shelter-fallback',status='PASS'));print(results[-1],flush=True);ctx.close()
def encounter_failure_scene(b):
 # H04 save failure at the choice: met is already saved, observe under
 # quota rejection must not credit returned or change disk; explicit
 # retry after recovery settles exactly once.
 ctx=b.new_context(viewport={'width':1280,'height':800})
 p=ctx.new_page();errors=[];p.on('pageerror',lambda e:errors.append(str(e)))
 p.add_init_script("window.rejectSave=false;const __set=Storage.prototype.setItem;Storage.prototype.setItem=function(k,v){if(window.rejectSave)throw new DOMException('quota','QuotaExceededError');return __set.call(this,k,v)}")
 p.goto(url+'?home');p.wait_for_function('window.sproutDebug');enc_idle(p);assert not errors,('home first load pageerror',errors)
 build(p,1,0,False);build(p,2,0,False)
 enc_wait(p,"s.encounter.canMeet===true");enc_idle(p)
 p.locator('#encounterOpen').click();p.locator('#encounterDialog').wait_for(state='visible')
 enc_wait(p,"s.profile.encounters?.returningBird?.stage==='met'");enc_idle(p)
 before=p.evaluate("localStorage.getItem('sproutweave.2.profile.v1')")
 p.evaluate('window.rejectSave=true');p.locator('#encounterObserve').click()
 p.wait_for_function("!document.querySelector('#stage').inert");p.wait_for_timeout(400)
 assert enc_stage(p)=='met',('failed observe falsely credited',snap(p)['profile'].get('encounters'))
 assert p.evaluate("localStorage.getItem('sproutweave.2.profile.v1')")==before,'failed observe changed disk'
 assert p.locator('#encounterRetry').is_visible(),'explicit retry must be offered after failure'
 p.evaluate('window.rejectSave=false')
 p.locator('#encounterRetry').click()
 enc_wait(p,"s.profile.encounters?.returningBird?.stage==='waiting'");enc_idle(p)
 assert list(snap(p)['profile']['encounters'].keys())==['returningBird'],'retry must settle exactly once'
 disk=json.loads(p.evaluate("localStorage.getItem('sproutweave.2.profile.v1')"))
 assert disk['encounters']['returningBird']['stage']=='waiting'
 assert 'fernfin:companion' not in visitor_ids(p),'waiting is not yet a return'
 close_encounter(p)
 toggle_time(p)
 if p.locator('#observeToggle').get_attribute('aria-pressed')!='true':p.locator('#observeToggle').click()
 enc_wait(p,"s.profile.encounters?.returningBird?.stage==='returned'");enc_idle(p)
 companion_sample(p)
 p.reload();p.wait_for_function('window.sproutDebug');enc_idle(p);assert not errors,errors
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
