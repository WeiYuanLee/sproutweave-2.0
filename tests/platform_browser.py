"""Playables candidate only: mock SDK protocol, no real YouTube service/account."""
import os,json,threading,functools
from pathlib import Path
from http.server import ThreadingHTTPServer,SimpleHTTPRequestHandler
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parents[1];out=root/'test-results';out.mkdir(exist_ok=True)
class Quiet(SimpleHTTPRequestHandler):
 def log_message(self,*args):pass
server=ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Quiet,directory=root/'dist-playables'));threading.Thread(target=server.serve_forever,daemon=True).start()
url=f'http://127.0.0.1:{server.server_port}/';results=[]
MOCK = """
window.sdkCalls=[];window.sdkSaved=[];window.sdkCallback={};
try{const A=window.AudioContext;window.AudioContext=class extends A{constructor(...args){super(...args);sdkCalls.push('audio')}}}catch{}
Storage.prototype.getItem=function(){sdkCalls.push('local-get');throw Error('local storage forbidden')};Storage.prototype.setItem=function(){sdkCalls.push('local-set');throw Error('local storage forbidden')};
window.ytgame={IN_PLAYABLES_ENV:true,game:{
 firstFrameReady(){sdkCalls.push('first')},
 async loadData(){sdkCalls.push('load');await new Promise(r=>setTimeout(r,120));if(location.search.includes('fail'))throw Error('load error');return JSON.stringify({version:2,season:'spring',home:{stage:0,objects:[['0,0','tree'],['0,1','flower']]},challenges:{},collections:[]})},
 gameReady(){sdkCalls.push('ready')},
 async saveData(data){sdkCalls.push('save');sdkSaved.push(JSON.parse(data))}
},system:{getLanguage:async()=> 'en-US',isAudioEnabled:()=>false,onAudioEnabledChange:f=>sdkCallback.audio=f,onPause:f=>sdkCallback.pause=f,onResume:f=>sdkCallback.resume=f}};
"""
def snap(p):return p.evaluate('sproutDebug.snapshot()')
try:
 with sync_playwright() as pw:
  opts=dict(args=['--no-sandbox','--enable-unsafe-swiftshader','--use-angle=swiftshader'])
  if os.environ.get('CHROMIUM_PATH'):opts['executable_path']=os.environ['CHROMIUM_PATH']
  b=pw.chromium.launch(**opts)
  for name,suffix in [('mock-success','?home&fallback'),('mock-load-error','?home&fallback&fail')]:
   p=b.new_page(viewport={'width':390,'height':844},has_touch=True,is_mobile=True,device_scale_factor=2);errors=[];p.on('pageerror',lambda e:errors.append(str(e)));p.route('https://www.youtube.com/game_api/v1',lambda route:route.fulfill(status=200,content_type='application/javascript',body=MOCK))
   p.goto(url+suffix);p.wait_for_function('window.sproutDebug');assert p.evaluate('sdkCalls.slice(0,3)')==['first','load','ready'];assert not p.locator('#shareIsland').is_visible();assert p.locator('#missionTitle').inner_text()=='Sprout Bay'
   p.locator('#settingsOpen').click();assert not p.locator('#language').is_visible();p.locator('#soundToggle').check();p.locator('#settingsClose').click()
   def build(x,z):
    a,bb=p.evaluate(f'sproutDebug.cellScreen({x},{z})');p.touchscreen.tap(a,bb);p.locator('#place').click()
   build(1,0);assert len(snap(p)['objects'])==3
   p.wait_for_timeout(250);calls=p.evaluate('sdkCalls');assert 'audio' not in calls and 'local-get' not in calls and 'local-set' not in calls
   if name=='mock-success':
    assert 'save' in calls;data=p.evaluate('sdkSaved.at(-1)');assert ['1,0','tree'] in data['home']['objects'];assert 'lang' not in data['settings']
    p.evaluate('sdkCallback.pause()');assert snap(p)['platformPaused'];assert p.locator('#stage').evaluate('(e)=>e.inert');before=snap(p)['objects'];p.keyboard.press('Enter');assert snap(p)['objects']==before
    p.evaluate('sdkCallback.resume()');assert not snap(p)['platformPaused'];p.evaluate('sdkCallback.audio(true)');build(2,0);p.wait_for_timeout(150);assert len(snap(p)['objects'])==4;assert 'audio' in p.evaluate('sdkCalls')
   else:assert 'save' not in calls and 'Cloud save could not be loaded' in p.locator('#saveStatus').inner_text()
   assert not errors,errors;results.append(dict(case=name,status='PASS'));print(results[-1],flush=True);p.close()
  p=b.new_page();p.add_init_script("window.localCalls=0;Storage.prototype.getItem=Storage.prototype.setItem=function(){localCalls++;throw Error('unexpected local storage')}");p.route('https://www.youtube.com/game_api/v1',lambda route:route.fulfill(status=200,content_type='application/javascript',body='window.ytgame={IN_PLAYABLES_ENV:false}'));p.goto(url);p.wait_for_function("document.querySelector('#loadingScreen')?.textContent.includes('inside YouTube Playables')");assert p.evaluate('localCalls')==0 and not p.evaluate('Boolean(window.sproutDebug)');results.append(dict(case='missing-platform',status='PASS'));print(results[-1],flush=True);p.close()
  b.close()
finally:
 server.shutdown();(out/'platform-results.json').write_text(json.dumps(results,indent=2))
