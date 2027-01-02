"""P2 acceptance (SW28-U01~03 auto-settle): two-step placement guide,
goal/star separation, completion auto-settles and stays on the island
(#claim only as explicit retry after a real failure, settled leave never
prompts, failed-settle leave confirmation on every route), home
wildlife/guide entry + locate, nested dialog return/focus/Escape/sticky,
four viewports in WebGL and 2.5D, touch and keyboard, journey records
without seeds, and real quota-failure leave-guard scenes (18 cases).

Usage: python tests/p2_browser.py [dist] [label] [--shots-only]
--shots-only captures the same first/home/full-island frames without P2
assertions, so CI can run it against the f08288e baseline for before/after.
"""
import os, sys, json, threading, functools, subprocess
from pathlib import Path
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from playwright.sync_api import sync_playwright
from ui_helpers import level

root = Path(__file__).resolve().parents[1]
out = root / 'test-results'; out.mkdir(exist_ok=True)
args = [a for a in sys.argv[1:] if not a.startswith('--')]
shots_only = '--shots-only' in sys.argv
dist = Path(args[0]).resolve() if args else root / 'dist'
label = args[1] if len(args) > 1 else 'after'

class Quiet(SimpleHTTPRequestHandler):
    def log_message(self, *a): pass

server = ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Quiet, directory=dist))
threading.Thread(target=server.serve_forever, daemon=True).start()
base = f'http://127.0.0.1:{server.server_port}/'
results = []
failures = []

def snap(p): return p.evaluate('sproutDebug.snapshot()')
def tap_cell(p, x, z, touch):
    a, b = p.evaluate(f'sproutDebug.cellScreen({x},{z})')
    (p.touchscreen.tap if touch else p.mouse.click)(a, b)
    p.wait_for_timeout(120)
def place(p, x, z, touch):
    tap_cell(p, x, z, touch)
    assert snap(p)['pending'] == {'x': x, 'z': z}, (x, z, snap(p)['pending'])
    p.locator('#place').click(); p.wait_for_timeout(120)
def shot(p, name):
    p.screenshot(path=out / f'p2-{label}-{name}.png')
def idle(p):
    p.wait_for_function("!document.querySelector('#stage').inert")

SAVE_KEY = 'sproutweave.2.profile.v1'
# Real quota stub: injected before the final legal place in failure scenes.
REJECT_STUB = """window.rejectSave=false;window.saveAttempts=0;const set=Storage.prototype.setItem;
Storage.prototype.setItem=function(k,v){if(k==='sproutweave.2.profile.v1')saveAttempts++;
if(rejectSave)throw new DOMException('quota','QuotaExceededError');return set.call(this,k,v)}"""
def seeds(p):
    pr = snap(p)['profile']
    return (sum(1 for c in pr['challenges'].values() if c.get('claimed'))
            + len(pr['expeditions']) - sum([2, 3, 4][:pr['home']['stage']]))
def disk(p): return p.evaluate(f"localStorage.getItem('{SAVE_KEY}')")
def probe_no_nav_no_write(p):
    # next/return/render while unsettled: no navigation, no re-write
    # (no render-driven auto-retry). Cancel the leave guard if a route opens it.
    for sel in ('#nextChallenge', '#returnHome'):
        p.evaluate(f"document.querySelector('{sel}')?.click()"); p.wait_for_timeout(200)
        if p.locator('#leaveConfirm').is_visible():
            p.locator('#leaveCancel').click(); p.wait_for_timeout(150)
    p.evaluate("""document.querySelector('[data-tool="inspect"]')?.click();
                  window.dispatchEvent(new Event('resize'))""")
    p.wait_for_timeout(300); idle(p)
def assert_retry_shown(p):
    assert p.locator('#claim').is_visible(), 'failed settle must show retry'
    assert '重試' in p.locator('#claim').inner_text(), p.locator('#claim').inner_text()

sizes = [('compact-320x568', 320, 568, True, False),
         ('portrait-390x844', 390, 844, True, False),
         ('landscape-844x390', 844, 390, True, False),
         ('desktop-1280x800', 1280, 800, False, False),
         ('fallback-390x844', 390, 844, True, True),
         ('fallback-320x568', 320, 568, True, True),
         ('fallback-844x390', 844, 390, True, True),
         ('fallback-1280x800', 1280, 800, False, True)]

try:
    with sync_playwright() as pw:
        opts = dict(args=['--no-sandbox', '--enable-unsafe-swiftshader', '--use-angle=swiftshader'])
        if os.environ.get('CHROMIUM_PATH'): opts['executable_path'] = os.environ['CHROMIUM_PATH']
        b = pw.chromium.launch(**opts)
        for name, w, h, touch, fb in sizes:
            failures_before = len(failures)
            p = b.new_page(viewport={'width': w, 'height': h}, has_touch=touch,
                           is_mobile=touch, device_scale_factor=1)
            errors = []; p.on('pageerror', lambda e: errors.append(str(e)))
            p.goto(base + ('?fallback' if fb else ''))
            p.wait_for_function('window.sproutDebug'); p.wait_for_timeout(600)
            shot(p, f'{name}-first')
            if shots_only:
                p.locator('#switchMode').click(); p.wait_for_timeout(400)
                shot(p, f'{name}-home')
                assert not errors, errors
                results.append(dict(device=name, status='SHOTS')); print(results[-1], flush=True)
                p.close(); continue
            # 1+2: persistent two-step guide, goal/star separation, remaining tools
            assert p.locator('#placementGuide').is_visible(), name
            assert '點空白格預覽' in p.locator('#placeStep1').inner_text()
            assert '再點同格' in p.locator('#placeStep2').inner_text()
            assert p.locator('#objective').inner_text().startswith('目標：'), p.locator('#objective').inner_text()
            assert '領獎' not in p.locator('#objectiveStatus').inner_text(), p.locator('#objectiveStatus').inner_text()
            assert '三星門檻' in p.locator('#score').inner_text()
            assert '剩餘工具' in p.locator('#remainingTools').inner_text()
            assert p.locator('#remainingTools').is_visible(), 'remaining tools must not be collapsed'
            hit = p.evaluate("""(() => {const [x,y]=sproutDebug.cellScreen(0,0);const el=document.elementFromPoint(x,y);
              const home=document.querySelector('#home').getBoundingClientRect();
              const hel=document.elementFromPoint(home.x+home.width/2,home.y+home.height/2);
              return {cell:el&&el.tagName,home:hel&&hel.id}})()""")
            assert hit['cell'] == 'CANVAS', (name, hit)
            assert hit['home'] == 'home', (name, hit)
            mission_box = p.locator('.mission').bounding_box()
            for cx, cz in [(0, 0), (1, 0), (2, 0)]:
                px, py = p.evaluate(f'sproutDebug.cellScreen({cx},{cz})')
                assert not (mission_box['x'] <= px <= mission_box['x'] + mission_box['width']
                            and mission_box['y'] <= py <= mission_box['y'] + mission_box['height']), (name, cx, cz, px, py, mission_box)
            guide_box = p.locator('#placementGuide').bounding_box()
            assert guide_box['y'] + guide_box['height'] <= h, (name, guide_box)
            # two-step input A: tap preview, tap same cell to confirm
            tap_cell(p, 0, 0, touch)
            assert snap(p)['pending'] == {'x': 0, 'z': 0}
            assert 'active' in (p.locator('#placeStep2').get_attribute('class') or '')
            # synthetic click-through from the same tap must not confirm
            p.evaluate("""() => {const [x,y]=sproutDebug.cellScreen(0,0);
              document.querySelector('#place').dispatchEvent(new MouseEvent('click',{bubbles:true,detail:1,clientX:x,clientY:y}))}""")
            assert snap(p)['pending'] == {'x': 0, 'z': 0} and snap(p)['planted'] == 0, 'click-through confirmed preview'
            pc = p.evaluate("""(() => {const a=document.querySelector('#place').getBoundingClientRect();
              const b=document.querySelector('.camera').getBoundingClientRect();
              return a.width&&b.width&&a.x<b.x+b.width&&b.x<a.x+a.width&&a.y<b.y+b.height&&b.y<a.y+a.height})()""")
            if pc: failures.append((name, 'placeOverCamera'))
            center_hit = p.evaluate("""(() => {const r=document.querySelector('#place').getBoundingClientRect();
              const el=document.elementFromPoint(r.x+r.width/2,r.y+r.height/2);return el&&el.id})()""")
            if center_hit != 'place': failures.append((name, 'placeCenterHit', center_hit))
            shot(p, f'{name}-preview')
            tap_cell(p, 0, 0, touch)
            assert snap(p)['planted'] == 1, 'tap-same-cell confirm failed'
            # two-step input B: tap preview, press confirm button
            place(p, 1, 0, touch); place(p, 2, 0, touch)
            assert snap(p)['challenge']['complete'] and snap(p)['challenge']['stars'] == 3
            # Auto-settle: credited without any claim click, stays on the
            # island, #claim hidden, settled state shown only after save.
            idle(p); p.wait_for_function("sproutDebug.snapshot().profile.challenges['0']?.claimed")
            assert not snap(p)['inHome'], 'auto-settle must stay on island'
            assert p.locator('#claim').is_hidden(), 'claim hidden after settle'
            assert p.locator('#returnHome').is_visible() and p.locator('#nextChallenge').is_visible()
            settled_text = (p.locator('#objectiveStatus').inner_text()
                            + p.locator('#remainingTools').inner_text()
                            + p.locator('#toast').inner_text())
            assert '自動結算' in settled_text, settled_text
            assert '領獎' not in settled_text, settled_text
            assert seeds(p) == 1
            shot(p, f'{name}-complete')
            overlap = p.evaluate("""(() => {const m=document.querySelector('.mission').getBoundingClientRect();
              const pts=[[0,0],[1,0],[2,0]].map(([x,z])=>sproutDebug.propScreen(x,z,1.2));
              const markerEl=document.querySelector('#animalMarker'),marker=markerEl.getBoundingClientRect();
              const markerShown=!markerEl.hidden&&getComputedStyle(markerEl).visibility!=='hidden'&&marker.width>0;
              const ringEl=document.querySelector('#animalRing'),ringRect=ringEl.getBoundingClientRect();
              const ringShown=!ringEl.hidden&&getComputedStyle(ringEl).visibility!=='hidden'&&ringRect.width>0;
              const rewards=document.querySelector('#rewardActions').getBoundingClientRect();
              const cam=document.querySelector('.camera').getBoundingClientRect();
              const place=document.querySelector('#place').getBoundingClientRect();
              const inside=(x,y,r)=>x>=r.x&&x<=r.x+r.width&&y>=r.y&&y<=r.y+r.height;
              const rectsOverlap=(a,b)=>a.width&&b.width&&a.x<b.x+b.width&&b.x<a.x+a.width&&a.y<b.y+b.height&&b.y<a.y+a.height;
              return {canopyInMission:pts.map(([x,y])=>inside(x,y,m)),
                      markerShown,ringShown,
                      markerOverMission:markerShown&&rectsOverlap(marker,m),
                      markerOverRewards:markerShown&&rectsOverlap(marker,rewards),
                      ringOverMission:ringShown&&rectsOverlap(ringRect,m),
                      ringOverRewards:ringShown&&rectsOverlap(ringRect,rewards),
                      placeOverCamera:rectsOverlap(place,cam),ring:(()=>{const r=document.querySelector('#animalRing').getBoundingClientRect();return [r.x+r.width/2,r.y+r.height/2]})(),visitors:sproutDebug.snapshot().visitorScreens}})()""")
            if any(overlap['canopyInMission']): failures.append((name, 'canopyInMission', overlap))
            if overlap['markerOverMission']: failures.append((name, 'markerOverMission', overlap))
            if overlap['markerOverRewards']: failures.append((name, 'markerOverRewards', overlap))
            if overlap['ringOverMission']: failures.append((name, 'ringOverMission', overlap))
            if overlap['ringOverRewards']: failures.append((name, 'ringOverRewards', overlap))
            # 320: real tap collapse/expand around the settled reward
            # buttons; next/return stay centre-hittable in both states.
            if w == 320:
                for idx, state in enumerate(('collapsed', 'expanded', 'collapsed')):
                    for sel in ('#nextChallenge', '#returnHome'):
                        box = p.locator(sel).bounding_box()
                        assert box and box['height'] >= 44, (name, state, sel, box)
                        hit = p.evaluate("([x,y])=>document.elementFromPoint(x,y)?.id",
                                         [box['x'] + box['width'] / 2, box['y'] + box['height'] / 2])
                        assert hit == sel[1:], (name, state, sel, hit)
                    if idx < 2:
                        box = p.locator('#collapseMission').bounding_box()
                        p.touchscreen.tap(box['x'] + box['width'] / 2, box['y'] + box['height'] / 2)
                        p.wait_for_timeout(250)
            # 3: settled leave never prompts, on any route (the failed-settle
            # guard itself is exercised in the quota scenes below).
            p.locator('#switchMode').click(); p.wait_for_timeout(200)
            assert snap(p)['inHome'] and p.locator('#leaveConfirm').is_hidden(), 'settled top-nav leave must not confirm'
            p.locator('#switchMode').click(); p.wait_for_timeout(200)
            assert not snap(p)['inHome'] and snap(p)['challenge']['complete']
            assert p.locator('#leaveConfirm').is_hidden()
            # settled leave via level list goes straight to the next level
            p.locator('#currentNav').click(); assert p.locator('#levelsDialog').is_visible()
            p.locator('[data-level="1"]').click(); p.wait_for_timeout(200)
            assert p.locator('#leaveConfirm').is_hidden(), 'settled level-list leave must not confirm'
            assert snap(p)['challenge']['index'] == 1
            assert snap(p)['profile']['challenges']['0']['claimed']
            # solve level 2: auto-settles and stays, returnHome goes home
            for x, z in [(0, 0), (1, 0), (2, 0)]: place(p, x, z, touch)
            assert snap(p)['challenge']['complete']
            idle(p); p.wait_for_function("sproutDebug.snapshot().profile.challenges['1']?.claimed")
            assert not snap(p)['inHome'] and p.locator('#claim').is_hidden()
            assert seeds(p) == 2
            p.locator('#returnHome').click(); idle(p)
            assert snap(p)['inHome'] and p.locator('#leaveConfirm').is_hidden(), 'returnHome after settle'
            assert p.locator('#homeQuickActions').is_visible()
            shot(p, f'{name}-home')
            # 4: home wildlife/guide direct entry, locate, main-island-only note
            place(p, 1, 0, touch); place(p, 2, 0, touch)  # forest next to starter tree
            p.wait_for_timeout(300)
            assert 'fernfin' in snap(p)['profile']['collections'], snap(p)['profile']['collections']
            p.locator('#homeAnimalOpen').click()
            assert p.locator('#wildlifeDialog').is_visible()
            assert '蕨羽雀' in p.locator('#wildlifeList').inner_text()
            assert '只記錄主島' in p.locator('#wildlifeGuideNote').inner_text()
            shot(p, f'{name}-wildlife')
            p.locator('#wildlifeList button').first.click(); p.wait_for_timeout(200)
            assert p.locator('#animalMarker').is_visible(), 'wildlife locate marker'
            p.locator('#homeGuideOpen').click()
            assert p.locator('#guide').is_visible()
            assert '只記錄主島' in p.locator('#guideSummary').inner_text()
            assert p.locator('.species.known').count() >= 1
            shot(p, f'{name}-guide')
            # guide sticky header after scroll + aria-labelledby on every dialog
            p.evaluate("document.querySelector('#guide').scrollTop=9999"); p.wait_for_timeout(100)
            head = p.locator('#guide .guideHead').bounding_box()
            assert head and 0 <= head['y'] < h, (name, head)
            missing = p.evaluate("[...document.querySelectorAll('dialog')].filter(d=>!d.getAttribute('aria-labelledby')).map(d=>d.id)")
            assert not missing, f'dialogs without aria-labelledby: {missing}'
            p.locator('.speciesLocate').first.click(); p.wait_for_timeout(200)
            assert p.locator('#guide').is_hidden() and p.locator('#animalMarker').is_visible()
            # 5: nested dialog return paths (manager season/guide, settings, journey)
            p.locator('#homeManage').click(); assert p.locator('#homeTools').is_visible()
            p.locator('#season').select_option('autumn'); p.wait_for_timeout(200)
            assert p.locator('#homeTools').is_visible(), 'season change must keep manager open'
            p.locator('#guideOpen').click(); assert p.locator('#guide').is_visible()
            p.locator('#guideClose').click(); p.wait_for_timeout(150)
            assert p.locator('#homeTools').is_visible(), 'guide must return to manager'
            p.locator('#homeToolsClose').click()
            p.locator('#settingsOpen').click(); p.locator('#tutorialOpen').click()
            assert p.locator('#tutorial').is_visible()
            p.keyboard.press('Escape'); p.wait_for_timeout(150)
            assert p.locator('#settings').is_visible(), 'tutorial Escape must return to settings'
            p.locator('#settingsClose').click()
            p.locator('#journeyOpen').click(); assert '不給種子' in p.locator('#journeySummary').inner_text()
            p.locator('#journeyAchievements').click(); assert p.locator('#achievements').is_visible()
            p.locator('#achievementsClose').click(); p.wait_for_timeout(150)
            assert p.locator('#journeyDialog').is_visible(), 'achievements must return to journey'
            p.locator('#journeyClose').click()
            # expedition route: completion auto-settles and stays; leaving a
            # settled island for the next card never prompts.
            level(p, 'exp:sunreef')
            for x, z in [(-1, -1), (0, 1), (2, 1)]: place(p, x, z, touch)
            assert snap(p)['challenge']['complete']
            idle(p); p.wait_for_function("sproutDebug.snapshot().profile.expeditions.sunreef>=2")
            assert not snap(p)['inHome'] and p.locator('#claim').is_hidden()
            p.locator('#expeditionOpen').click()
            p.locator('.expedition-card').nth(1).click(); p.wait_for_timeout(200)
            assert p.locator('#leaveConfirm').is_hidden(), 'settled expedition leave must not confirm'
            assert snap(p)['challenge']['special'] == {'kind': 'expedition', 'id': 'fernveil'}
            assert snap(p)['profile']['expeditions'].get('sunreef', 0) >= 2, 'auto-settle must credit sunreef'
            assert not snap(p)['challenge']['complete']
            assert not errors, errors
            results.append(dict(device=name, status='PASS' if len(failures) == failures_before else 'FAIL', mode=snap(p)['mode'], failures=failures[failures_before:]))
            print(results[-1], flush=True); p.close()
        # journey: real rotating solutions auto-record and stay, no seeds;
        # settled leave home never prompts (failure guard scenes below)
        if not shots_only:
            for kind, fb in [('daily', False), ('weekly', True), ('seasonal', False)]:
                cfg = json.loads(subprocess.check_output(
                    ['node', '--input-type=module', '-e',
                     f"import {{rotatingLevel}} from './src/content.js';console.log(JSON.stringify(rotatingLevel('{kind}')))"], cwd=root))
                p = b.new_page(viewport={'width': 390, 'height': 844}, has_touch=True, is_mobile=True)
                errors = []; p.on('pageerror', lambda e: errors.append(str(e)))
                p.goto(base + ('?fallback' if fb else ''))
                p.wait_for_function('window.sproutDebug'); p.wait_for_timeout(500)
                seeds_before = seeds(p)
                level(p, kind)
                for x, z in cfg['level']['solution']: place(p, x, z, True)
                assert snap(p)['challenge']['complete'], (kind, snap(p)['challenge'])
                idle(p); p.wait_for_function('Object.keys(sproutDebug.snapshot().profile.records).length===1')
                assert not snap(p)['inHome'], f'{kind} auto-settle must stay on island'
                assert p.locator('#claim').is_hidden(), f'{kind} claim hidden after settle'
                toast = p.locator('#toast').inner_text()
                assert ('自動記錄' in toast or '自動結算' in toast) and '種子' not in toast, (kind, toast)
                assert seeds(p) == seeds_before, f'{kind} must not award seeds'
                assert snap(p)['profile']['records'], f'{kind} record saved'
                shot(p, f'journey-{kind}-claimed')
                p.locator('#returnHome').click(); idle(p)
                assert snap(p)['inHome'] and p.locator('#leaveConfirm').is_hidden(), f'{kind} settled returnHome'
                assert not errors, errors
                results.append(dict(device=f'journey-{kind}', status='PASS'))
                print(results[-1], flush=True); p.close()
        # Real failed-settle leave guard: quota stub injected BEFORE the
        # final legal place, so completion itself fails to settle. Only
        # then may leaving prompt; cancel/Escape/focus, leaveClaim while
        # still rejecting, and leaveClaim retry after recovery.
        if not shots_only:
            p = b.new_page(viewport={'width': 390, 'height': 844}, has_touch=True, is_mobile=True)
            errors = []; p.on('pageerror', lambda e: errors.append(str(e)))
            p.add_init_script(REJECT_STUB)
            p.goto(base); p.wait_for_function('window.sproutDebug'); p.wait_for_timeout(500)
            place(p, 0, 0, True); place(p, 1, 0, True)
            before = disk(p); p.evaluate('rejectSave=true;saveAttempts=0')
            place(p, 2, 0, True); assert snap(p)['challenge']['complete']; idle(p)
            assert not snap(p)['profile']['challenges'], 'failed settle falsely credited'
            assert disk(p) == before and p.evaluate('saveAttempts') == 1
            assert not snap(p)['inHome'] and seeds(p) == 0
            assert_retry_shown(p)
            # Let real frames render with the expanded failure mission,
            # then prove the arrival label cannot cover the retry button:
            # claim fully in viewport, centre hit is claim itself, and a
            # visible marker label overlaps neither mission nor rewards.
            p.evaluate("new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))")
            geo = p.evaluate("""(() => {const c=document.querySelector('#claim').getBoundingClientRect();
              const m=document.querySelector('#animalMarker'),mr=m.getBoundingClientRect();
              const overlap=(a,b)=>a.width&&b.width&&a.x<b.x+b.width&&b.x<a.x+a.width&&a.y<b.y+b.height&&b.y<a.y+a.height;
              const markerShown=!m.hidden&&getComputedStyle(m).visibility!=='hidden'&&mr.width>0;
              const ring=document.querySelector('#animalRing'),rr=ring.getBoundingClientRect();
              const ringShown=!ring.hidden&&getComputedStyle(ring).visibility!=='hidden'&&rr.width>0;
              return {claim:{x:c.x,y:c.y,width:c.width,height:c.height},
                vw:innerWidth,vh:innerHeight,
                hit:document.elementFromPoint(c.x+c.width/2,c.y+c.height/2)?.id,
                markerShown,
                markerOverMission:markerShown&&overlap(mr,document.querySelector('.mission').getBoundingClientRect()),
                markerOverRewards:markerShown&&overlap(mr,document.querySelector('#rewardActions').getBoundingClientRect()),
                ringShown,
                ringOverMission:ringShown&&overlap(rr,document.querySelector('.mission').getBoundingClientRect()),
                ringOverRewards:ringShown&&overlap(rr,document.querySelector('#rewardActions').getBoundingClientRect())}})()""")
            assert geo['claim']['x'] >= 0 and geo['claim']['y'] >= 0, geo
            assert geo['claim']['x'] + geo['claim']['width'] <= geo['vw'], geo
            assert geo['claim']['y'] + geo['claim']['height'] <= geo['vh'], geo
            assert geo['hit'] == 'claim', geo
            assert not geo['markerOverMission'] and not geo['markerOverRewards'], geo
            assert not geo['ringOverMission'] and not geo['ringOverRewards'], geo
            shot(p, 'failure-settle-retry')
            probe_no_nav_no_write(p)
            assert snap(p)['challenge']['index'] == 0 and not snap(p)['inHome']
            assert p.evaluate('saveAttempts') == 1, 'next/return/render auto-retried'
            # leave via top nav -> guard, Escape stays, focus restored
            p.locator('#switchMode').click()
            assert p.locator('#leaveConfirm').is_visible(), 'failed-settle leave must confirm'
            assert p.evaluate("document.activeElement.id") == 'leaveCancel'
            shot(p, 'failure-leave-confirm')
            p.keyboard.press('Escape'); p.wait_for_timeout(150)
            assert p.locator('#leaveConfirm').is_hidden() and not snap(p)['inHome']
            assert p.evaluate("document.activeElement.id") == 'switchMode', 'focus must return to opener'
            # cancel button also stays and restores focus
            p.locator('#switchMode').click()
            assert p.locator('#leaveConfirm').is_visible()
            p.locator('#leaveCancel').click(); p.wait_for_timeout(150)
            assert p.locator('#leaveConfirm').is_hidden() and not snap(p)['inHome']
            assert p.evaluate("document.activeElement.id") == 'switchMode', 'cancel must restore focus'
            # leaveClaim while still rejecting: no leave, no false success,
            # guard stays up for another explicit retry
            p.locator('#switchMode').click()
            assert p.locator('#leaveConfirm').is_visible()
            p.locator('#leaveClaim').click(); idle(p); p.wait_for_timeout(200)
            assert not snap(p)['inHome'] and snap(p)['challenge']['index'] == 0
            assert not snap(p)['profile']['challenges'] and disk(p) == before
            assert p.locator('#leaveConfirm').is_visible(), 'failed leaveClaim must keep the guard'
            assert p.evaluate('saveAttempts') == 2, 'leaveClaim is one explicit retry'
            # recovery: leaveClaim retry succeeds, only then navigates home
            p.evaluate('rejectSave=false')
            p.locator('#leaveClaim').click(); idle(p)
            p.wait_for_function('sproutDebug.snapshot().inHome')
            assert p.locator('#leaveConfirm').is_hidden()
            assert snap(p)['profile']['challenges']['0']['claimed'] and seeds(p) == 1
            assert json.loads(disk(p))['challenges']['0'] == {'stars': 3, 'claimed': True}
            assert not errors, errors
            results.append(dict(device='failure-leave-guard', status='PASS'))
            print(results[-1], flush=True); p.close()
        # Failed-settle discard: truly abandons the round, credits nothing,
        # returning shows it reset; re-solving then settles exactly once.
        if not shots_only:
            p = b.new_page(viewport={'width': 390, 'height': 844}, has_touch=True, is_mobile=True)
            errors = []; p.on('pageerror', lambda e: errors.append(str(e)))
            p.add_init_script(REJECT_STUB)
            p.goto(base); p.wait_for_function('window.sproutDebug'); p.wait_for_timeout(500)
            place(p, 0, 0, True); place(p, 1, 0, True)
            before = disk(p); p.evaluate('rejectSave=true;saveAttempts=0')
            place(p, 2, 0, True); assert snap(p)['challenge']['complete']; idle(p)
            assert not snap(p)['profile']['challenges'] and disk(p) == before
            assert_retry_shown(p)
            p.locator('#switchMode').click()
            assert p.locator('#leaveConfirm').is_visible()
            p.locator('#leaveDiscard').click(); p.wait_for_timeout(250)
            assert snap(p)['inHome'] and p.locator('#leaveConfirm').is_hidden()
            assert not snap(p)['profile']['challenges'] and seeds(p) == 0, 'discard must not credit'
            assert disk(p) == before, 'discard wrote the reward to disk'
            p.locator('#switchMode').click(); p.wait_for_timeout(200)
            assert not snap(p)['challenge']['complete'] and snap(p)['planted'] == 0, 'discarded round must reset'
            p.evaluate('rejectSave=false')
            for x, z in [(0, 0), (1, 0), (2, 0)]: place(p, x, z, True)
            assert snap(p)['challenge']['complete']
            idle(p); p.wait_for_function("sproutDebug.snapshot().profile.challenges['0']?.claimed")
            assert not snap(p)['inHome'] and p.locator('#claim').is_hidden() and seeds(p) == 1
            assert not errors, errors
            results.append(dict(device='failure-leave-discard', status='PASS'))
            print(results[-1], flush=True); p.close()
        # Daily failure: no record, no seed; explicit retry records only.
        if not shots_only:
            cfg = json.loads(subprocess.check_output(
                ['node', '--input-type=module', '-e',
                 "import {rotatingLevel} from './src/content.js';console.log(JSON.stringify(rotatingLevel('daily')))"], cwd=root))
            sol = cfg['level']['solution']
            p = b.new_page(viewport={'width': 390, 'height': 844}, has_touch=True, is_mobile=True)
            errors = []; p.on('pageerror', lambda e: errors.append(str(e)))
            p.add_init_script(REJECT_STUB)
            p.goto(base); p.wait_for_function('window.sproutDebug'); p.wait_for_timeout(500)
            level(p, 'daily')
            for x, z in sol[:-1]: place(p, x, z, True)
            before = disk(p); p.evaluate('rejectSave=true;saveAttempts=0')
            place(p, *sol[-1], True); assert snap(p)['challenge']['complete']; idle(p)
            assert not snap(p)['profile']['records'], 'daily failure falsely recorded'
            assert seeds(p) == 0 and disk(p) == before and p.evaluate('saveAttempts') == 1
            assert_retry_shown(p); probe_no_nav_no_write(p)
            assert not snap(p)['inHome'] and p.evaluate('saveAttempts') == 1
            assert not snap(p)['profile']['records'] and seeds(p) == 0
            p.evaluate('rejectSave=false')
            p.locator('#claim').click(); idle(p)
            p.wait_for_function('Object.keys(sproutDebug.snapshot().profile.records).length===1')
            assert not snap(p)['inHome'] and p.locator('#claim').is_hidden()
            assert seeds(p) == 0, 'daily retry must not award a seed'
            p.locator('#returnHome').click(); idle(p)
            assert snap(p)['inHome'] and p.locator('#leaveConfirm').is_hidden()
            assert not errors, errors
            results.append(dict(device='failure-daily-no-seed', status='PASS'))
            print(results[-1], flush=True); p.close()
        # gesture-source confirm: 960x270 fallback, immediate independent clicks
        if not shots_only:
            p = b.new_page(viewport={'width': 960, 'height': 270}, has_touch=True, is_mobile=True)
            errors = []; p.on('pageerror', lambda e: errors.append(str(e)))
            p.goto(base + '?fallback'); p.wait_for_function('window.sproutDebug'); p.wait_for_timeout(500)
            tap_cell(p, 0, 0, True)
            assert snap(p)['pending'] == {'x': 0, 'z': 0} and snap(p)['planted'] == 0, 'first tap previews only'
            place_box = p.locator('#place').bounding_box()
            gx, gy = p.evaluate('sproutDebug.cellScreen(0,0)')
            assert not (place_box['x'] <= gx <= place_box['x'] + place_box['width']
                        and place_box['y'] <= gy <= place_box['y'] + place_box['height']), (place_box, gx, gy)
            shot(p, 'gesture-960x270-preview')
            p.locator('#place').click()
            assert snap(p)['planted'] == 1, 'immediate confirm-button gesture must confirm'
            tap_cell(p, 1, 0, True); tap_cell(p, 1, 0, True)
            assert snap(p)['planted'] == 2, 'immediate second tap on same cell confirms'
            tap_cell(p, 2, 0, True)
            assert snap(p)['pending'] == {'x': 2, 'z': 0}
            p.locator('#place').focus(); p.keyboard.press('Enter')
            assert snap(p)['planted'] == 3, 'keyboard/accessibility activation confirms'
            # real touch drag + cancel must not plant (CDP, active pointer)
            cdp = p.context.new_cdp_session(p)
            cdp.send('Input.dispatchTouchEvent', {'type': 'touchStart', 'touchPoints': [{'x': 480, 'y': 135, 'id': 1}]})
            cdp.send('Input.dispatchTouchEvent', {'type': 'touchMove', 'touchPoints': [{'x': 560, 'y': 135, 'id': 1}]})
            cdp.send('Input.dispatchTouchEvent', {'type': 'touchCancel', 'touchPoints': []})
            p.wait_for_timeout(150)
            assert snap(p)['planted'] == 3
            toast_overlap = p.evaluate("""(() => {const t=document.querySelector('#toast').getBoundingClientRect();
              const c=document.querySelector('.camera').getBoundingClientRect();
              return t.width&&c.width&&t.x<c.x+c.width&&c.x<t.x+t.width&&t.y<c.y+c.height&&c.y<t.y+t.height})()""")
            if toast_overlap: failures.append(('gesture-960x270', 'toastOverCamera'))
            shot(p, 'gesture-960x270-done')
            assert not errors, errors
            results.append(dict(device='gesture-960x270', status='PASS'))
            print(results[-1], flush=True); p.close()
        # keyboard two-step placement (desktop)
        if not shots_only:
            p = b.new_page(viewport={'width': 1280, 'height': 800})
            errors = []; p.on('pageerror', lambda e: errors.append(str(e)))
            p.goto(base); p.wait_for_function('window.sproutDebug'); p.wait_for_timeout(500)
            p.evaluate("document.querySelector('#view canvas').focus()")
            p.keyboard.press('Enter'); p.wait_for_timeout(150)
            assert snap(p)['pending'] == {'x': 0, 'z': 0}, snap(p)['pending']
            p.keyboard.press('Enter'); p.wait_for_timeout(150)
            assert snap(p)['planted'] == 1, 'keyboard Enter preview/confirm'
            p.keyboard.press('d'); p.keyboard.press('Enter'); p.wait_for_timeout(150)
            assert snap(p)['pending'] == {'x': 1, 'z': 0}
            p.keyboard.press('Escape'); p.wait_for_timeout(100)
            assert snap(p)['tool'] == 'inspect'
            shot(p, 'desktop-keyboard')
            assert not errors, errors
            results.append(dict(device='keyboard', status='PASS')); print(results[-1], flush=True)
            p.close()
        # full island frames (diagnostic, never touches player save)
        for mode_name, suffix in [('webgl', ''), ('fallback', '&fallback')]:
            p = b.new_page(viewport={'width': 390, 'height': 844}, has_touch=True, is_mobile=True)
            p.goto(base + '?bench&full&expanded' + suffix)
            p.wait_for_function('window.sproutDebug'); p.wait_for_timeout(2500)
            s = snap(p); assert s['capacity'] == 79 and len(s['objects']) == 79, s['capacity']
            shot(p, f'full79-{mode_name}')
            results.append(dict(device=f'full79-{mode_name}', status='PASS',
                                drawCalls=s.get('drawCalls'), triangles=s.get('triangles')))
            print(results[-1], flush=True); p.close()
        b.close()
    assert not failures, failures
finally:
    server.shutdown()
    (out / f'p2-{label}-results.json').write_text(json.dumps(results, indent=2))
