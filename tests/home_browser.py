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
def meadow_component(p,cell='1,1'):
 # Actual connected flower component containing cell, from real objects.
 flowers={k for k,t in snap(p)['objects'] if t=='flower'}
 if cell not in flowers:return []
 seen={cell};front=[cell]
 while front:
  x,z=map(int,front.pop().split(','))
  for n in (f'{x+1},{z}',f'{x-1},{z}',f'{x},{z+1}',f'{x},{z-1}'):
   if n in flowers and n not in seen:seen.add(n);front.append(n)
 return sorted(seen)
def close_encounter(p):
 if p.locator('#encounterDialog').is_visible():
  p.locator('#encounterClose').click();p.wait_for_timeout(150)

def card_hit(p,btn='#encounterOpen',label='clue'):
 # Real hit evidence: card/button/mission/newDiscovery rects, pairwise
 # overlaps, and the actual elementFromPoint id at the button centre.
 r=p.evaluate("""(sel=>{const rect=e=>{const r=e.getBoundingClientRect();return{x:r.x,y:r.y,w:r.width,h:r.height}};
  const card=document.querySelector('#encounterCard'),b=document.querySelector(sel),m=document.querySelector('.mission'),nd=document.querySelector('#newDiscovery');
  const cr=rect(card),br=rect(b),mr=rect(m),nr=nd.hidden?null:rect(nd);
  const overlap=(a,c)=>c?Math.max(0,Math.min(a.x+a.w,c.x+c.w)-Math.max(a.x,c.x))*Math.max(0,Math.min(a.y+a.h,c.y+c.h)-Math.max(a.y,c.y)):0;
  const hit=document.elementFromPoint(br.x+br.w/2,br.y+br.h/2);
  return{card:cr,btn:br,mission:mr,newDiscovery:nr,overlapCardMission:overlap(cr,mr),overlapCardDiscovery:overlap(cr,nr),
   vw:innerWidth,vh:innerHeight,hitId:hit?.id||null,hitTag:hit?.tagName||null}})""",btn)
 print({'card_hit':label,**r},flush=True)
 assert r['btn']['x']>=0 and r['btn']['y']>=0 and r['btn']['x']+r['btn']['w']<=r['vw'] and r['btn']['y']+r['btn']['h']<=r['vh'],(label,r)
 assert r['btn']['h']>=44,(label,'encounter button under 44px',r)
 assert r['hitId']==btn[1:],(label,'centre hit is not the button',r)
 assert r['overlapCardDiscovery']==0,(label,'newDiscovery banner overlaps encounter card',r)
 return r
def notices_stacked(p,label,shot):
 # Both notices truly active at once (discovery banner + toast): measure
 # immediately, never wait for either to disappear. They must not overlap
 # and both must stay inside the viewport (layoutNotices stacks the
 # discovery above the toast).
 p.wait_for_function("(()=>{const nd=document.querySelector('#newDiscovery'),t=document.querySelector('#toast');return !nd.hidden&&nd.textContent.trim()&&t.classList.contains('visible')&&t.textContent.trim()})()",timeout=4000)
 r=p.evaluate("""(()=>{const rect=e=>{const r=e.getBoundingClientRect();return{x:r.x,y:r.y,w:r.width,h:r.height}};
  const nd=document.querySelector('#newDiscovery'),t=document.querySelector('#toast');
  const nr=rect(nd),tr=rect(t);
  const overlap=Math.max(0,Math.min(nr.x+nr.w,tr.x+tr.w)-Math.max(nr.x,tr.x))*Math.max(0,Math.min(nr.y+nr.h,tr.y+tr.h)-Math.max(nr.y,tr.y));
  return{newDiscovery:nr,toast:tr,overlap,vw:innerWidth,vh:innerHeight,
   discoveryText:nd.textContent.trim(),toastText:t.textContent.trim()}})()""")
 print({'notices':label,**r},flush=True)
 assert r['overlap']==0,(label,'toast overlaps newDiscovery',r)
 for name in ('newDiscovery','toast'):
  q=r[name];assert q['w']>0 and q['h']>0 and q['x']>=0 and q['y']>=0 and q['x']+q['w']<=r['vw'] and q['y']+q['h']<=r['vh'],(label,name+' outside viewport',r)
 p.screenshot(path=out/shot)
 return r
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
  'records':{},'home':{'stage':2,'objects':[['0,0','tree'],['1,0','tree'],['2,0','tree'],['-2,-1','flower'],['-3,-1','flower']]},
  'challenges':{str(i):{'stars':3,'claimed':True} for i in range(8)},'collections':['fernfin']}
 ctx=b.new_context(viewport={'width':390,'height':844},has_touch=True,is_mobile=True)
 p=ctx.new_page();errors=[];p.on('pageerror',lambda e:errors.append(str(e)))
 p.add_init_script(f"if(!localStorage.getItem('sproutweave.2.profile.v1'))localStorage.setItem('sproutweave.2.profile.v1',{json.dumps(json.dumps(profile))})")
 p.goto(url+'?home&fallback');p.wait_for_function('window.sproutDebug');enc_idle(p);assert not errors,('old v8 home first load pageerror',errors)
 assert snap(p)['inHome'] and snap(p)['profile']['home']['stage']==2
 card_hit(p,label='shelter-390-clue');p.screenshot(path=out/'encounter-card-390-clue.png')
 enc_wait(p,"s.encounter.canMeet===true")
 assert 'fernfin' in visitor_ids(p),visitor_ids(p)
 p.screenshot(path=out/'encounter-before-fallback.png')
 p.locator('#encounterOpen').click();p.locator('#encounterDialog').wait_for(state='visible')
 enc_wait(p,"s.profile.encounters?.returningBird?.stage==='met'");enc_idle(p)
 p.locator('#encounterShelter').click()
 enc_wait(p,"s.profile.encounters?.returningBird?.stage==='sheltering'");enc_idle(p)
 assert snap(p)['profile']['encounters']['returningBird']['choice']=='shelter'
 p.keyboard.press('Escape');p.wait_for_timeout(200);assert p.locator('#encounterDialog').is_hidden()
 # Far-away flower at (3,-1): legal stage-2 cell, four-directionally
 # adjacent to no tree, no existing flower, and none of (1,1)/(2,1)/(1,2),
 # so the patch below really is 1 -> 2 -> 3 connected flowers. It must
 # NOT complete the shelter: improvement has to land on the real
 # forest-edge meadow.
 p.locator('[data-tool=flower]').click();build(p,3,-1,True);enc_idle(p);p.wait_for_timeout(300)
 assert enc_stage(p)=='sheltering',('far flower falsely completed shelter',snap(p)['profile']['encounters'])
 assert snap(p)['encounter']['crossHabitat'] is False,snap(p)['encounter']
 # One adjacent lone flower is not yet a meadow: still sheltering.
 build(p,1,1,True);enc_idle(p);p.wait_for_timeout(300)
 comp=meadow_component(p);print({'meadow_component':comp,'size':len(comp)},flush=True)
 assert comp==['1,1'],('lone flower component must be exactly 1 cell',comp)
 assert enc_stage(p)=='sheltering',('lone adjacent flower falsely completed shelter',snap(p)['profile']['encounters'])
 assert snap(p)['encounter']['crossHabitat'] is False,snap(p)['encounter']
 build(p,2,1,True);enc_idle(p);p.wait_for_timeout(300)
 comp=meadow_component(p);print({'meadow_component':comp,'size':len(comp)},flush=True)
 assert comp==['1,1','2,1'],('two-flower component must be exactly 2 cells',comp)
 assert enc_stage(p)=='sheltering',('two-flower patch falsely completed shelter',snap(p)['profile']['encounters'])
 assert snap(p)['encounter']['crossHabitat'] is False,snap(p)['encounter']
 # Third connected flower makes a real >=3 meadow joined to the forest.
 build(p,1,2,True)
 comp=meadow_component(p);print({'meadow_component':comp,'size':len(comp)},flush=True)
 assert comp==['1,1','1,2','2,1'],('meadow component must be exactly 3 cells',comp)
 enc_wait(p,"s.profile.encounters?.returningBird?.stage==='returned'&&s.encounter.crossHabitat===true");enc_idle(p)
 assert 'fernfin' in visitor_ids(p),visitor_ids(p)
 if p.locator('#observeToggle').get_attribute('aria-pressed')!='true':p.locator('#observeToggle').click()
 p.wait_for_timeout(300);card_hit(p,label='shelter-390-observing');p.screenshot(path=out/'encounter-shelter-fallback.png')
 visits=snap(p)['profile']['encounters']['returningBird']['visits']
 p.reload();p.wait_for_function('window.sproutDebug');enc_idle(p)
 assert enc_stage(p)=='returned' and snap(p)['encounter']['crossHabitat'] is True
 assert ['1,1','flower'] in snap(p)['profile']['home']['objects']
 # Dismantle one meadow flower: route/cross-habitat must drop, history stays.
 remove_cell(p,1,2,True)
 comp=meadow_component(p);print({'meadow_component':comp,'size':len(comp)},flush=True)
 assert comp==['1,1','2,1'],('dismantled meadow must drop back to 2 cells',comp)
 assert snap(p)['encounter']['crossHabitat'] is False,snap(p)['encounter']
 assert enc_stage(p)=='returned'
 p.locator('[data-tool=flower]').click();build(p,1,2,True);enc_idle(p)
 comp=meadow_component(p);print({'meadow_component':comp,'size':len(comp)},flush=True)
 assert len(comp)==3,('restored meadow must be 3 cells again',comp)
 assert snap(p)['encounter']['crossHabitat'] is True,snap(p)['encounter']
 assert snap(p)['profile']['encounters']['returningBird']['visits']==visits,'restore must not duplicate the return'
 # HUD hit/viewport at 320 portrait and landscape, with readable shots.
 p.set_viewport_size({'width':320,'height':568});p.wait_for_timeout(300);card_hit(p,label='shelter-320')
 p.screenshot(path=out/'encounter-card-320.png')
 p.set_viewport_size({'width':844,'height':390});p.wait_for_timeout(300);card_hit(p,label='shelter-844-landscape')
 p.screenshot(path=out/'encounter-shelter-landscape.png')
 assert not errors,errors;results.append(dict(device='encounter-shelter-fallback',status='PASS'));print(results[-1],flush=True);ctx.close()
def encounter_failure_scene(b):
 # H04 save failure at the choice: met is already saved, observe under
 # quota rejection must not credit returned or change disk; explicit
 # retry after recovery settles exactly once.
 ctx=b.new_context(viewport={'width':1280,'height':800})
 p=ctx.new_page();errors=[];p.on('pageerror',lambda e:errors.append(str(e)))
 p.add_init_script("""window.rejectSave=false;window.rejectReturned=false;
  window.returnedWrites=0;window.ordinaryWrites=0;
  const __set=Storage.prototype.setItem;
  Storage.prototype.setItem=function(k,v){
   if(window.rejectSave)throw new DOMException('quota','QuotaExceededError');
   if(k==='sproutweave.2.profile.v1'){try{const prof=JSON.parse(v);
     if(prof?.encounters?.returningBird?.stage==='returned'){window.returnedWrites++;
       if(window.rejectReturned)throw new DOMException('quota','QuotaExceededError')}
     else window.ordinaryWrites++;
    }catch(e){if(e?.name==='QuotaExceededError')throw e}}
   return __set.call(this,k,v)}""")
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
 # Dialog is still open (modal): bottom-card retry is behind it, so first
 # prove the bottom retry is visible/hittable once the dialog closes,
 # then use the real visible modal retry to settle exactly once.
 p.keyboard.press('Escape');p.wait_for_timeout(200);assert p.locator('#encounterDialog').is_hidden()
 assert p.locator('#encounterRetry').is_visible(),'bottom retry must show after failure'
 card_hit(p,btn='#encounterRetry',label='failure-bottom-retry')
 p.locator('#encounterOpen').click();p.locator('#encounterDialog').wait_for(state='visible')
 assert p.locator('#encounterDialogRetry').is_visible(),'modal retry must show after failure'
 p.keyboard.press('Escape');p.wait_for_timeout(200);assert p.locator('#encounterDialog').is_hidden()
 home_click(p,'#weatherToggle')
 if p.locator('#homeTools').is_visible():p.locator('#homeToolsClose').click()
 p.wait_for_timeout(400)
 assert snap(p)['save']['dirty'] is True,('failed ordinary write must stay dirty',snap(p)['save'])
 p.evaluate('window.rejectSave=false')
 home_click(p,'#weatherToggle')
 if p.locator('#homeTools').is_visible():p.locator('#homeToolsClose').click()
 enc_idle(p)
 assert snap(p)['save']['dirty'] is False,('ordinary success after failure must clear dirty',snap(p)['save'])
 p.locator('#encounterOpen').click();p.locator('#encounterDialog').wait_for(state='visible')
 p.locator('#encounterDialogRetry').click()
 enc_wait(p,"s.profile.encounters?.returningBird?.stage==='waiting'");enc_idle(p)
 assert list(snap(p)['profile']['encounters'].keys())==['returningBird'],'retry must settle exactly once'
 disk=json.loads(p.evaluate("localStorage.getItem('sproutweave.2.profile.v1')"))
 assert disk['encounters']['returningBird']['stage']=='waiting'
 assert 'fernfin:companion' not in visitor_ids(p),'waiting is not yet a return'
 close_encounter(p)
 # Completion-transaction reject, selectively: only writes whose profile
 # carries returningBird.stage==='returned' are rejected (and counted);
 # ordinary environment/build saves must still succeed, proving the
 # latch rather than a global save outage.
 seed_before=earned(p)
 visits=snap(p)['profile']['encounters']['returningBird']['visits']
 time_before=json.loads(p.evaluate("localStorage.getItem('sproutweave.2.profile.v1')"))['world']['time']
 p.evaluate('window.rejectReturned=true;window.returnedWrites=0;window.ordinaryWrites=0')
 toggle_time(p)  # legal environment change; ordinary save succeeds
 disk=json.loads(p.evaluate("localStorage.getItem('sproutweave.2.profile.v1')"))
 assert disk['world']['time']!=time_before,('ordinary time save must succeed under selective reject',disk['world'])
 assert disk['encounters']['returningBird']['stage']=='waiting'
 if p.locator('#observeToggle').get_attribute('aria-pressed')!='true':p.locator('#observeToggle').click()
 p.wait_for_function("!document.querySelector('#stage').inert");p.wait_for_timeout(400)
 attempts=p.evaluate('window.returnedWrites')
 assert attempts>=1,('completion write was never attempted',attempts)
 assert enc_stage(p)=='waiting',('rejected completion falsely credited',snap(p)['profile']['encounters'])
 assert snap(p)['profile']['encounters']['returningBird']['visits']==visits
 assert 'fernfin:companion' not in visitor_ids(p),visitor_ids(p)
 disk=json.loads(p.evaluate("localStorage.getItem('sproutweave.2.profile.v1')"))
 assert disk['encounters']['returningBird']['stage']=='waiting' and disk['encounters']['returningBird']['visits']==visits
 assert p.locator('#encounterRetry').is_visible(),'completion failure must latch explicit retry'
 card_hit(p,btn='#encounterRetry',label='failure-completion-retry');p.screenshot(path=out/'encounter-failure-retry.png')
 # Keep rejecting returned writes: legal weather/build ordinary saves
 # succeed, but the latch must not auto-retry the completion.
 home_click(p,'#weatherToggle')
 if p.locator('#homeTools').is_visible():p.locator('#homeToolsClose').click()
 enc_idle(p)
 p.locator('[data-tool=flower]').click();build(p,-1,0,False);enc_idle(p);p.wait_for_timeout(400)
 disk=json.loads(p.evaluate("localStorage.getItem('sproutweave.2.profile.v1')"))
 assert ['-1,0','flower'] in disk['home']['objects'],'ordinary build save must succeed under selective reject'
 assert p.evaluate('window.returnedWrites')==attempts,('latched failure auto-retried on input',attempts,p.evaluate('window.returnedWrites'))
 assert enc_stage(p)=='waiting' and 'fernfin:companion' not in visitor_ids(p)
 # Stale-condition retry: wrong season must not false-succeed and must
 # clear the stale latch so the player can re-solve under valid terms.
 set_season(p,'summer')
 assert p.locator('#encounterRetry').is_visible(),'latch must survive until explicit retry'
 p.locator('#encounterRetry').click();p.wait_for_timeout(400)
 assert enc_stage(p)=='waiting',('stale retry falsely succeeded',snap(p)['profile']['encounters'])
 assert snap(p)['encounter'].get('failed') is None or p.locator('#encounterRetry').is_hidden(),('stale latch must clear',snap(p)['encounter'])
 assert p.evaluate('window.returnedWrites')==attempts,'stale retry must not write returned'
 # Same valid environment, second latch: keep rejecting returned writes
 # while restoring spring, so the re-solve attempt itself is rejected and
 # latches again under valid conditions.
 assert p.evaluate('window.rejectReturned') is True
 set_season(p,'spring');enc_wait(p,"s.encounter.birdPresent===true")
 p.wait_for_function("!document.querySelector('#stage').inert");p.wait_for_timeout(400)
 attempts2=p.evaluate('window.returnedWrites')
 assert attempts2>attempts,('valid-environment re-solve was never attempted',attempts,attempts2)
 assert enc_stage(p)=='waiting' and snap(p)['profile']['encounters']['returningBird']['visits']==visits
 assert p.locator('#encounterRetry').is_visible(),'second failure must latch explicit retry'
 # Save race regression: the ordinary spring persist landed on disk, only
 # the critical returned write was rejected. Dirty must clear (ordinary
 # generation), while issue/latch keep the real critical failure visible.
 enc_idle(p)
 disk=json.loads(p.evaluate("localStorage.getItem('sproutweave.2.profile.v1')"))
 assert disk['season']=='spring',('ordinary spring persist must land',disk['season'])
 assert disk['encounters']['returningBird']['stage']=='waiting'
 save=snap(p)['save'];print('save-race',save,'attempts',attempts2,flush=True)
 assert save['dirty'] is False,('ordinary success must clear dirty despite critical failure',save)
 assert save['issue']=='failed',('critical failure must stay visible',save)
 assert snap(p)['encounter'].get('failed')=='completeObserve',snap(p)['encounter']
 # Release the rejection but keep the latch: a legal ordinary operation
 # (weather) persists normally and must NOT auto-return or write returned.
 p.evaluate('window.rejectReturned=false')
 ordinary_before=p.evaluate('window.ordinaryWrites')
 weather_before=json.loads(p.evaluate("localStorage.getItem('sproutweave.2.profile.v1')"))['world']['weather']
 home_click(p,'#weatherToggle')
 if p.locator('#homeTools').is_visible():p.locator('#homeToolsClose').click()
 enc_idle(p);p.wait_for_timeout(400)
 disk=json.loads(p.evaluate("localStorage.getItem('sproutweave.2.profile.v1')"))
 assert disk['world']['weather']!=weather_before,('ordinary weather save must succeed after release',disk['world'])
 assert p.evaluate('window.ordinaryWrites')>ordinary_before,'ordinary persist must be counted separately'
 assert p.evaluate('window.returnedWrites')==attempts2,('latched completion auto-retried after release',attempts2,p.evaluate('window.returnedWrites'))
 assert enc_stage(p)=='waiting' and disk['encounters']['returningBird']['stage']=='waiting'
 assert snap(p)['profile']['encounters']['returningBird']['visits']==visits
 assert 'fernfin:companion' not in visitor_ids(p),visitor_ids(p)
 # Explicit retry in the same valid environment completes exactly once.
 assert p.locator('#encounterRetry').is_visible()
 p.locator('#encounterRetry').click()
 enc_wait(p,"s.profile.encounters?.returningBird?.stage==='returned'");enc_idle(p)
 assert p.evaluate('window.returnedWrites')>attempts2,'explicit retry must write returned'
 assert snap(p)['profile']['encounters']['returningBird']['visits']==visits+1,'re-solve settles exactly once'
 assert earned(p)==seed_before,('encounter must not change seeds',seed_before,earned(p))
 companion_sample(p)
 p.reload();p.wait_for_function('window.sproutDebug');enc_idle(p);assert not errors,errors
 assert enc_stage(p)=='returned' and 'fernfin:companion' in visitor_ids(p),visitor_ids(p)
 assert earned(p)==seed_before
 assert not errors,errors;results.append(dict(device='encounter-failure-retry',status='PASS'));print(results[-1],flush=True);ctx.close()
def encounter_mobile_webgl_scene(b):
 # Phone WebGL (not fallback): newcomer waiting -> revisit -> companion.
 ctx=b.new_context(viewport={'width':390,'height':844},has_touch=True,is_mobile=True)
 p=ctx.new_page();errors=[];p.on('pageerror',lambda e:errors.append(str(e)))
 p.goto(url+'?home');p.wait_for_function('window.sproutDebug');enc_idle(p);assert not errors,('mobile WebGL home first load pageerror',errors)
 assert snap(p)['mode']=='WebGL',snap(p)['mode']
 card_hit(p,label='mobile-webgl-390-clue')
 build(p,1,0,True);build(p,2,0,True)
 enc_wait(p,"s.encounter.canMeet===true");enc_idle(p)
 p.locator('#encounterOpen').click();p.locator('#encounterDialog').wait_for(state='visible')
 enc_wait(p,"s.profile.encounters?.returningBird?.stage==='met'");enc_idle(p)
 p.locator('#encounterObserve').click()
 enc_wait(p,"s.profile.encounters?.returningBird?.stage==='waiting'");enc_idle(p)
 assert 'fernfin:companion' not in visitor_ids(p),visitor_ids(p)
 close_encounter(p);card_hit(p,label='mobile-webgl-390-waiting')
 p.screenshot(path=out/'encounter-mobile-webgl-waiting.png')
 toggle_time(p)
 if p.locator('#observeToggle').get_attribute('aria-pressed')!='true':p.locator('#observeToggle').click()
 enc_wait(p,"s.profile.encounters?.returningBird?.stage==='returned'")
 # Return notify (toast) lands while the time-change discovery banner is
 # still active: both must be readable, stacked, non-overlapping.
 notices_stacked(p,'mobile-webgl-returned','encounter-notices-mobile.png')
 enc_idle(p)
 companion_sample(p);card_hit(p,label='mobile-webgl-390-returned')
 p.screenshot(path=out/'encounter-mobile-webgl-returned.png')
 assert not errors,errors;results.append(dict(device='encounter-mobile-webgl',status='PASS'));print(results[-1],flush=True);ctx.close()

def encounter_shelter_motion_scene(b):
 # Normal-motion shelter (390 fallback, no reduced motion): after the
 # shelter return, observing must show the real fernfin behavior frame
 # entering an actual meadow cell, not only crossHabitat metadata. The
 # reduced-motion 2.5D static equivalent stays in the shelter scene.
 profile={'version':8,'journey':{'daily':[],'weekly':[],'seasonal':[]},
  'journal':{'fernfin':{'season':'autumn','time':'day','weather':'clear'}},
  'expeditions':{k:3 for k in ['sunreef','fernveil','reedmirror','frostbloom','emberreach','maple','stardew','oasis']},
  'season':'autumn','world':{'time':'day','weather':'clear'},
  'settings':{'lang':'zh-Hant','sound':False,'reducedMotion':False,'quality':'low'},
  'records':{},'home':{'stage':2,'objects':[['0,0','tree'],['1,0','tree'],['2,0','tree'],['1,1','flower'],['2,1','flower']]},
  'challenges':{str(i):{'stars':3,'claimed':True} for i in range(8)},'collections':['fernfin']}
 ctx=b.new_context(viewport={'width':390,'height':844},has_touch=True,is_mobile=True,reduced_motion='no-preference')
 p=ctx.new_page();errors=[];p.on('pageerror',lambda e:errors.append(str(e)))
 p.add_init_script(f"if(!localStorage.getItem('sproutweave.2.profile.v1'))localStorage.setItem('sproutweave.2.profile.v1',{json.dumps(json.dumps(profile))})")
 p.goto(url+'?home&fallback');p.wait_for_function('window.sproutDebug');enc_idle(p);assert not errors,('motion shelter first load pageerror',errors)
 assert snap(p)['art']['reduced'] is False,('scene must run normal motion',snap(p)['art'])
 enc_wait(p,"s.encounter.canMeet===true")
 assert 'fernfin' in visitor_ids(p),visitor_ids(p)
 p.locator('#encounterOpen').click();p.locator('#encounterDialog').wait_for(state='visible')
 enc_wait(p,"s.profile.encounters?.returningBird?.stage==='met'");enc_idle(p)
 p.locator('#encounterShelter').click()
 enc_wait(p,"s.profile.encounters?.returningBird?.stage==='sheltering'");enc_idle(p)
 p.keyboard.press('Escape');p.wait_for_timeout(200);assert p.locator('#encounterDialog').is_hidden()
 # Third connected flower completes the real >=3 meadow beside the forest.
 p.locator('[data-tool=flower]').click();build(p,1,2,True)
 enc_wait(p,"s.profile.encounters?.returningBird?.stage==='returned'&&s.encounter.crossHabitat===true");enc_idle(p)
 assert meadow_component(p)==['1,1','1,2','2,1'],meadow_component(p)
 if p.locator('#observeToggle').get_attribute('aria-pressed')!='true':p.locator('#observeToggle').click()
 # Sample the true behavior frame: fernfin cell enters a meadow cell.
 p.wait_for_function("(()=>{const f=sproutDebug.snapshot().behavior.find(v=>v.id==='fernfin');return !!f&&['1,1','2,1','1,2'].includes(f.cell)})()",timeout=25000)
 frame=[v for v in snap(p)['behavior'] if v['id']=='fernfin'][0]
 print({'shelter_motion_frame':frame},flush=True)
 assert frame['cell'] in ('1,1','2,1','1,2'),frame
 p.screenshot(path=out/'encounter-shelter-motion.png')
 assert not errors,errors;results.append(dict(device='encounter-shelter-motion',status='PASS'));print(results[-1],flush=True);ctx.close()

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
  encounter_observe_scene(b);encounter_shelter_scene(b);encounter_failure_scene(b);encounter_mobile_webgl_scene(b);encounter_shelter_motion_scene(b)
  # Corrupt and quota exceptions are tested on isolated browser contexts.
  p=b.new_page();p.add_init_script("localStorage.setItem('sproutweave.2.profile.v1','not-json')");p.goto(url+'?home&fallback');p.wait_for_function('window.sproutDebug');assert '無法讀取' in p.locator('#saveStatus').inner_text();build(p,1,0,False);assert p.evaluate("localStorage.getItem('sproutweave.2.profile.v1')")=='not-json';p.close();results.append(dict(device='corrupt-save',status='PASS'))
  p=b.new_page();p.add_init_script("Storage.prototype.setItem=function(){throw new Error('quota')};");p.goto(url+'?home&fallback');p.wait_for_function('window.sproutDebug');build(p,1,0,False);p.wait_for_function("sproutDebug.snapshot().save.issue==='failed'");assert '儲存失敗' in p.locator('#saveStatus').inner_text();p.close();results.append(dict(device='quota-error',status='PASS'))
  b.close()
finally:
 server.shutdown();(out/'home-results.json').write_text(json.dumps(results,indent=2))
