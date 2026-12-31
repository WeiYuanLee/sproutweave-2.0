"""Real UI fault injection; no production debug mutation."""
import os,threading,functools,json,subprocess
from pathlib import Path
from http.server import ThreadingHTTPServer,SimpleHTTPRequestHandler
from playwright.sync_api import sync_playwright
from ui_helpers import level,home_click
root=Path(__file__).resolve().parents[1];out=root/'test-results';out.mkdir(exist_ok=True)
class Quiet(SimpleHTTPRequestHandler):
 def log_message(self,*args):pass
s=ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Quiet,directory=root/'dist'))
threading.Thread(target=s.serve_forever,daemon=True).start()
url=f'http://127.0.0.1:{s.server_port}/?fallback'
cloudserver=ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Quiet,directory=root/'dist-playables'))
threading.Thread(target=cloudserver.serve_forever,daemon=True).start()
cloudurl=f'http://127.0.0.1:{cloudserver.server_port}/?fallback'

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
  assert not snap(p)['profile']['challenges'],'quota: claim falsely credited';p.screenshot(path=out/'quality-quota-claim.png')
  p.locator('#nextChallenge').click();idle(p)
  assert snap(p)['challenge']['index']==0,'quota: next falsely navigates'
  p.evaluate('rejectSave=false');p.locator('#claim').click();done(p,"sproutDebug.snapshot().profile.challenges['0']?.claimed")
  assert snap(p)['inHome'],'claim returns home (P2)';p.locator('#switchMode').click();p.locator('#claim').click();idle(p);assert len(snap(p)['profile']['challenges'])==1 and snap(p)['inHome']
  p.locator('#switchMode').click();p.locator('#nextChallenge').click();done(p,'sproutDebug.snapshot().challenge.index===1')
  for special,first,bad,good in [('fernveil',(-1,-1),(0,-1),(1,1)),('reedmirror',(-3,0),(-1,0),(3,0))]:
   level(p,'exp:'+special);place(p,*first)
   assert ','.join(map(str,bad)) not in snap(p)['guided'];assert ','.join(map(str,good)) in snap(p)['guided']
   place(p,*bad);assert not snap(p)['challenge']['complete'];p.locator('#undo').click();place(p,*good);assert snap(p)['challenge']['complete']
   p.screenshot(path=out/f'quality-guidance-{special}.png')
  solve(p,'exp:fernveil',[(-1,-1),(1,1)])
  p.evaluate('rejectSave=true');p.locator('#claim').click();idle(p);assert not snap(p)['profile']['expeditions']
  p.evaluate('rejectSave=false');p.locator('#claim').click();done(p,"sproutDebug.snapshot().profile.expeditions.fernveil===3")
  assert snap(p)['inHome'];p.evaluate('rejectSave=true');home_click(p,'#expand');idle(p);assert snap(p)['profile']['home']['stage']==0;assert p.locator('#homeTools').is_visible();p.screenshot(path=out/'quality-quota-expand.png')
  p.evaluate('rejectSave=false');p.locator('#expand').click();done(p,'sproutDebug.snapshot().profile.home.stage===1')
  print('PASS local quota claim/next/expedition/expand rollback and retry',flush=True)
  p.close()
  # Real tabs sharing one origin. A stale writer may not replace the newer file.
  ctx=b.new_context(viewport={'width':1100,'height':800});a=ctx.new_page();c=ctx.new_page()
  for page in (a,c):page.goto(url);done(page,'window.sproutDebug')
  solve(a,'0',[(0,0),(1,0),(2,0)]);a.locator('#claim').click();done(a,"sproutDebug.snapshot().profile.challenges['0']?.claimed")
  solve(c,'1',[(0,0),(1,0),(2,0)]);c.locator('#claim').click();idle(c)
  assert not snap(c)['profile']['challenges'];assert c.locator('#saveNotice').is_visible()
  assert '另一分頁' in c.locator('#saveNoticeText').inner_text()
  assert c.evaluate(f"JSON.parse(localStorage.getItem('{key}')).challenges['0'].claimed")
  ctx.close()
  for raw in ('not JSON',json.dumps(dict(version=99))):
   p=b.new_page(accept_downloads=True);p.add_init_script(f"if(!localStorage.getItem('{key}'))localStorage.setItem('{key}',{json.dumps(raw)})")
   # Seed only once so a confirmed reset survives reload.
   p.goto(url);done(p,'window.sproutDebug');p.locator('#settingsOpen').click();p.locator('#saveManage').click()
   with p.expect_download() as dl:p.locator('#saveExport').click()
   assert Path(dl.value.path()).read_text()==raw
   p.once('dialog',lambda d:d.dismiss());p.locator('#saveReset').click();assert p.evaluate(f"localStorage.getItem('{key}')")==raw
   p.once('dialog',lambda d:d.accept());p.locator('#saveReset').click();done(p,f"localStorage.getItem('{key}')?.includes('\"version\":8')");p.close()
  print('PASS cross-tab stale rejection; corrupt/future backup, cancel, explicit reset',flush=True)
  # Mock SDK with manual acknowledgement and rejection. No real SDK/account.
  p=b.new_page(viewport={'width':1100,'height':800});p.route('https://www.youtube.com/game_api/v1',lambda route:route.fulfill(status=200,content_type='application/javascript',body="""window.calls=[];window.pendingSaves=[];window.ytgame={IN_PLAYABLES_ENV:true,game:{firstFrameReady(){},gameReady(){},async loadData(){return ''},saveData(data){calls.push(JSON.parse(data));return new Promise((resolve,reject)=>pendingSaves.push({resolve,reject}))}},system:{getLanguage:async()=> 'zh-TW',isAudioEnabled:()=>false,onPause:f=>window.mockPause=f,onResume:f=>window.mockResume=f,onAudioEnabledChange(){}}};"""))
  p.goto(cloudurl);done(p,'window.sproutDebug');solve(p,'0',[(0,0),(1,0),(2,0)])
  p.locator('#claim').click();done(p,'pendingSaves.length===1')
  assert not snap(p)['profile']['challenges'];assert p.locator('#savePending').is_visible();p.screenshot(path=out/'quality-cloud-pending.png')
  p.evaluate("document.querySelector('#claim').click();document.querySelector('#nextChallenge').click();mockPause();mockResume()")
  assert p.evaluate('calls.length')==1
  p.evaluate("pendingSaves.shift().reject(Error('cloud reject'))");idle(p);assert not snap(p)['profile']['challenges'];assert p.locator('#saveNotice').is_visible()
  p.locator('#nextChallenge').click();done(p,'pendingSaves.length===1');p.evaluate("pendingSaves.shift().reject(Error('reject next'))");idle(p);assert snap(p)['challenge']['index']==0
  p.locator('#claim').click();done(p,'pendingSaves.length===1');p.evaluate('pendingSaves.shift().resolve()');done(p,"sproutDebug.snapshot().profile.challenges['0']?.claimed")
  sol=json.loads(subprocess.check_output(['node','--input-type=module','-e',"import {rotatingLevel} from './src/content.js';console.log(JSON.stringify(rotatingLevel('weekly').level.solution))"],cwd=root))
  solve(p,'weekly',sol);p.locator('#claim').click();done(p,'pendingSaves.length===1');assert not snap(p)['profile']['records'];p.evaluate("pendingSaves.shift().reject(Error('reject'))");idle(p);assert not snap(p)['profile']['records']
  p.locator('#claim').click();done(p,'pendingSaves.length===1');p.evaluate('pendingSaves.shift().resolve()');done(p,'Object.keys(sproutDebug.snapshot().profile.records).length===1')
  solve(p,'exp:fernveil',[(-1,-1),(1,1)]);p.locator('#claim').click();done(p,'pendingSaves.length===1');p.evaluate("pendingSaves.shift().reject(Error('reject expedition'))");idle(p);assert not snap(p)['profile']['expeditions']
  p.locator('#claim').click();done(p,'pendingSaves.length===1');p.evaluate('pendingSaves.shift().resolve()');done(p,'sproutDebug.snapshot().profile.expeditions.fernveil===3')
  assert snap(p)['inHome'];p.locator('#homeManage').click();p.locator('#expand').click();done(p,'pendingSaves.length===1')
  assert snap(p)['profile']['home']['stage']==0;p.evaluate("pendingSaves.shift().reject(Error('reject expand'))");idle(p);assert p.locator('#homeTools').is_visible();assert snap(p)['profile']['home']['stage']==0
  p.locator('#expand').click();done(p,'pendingSaves.length===1');p.evaluate('pendingSaves.shift().resolve()');done(p,'sproutDebug.snapshot().profile.home.stage===1')
  print('PASS mock cloud delayed acknowledgement, reject/retry, duplicate/pause, next/expedition/journey/expand',flush=True)
  p.close();b.close()
finally:s.shutdown();cloudserver.shutdown()
