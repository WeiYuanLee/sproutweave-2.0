"""Visual-only animation: actual canvas changes, static reduced motion, v8 save and input."""
import os,threading,functools,json,io
from pathlib import Path
from http.server import ThreadingHTTPServer,SimpleHTTPRequestHandler
from playwright.sync_api import sync_playwright
from PIL import Image,ImageChops
from ui_helpers import level
root=Path(__file__).resolve().parents[1];out=root/'test-results';out.mkdir(exist_ok=True)
class Quiet(SimpleHTTPRequestHandler):
 def log_message(self,*args):pass
server=ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Quiet,directory=root/'dist'))
threading.Thread(target=server.serve_forever,daemon=True).start()
def snap(p):return p.evaluate('sproutDebug.snapshot()')
def pixels(p):return Image.open(io.BytesIO(p.screenshot(clip={'x':0,'y':250,'width':390,'height':330}))).convert('RGB')
def changed(a,b):
 d=ImageChops.difference(a,b);return sum(max(v)>8 for v in d.getdata())
def place(p,x,z):
 X,Y=p.evaluate(f'sproutDebug.cellScreen({x},{z})');p.touchscreen.tap(X,Y);assert snap(p)['pending']=={'x':x,'z':z};return p.evaluate("()=>{document.querySelector('#place').click();return sproutDebug.snapshot()}")
results=[]
try:
 with sync_playwright() as pw:
  opts=dict(args=['--no-sandbox','--enable-unsafe-swiftshader','--use-angle=swiftshader'])
  if os.environ.get('CHROMIUM_PATH'):opts['executable_path']=os.environ['CHROMIUM_PATH']
  b=pw.chromium.launch(**opts)
  for mode in ('high','low','2.5D'):
   p=b.new_page(viewport={'width':390,'height':844},has_touch=True,is_mobile=True,device_scale_factor=2);errors=[];p.on('pageerror',lambda e:errors.append(str(e)))
   p.goto(f'http://127.0.0.1:{server.server_port}/?sandbox'+('&fallback' if mode=='2.5D' else ''));p.wait_for_function('window.sproutDebug')
   if mode=='low':p.locator('#settingsOpen').click();p.locator('#displayQuality').select_option('low');p.locator('#settingsClose').click()
   first=place(p,0,0);assert first['art']['growing']>0
   assert first['planted']==1 and ['0,0','tree'] in first['objects']
   p.wait_for_function('sproutDebug.snapshot().art.growing===0')
   p.locator('[data-tool=water]').click();place(p,2,0);place(p,2,1)
   p.locator('[data-tool=inspect]').click()
   p.wait_for_timeout(1000);before=snap(p);a=pixels(p);p.wait_for_timeout(500);after=snap(p);c=pixels(p)
   assert after['art']['clock']>before['art']['clock']
   assert before['objects']==after['objects'] and before['ecology']==after['ecology']
   assert changed(a,c)>10,mode
   p.locator('#settingsOpen').click();p.locator('#motionToggle').check();p.locator('#settingsClose').click();p.wait_for_function('sproutDebug.snapshot().art.clock===0')
   p.locator('#settingsOpen').click();p.locator('#motionToggle').uncheck();p.locator('#settingsClose').click();p.wait_for_function('sproutDebug.snapshot().art.clock>0')
   p.emulate_media(reduced_motion='reduce');p.wait_for_timeout(300)
   print('OS reduced',mode,p.evaluate("matchMedia('(prefers-reduced-motion: reduce)').matches"),snap(p)['art'],errors,flush=True)
   p.wait_for_function('sproutDebug.snapshot().art.reduced && sproutDebug.snapshot().art.clock===0',timeout=8000)
   p.wait_for_timeout(300);a=pixels(p);p.wait_for_timeout(500);c=pixels(p)
   a.save(out/f'art-reduced-before-{mode}.png');c.save(out/f'art-reduced-after-{mode}.png')
   print('reduced changed pixels',mode,changed(a,c),flush=True)
   assert changed(a,c)<=15,mode
   assert snap(p)['art']['clock']==0 and snap(p)['art']['growing']==0
   p.screenshot(path=out/f'art-reduced-{mode}.png')
   assert not errors,errors;results.append({'mode':mode,'status':'PASS','growth_observed':first['art']['growing']>0});print(results[-1],flush=True);p.close()
  # dev.3: real wildlife motion frames on isolated full79 fixture
  from ui_helpers import zoom_click
  p=b.new_page(viewport={'width':390,'height':844},has_touch=True,is_mobile=True,device_scale_factor=2)
  frame_errors=[];p.on('pageerror',lambda e:frame_errors.append(str(e)))
  p.goto(f'http://127.0.0.1:{server.server_port}/?bench&full&expanded');p.wait_for_function('window.sproutDebug');p.wait_for_timeout(2000)
  zoom_click(p,'#zoomIn');zoom_click(p,'#zoomIn')
  frames=[]
  for i in range(4):
   current=snap(p)
   frames.append({'frame':i,'visitors':current['visitorScreens'],'behavior':current['behavior'],'mode':current['mode']})
   p.screenshot(path=out/f'wildlife-frame-{i}.png');p.wait_for_timeout(900)
  (out/'wildlife-frames.json').write_text(json.dumps(frames,indent=2))
  kinds={v.get('kind') for f in frames for v in f['visitors']}
  assert frames[0]['visitors'],frames
  assert snap(p)['links']>0,'home full79 should show habitat links'
  positions=[tuple((round(v['point'][0],1),round(v['point'][1],1)) for v in f['visitors']) for f in frames]
  assert len(set(positions))>1,'visitor positions did not change across frames'
  assert not frame_errors,frame_errors
  p.close()
  # SW27-01 browser case: ?home entry, non-overwriting fixture, exact lifecycle
  scenes=json.loads((root/'tests/fixtures/wildlife-cycle-scenes.json').read_text());scene=next(sc for sc in scenes if sc['name']=='all-four-home');scene_objects=scene['objects']
  unlocked={'version':6,'journal':{},'expeditions':{},'records':{},'season':'spring','world':{'time':'day','weather':'clear'},'settings':{'lang':'zh-Hant','sound':False,'reducedMotion':False,'quality':'high'},'home':{'stage':2,'objects':[]},'challenges':{str(i):{'stars':3,'claimed':True} for i in range(6)},'collections':[]}
  def place_real(p,x,z):
   X,Y=p.evaluate(f'sproutDebug.cellScreen({x},{z})');p.touchscreen.tap(X,Y)
   assert snap(p)['pending']=={'x':x,'z':z},snap(p)['pending']
   p.locator('#place').click();p.wait_for_timeout(300)
  def wait_saved(p):
   p.wait_for_function("(()=>{const s=sproutDebug.snapshot();return !s.save.pending&&!s.save.dirty&&!s.save.busy&&s.save.issue===null})()",timeout=8000)
  link_results=[]
  for renderer,expected in (('webgl','WebGL'),('fallback','2.5D')):
   stage='init'
   try:
    p=b.new_page(viewport={'width':390,'height':844},has_touch=True,is_mobile=True,device_scale_factor=2)
    link_errors=[];p.on('pageerror',lambda e:link_errors.append(str(e)))
    p.add_init_script("if(localStorage.getItem('sproutweave.2.profile.v1')===null)localStorage.setItem('sproutweave.2.profile.v1',"+json.dumps(json.dumps(unlocked))+")")
    p.goto(f'http://127.0.0.1:{server.server_port}/?home'+('&fallback' if renderer=='fallback' else ''))
    p.wait_for_function('window.sproutDebug');p.wait_for_timeout(800)
    stage='entry';s=snap(p)
    p.screenshot(path=out/f'links-{renderer}-none.png')
    assert s['inHome'] is True and s['mode']==expected and s['links']==0 and s['objects']==[] and s['save']['issue'] is None,s
    assert p.locator('[data-tool=flower]').is_visible() and p.locator('[data-tool=flower]').is_enabled()
    stage='place';p.locator('[data-tool=tree]').click();place_real(p,0,0)
    p.locator('[data-tool=flower]').click();place_real(p,1,0);wait_saved(p)
    p.screenshot(path=out/f'links-{renderer}-linked.png')
    assert snap(p)['links']==1
    stage='remove';p.locator('[data-tool=inspect]').click()
    X,Y=p.evaluate('sproutDebug.cellScreen(1,0)');p.touchscreen.tap(X,Y);p.wait_for_timeout(300)
    assert p.locator('#remove').is_visible()
    p.locator('#remove').click();p.wait_for_timeout(300);wait_saved(p)
    p.screenshot(path=out/f'links-{renderer}-removed.png')
    assert snap(p)['links']==0
    stage='undo';p.locator('#undo').click();p.wait_for_timeout(300);wait_saved(p)
    assert snap(p)['links']==1
    stage='reload';p.reload();p.wait_for_function('window.sproutDebug');p.wait_for_timeout(800)
    assert snap(p)['inHome'] is True and snap(p)['links']==1
    stage='challenge';p.locator('#switchMode').click();p.wait_for_timeout(800)
    p.screenshot(path=out/f'links-{renderer}-challenge.png')
    assert snap(p)['inHome'] is False and snap(p)['links']==0
    p.locator('#switchMode').click();p.wait_for_timeout(800)
    assert snap(p)['inHome'] is True and snap(p)['links']==1
    assert not link_errors,link_errors
    link_results.append({'renderer':renderer,'status':'PASS'})
   except Exception as e:
    link_results.append({'renderer':renderer,'status':'FAIL','stage':stage,'error':str(e)[:300]})
   finally:
    p.close()
  (out/'links-results.json').write_text(json.dumps(link_results,indent=2))
  assert all(r['status']=='PASS' for r in link_results),link_results
  # SW27-02 cycle evidence: same helper, both renderers, independent contexts
  cycle_profile=dict(unlocked);cycle_profile['home']={'stage':2,'objects':[[f"{x},{z}",t] for x,z,t in scene_objects]}
  def run_cycle(renderer,suffix,expected_mode):
   cycle_profile=dict(unlocked);cycle_profile['home']={'stage':2,'objects':[[f"{x},{z}",t] for x,z,t in scene_objects]}
   ctx=b.new_context(viewport={'width':390,'height':844},has_touch=True,is_mobile=True,device_scale_factor=2)
   p=ctx.new_page();cycle_errors=[];p.on('pageerror',lambda e:cycle_errors.append(str(e)))
   p.add_init_script("if(localStorage.getItem('sproutweave.2.profile.v1')===null)localStorage.setItem('sproutweave.2.profile.v1',"+json.dumps(json.dumps(cycle_profile))+")")
   p.goto(f'http://127.0.0.1:{server.server_port}/?home'+suffix);p.wait_for_function('window.sproutDebug');p.wait_for_timeout(1500)
   assert snap(p)['inHome'] is True and snap(p)['mode']==expected_mode,snap(p)['mode']
   from ui_helpers import zoom_click;zoom_click(p,'#zoomIn')
   cycle_frames=[]
   for i in range(10):
    current=snap(p);cycle_frames.append({'frame':i,'behavior':current['behavior'],'visitors':current['visitorScreens']})
    seen=getattr(run_cycle,'_seen',None)
    if seen is None:seen=run_cycle._seen=set()
    for beh in current['behavior']:
     key=(renderer,beh.get('kind'),beh.get('posture'))
     if key not in seen and beh.get('posture') in ('perch','nectar','hop','rest','drink','roam'):
      seen.add(key);p.screenshot(path=out/f"cycle-{renderer}-{beh.get('kind')}-{beh.get('posture')}.png")
    p.wait_for_timeout(1400)
   (out/f'cycle-{renderer}-frames.json').write_text(json.dumps(cycle_frames,indent=2))
   kinds={v['kind'] for f in cycle_frames for v in f['visitors']}
   assert {'bird','butterfly','frog','deer'}<=kinds,kinds
   by_kind={}
   for f in cycle_frames:
    for beh in f['behavior']:by_kind.setdefault(beh.get('kind'),set()).add(beh.get('posture'))
   assert 'perch' in by_kind.get('bird',set()) and 'roam' in by_kind.get('bird',set()),by_kind
   assert 'nectar' in by_kind.get('butterfly',set()) and 'roam' in by_kind.get('butterfly',set()),by_kind
   assert 'hop' in by_kind.get('frog',set()) and 'rest' in by_kind.get('frog',set()),by_kind
   assert 'drink' in by_kind.get('deer',set()) and 'roam' in by_kind.get('deer',set()),by_kind
   assert not cycle_errors,cycle_errors
   ctx.close();return by_kind
  obs_scenes=json.loads((root/'tests/fixtures/observation-scenes.json').read_text())
  obs_results=[]
  for name,w,h,suffix in (('320x568',320,568,''),('390x844',390,844,''),('960x270',960,270,''),('844x390',844,390,''),('desktop',1280,800,''),('fallback',390,844,'&fallback')):
   try:
    ctx=b.new_context(viewport={'width':w,'height':h},has_touch=True,is_mobile=w<600,device_scale_factor=2)
    p=ctx.new_page()
    p.add_init_script("if(localStorage.getItem('sproutweave.2.profile.v1')===null)localStorage.setItem('sproutweave.2.profile.v1',"+json.dumps(json.dumps(cycle_profile))+")")
    p.goto(f'http://127.0.0.1:{server.server_port}/?home'+suffix);p.wait_for_function('window.sproutDebug');p.wait_for_timeout(900)
    assert snap(p)['inHome'] is True
    p.screenshot(path=out/f'observe-{name}-before.png');p.screenshot(path=out/f'observe-{name}-before.jpg',type='jpeg',quality=75,scale='css')
    assert p.locator('#observeToggle').is_visible()
    p.locator('#observeToggle').click();p.wait_for_timeout(500)
    p.screenshot(path=out/f'observe-{name}-on.png');p.screenshot(path=out/f'observe-{name}-on.jpg',type='jpeg',quality=75,scale='css')
    assert p.locator('#observePanel').is_visible() and snap(p)['observing'] is True
    rects=p.evaluate("""(()=>{const out={};for(const sel of ['.missionHeading','#homeManage','#observeToggle']){const el=document.querySelector(sel);const r=el.getBoundingClientRect();const hit=document.elementFromPoint(r.x+r.width/2,r.y+r.height/2);out[sel]={x:r.x,y:r.y,w:r.width,h:r.height,inView:r.x>=0&&r.y>=0&&r.x+r.width<=innerWidth&&r.y+r.height<=innerHeight,hit:!!hit&&(hit===el||el.contains(hit))}}return out})()""")
    assert all(v['inView'] and v['w']>0 and v['h']>0 and v['hit'] for v in rects.values()),rects
    p.keyboard.press('Escape');p.wait_for_timeout(400)
    assert snap(p)['observing'] is False and not p.locator('#observePanel').is_visible();p.screenshot(path=out/f'observe-{name}-off.jpg',type='jpeg',quality=75,scale='css')
    for scene in obs_scenes:
     assert isinstance(scene['expectedLinks'],int)
    obs_results.append({'case':name,'status':'PASS','rects':rects})
    ctx.close()
   except Exception as e:
    obs_results.append({'case':name,'status':'FAIL','error':str(e)[:200]})
  (out/'observe-results.json').write_text(json.dumps(obs_results,indent=2))
  assert all(r['status']=='PASS' for r in obs_results),obs_results
  cycle_results={r:sorted(run_cycle(r,suf,mode).keys()) for r,suf,mode in (('webgl','','WebGL'),('fallback','&fallback','2.5D'))}
  (out/'cycle-results.json').write_text(json.dumps(cycle_results,indent=2))
  b.close()
finally:
  server.shutdown();(out/'art-results.json').write_text(json.dumps(results,indent=2))

import subprocess as _msp, sys as _msys
_msp.run([_msys.executable, str(root/'tests'/'milestone27_browser.py')], check=True)
# 2.6-dev.3: 30-minute long-run only when explicitly requested (runner limits).
import os as _os, subprocess as _sp, sys as _sys
if _os.getenv('SW_LONG_RUN') :
    _sp.run([_sys.executable, str(root/'tests'/'longrun_browser.py')], check=True)
