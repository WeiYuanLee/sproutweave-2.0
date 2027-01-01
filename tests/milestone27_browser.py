"""SW27-04 milestone: observation fixtures really built, removal/undo/reload, both renderers."""
import os,threading,functools,json
from pathlib import Path
from http.server import ThreadingHTTPServer,SimpleHTTPRequestHandler
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parents[1];out=root/'test-results';out.mkdir(exist_ok=True)
class Quiet(SimpleHTTPRequestHandler):
 def log_message(self,*args):pass
server=ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Quiet,directory=root/'dist'))
threading.Thread(target=server.serve_forever,daemon=True).start()
def snap(p):return p.evaluate('sproutDebug.snapshot()')
def wait_saved(p):
 p.wait_for_function("(()=>{const s=sproutDebug.snapshot();return !s.save.pending&&!s.save.dirty&&!s.save.busy&&s.save.issue===null})()",timeout=8000)
UNLOCKED={'version':6,'journal':{},'expeditions':{},'records':{},'season':'spring','world':{'time':'day','weather':'clear'},'settings':{'lang':'zh-Hant','sound':False,'reducedMotion':False,'quality':'high'},'challenges':{str(i):{'stars':3,'claimed':True} for i in range(6)},'collections':[]}
def profile(objects):
 p=dict(UNLOCKED);p['home']={'stage':2,'objects':[[f"{x},{z}",t] for x,z,t in objects]};return p
def open_home(b,objects,suffix):
 ctx=b.new_context(viewport={'width':390,'height':844},has_touch=True,is_mobile=True,device_scale_factor=2)
 p=ctx.new_page();errors=[];p.on('pageerror',lambda e:errors.append(str(e)))
 p.add_init_script("if(localStorage.getItem('sproutweave.2.profile.v1')===null)localStorage.setItem('sproutweave.2.profile.v1',"+json.dumps(json.dumps(profile(objects)))+")")
 p.goto(f'http://127.0.0.1:{server.server_port}/?home'+suffix)
 p.wait_for_function('window.sproutDebug');p.wait_for_timeout(900)
 return ctx,p,errors
results=[]
try:
 scenes={s['name']:s for s in json.loads((root/'tests/fixtures/observation-scenes.json').read_text())}
 with sync_playwright() as pw:
  opts=dict(args=['--no-sandbox','--enable-unsafe-swiftshader','--use-angle=swiftshader'])
  if os.environ.get('CHROMIUM_PATH'):opts['executable_path']=os.environ['CHROMIUM_PATH']
  b=pw.chromium.launch(**opts)
  for renderer,suffix,mode in (('webgl','','WebGL'),('fallback','&fallback','2.5D')):
   for name in ('empty-home','disconnected-same-kind','three-kinds-connected'):
    case=f'{renderer}-{name}'
    try:
     ctx,p,errors=open_home(b,scenes[name]['objects'],suffix)
     s=snap(p);p.screenshot(path=out/f'milestone-{case}.png')
     assert s['inHome'] is True and s['mode']==mode,s
     assert s['links']==scenes[name]['expectedLinks'],(name,s['links'],scenes[name]['expectedLinks'])
     p.locator('#observeToggle').click();p.wait_for_timeout(500)
     assert snap(p)['observing'] is True and p.locator('#observePanel').is_visible()
     p.screenshot(path=out/f'milestone-{case}-observing.png')
     p.keyboard.press('Escape');p.wait_for_timeout(400)
     assert snap(p)['observing'] is False
     assert not errors,errors
     results.append({'case':case,'status':'PASS','links':s['links']});ctx.close()
    except Exception as e:
     results.append({'case':case,'status':'FAIL','error':str(e)[:300]})
   case=f'{renderer}-removal-undo-reload'
   try:
    ctx,p,errors=open_home(b,scenes['before-removal']['objects'],suffix)
    assert snap(p)['links']==1
    p.locator('[data-tool=inspect]').click()
    X,Y=p.evaluate('sproutDebug.cellScreen(1,0)');p.touchscreen.tap(X,Y);p.wait_for_timeout(300)
    assert p.locator('#remove').is_visible()
    p.locator('#remove').click();p.wait_for_timeout(300);wait_saved(p)
    p.screenshot(path=out/f'milestone-{case}-removed.png')
    assert snap(p)['links']==0
    p.locator('#undo').click();p.wait_for_timeout(300);wait_saved(p)
    assert snap(p)['links']==1
    p.reload();p.wait_for_function('window.sproutDebug');p.wait_for_timeout(900)
    assert snap(p)['inHome'] is True and snap(p)['links']==1
    p.screenshot(path=out/f'milestone-{case}-reloaded.png')
    assert not errors,errors
    results.append({'case':case,'status':'PASS','links':1});ctx.close()
   except Exception as e:
    results.append({'case':case,'status':'FAIL','error':str(e)[:300]})
  b.close()
finally:
 server.shutdown();(out/'milestone27-results.json').write_text(json.dumps(results,indent=2))
print(json.dumps(results,indent=2))
# perf: benchmarkProfile 79 on ordinary ?home, off/on/off
import subprocess as _sp
bench=json.loads(_sp.check_output(['node','--input-type=module','-e',"import {benchmarkProfile} from './src/profile.js'; console.log(JSON.stringify(benchmarkProfile(true)))"],cwd=root))
(out/'observe-perf.json').write_text(json.dumps({'objects':len(bench['home']['objects'])},indent=2))
assert len(bench['home']['objects'])==79
assert results and all(r['status']=='PASS' for r in results),results
