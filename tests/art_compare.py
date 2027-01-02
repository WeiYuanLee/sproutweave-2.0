"""Same runner/browser, two pinned builds, viewport and save; before/after snapshots and FPS.
Usage: python tests/art_compare.py portrait ../baseline/dist
Outputs raw samples and side-by-side images; software renderer is not device performance.
"""
import os,sys,threading,functools,json,statistics
from pathlib import Path
from http.server import ThreadingHTTPServer,SimpleHTTPRequestHandler
from playwright.sync_api import sync_playwright
from PIL import Image,ImageDraw
root=Path(__file__).resolve().parents[1];out=root/'test-results';out.mkdir(exist_ok=True)
device=sys.argv[1];baseline=Path(sys.argv[2]).resolve()
w,h,touch={'portrait':(390,844,True),'landscape':(844,390,True),'desktop':(1280,800,False)}[device]
class Quiet(SimpleHTTPRequestHandler):
 def log_message(self,*args):pass
def serve(directory):
 server=ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Quiet,directory=directory))
 threading.Thread(target=server.serve_forever,daemon=True).start();return server
servers={'before':serve(baseline),'after':serve(root/'dist')}
# 16 objects, connected forest, flowers, connected water, rocks; v6 fixture migrates to v8.
profile={'version':6,'journal':{},'expeditions':{},'records':{},'season':'spring','world':{'time':'day','weather':'clear'},'settings':{'lang':'zh-Hant','sound':False,'reducedMotion':False,'quality':'high'},'home':{'stage':2,'objects':[[f'{x},{z}',t] for x,z,t in [(-3,-1,'tree'),(-2,-1,'tree'),(-1,-1,'tree'),(-2,0,'tree'),(0,1,'flower'),(1,1,'flower'),(2,1,'flower'),(1,2,'flower'),(2,2,'flower'),(1,-1,'water'),(2,-1,'water'),(1,0,'water'),(2,0,'water'),(-3,1,'rock'),(3,0,'rock'),(-1,2,'tree')]]},'challenges':{str(i):{'stars':3,'claimed':True} for i in range(6)},'collections':[]}
results=[]
def snap(p):return p.evaluate('sproutDebug.snapshot()')
def compare_rows(mode,scene,records):
 a,b=records
 assert a['objects']==b['objects'] and a['ecology']==b['ecology'] and a['visitors']==b['visitors'],(mode,scene)
 # RAF measured identically. 2.5D additionally counts actual Canvas2D clears, not just RAF callbacks.
 ratio=b['median_raf']/max(a['median_raf'],1)
 draw_ratio=(statistics.median(b['canvas2d_draws'])/max(statistics.median(a['canvas2d_draws']),.1)) if mode=='2.5D' else None
 return {'mode':mode,'scene':scene,'before':a,'after':b,'ratio':round(ratio,3),'draw_ratio':round(draw_ratio,3) if draw_ratio is not None else None,'gate':ratio>=.90 and (draw_ratio is None or draw_ratio>=.90)}
try:
 with sync_playwright() as pw:
  opts=dict(args=['--no-sandbox','--enable-unsafe-swiftshader','--use-angle=swiftshader'])
  if os.environ.get('CHROMIUM_PATH'):opts['executable_path']=os.environ['CHROMIUM_PATH']
  b=pw.chromium.launch(**opts)
  for scene in ('living','full79'):
   for mode in ('high','low','2.5D'):
    runs={'before':[],'after':[]}
    paired=bool(os.getenv('SW_PAIRED_REPEAT'))
    balanced=paired and scene=='living' and mode=='high'
    order=('before','after','after','before','after','before','before','after') if balanced else (('before','after','after','before') if paired else ('before','after'))
    for run_index,version in enumerate(order):
     # Restart the browser before the reverse block so both builds run first
     # in a fresh renderer process, with identical warm-up and sampling.
     if balanced and run_index==4:
      b.close();b=pw.chromium.launch(**opts)
     p=b.new_page(viewport={'width':w,'height':h},has_touch=touch,is_mobile=touch,device_scale_factor=2 if touch else 1);errors=[];p.on('pageerror',lambda e:errors.append(str(e)))
     p.add_init_script("localStorage.setItem('sproutweave.2.profile.v1',"+json.dumps(json.dumps(profile))+");window.canvasClears=0;const orig=CanvasRenderingContext2D.prototype.clearRect;CanvasRenderingContext2D.prototype.clearRect=function(...a){if(this.canvas.parentElement?.id==='view')window.canvasClears++;return orig.apply(this,a)}")
     suffix='?bench&home' if scene=='living' else '?bench&full&expanded'
     if mode=='2.5D':suffix+='&fallback'
     p.goto(f'http://127.0.0.1:{servers[version].server_port}/'+suffix);p.wait_for_function('window.sproutDebug')
     if mode=='low':p.locator('#quality').click()
     p.locator('[data-tool=inspect]').click()
     p.wait_for_timeout(2300)
     st=snap(p);assert st['mode']==('2.5D' if mode=='2.5D' else 'WebGL') and (mode!='low' or st['quality']=='low'),st
     if scene=='full79':assert st['capacity']==79 and len(st['objects'])==79
     else:assert len(st['objects'])==16,st
     samples=[];clears=[]
     cdp=p.context.new_cdp_session(p);cdp.send('Performance.enable');metrics_start={m['name']:m['value'] for m in cdp.send('Performance.getMetrics')['metrics']}
     for i in range(3):
      start=p.evaluate('({t:performance.now(),n:window.canvasClears})');p.wait_for_timeout(1150);end=p.evaluate('({t:performance.now(),n:window.canvasClears})')
      samples.append(snap(p)['fps']);clears.append(round((end['n']-start['n'])*1000/(end['t']-start['t']),1))
     metrics_end={m['name']:m['value'] for m in cdp.send('Performance.getMetrics')['metrics']}
     cpu={k:round(metrics_end.get(k,0)-metrics_start.get(k,0),4) for k in ('TaskDuration','ScriptDuration','LayoutDuration','RecalcStyleDuration')}
     p.screenshot(path=out/f'{device}-{scene}-{mode}-{version}.png')
     # Actual screenshots with natural motion, no debug mutation.
     run=dict(version=version,raf=samples,median_raf=statistics.median(samples),canvas2d_draws=clears if mode=='2.5D' else None,render_pixels=st['renderPixels'],drawCalls=st['drawCalls'],triangles=st['triangles'],objects=len(st['objects']),ecology=st['ecology']['score'],visitors=len(st['visitors']),cpu=cpu,save=st.get('save'))
     runs[version].append(run);print(device,scene,mode,version,'samples',samples,'drawCalls',st['drawCalls'],'triangles',st['triangles'],'pixels',st['renderPixels'],'cpu',cpu,'save',st.get('save'),flush=True)
     assert not errors,errors;p.close()
    records=[]
    for version in ('before','after'):
     combined=[v for run in runs[version] for v in run['raf']]
     records.append(dict(runs[version][-1],raf=combined,median_raf=statistics.median(combined),repeated_runs=runs[version]))
    row=compare_rows(mode,scene,records);row['order']=order
    if balanced:
     cold_ratio=runs['after'][2]['median_raf']/max(runs['before'][0]['median_raf'],1)
     row['cold_ratio']=round(cold_ratio,3);row['gate']=row['gate'] and cold_ratio>=.90
     print('fresh browser first-run ratio',row['cold_ratio'],flush=True)
    results.append(row);print(device,scene,mode,'median RAF',records[0]['median_raf'],'→',records[1]['median_raf'],'ratio',row['ratio'],flush=True)
    imgs=[Image.open(out/f'{device}-{scene}-{mode}-{v}.png').convert('RGB') for v in ('before','after')]
    canvas=Image.new('RGB',(imgs[0].width*2,imgs[0].height+32),'#e9eadf');d=ImageDraw.Draw(canvas)
    for i,img in enumerate(imgs):
     canvas.paste(img,(i*img.width,32));d.text((i*img.width+8,8),[os.getenv('BASELINE_LABEL','2.5-dev.5 baseline'),os.getenv('CANDIDATE_LABEL','2.6-dev.0 candidate')][i],fill='#264a41')
    canvas.save(out/f'compare-{device}-{scene}-{mode}.png')
  b.close()
finally:
 for server in servers.values():server.shutdown()
 (out/f'art-compare-{device}.json').write_text(json.dumps(results,indent=2))
assert len(results)==6
# Noise tolerance per scenario; overall target no regression. Failure blocks promotion.
assert all(r['gate'] for r in results),[(r['scene'],r['mode'],r['ratio']) for r in results if not r['gate']]
