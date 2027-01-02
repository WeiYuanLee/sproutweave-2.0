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
# SW28-U01~03: completion auto-settles via critical(); #claim is only the
# explicit retry after a real failure, success stays on the island.
REJECT_STUB="""window.rejectSave=false;window.saveAttempts=0;const set=Storage.prototype.setItem;Storage.prototype.setItem=function(k,v){if(k==='sproutweave.2.profile.v1')saveAttempts++;if(rejectSave)throw new DOMException('quota','QuotaExceededError');return set.call(this,k,v)}"""
def seeds(p):
 pr=snap(p)['profile'];return sum(1 for c in pr['challenges'].values() if c.get('claimed'))+len(pr['expeditions'])-sum([2,3,4][:pr['home']['stage']])
def disk(p):return p.evaluate(f"localStorage.getItem('{key}')")
def solve_except_last(p,id,coords):
 level(p,id)
 for x,z in coords[:-1]:place(p,x,z)
 assert not snap(p)['challenge']['complete']
def finish(p,coords):
 place(p,*coords[-1]);assert snap(p)['challenge']['complete']
def probe_no_nav_no_write(p):
 # next/return/render while unsettled must neither navigate nor write
 # (no render-driven auto-retry). If a route opens the leave guard, cancel it.
 for sel in ('#nextChallenge','#returnHome'):
  p.evaluate(f"document.querySelector('{sel}')?.click()");p.wait_for_timeout(200)
  if p.locator('#leaveConfirm').is_visible():
   p.locator('#leaveCancel').click();p.wait_for_timeout(150)
 p.evaluate("""document.querySelector('[data-tool="inspect"]')?.click();window.dispatchEvent(new Event('resize'))""")
 p.wait_for_timeout(300);idle(p)
def assert_retry_shown(p):
 assert p.locator('#claim').is_visible(),'failed settle must show retry'
 assert '重試' in p.locator('#claim').inner_text(),p.locator('#claim').inner_text()
try:
 with sync_playwright() as pw:
  opts=dict(args=['--no-sandbox','--enable-unsafe-swiftshader','--use-angle=swiftshader'])
  if os.environ.get('CHROMIUM_PATH'):opts['executable_path']=os.environ['CHROMIUM_PATH']
  b=pw.chromium.launch(**opts)
  p=b.new_page(viewport={'width':1100,'height':800})
  p.add_init_script(REJECT_STUB)
  p.goto(url);done(p,'window.sproutDebug')
  # Quota injected BEFORE the final legal place: completion itself must
  # trigger exactly one auto-settle attempt and fail without credit.
  coords=[(0,0),(1,0),(2,0)];solve_except_last(p,'0',coords)
  before=disk(p);p.evaluate('rejectSave=true;saveAttempts=0');finish(p,coords);idle(p)
  assert not snap(p)['profile']['challenges'],'quota: auto-settle falsely credited'
  assert disk(p)==before,'quota: disk changed on failed settle'
  assert p.evaluate('saveAttempts')==1,'quota: exactly one auto attempt'
  assert not snap(p)['inHome'] and snap(p)['challenge']['index']==0
  assert_retry_shown(p);p.screenshot(path=out/'quality-quota-claim.png')
  probe_no_nav_no_write(p)
  assert snap(p)['challenge']['index']==0 and not snap(p)['inHome'],'quota: next/return falsely navigates'
  assert p.evaluate('saveAttempts')==1,'quota: next/return/render retried the write'
  assert not snap(p)['profile']['challenges'] and disk(p)==before
  # Explicit retry succeeds, stays on the island, seed credited once.
  p.evaluate('rejectSave=false');p.locator('#claim').click();done(p,"sproutDebug.snapshot().profile.challenges['0']?.claimed");idle(p)
  assert not snap(p)['inHome'],'retry success must stay on island'
  assert p.locator('#claim').is_hidden(),'claim hidden after settle'
  assert seeds(p)==1 and json.loads(disk(p))['challenges']['0']=={'stars':3,'claimed':True}
  assert p.evaluate('saveAttempts')==2
  # Undo + re-complete at the stored best: no pending reward, no rewrite,
  # no second seed (pending is judged against the profile best).
  p.locator('#undo').click();assert not snap(p)['challenge']['complete']
  place(p,2,0);assert snap(p)['challenge']['complete'];idle(p);p.wait_for_timeout(300)
  assert p.evaluate('saveAttempts')==2,'re-complete at best must not rewrite'
  assert len(snap(p)['profile']['challenges'])==1 and seeds(p)==1 and p.locator('#claim').is_hidden()
  # Settled leave is direct: returnHome, back to the island, then next.
  p.locator('#returnHome').click();idle(p)
  assert snap(p)['inHome'] and p.locator('#leaveConfirm').is_hidden()
  p.locator('#switchMode').click();assert snap(p)['challenge']['complete']
  p.locator('#nextChallenge').click();done(p,'sproutDebug.snapshot().challenge.index===1')
  assert p.locator('#leaveConfirm').is_hidden()
  for special,first,bad,good in [('fernveil',(-1,-1),(0,-1),(1,1)),('reedmirror',(-3,0),(-1,0),(3,0))]:
   level(p,'exp:'+special);place(p,*first)
   assert ','.join(map(str,bad)) not in snap(p)['guided'];assert ','.join(map(str,good)) in snap(p)['guided']
   place(p,*bad);assert not snap(p)['challenge']['complete'];p.locator('#undo').click()
   # Reject before the completing place so guidance completion does not
   # auto-credit these islands ahead of the expedition quota scene below;
   # navigating on (level()) discards the failed settle via the leave guard.
   p.evaluate('rejectSave=true;saveAttempts=0');place(p,*good);assert snap(p)['challenge']['complete'];idle(p)
   assert special not in snap(p)['profile']['expeditions'],'guidance completion falsely credited under quota'
   assert p.evaluate('saveAttempts')==1;assert_retry_shown(p)
   p.screenshot(path=out/f'quality-guidance-{special}.png')
  coords=[(-1,-1),(1,1)];solve_except_last(p,'exp:fernveil',coords)
  before=disk(p);p.evaluate('rejectSave=true;saveAttempts=0');finish(p,coords);idle(p)
  assert not snap(p)['profile']['expeditions'],'expedition quota falsely credited'
  assert disk(p)==before and p.evaluate('saveAttempts')==1 and not snap(p)['inHome']
  assert_retry_shown(p);probe_no_nav_no_write(p)
  assert snap(p)['challenge']['special']=={'kind':'expedition','id':'fernveil'} and not snap(p)['inHome'],'expedition next/return bypassed failed settle'
  assert p.evaluate('saveAttempts')==1 and not snap(p)['profile']['expeditions']
  p.evaluate('rejectSave=false');p.locator('#claim').click();done(p,"sproutDebug.snapshot().profile.expeditions.fernveil===3");idle(p)
  assert not snap(p)['inHome'],'expedition retry success must stay on island'
  assert p.locator('#claim').is_hidden() and seeds(p)==2
  p.locator('#returnHome').click();idle(p)
  assert snap(p)['inHome'] and p.locator('#leaveConfirm').is_hidden()
  p.evaluate('rejectSave=true');home_click(p,'#expand');idle(p);assert snap(p)['profile']['home']['stage']==0;assert p.locator('#homeTools').is_visible();p.screenshot(path=out/'quality-quota-expand.png')
  p.evaluate('rejectSave=false');p.locator('#expand').click();done(p,'sproutDebug.snapshot().profile.home.stage===1')
  print('PASS local quota auto-settle/next/expedition/expand rollback and explicit retry',flush=True)
  p.close()
  # Real tabs sharing one origin. A stale writer may not replace the newer file.
  ctx=b.new_context(viewport={'width':1100,'height':800});a=ctx.new_page();c=ctx.new_page()
  for page in (a,c):page.add_init_script(REJECT_STUB);page.goto(url);done(page,'window.sproutDebug')
  # A completes: auto-settle credits and stays; no claim click involved.
  solve(a,'0',[(0,0),(1,0),(2,0)]);done(a,"sproutDebug.snapshot().profile.challenges['0']?.claimed");idle(a)
  assert not snap(a)['inHome'] and a.locator('#claim').is_hidden()
  newer=disk(a);assert json.loads(newer)['challenges']['0']['claimed']
  # C (stale session) completes level 2: its auto-settle must fail against
  # A's newer file, never overwrite it, and surface the explicit retry.
  coords=[(0,0),(1,0),(2,0)];solve_except_last(c,'1',coords)
  c.evaluate('saveAttempts=0');finish(c,coords);idle(c)
  assert not snap(c)['profile']['challenges'];assert c.locator('#saveNotice').is_visible()
  assert '另一分頁' in c.locator('#saveNoticeText').inner_text()
  assert disk(c)==newer,'stale auto-settle overwrote the newer save'
  assert c.evaluate('saveAttempts')==0,'stale writer reached setItem'
  assert_retry_shown(c);probe_no_nav_no_write(c)
  assert snap(c)['challenge']['index']==1 and not snap(c)['inHome']
  assert c.evaluate('saveAttempts')==0 and disk(c)==newer
  # Even the explicit retry cannot overwrite the newer tab's save.
  c.locator('#claim').click();idle(c)
  assert not snap(c)['profile']['challenges'] and disk(c)==newer
  assert c.evaluate('saveAttempts')==0 and c.locator('#saveNotice').is_visible()
  assert json.loads(disk(c))['challenges']['0']['claimed'] and '1' not in json.loads(disk(c))['challenges']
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
  p.goto(cloudurl);done(p,'window.sproutDebug')
  # The manual-ack SDK stub is the delay: it is armed before the final
  # legal place, so completion itself starts the one pending save.
  coords=[(0,0),(1,0),(2,0)];solve_except_last(p,'0',coords);finish(p,coords)
  done(p,'pendingSaves.length===1')
  assert not snap(p)['profile']['challenges'];assert p.locator('#savePending').is_visible();p.screenshot(path=out/'quality-cloud-pending.png')
  p.evaluate("document.querySelector('#claim').click();document.querySelector('#nextChallenge').click();document.querySelector('#returnHome').click();mockPause();mockResume()")
  assert p.evaluate('calls.length')==1 and p.evaluate('pendingSaves.length')==1,'busy/pause duplicated the save'
  p.evaluate("pendingSaves.shift().reject(Error('cloud reject'))");idle(p)
  assert not snap(p)['profile']['challenges'];assert p.locator('#saveNotice').is_visible();assert_retry_shown(p)
  # Failed latch: next/return/render neither navigate nor
  # re-send; only the explicit #claim retry may write again.
  probe_no_nav_no_write(p)
  assert snap(p)['challenge']['index']==0 and not snap(p)['inHome']
  assert p.evaluate('calls.length')==1 and p.evaluate('pendingSaves.length')==0,'failure auto-retried'
  assert not snap(p)['profile']['challenges']
  p.locator('#claim').click();done(p,'pendingSaves.length===1');p.evaluate('pendingSaves.shift().resolve()');done(p,"sproutDebug.snapshot().profile.challenges['0']?.claimed");idle(p)
  assert not snap(p)['inHome'],'SDK retry success must stay on island'
  assert p.locator('#claim').is_hidden() and seeds(p)==1 and p.evaluate('calls.length')==2
  p.locator('#returnHome').click();idle(p)
  assert snap(p)['inHome'] and p.locator('#leaveConfirm').is_hidden()
  sol=json.loads(subprocess.check_output(['node','--input-type=module','-e',"import {rotatingLevel} from './src/content.js';console.log(JSON.stringify(rotatingLevel('weekly').level.solution))"],cwd=root))
  solve_except_last(p,'weekly',sol);finish(p,sol);done(p,'pendingSaves.length===1')
  assert not snap(p)['profile']['records'];p.evaluate("pendingSaves.shift().reject(Error('reject'))");idle(p)
  assert not snap(p)['profile']['records'] and seeds(p)==1,'weekly failure credited a record/seed'
  assert_retry_shown(p);calls=p.evaluate('calls.length');probe_no_nav_no_write(p)
  assert p.evaluate('calls.length')==calls and not snap(p)['inHome'],'weekly failure auto-retried or navigated'
  p.locator('#claim').click();done(p,'pendingSaves.length===1');p.evaluate('pendingSaves.shift().resolve()');done(p,'Object.keys(sproutDebug.snapshot().profile.records).length===1');idle(p)
  assert not snap(p)['inHome'] and p.locator('#claim').is_hidden() and seeds(p)==1,'weekly settle must stay and give no seed'
  coords=[(-1,-1),(1,1)];solve_except_last(p,'exp:fernveil',coords);finish(p,coords);done(p,'pendingSaves.length===1')
  p.evaluate("pendingSaves.shift().reject(Error('reject expedition'))");idle(p)
  assert not snap(p)['profile']['expeditions'];assert_retry_shown(p)
  calls=p.evaluate('calls.length');probe_no_nav_no_write(p)
  assert snap(p)['challenge']['special']=={'kind':'expedition','id':'fernveil'} and not snap(p)['inHome'],'expedition next bypassed failed SDK settle'
  assert p.evaluate('calls.length')==calls and not snap(p)['profile']['expeditions']
  p.locator('#claim').click();done(p,'pendingSaves.length===1');p.evaluate('pendingSaves.shift().resolve()');done(p,'sproutDebug.snapshot().profile.expeditions.fernveil===3');idle(p)
  assert not snap(p)['inHome'] and p.locator('#claim').is_hidden() and seeds(p)==2
  p.locator('#returnHome').click();idle(p)
  assert snap(p)['inHome'] and p.locator('#leaveConfirm').is_hidden()
  p.locator('#homeManage').click();p.locator('#expand').click();done(p,'pendingSaves.length===1')
  assert snap(p)['profile']['home']['stage']==0;p.evaluate("pendingSaves.shift().reject(Error('reject expand'))");idle(p);assert p.locator('#homeTools').is_visible();assert snap(p)['profile']['home']['stage']==0
  p.locator('#expand').click();done(p,'pendingSaves.length===1');p.evaluate('pendingSaves.shift().resolve()');done(p,'sproutDebug.snapshot().profile.home.stage===1')
  print('PASS mock cloud delayed acknowledgement, reject/retry, duplicate/pause, next/expedition/journey/expand',flush=True)
  p.close();b.close()
finally:s.shutdown();cloudserver.shutdown()
