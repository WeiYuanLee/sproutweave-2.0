"""Portable desktop and touch cross-engine smoke.
BROWSER_ENGINES may select a comma-separated subset; unavailable engines are NOT RUN.
Default mode may legitimately fall back to 2.5D, so report actual mode.
"""
import os,json,threading,functools
from pathlib import Path
from http.server import ThreadingHTTPServer,SimpleHTTPRequestHandler
from playwright.sync_api import sync_playwright
from ui_helpers import home_click,home_select,level,reset,collapse,zoom_click,Error as PlaywrightError
root=Path(__file__).resolve().parents[1];out=root/'test-results';out.mkdir(exist_ok=True)
class Quiet(SimpleHTTPRequestHandler):
 def log_message(self,*args):pass
server=ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Quiet,directory=root/'dist'));threading.Thread(target=server.serve_forever,daemon=True).start()
url=f'http://127.0.0.1:{server.server_port}/';results=[]
try:
 with sync_playwright() as pw:
  for name in os.environ.get('BROWSER_ENGINES','chromium,firefox,webkit').split(','):
   browser_type=getattr(pw,name);override=os.environ.get(name.upper()+'_PATH')
   if not override and not Path(browser_type.executable_path).exists():
    results.append(dict(engine=name,status='NOT RUN',reason='Playwright engine binary unavailable'));continue
   opts={'executable_path':override} if override else {}
   if name=='chromium':opts['args']=['--no-sandbox','--enable-unsafe-swiftshader','--use-angle=swiftshader']
   try:browser=browser_type.launch(**opts)
   except PlaywrightError as e:
    results.append(dict(engine=name,status='NOT RUN',reason=str(e)[:1200]));continue
   try:
    for suffix in ['', '?fallback']:
     for touch in [False,True]:
      profile=dict(viewport={'width':390,'height':844},has_touch=True,device_scale_factor=2) if touch else dict(viewport={'width':1000,'height':700})
      if touch and name!='firefox':profile['is_mobile']=True
      p=browser.new_page(**profile);errors=[];p.on('pageerror',lambda e:errors.append(str(e)))
      p.goto(url+suffix);p.wait_for_function('window.sproutDebug');snap=lambda:p.evaluate('sproutDebug.snapshot()')
      assert snap()['mode'] in ['WebGL','2.5D']
      if suffix:assert snap()['mode']=='2.5D'
      if touch:
       collapse(p)
       a,b=p.evaluate('sproutDebug.cellScreen(0,0)');p.touchscreen.tap(a,b)
      else:
       p.locator('#view canvas').focus();p.keyboard.press('Enter')
      assert snap()['pending']=={'x':0,'z':0},(name,touch,snap()['pending'])
      p.locator('#place').click();assert snap()['planted']==1
      p.locator('#undo').click();assert snap()['planted']==0
      p.locator('#settingsOpen').click();p.locator('#language').select_option('en');p.keyboard.press('Escape');assert not p.locator('#settings').is_visible()
      p.wait_for_function('!sproutDebug.snapshot().save.dirty && !sproutDebug.snapshot().save.busy');p.reload();p.wait_for_function('window.sproutDebug');assert p.locator('html').get_attribute('lang')=='en'
      assert not errors,errors
      rec=dict(engine=name,version=browser.version,input='touch portrait' if touch else 'desktop keyboard',request='fallback' if suffix else 'default',mode=snap()['mode'],status='PASS')
      results.append(rec);print(rec,flush=True);p.close()
   finally:browser.close()
finally:
 server.shutdown();(out/'cross-browser-results.json').write_text(json.dumps(results,indent=2));print(results,flush=True)
