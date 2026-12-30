"""Portable desktop cross-engine smoke. Missing engines are explicitly NOT RUN."""
import os,json,threading,functools
from pathlib import Path
from http.server import ThreadingHTTPServer,SimpleHTTPRequestHandler
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parents[1];out=root/'test-results';out.mkdir(exist_ok=True)
class Quiet(SimpleHTTPRequestHandler):
 def log_message(self,*args):pass
server=ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Quiet,directory=root/'dist'));threading.Thread(target=server.serve_forever,daemon=True).start()
url=f'http://127.0.0.1:{server.server_port}/';results=[]
try:
 with sync_playwright() as pw:
  for name in ['chromium','firefox','webkit']:
   browser_type=getattr(pw,name);override=os.environ.get(name.upper()+'_PATH')
   if not override and not Path(browser_type.executable_path).exists():
    results.append(dict(engine=name,status='NOT RUN',reason='Playwright engine binary unavailable'));continue
   opts={'executable_path':override} if override else {}
   if name=='chromium':opts['args']=['--no-sandbox','--enable-unsafe-swiftshader','--use-angle=swiftshader']
   browser=browser_type.launch(**opts)
   try:
    for suffix in ['', '?fallback']:
     p=browser.new_page(viewport={'width':1000,'height':700});errors=[];p.on('pageerror',lambda e:errors.append(str(e)))
     p.goto(url+suffix);p.wait_for_function('window.sproutDebug');snap=lambda:p.evaluate('sproutDebug.snapshot()')
     assert snap()['mode'] in ['WebGL','2.5D']
     if suffix:assert snap()['mode']=='2.5D'
     p.locator('#view canvas').focus();p.keyboard.press('Enter');assert snap()['pending']=={'x':0,'z':0};p.locator('#place').click();assert snap()['planted']==1
     p.locator('#undo').click();assert snap()['planted']==0
     p.locator('#settingsOpen').click();p.locator('#language').select_option('en');p.keyboard.press('Escape');assert not p.locator('#settings').is_visible()
     p.reload();p.wait_for_function('window.sproutDebug');assert p.locator('html').get_attribute('lang')=='en'
     assert not errors,errors
     results.append(dict(engine=name,request='fallback' if suffix else 'default',mode=snap()['mode'],status='PASS'));p.close()
   finally:browser.close()
finally:
 server.shutdown();(out/'cross-browser-results.json').write_text(json.dumps(results,indent=2));print(results,flush=True)
