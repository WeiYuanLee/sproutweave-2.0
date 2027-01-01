"""2.2: five expedition solutions, biome identity, reward isolation and persistence."""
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
 rects=p.evaluate("[...document.querySelectorAll('.expedition-card img')].map(i=>{const r=i.getBoundingClientRect(),c=i.closest('.expedition-card').getBoundingClientRect();return{w:r.width,h:r.height,inside:r.left>=c.left-1&&r.right<=c.right+1}})")
 assert all(abs(r['w']/r['h']-2)<0.05 and r['inside'] for r in rects),rects;p.locator(f'.expedition-card[data-expedition-id="{id}"]').click();assert snap(p)['challenge']['special']=={'kind':'expedition','id':id};assert snap(p)['biome']==id
def run_new(p,name,touch):
 for f in scenes:
  id=f['id'];row={'device':name,'id':id,'status':'FAIL'};new_results.append(row)
  try:
   base=snap(p);assert base['inHome'];n=len(base['profile']['expeditions']);day=base['world']['time'];enter(p,id)
   if id=='stardew':assert snap(p)['world']['time']=='night' and p.locator('#stage').get_attribute('data-time')=='night'
   p.screenshot(path=out/f'new-{id}-{name}-before.jpg',type='jpeg',quality=75,scale='css')
   for pos in f['prefix']+[f['bad']]:put(p,touch,pos)
   bad=snap(p);assert bad['challenge']['stars']==1 and not bad['challenge']['complete'] and p.locator('#claim').is_hidden();collapse(p,True);assert p.locator('#objective').is_visible() and p.locator('#objective').inner_text().strip();assert '未達成' in p.locator('#objectiveStatus').inner_text();p.screenshot(path=out/f'new-{id}-{name}-bad.jpg',type='jpeg',quality=75,scale='css');collapse(p)
   p.locator('#undo').click();put(p,touch,f['good']);good=snap(p);assert good['challenge']['complete'] and good['challenge']['stars']==3
   p.screenshot(path=out/f'new-{id}-{name}-after.jpg',type='jpeg',quality=75,scale='css');collapse(p);p.locator('#claim').click();p.wait_for_function("!document.querySelector('#stage').inert");assert snap(p)['inHome'] and snap(p)['world']['time']==day and len(snap(p)['profile']['expeditions'])==n+1 and snap(p)['profile']['expeditions'][id]==3
   enter(p,id)
   for pos in f['prefix']+[f['good']]:put(p,touch,pos)
   p.locator('#claim').click();p.wait_for_function("!document.querySelector('#stage').inert");assert snap(p)['inHome'] and len(snap(p)['profile']['expeditions'])==n+1
   p.wait_for_function('!sproutDebug.snapshot().save.dirty && !sproutDebug.snapshot().save.busy');p.reload();p.wait_for_function('window.sproutDebug');s=snap(p);assert s['inHome'] and s['profile']['expeditions'][id]==3 and len(s['profile']['expeditions'])==n+1 and s['objects']==base['objects'] and s['world']['time']==day
   row.update(status='PASS',mode=s['mode'],badStars=bad['challenge']['stars'],goodStars=good['challenge']['stars'],rewardCount=n+1)
  except Exception as e:
   row['error']=str(e)[:500];p.screenshot(path=out/f'new-{id}-{name}-FAIL.jpg',type='jpeg',quality=75,scale='css');raise
  finally:(out/'expedition28-results.json').write_text(json.dumps(new_results,indent=2));print(row,flush=True)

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
    assert snap(p)['challenge']['stars']==3
    if name in ['portrait','fallback']:p.screenshot(path=out/f'expedition-{biome}-{name}.png')
    collapse(p);p.locator('#claim').click();p.wait_for_function("!document.querySelector('#stage').inert");assert snap(p)['inHome'];p.locator('#switchMode').click();p.locator('#claim').click();p.wait_for_function("!document.querySelector('#stage').inert");assert len(snap(p)['profile']['expeditions'])==i+1 and snap(p)['inHome']
    p.locator('#switchMode').click();p.locator('#undo').click();assert not snap(p)['challenge']['complete'];assert p.locator('#claim').is_hidden()
   assert not snap(p)['profile']['records'] and not snap(p)['profile']['challenges']
   p.locator('#switchMode').click();assert snap(p)['inHome'] and snap(p)['objects']==old and snap(p)['biome']=='home';assert '5' in p.locator('#homeStock').inner_text()
   home_click(p, '#expand');assert snap(p)['profile']['home']['stage']==1
   p.wait_for_function('!sproutDebug.snapshot().save.dirty && !sproutDebug.snapshot().save.busy');p.reload();p.wait_for_function('window.sproutDebug');assert len(snap(p)['profile']['expeditions'])==5 and snap(p)['profile']['home']['stage']==1
   run_new(p,name,touch);assert len(snap(p)['profile']['expeditions'])==8
   assert not errors,errors;results.append(dict(device=name,mode=snap(p)['mode'],solved=5,rewards=5,status='PASS'));print(results[-1],flush=True);p.close()
  b.close()
finally:
 server.shutdown();(out/'expedition-results.json').write_text(json.dumps(results,indent=2))
