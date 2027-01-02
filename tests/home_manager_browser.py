"""Home manager responsive layout and seed guidance, through actual UI."""
import os,json,threading,functools
from pathlib import Path
from http.server import ThreadingHTTPServer,SimpleHTTPRequestHandler
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parents[1];out=root/'test-results';out.mkdir(exist_ok=True)
class Quiet(SimpleHTTPRequestHandler):
 def log_message(self,*args):pass
server=ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Quiet,directory=root/'dist'))
threading.Thread(target=server.serve_forever,daemon=True).start()
url=f'http://127.0.0.1:{server.server_port}/?home&fallback';results=[]
def profile(stage,claimed,lang='zh-Hant'):
 return {'version':6,'journal':{},'expeditions':{},'records':{},'season':'spring','world':{'time':'day','weather':'clear'},'settings':{'lang':lang,'sound':False,'reducedMotion':True,'quality':'high'},'home':{'stage':stage,'objects':[['0,0','tree'],['0,1','flower']]},'challenges':{str(i):{'stars':3,'claimed':True} for i in range(claimed)},'collections':[]}
def setup(b,w,h,touch,pr):
 p=b.new_page(viewport={'width':w,'height':h},has_touch=touch,is_mobile=touch,device_scale_factor=1);errors=[];p.on('pageerror',lambda e:errors.append(str(e)))
 p.add_init_script("if(!localStorage.getItem('sproutweave.2.profile.v1'))localStorage.setItem('sproutweave.2.profile.v1',"+json.dumps(json.dumps(pr))+")")
 p.goto(url);p.wait_for_function('window.sproutDebug');p.locator('#homeManage').click()
 return p,errors
try:
 with sync_playwright() as pw:
  opts=dict(args=['--no-sandbox','--enable-unsafe-swiftshader','--use-angle=swiftshader'])
  if os.environ.get('CHROMIUM_PATH'):opts['executable_path']=os.environ['CHROMIUM_PATH']
  b=pw.chromium.launch(**opts)
  for name,w,h,touch,lang in [('portrait',390,844,True,'zh-Hant'),('compact',320,640,True,'zh-Hant'),('landscape',844,390,True,'zh-Hant'),('desktop',1280,800,False,'zh-Hant'),('english',320,640,True,'en')]:
   p,errors=setup(b,w,h,touch,profile(2,6,lang))
   assert '1 / 4' in p.locator('#homeStock').inner_text(),(name,p.locator('#homeStock').inner_text())
   assert '3' in p.locator('#homeExpansionHint').inner_text()
   assert p.locator('#expand').is_disabled() and p.locator('#earnSeeds').is_visible()
   assert p.locator('#homeInfo').evaluate("(el)=>getComputedStyle(el).display")=='grid'
   sections=p.locator('#homeInfo .homeSection').all();assert len(sections)==3
   boxes=[s.bounding_box() for s in sections];assert all(a['y']+a['height']<=c['y']+1 for a,c in zip(boxes,boxes[1:]))
   metrics=p.locator('#homeTools').evaluate("""el=>({width:el.clientWidth,scrollWidth:el.scrollWidth,height:el.clientHeight,scrollHeight:el.scrollHeight,controls:[...el.querySelectorAll('button,select')].filter(e=>e.getClientRects().length).map(e=>({id:e.id,w:e.offsetWidth,h:e.offsetHeight,overflow:e.scrollWidth-e.clientWidth}))})""")
   assert metrics['scrollWidth']<=metrics['width']+2,(name,metrics)
   assert all(c['w']>=44 and c['h']>=44 and c['overflow']<=2 for c in metrics['controls']),(name,metrics)
   p.screenshot(path=out/f'home-manager-{name}.png')
   p.locator('#shareIsland').scroll_into_view_if_needed()
   close=p.locator('#homeToolsClose').bounding_box();assert 0<=close['y'] and close['y']+close['height']<=h,(name,close)
   p.screenshot(path=out/f'home-manager-bottom-{name}.png')
   p.locator('#earnSeeds').click();assert p.locator('#homeTools').is_hidden()
   assert not p.evaluate('sproutDebug.snapshot().inHome') and p.locator('[data-level="6"]').is_visible()
   assert p.evaluate('sproutDebug.snapshot().profile.home.stage')==2
   assert not errors,errors
   results.append({'device':name,'status':'PASS','metrics':metrics});print(name,'PASS',flush=True);p.close()
  p,errors=setup(b,390,844,True,profile(2,8))
  assert p.locator('#earnSeeds').inner_text()=='前往群島'
  p.locator('#earnSeeds').click()
  assert p.locator('.expedition-card').count()==8 and p.evaluate("[...document.querySelectorAll('.expedition-card')].map(e=>e.dataset.expeditionId)")==['sunreef','fernveil','reedmirror','frostbloom','emberreach','maple','stardew','oasis'] and p.evaluate('sproutDebug.snapshot().inHome')
  assert not errors,errors;results.append({'device':'expedition shortcut','status':'PASS'});print('expedition shortcut PASS',flush=True);p.close()
  p,errors=setup(b,390,844,True,profile(1,5))
  assert '3 / 3' in p.locator('#homeStock').inner_text();assert p.locator('#expand').is_enabled() and p.locator('#earnSeeds').is_hidden()
  p.locator('#expand').click();p.wait_for_function("!document.querySelector('#stage').inert");assert p.evaluate('sproutDebug.snapshot().profile.home.stage')==2
  assert not errors,errors;results.append({'device':'affordable expansion','status':'PASS'});print('affordable expansion PASS',flush=True);p.close();b.close()
finally:
 server.shutdown();(out/'home-manager-results.json').write_text(json.dumps(results,indent=2))
