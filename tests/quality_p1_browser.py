"""Real UI fault injection; no production debug mutation."""
import os,threading,functools,json
from pathlib import Path
from http.server import ThreadingHTTPServer,SimpleHTTPRequestHandler
from playwright.sync_api import sync_playwright
from ui_helpers import level,home_click
root=Path(__file__).resolve().parents[1]
class Quiet(SimpleHTTPRequestHandler):
 def log_message(self,*args):pass
s=ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Quiet,directory=root/'dist'))
threading.Thread(target=s.serve_forever,daemon=True).start()
url=f'http://127.0.0.1:{s.server_port}/?fallback'
key='sproutweave.2.profile.v1'
def snap(p):return p.evaluate('sproutDebug.snapshot()')
def place(p,x,z):
 a,b=p.evaluate(f'sproutDebug.cellScreen({x},{z})');p.mouse.click(a,b);p.locator('#place').click()
def solve(p,id,coords):
 level(p,id)
 for x,z in coords:place(p,x,z)
 assert snap(p)['challenge']['complete']
def idle(p):
 p.wait_for_function("!document.querySelector('#stage').inert")
def done(p,expr):p.wait_for_function(expr)
try:
 with sync_playwright() as pw:
  opts=dict(args=['--no-sandbox','--enable-unsafe-swiftshader','--use-angle=swiftshader'])
  if os.environ.get('CHROMIUM_PATH'):opts['executable_path']=os.environ['CHROMIUM_PATH']
  b=pw.chromium.launch(**opts)
  p=b.new_page(viewport={'width':1100,'height':800})
  p.add_init_script("""window.rejectSave=false;const set=Storage.prototype.setItem;Storage.prototype.setItem=function(k,v){if(rejectSave)throw new DOMException('quota','QuotaExceededError');return set.call(this,k,v)}""")
  p.goto(url);done(p,'window.sproutDebug')
  solve(p,'0',[(0,0),(1,0),(2,0)])
  p.evaluate('rejectSave=true');p.locator('#claim').click();idle(p)
  assert not snap(p)['profile']['challenges'],'quota: claim falsely credited'
  p.locator('#nextChallenge').click();idle(p)
  assert snap(p)['challenge']['index']==0,'quota: next falsely navigates'
  p.evaluate('rejectSave=false');p.locator('#claim').click();done(p,"sproutDebug.snapshot().profile.challenges['0']?.claimed")
  p.locator('#claim').click();idle(p);assert len(snap(p)['profile']['challenges'])==1
  p.locator('#nextChallenge').click();done(p,'sproutDebug.snapshot().challenge.index===1')
  solve(p,'exp:fernveil',[(-1,-1),(1,1)])
  p.evaluate('rejectSave=true');p.locator('#claim').click();idle(p);assert not snap(p)['profile']['expeditions']
  p.evaluate('rejectSave=false');p.locator('#claim').click();done(p,"sproutDebug.snapshot().profile.expeditions.fernveil===3")
  p.locator('#switchMode').click();p.evaluate('rejectSave=true');home_click(p,'#expand');idle(p);assert snap(p)['profile']['home']['stage']==0
  p.evaluate('rejectSave=false');p.locator('#expand').click();done(p,'sproutDebug.snapshot().profile.home.stage===1')
  print('PASS local quota claim/next/expedition/expand rollback and retry',flush=True)
  p.close();b.close()
finally:s.shutdown()
