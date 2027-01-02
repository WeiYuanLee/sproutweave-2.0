"""Expeditions: five + three islands, auto-settle/next-island (U01-U03), card art, persistence."""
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
missions=[('sunreef','tropical',[(-1,-1),(2,1),(3,1)]),('fernveil','forest',[(-1,-1),(1,1)]),('reedmirror','wetland',[(-3,0),(3,0)]),('frostbloom','snow',[(0,0),(0,1),(0,3)]),('emberreach','volcanic',[(0,-1),(2,-1),(1,0),(1,1)])]
scenes=json.loads((root/'tests/fixtures/expedition28-scenes.json').read_text());new_results=[]
def put(p,touch,pos):
 x,z=pos;collapse(p)
 for attempt in range(5):
  sx,sy=p.evaluate(f'sproutDebug.cellScreen({x},{z})');(p.touchscreen.tap if touch else p.mouse.click)(sx,sy);p.wait_for_timeout(250)
  if snap(p)['pending']=={'x':x,'z':z}:break
  # visible prop may occlude target cell: rotate camera ~90deg and retry (finite)
  box=p.locator('#stage').bounding_box();cx,cy=box['x']+box['width']/2,box['y']+box['height']/2
  if touch:
   cdp=p.context.new_cdp_session(p)
   cdp.send('Input.dispatchTouchEvent',{'type':'touchStart','touchPoints':[{'x':cx,'y':cy,'id':1}]})
   cdp.send('Input.dispatchTouchEvent',{'type':'touchMove','touchPoints':[{'x':cx+175,'y':cy,'id':1}]})
   cdp.send('Input.dispatchTouchEvent',{'type':'touchEnd','touchPoints':[]})
  else:
   p.mouse.move(cx,cy);p.mouse.down();p.mouse.move(cx+175,cy,steps=10);p.mouse.up()
  p.wait_for_timeout(300)
 assert snap(p)['pending']=={'x':x,'z':z},(pos,snap(p)['pending'],snap(p)['selected'])
 p.locator('#place').click()
def enter(p,id):
 assert snap(p)['inHome'];p.locator('#homeExpeditionOpen').click();assert p.locator('.expedition-card').count()==8;p.wait_for_function("(()=>{const a=[...document.querySelectorAll('.expedition-card img')];return a.length===3&&a.every(i=>i.complete&&i.naturalWidth===480&&i.naturalHeight===240)})()");imgs=p.evaluate("[...document.querySelectorAll('.expedition-card img')].map(i=>[i.naturalWidth,i.naturalHeight])");assert imgs==[[480,240]]*3,imgs
 rects=p.evaluate("[...document.querySelectorAll('.expedition-card img')].map(i=>{const r=i.getBoundingClientRect(),c=i.closest('.expedition-card').getBoundingClientRect();return{w:r.width,h:r.height,inside:r.left>=c.left-1&&r.right<=c.right+1&&r.top>=c.top-1&&r.bottom<=c.bottom+1}})")
 assert all(abs(r['w']/r['h']-2)<0.05 and r['inside'] for r in rects),rects;p.locator(f'.expedition-card[data-expedition-id="{id}"]').click();assert snap(p)['challenge']['special']=={'kind':'expedition','id':id};assert snap(p)['biome']==id
def run_new(p,name,touch):
 # U02 chain: maple is entered from the map; stardew/oasis are arrived at
 # by really clicking #nextChallenge on the previous island (old five are
 # already complete, so next = first unfinished in EXPEDITIONS order).
 base=snap(p);assert base['inHome'];day=base['world']['time']
 for idx,f in enumerate(scenes):
  id=f['id'];row={'device':name,'id':id,'status':'FAIL'};new_results.append(row)
  try:
   n=len(snap(p)['profile']['expeditions']);assert n==5+idx,(name,id,n);before=earned(p)
   if idx==0:enter(p,id)
   else:assert not snap(p)['inHome'] and snap(p)['challenge']['special']=={'kind':'expedition','id':id} and snap(p)['biome']==id,(name,id,snap(p)['challenge'])
   if id=='stardew':assert snap(p)['world']['time']=='night' and p.locator('#stage').get_attribute('data-time')=='night'
   p.screenshot(path=out/f'new-{id}-{name}-before.jpg',type='jpeg',quality=75,scale='css')
   for pos in f['prefix']+[f['bad']]:put(p,touch,pos)
   bad=snap(p);assert bad['challenge']['stars']==1 and not bad['challenge']['complete'] and p.locator('#claim').is_hidden() and p.locator('#returnHome').is_hidden() and p.locator('#nextChallenge').is_hidden();collapse(p,True);assert p.locator('#objective').is_visible() and p.locator('#objective').inner_text().strip();assert '未達成' in p.locator('#objectiveStatus').inner_text();p.screenshot(path=out/f'new-{id}-{name}-bad.jpg',type='jpeg',quality=75,scale='css');collapse(p)
   p.locator('#undo').click();put(p,touch,f['good']);good=snap(p);assert good['challenge']['complete'] and good['challenge']['stars']==3
   settled(p,f"s.profile.expeditions['{id}']===3");collapse(p)
   # Auto-settled in place (stay on island): seed exactly once, no claim
   # button, return/next shown only after true settlement.
   assert not snap(p)['inHome'] and snap(p)['challenge']['special']=={'kind':'expedition','id':id},(name,id,snap(p)['challenge'])
   assert p.locator('#claim').is_hidden() and p.locator('#returnHome').is_visible()
   # Next island only while one remains; on the last island (all 8 done)
   # there is exactly one home button, never two side by side.
   if idx<len(scenes)-1:assert p.locator('#nextChallenge').is_visible(),(name,id)
   else:
    assert p.locator('#nextChallenge').is_hidden(),(name,id,'duplicate home button')
    assert p.evaluate("[...document.querySelectorAll('#rewardActions button')].filter(b=>!b.hidden).map(b=>b.id)")==['returnHome'],(name,id)
   assert len(snap(p)['profile']['expeditions'])==n+1 and earned(p)==before+1,(name,id,before,earned(p))
   p.screenshot(path=out/f'new-{id}-{name}-after.jpg',type='jpeg',quality=75,scale='css')
   p.locator('#returnHome').click();assert snap(p)['inHome'] and snap(p)['world']['time']==day and len(snap(p)['profile']['expeditions'])==n+1 and snap(p)['profile']['expeditions'][id]==3
   p.wait_for_function('!sproutDebug.snapshot().save.dirty && !sproutDebug.snapshot().save.busy');p.reload();p.wait_for_function('window.sproutDebug');s=snap(p);assert s['inHome'] and s['profile']['expeditions'][id]==3 and len(s['profile']['expeditions'])==n+1 and s['objects']==base['objects'] and s['world']['time']==day
   # Re-entry: solving again stays, best stays 3, seed not re-awarded.
   enter(p,id)
   for pos in f['prefix']+[f['good']]:put(p,touch,pos)
   assert snap(p)['challenge']['stars']==3;settled(p,f"s.profile.expeditions['{id}']===3");collapse(p)
   assert not snap(p)['inHome'] and p.locator('#claim').is_hidden() and p.locator('#returnHome').is_visible()
   if idx<len(scenes)-1:assert p.locator('#nextChallenge').is_visible(),(name,id)
   else:
    assert p.locator('#nextChallenge').is_hidden(),(name,id,'duplicate home button on re-entry')
    assert p.evaluate("[...document.querySelectorAll('#rewardActions button')].filter(b=>!b.hidden).map(b=>b.id)")==['returnHome'],(name,id)
   assert len(snap(p)['profile']['expeditions'])==n+1 and earned(p)==before+1,(name,id,before,earned(p))
   if idx<len(scenes)-1:
    nxt=scenes[idx+1]['id'];p.locator('#nextChallenge').click()
    assert not snap(p)['inHome'] and snap(p)['challenge']['special']=={'kind':'expedition','id':nxt} and snap(p)['biome']==nxt,(name,id,nxt,snap(p)['challenge'])
   else:
    # All 8 islands recorded at 3 stars: the single returnHome button
    # goes home, never loops, and pays nothing more.
    assert len(snap(p)['profile']['expeditions'])==8 and all(v==3 for v in snap(p)['profile']['expeditions'].values())
    p.locator('#returnHome').click();s=snap(p)
    assert s['inHome'] and s['challenge'] is None and len(s['profile']['expeditions'])==8 and earned(p)==before+1,(name,s['profile']['expeditions'],earned(p))
    assert p.locator('#nextChallenge').is_hidden() and p.locator('#claim').is_hidden()
   row.update(status='PASS',mode=snap(p)['mode'],badStars=bad['challenge']['stars'],goodStars=good['challenge']['stars'],rewardCount=n+1)
  except Exception as e:
   row['error']=str(e)[:500];p.screenshot(path=out/f'new-{id}-{name}-FAIL.jpg',type='jpeg',quality=75,scale='css');raise
  finally:(out/'expedition28-results.json').write_text(json.dumps(new_results,indent=2));print(row,flush=True)

card_results=[]
def run_card_art(b):
 # Card art at 320/390/desktop: exactly 3 real 480x240 imgs, each fully
 # inside its parent card horizontally and vertically; scroll the bottom
 # card into view and really photograph the bottom row.
 for name,w,h,touch in [('compact320',320,746,True),('portrait390',390,844,True),('desktop',1280,800,False)]:
  p=b.new_page(viewport={'width':w,'height':h},has_touch=touch,is_mobile=touch,device_scale_factor=2 if touch else 1);errors=[];p.on('pageerror',lambda e:errors.append(str(e)))
  p.goto(url+'?home');p.wait_for_function('window.sproutDebug');p.locator('#homeExpeditionOpen').click();assert p.locator('.expedition-card').count()==8
  p.wait_for_function("(()=>{const a=[...document.querySelectorAll('.expedition-card img')];return a.length===3&&a.every(i=>i.complete&&i.naturalWidth===480&&i.naturalHeight===240)})()")
  rects=p.evaluate("[...document.querySelectorAll('.expedition-card img')].map(i=>{const r=i.getBoundingClientRect(),c=i.closest('.expedition-card').getBoundingClientRect();return{id:i.closest('.expedition-card').dataset.expeditionId,w:r.width,h:r.height,inside:r.left>=c.left-1&&r.right<=c.right+1&&r.top>=c.top-1&&r.bottom<=c.bottom+1}})")
  assert [r['id'] for r in rects]==['maple','stardew','oasis'] and all(abs(r['w']/r['h']-2)<0.05 and r['inside'] for r in rects),(name,rects)
  last=p.locator('.expedition-card').last;last.scroll_into_view_if_needed();p.wait_for_timeout(250)
  box=last.bounding_box();assert box and box['y']<h and box['y']+box['height']>0,(name,box)
  rects=p.evaluate("[...document.querySelectorAll('.expedition-card img')].map(i=>{const r=i.getBoundingClientRect(),c=i.closest('.expedition-card').getBoundingClientRect();return{inside:r.left>=c.left-1&&r.right<=c.right+1&&r.top>=c.top-1&&r.bottom<=c.bottom+1}})")
  assert all(r['inside'] for r in rects),(name,rects)
  p.screenshot(path=out/f'expedition-cards-bottom-{name}.jpg',type='jpeg',quality=75,scale='css')
  assert not errors,errors;card_results.append(dict(device=name,status='PASS',imgs=3,bottom='oasis'));print(card_results[-1],flush=True);p.close()
 # Independent context, maple art aborted: canvas fallback appears and
 # the card really enters the island; other two imgs stay real.
 ctx=b.new_context(viewport={'width':390,'height':844},has_touch=True,is_mobile=True)
 p=ctx.new_page();errors=[];p.on('pageerror',lambda e:errors.append(str(e)))
 p.route('**/art/expeditions/autumn-isle.webp',lambda route:route.abort())
 p.goto(url+'?home');p.wait_for_function('window.sproutDebug');p.locator('#homeExpeditionOpen').click();assert p.locator('.expedition-card').count()==8
 p.wait_for_function("(()=>{const m=document.querySelector('.expedition-card[data-expedition-id=\"maple\"]');const a=[...document.querySelectorAll('.expedition-card img')];return m&&m.querySelector('canvas')&&!m.querySelector('img')&&a.length===2&&a.every(i=>i.complete&&i.naturalWidth===480&&i.naturalHeight===240)})()")
 p.screenshot(path=out/'expedition-cards-fallback-390.jpg',type='jpeg',quality=75,scale='css')
 p.locator('.expedition-card[data-expedition-id="maple"]').click()
 assert not snap(p)['inHome'] and snap(p)['challenge']['special']=={'kind':'expedition','id':'maple'} and snap(p)['biome']=='maple',snap(p)['challenge']
 assert not errors,errors;card_results.append(dict(device='fallback390',status='PASS',fallback='canvas',entered='maple'));print(card_results[-1],flush=True);ctx.close()

try:
 with sync_playwright() as pw:
  opts=dict(args=['--no-sandbox','--enable-unsafe-swiftshader','--use-angle=swiftshader'])
  if os.environ.get('CHROMIUM_PATH'):opts['executable_path']=os.environ['CHROMIUM_PATH']
  b=pw.chromium.launch(**opts)
  for name,w,h,touch,fb in [('desktop',1280,800,False,False),('portrait',390,844,True,False),('landscape',844,390,True,False),('fallback',390,844,True,True)]:
   p=b.new_page(viewport={'width':w,'height':h},has_touch=touch,is_mobile=touch,device_scale_factor=2 if touch else 1);errors=[];p.on('pageerror',lambda e:errors.append(str(e)))
   p.goto(url+'?home'+('&fallback' if fb else ''));p.wait_for_function('window.sproutDebug');old=snap(p)['objects']
   p.locator('#homeExpeditionOpen').click();assert p.locator('.expedition-card').count()==8;p.screenshot(path=out/f'expedition-map-{name}.png');p.screenshot(path=out/f'expedition-map-{name}.jpg',type='jpeg',quality=75,scale='css');p.locator('.expedition-card').first.click();assert snap(p)['biome']=='tropical';assert not snap(p)['inHome']
   for i,(id,biome,solution) in enumerate(missions):
    level(p, 'exp:'+id);s=snap(p);assert s['challenge']['special']=={'kind':'expedition','id':id};assert s['biome']==biome;assert p.locator('#stage').get_attribute('data-biome')==biome
    for x,z in solution:
     if p.locator('#collapseMission').get_attribute('aria-expanded')=='true':collapse(p)
     sx,sy=p.evaluate(f'sproutDebug.cellScreen({x},{z})');(p.touchscreen.tap if touch else p.mouse.click)(sx,sy)
     assert snap(p)['pending']=={'x':x,'z':z},(id,x,z,snap(p)['pending']);p.locator('#place').click()
    assert snap(p)['challenge']['stars']==3;settled(p,f"s.profile.expeditions['{id}']===3");collapse(p)
    # Auto-settled in place: stay on island, seed exactly once, no claim
    # button, return/next shown only after true settlement.
    assert not snap(p)['inHome'] and snap(p)['challenge']['special']=={'kind':'expedition','id':id},(name,id,snap(p)['challenge'])
    assert p.locator('#claim').is_hidden() and p.locator('#returnHome').is_visible() and p.locator('#nextChallenge').is_visible()
    assert len(snap(p)['profile']['expeditions'])==i+1 and earned(p)==i+1,(name,id,earned(p))
    if name in ['portrait','fallback']:p.screenshot(path=out/f'expedition-{biome}-{name}.png')
    # Undo after settlement keeps the stored best; redoing the last place
    # re-completes without a second seed.
    p.locator('#undo').click();assert not snap(p)['challenge']['complete'];assert p.locator('#claim').is_hidden() and p.locator('#nextChallenge').is_hidden()
    assert snap(p)['profile']['expeditions'][id]==3 and earned(p)==i+1
    put(p,touch,solution[-1]);assert snap(p)['challenge']['complete'] and snap(p)['challenge']['stars']==3
    settled(p,f"s.profile.expeditions['{id}']===3");collapse(p)
    assert not snap(p)['inHome'] and p.locator('#claim').is_hidden() and len(snap(p)['profile']['expeditions'])==i+1 and earned(p)==i+1
    p.locator('#returnHome').click();assert snap(p)['inHome']
   assert not snap(p)['profile']['records'] and not snap(p)['profile']['challenges']
   assert snap(p)['inHome'] and snap(p)['objects']==old and snap(p)['biome']=='home';assert '5' in p.locator('#homeStock').inner_text()
   home_click(p, '#expand');assert snap(p)['profile']['home']['stage']==1
   p.wait_for_function('!sproutDebug.snapshot().save.dirty && !sproutDebug.snapshot().save.busy');p.reload();p.wait_for_function('window.sproutDebug');assert len(snap(p)['profile']['expeditions'])==5 and snap(p)['profile']['home']['stage']==1
   run_new(p,name,touch);assert len(snap(p)['profile']['expeditions'])==8
   assert not errors,errors;results.append(dict(device=name,mode=snap(p)['mode'],solved=5,rewards=5,status='PASS'));print(results[-1],flush=True);p.close()
  run_card_art(b)
  b.close()
finally:
 server.shutdown();(out/'expedition-results.json').write_text(json.dumps(results,indent=2));(out/'expedition-card-results.json').write_text(json.dumps(card_results,indent=2))
