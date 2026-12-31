"""2.4 extended home, decor, photo and isolation."""
import os,json,threading,functools,struct,io
from PIL import Image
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
profile={'version':6,'journal':{},'expeditions':{'sunreef':3},'season':'spring','world':{'time':'day','weather':'clear'},'settings':{'lang':'zh-Hant','sound':False,'reducedMotion':True,'quality':'high'},'records':{},'home':{'stage':2,'objects':[['0,0','tree'],['0,1','flower']]},'challenges':{str(i):{'stars':3,'claimed':True} for i in range(8)},'collections':[]}
def snap(p):return p.evaluate('sproutDebug.snapshot()')
items=[('path',-5,0),('boardwalk',5,0),('pavilion',0,4),('terrace',0,-4)]
try:
 with sync_playwright() as pw:
  opts=dict(args=['--no-sandbox','--enable-unsafe-swiftshader','--use-angle=swiftshader'])
  if os.environ.get('CHROMIUM_PATH'):opts['executable_path']=os.environ['CHROMIUM_PATH']
  b=pw.chromium.launch(**opts)
  for name,w,h,touch,fb in [('desktop',1280,800,False,False),('portrait',390,844,True,False),('landscape',844,390,True,False),('fallback',390,844,True,True)]:
   p=b.new_page(viewport={'width':w,'height':h},has_touch=touch,is_mobile=touch,device_scale_factor=2 if touch else 1,accept_downloads=True);errors=[];p.on('pageerror',lambda e:errors.append(str(e)))
   p.add_init_script("if(!localStorage.getItem('sproutweave.2.profile.v1'))localStorage.setItem('sproutweave.2.profile.v1',"+json.dumps(json.dumps(profile))+")")
   p.goto(url+'?home'+('&fallback' if fb else ''));p.wait_for_function('window.sproutDebug')
   assert snap(p)['capacity']==59;home_click(p, '#expand');assert snap(p)['capacity']==79 and snap(p)['profile']['home']['stage']==3
   score=snap(p)['ecology']['score']
   home_click(p, '#decorOpen');assert p.locator('.decor-card').count()==4;p.screenshot(path=out/f'decor-menu-{name}.png');p.locator('#decorClose').click()
   for i,(tool,x,z) in enumerate(items):
    home_click(p, '#decorOpen');p.locator('.decor-card').nth(i).click();assert snap(p)['tool']==tool
    collapse(p);sx,sy=p.evaluate(f'sproutDebug.cellScreen({x},{z})');(p.touchscreen.tap if touch else p.mouse.click)(sx,sy)
    assert snap(p)['pending']=={'x':x,'z':z},(name,tool,snap(p)['pending']);p.locator('#place').click();assert [f'{x},{z}',tool] in snap(p)['objects']
    collapse(p)
   assert snap(p)['ecology']['score']==score;p.locator('#undo').click();assert ['0,-4','terrace'] not in snap(p)['objects']
   home_click(p, '#photoMode');assert snap(p)['photoMode'] and p.locator('.mission').is_hidden()
   p.screenshot(path=out/f'homestead-photo-{name}.png')
   with p.expect_download() as d:p.locator('#photoCapture').click()
   dl=d.value;raw=Path(dl.path()).read_bytes();assert raw[:8]==b'\x89PNG\r\n\x1a\n';assert struct.unpack('>II',raw[16:24])==(1200,800);assert len(raw)>1000
   im=Image.open(io.BytesIO(raw)).convert('RGB');assert len(im.getcolors(1200*800))>100;assert sum(1 for r,g,b in im.crop((100,100,1100,700)).getdata() if g>r*1.05 and g>b*1.1)>500
   dl.save_as(out/f'homestead-export-{name}.png');p.locator('#photoExit').click();assert not snap(p)['photoMode']
   p.wait_for_function('!sproutDebug.snapshot().save.dirty && !sproutDebug.snapshot().save.busy');p.reload();p.wait_for_function('window.sproutDebug');assert snap(p)['capacity']==79 and snap(p)['profile']['version']==8 and ['0,4','pavilion'] in snap(p)['objects']
   p.locator('#switchMode').click();assert snap(p)['capacity']==59 and snap(p)['islandScale']==1;assert not any(t in ['path','boardwalk','pavilion','terrace'] for _,t in snap(p)['objects'])
   p.locator('#switchMode').click();assert snap(p)['capacity']==79 and ['5,0','boardwalk'] in snap(p)['objects']
   assert not errors,errors;results.append(dict(device=name,mode=snap(p)['mode'],capacity=79,photo='1200x800 PNG',status='PASS'));print(results[-1],flush=True);p.close()
  b.close()
finally:
 server.shutdown();(out/'homestead-results.json').write_text(json.dumps(results,indent=2))
