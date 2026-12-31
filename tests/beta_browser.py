"""Responsive ratio, cold load, keyboard/occlusion, reload and repeated actions."""
import os,json,threading,functools,time
from pathlib import Path
from http.server import ThreadingHTTPServer,SimpleHTTPRequestHandler
from playwright.sync_api import sync_playwright
from ui_helpers import home_click,home_select,level,reset,collapse,zoom_click
root=Path(__file__).resolve().parents[1];out=root/'test-results';out.mkdir(exist_ok=True)
class Quiet(SimpleHTTPRequestHandler):
 def log_message(self,*args):pass
server=ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Quiet,directory=root/'dist'));threading.Thread(target=server.serve_forever,daemon=True).start()
url=f'http://127.0.0.1:{server.server_port}/';results=[]
def snap(p):return p.evaluate('sproutDebug.snapshot()')
def clickcell(p,x,z,touch=True):
 a,b=p.evaluate(f'sproutDebug.cellScreen({x},{z})');(p.touchscreen.tap if touch else p.mouse.click)(a,b)
try:
 with sync_playwright() as pw:
  opts=dict(args=['--no-sandbox','--enable-unsafe-swiftshader','--use-angle=swiftshader'])
  if os.environ.get('CHROMIUM_PATH'):opts['executable_path']=os.environ['CHROMIUM_PATH']
  b=pw.chromium.launch(**opts)
  for w,h in [(270,960),(320,746),(390,844),(540,720),(600,600),(720,540),(844,390),(960,270)]:
   p=b.new_page(viewport={'width':w,'height':h},has_touch=True,is_mobile=True,device_scale_factor=2)
   p.goto(url+'?fallback');p.wait_for_function('window.sproutDebug')
   collapse(p);clickcell(p,0,0);assert snap(p)['pending']=={'x':0,'z':0},(w,h,snap(p))
   p.locator('#place').click();assert snap(p)['planted']==1
   p.set_viewport_size({'width':h,'height':w});assert snap(p)['planted']==1
   collapse(p);p.locator('#settingsOpen').click();assert p.locator('#settingsTitle').is_visible();p.keyboard.press('Escape');assert not p.locator('#settings').is_visible()
   p.screenshot(path=out/f'beta-ratio-{w}x{h}.png');results.append(dict(case=f'{w}x{h}',status='PASS'));print(results[-1],flush=True);p.close()
  for force in [False,True]:
   p=b.new_page(viewport={'width':1280,'height':800});p.goto(url+('?fallback' if force else ''));p.wait_for_function('window.sproutDebug');p.locator('#view canvas').focus();p.keyboard.press('Enter');assert snap(p)['pending']=={'x':0,'z':0};p.keyboard.press('Enter');assert snap(p)['planted']==1
   a,bb=p.evaluate('sproutDebug.propScreen(0,0,1.1)');p.mouse.click(a,bb);assert snap(p)['selected']['x']==0 and snap(p)['selected']['z']==0 and snap(p)['pending'] is None,snap(p)
   p.locator('#view canvas').focus();p.keyboard.press('d');p.keyboard.press('Enter');assert snap(p)['pending']=={'x':1,'z':0};p.keyboard.press('Enter');assert snap(p)['planted']==2
   p.keyboard.press('Escape');assert snap(p)['tool']=='inspect';p.locator('#undo').click();assert snap(p)['planted']==1
   results.append(dict(case='keyboard/occlusion '+('fallback' if force else 'WebGL'),status='PASS'));p.close()
  # Cold load over controlled local HTTP: cache disabled, 3.2 Mbps down, 100ms latency.
  for force,w,h in [(False,1280,800),(False,390,844),(True,390,844)]:
   p=b.new_page(viewport={'width':w,'height':h},has_touch=w<500,is_mobile=w<500,device_scale_factor=2 if w<500 else 1)
   c=p.context.new_cdp_session(p);c.send('Network.enable');c.send('Network.setCacheDisabled',{'cacheDisabled':True});c.send('Network.emulateNetworkConditions',{'offline':False,'latency':100,'downloadThroughput':400000,'uploadThroughput':200000})
   begin=time.monotonic();p.goto(url+('?fallback' if force else ''));p.wait_for_function('window.sproutDebug');dt=round(time.monotonic()-begin,2);results.append(dict(case=f'cold-{w}-'+('fallback' if force else 'WebGL'),seconds=dt,status='PASS' if dt<5 else 'WARN'));print(results[-1],flush=True);p.close()
  # Repeated placement/undo without navigation; use browser input, garbage collection for heap observation.
  p=b.new_page(viewport={'width':1280,'height':800});p.goto(url+'?sandbox');p.wait_for_function('window.sproutDebug');p.locator('[data-tool=flower]').click();c=p.context.new_cdp_session(p);c.send('HeapProfiler.enable');c.send('HeapProfiler.collectGarbage');heap0=p.evaluate('performance.memory.usedJSHeapSize')
  for _ in range(60):
   clickcell(p,0,0,False);p.locator('#place').click();p.locator('#undo').click()
  c.send('HeapProfiler.collectGarbage');heap1=p.evaluate('performance.memory.usedJSHeapSize');assert snap(p)['planted']==0 and len(snap(p)['objects'])==9
  results.append(dict(case='60 build/undo cycles',heap_before=heap0,heap_after=heap1,status='PASS'));print(results[-1],flush=True);p.close();b.close()
finally:
 server.shutdown();(out/'beta-results.json').write_text(json.dumps(results,indent=2))
