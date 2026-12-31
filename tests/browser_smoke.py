"""Run against the production build: npm run build; python tests/browser_smoke.py.
Requires Python Playwright and Chromium (CHROMIUM_PATH may point to an installed executable)."""
import os, json, time, threading, functools
from pathlib import Path
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from playwright.sync_api import sync_playwright
from ui_helpers import home_click,home_select,level,reset,collapse,zoom_click
root=Path(__file__).resolve().parents[1]
out=root/'test-results';out.mkdir(exist_ok=True)
class Quiet(SimpleHTTPRequestHandler):
    def log_message(self,*args): pass
server=ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Quiet,directory=root/'dist'))
threading.Thread(target=server.serve_forever,daemon=True).start()
url=f'http://127.0.0.1:{server.server_port}/'
def snapshot(page):return page.evaluate('sproutDebug.snapshot()')
def tap(page,x,z,touch):
    a,b=page.evaluate(f'sproutDebug.cellScreen({x},{z})')
    (page.touchscreen.tap if touch else page.mouse.click)(a,b)
def boot(page,suffix=''):
    page.goto(url+suffix);page.wait_for_function('window.sproutDebug');page.wait_for_timeout(2400)
def sample(page):
    values=[]
    for _ in range(3):
        page.wait_for_timeout(1100);values.append(snapshot(page)['fps'])
    return values
results=[]
try:
 with sync_playwright() as p:
    opts={'args':['--no-sandbox','--enable-unsafe-swiftshader','--use-angle=swiftshader']}
    if os.environ.get('CHROMIUM_PATH'): opts['executable_path']=os.environ['CHROMIUM_PATH']
    browser=p.chromium.launch(**opts)
    for name,w,h,touch,force in [('desktop',1280,800,False,False),('mobile',390,844,True,False),('landscape',844,390,True,False),('fallback',390,844,True,True)]:
      page=browser.new_page(viewport={'width':w,'height':h},has_touch=touch,is_mobile=touch,device_scale_factor=2 if touch else 1)
      errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
      boot(page,'?fallback&bench&sandbox' if force else '?bench&sandbox')
      before=snapshot(page);assert before['mode']==('2.5D' if force else 'WebGL'),before
      baseline=sample(page);page.screenshot(path=out/(name+'.png'))
      page.locator('[data-tool=flower]').click()
      for i,(x,z) in enumerate([(0,0),(1,0),(2,0),(-1,0),(0,1)]):
        tap(page,x,z,touch);assert snapshot(page)['pending'] is not None,(name,x,z,snapshot(page));page.locator('#place').click();assert snapshot(page)['planted']==i+1,(name,x,z,snapshot(page))
      tap(page,0,1,touch);assert snapshot(page)['planted']==5
      assert page.locator('#goal').inner_text()=='復育完成'
      loaded=sample(page);after=snapshot(page);page.screenshot(path=out/(name+'-built.png'))
      page.locator('#undo').click();assert snapshot(page)['planted']==4
      zoom_click(page, '#zoomIn');assert snapshot(page)['zoom']>1
      page.locator('#home').click();assert snapshot(page)['zoom']==1
      if touch:
        cdp=page.context.new_cdp_session(page)
        cdp.send('Input.dispatchTouchEvent',{'type':'touchStart','touchPoints':[{'x':w*.42,'y':h*.5,'id':1},{'x':w*.58,'y':h*.5,'id':2}]})
        cdp.send('Input.dispatchTouchEvent',{'type':'touchMove','touchPoints':[{'x':w*.40,'y':h*.5,'id':1},{'x':w*.60,'y':h*.5,'id':2}]})
        cdp.send('Input.dispatchTouchEvent',{'type':'touchMove','touchPoints':[{'x':w*.33,'y':h*.5,'id':1},{'x':w*.67,'y':h*.5,'id':2}]})
        cdp.send('Input.dispatchTouchEvent',{'type':'touchEnd','touchPoints':[]})
        assert snapshot(page)['zoom']>1 and snapshot(page)['planted']==4,snapshot(page)
      else:
        page.mouse.move(w/2,h/2);page.mouse.down();page.mouse.move(w/2+100,h/2,steps=8);page.mouse.up()
        assert snapshot(page)['yaw']!=before['yaw'] and snapshot(page)['planted']==4
        page.mouse.move(w/2,h/2);page.keyboard.down('Shift');page.mouse.down();page.mouse.move(w/2+70,h/2+30,steps=8);page.mouse.up();page.keyboard.up('Shift');assert snapshot(page)['panX']!=0
      page.locator('#home').click()
      if not force:
        page.locator('#quality').click();assert snapshot(page)['quality']=='low';low=sample(page)
      else:low=None
      reset(page);page.keyboard.press('Space');page.keyboard.press('Enter');assert page.locator('#confirm').is_visible() and snapshot(page)['planted']==4
      page.locator('#cancelReset').click();assert snapshot(page)['planted']==4
      reset(page);page.locator('#doReset').click();assert snapshot(page)['planted']==0
      page.locator('[data-tool=water]').click()
      tap(page,0,0,touch);assert snapshot(page)['pending'] is not None and snapshot(page)['planted']==0
      page.keyboard.press('Escape');assert snapshot(page)['tool']=='inspect' and snapshot(page)['pending'] is None
      page.locator('[data-tool=water]').click()
      for x,z in [(0,0),(1,0)]:
        tap(page,x,z,touch);page.locator('#place').click()
      assert ['0,0','1,0'] in snapshot(page)['waterGroups'],snapshot(page)
      page.screenshot(path=out/(name+'-terrain.png'))
      page.locator('#undo').click();assert ['0,0'] in snapshot(page)['waterGroups']
      page.keyboard.press('Escape');assert snapshot(page)['tool']=='inspect'
      if not force:
        ok=page.evaluate("(()=>{let gl=document.querySelector('#view canvas').getContext('webgl2');let ext=gl.getExtension('WEBGL_lose_context');if(!ext)return false;ext.loseContext();return true})()")
        if ok:page.wait_for_function("sproutDebug.snapshot().mode==='2.5D'")
        else:raise AssertionError('WEBGL_lose_context unavailable')
      assert not errors,errors
      item=dict(device=name,mode=before['mode'],baseline=baseline,loaded=loaded,low=low,calls_before=before['drawCalls'],calls_after=after['drawCalls'],triangles_after=after['triangles'],status='PASS')
      results.append(item);print(json.dumps(item),flush=True);page.close()
    browser.close()
    # Real unavailable path, independent of the query override.
    browser=p.chromium.launch(**{**opts,'args':['--no-sandbox','--disable-webgl']})
    page=browser.new_page(viewport={'width':390,'height':844},has_touch=True,is_mobile=True)
    boot(page,'?sandbox');assert snapshot(page)['mode']=='2.5D';tap(page,0,0,True);page.locator('#place').click();assert snapshot(page)['planted']==1
    results.append(dict(device='WebGL disabled',status='PASS'));browser.close()
finally:
 server.shutdown()
 (out/'results.json').write_text(json.dumps(results,indent=2))
