"""2.6-dev.2 P2 acceptance: two-step placement guide, goal/star separation,
claim-returns-home, unclaimed-leave confirmation on every route, home
wildlife/guide entry + locate, nested dialog return/focus/Escape/sticky,
four viewports in WebGL and 2.5D, touch and keyboard.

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
            assert '達成目標即可領獎' in p.locator('#objectiveStatus').inner_text()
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
            assert '目標達成' in p.locator('#objectiveStatus').inner_text()
            assert p.locator('#claim').is_visible()
            shot(p, f'{name}-complete')
            overlap = p.evaluate("""(() => {const m=document.querySelector('.mission').getBoundingClientRect();
              const pts=[[0,0],[1,0],[2,0]].map(([x,z])=>sproutDebug.propScreen(x,z,1.2));
              const marker=document.querySelector('#animalMarker').getBoundingClientRect();
              const cam=document.querySelector('.camera').getBoundingClientRect();
              const place=document.querySelector('#place').getBoundingClientRect();
              const inside=(x,y,r)=>x>=r.x&&x<=r.x+r.width&&y>=r.y&&y<=r.y+r.height;
              const rectsOverlap=(a,b)=>a.width&&b.width&&a.x<b.x+b.width&&b.x<a.x+a.width&&a.y<b.y+b.height&&b.y<a.y+a.height;
              return {canopyInMission:pts.map(([x,y])=>inside(x,y,m)),
                      markerOverMission:rectsOverlap(marker,m),
                      placeOverCamera:rectsOverlap(place,cam),ring:(()=>{const r=document.querySelector('#animalRing').getBoundingClientRect();return [r.x+r.width/2,r.y+r.height/2]})(),visitors:sproutDebug.snapshot().visitorScreens}})()""")
            if any(overlap['canopyInMission']): failures.append((name, 'canopyInMission', overlap))
            if overlap['markerOverMission']: failures.append((name, 'markerOverMission', overlap))
            # 3: unclaimed leave via top nav -> confirm, Escape stays, focus restored
            p.locator('#switchMode').click()
            assert p.locator('#leaveConfirm').is_visible(), 'unclaimed leave must confirm'
            assert p.evaluate("document.activeElement.id") == 'leaveCancel'
            shot(p, f'{name}-leave-confirm')
            p.keyboard.press('Escape'); p.wait_for_timeout(150)
            assert p.locator('#leaveConfirm').is_hidden() and not snap(p)['inHome']
            assert p.evaluate("document.activeElement.id") == 'switchMode', 'focus must return to opener'
            # unclaimed leave via level list: cancel returns to list, claim-and-leave works
            p.locator('#currentNav').click(); assert p.locator('#levelsDialog').is_visible()
            p.locator('[data-level="1"]').click()
            assert p.locator('#leaveConfirm').is_visible()
            p.locator('#leaveCancel').click(); p.wait_for_timeout(150)
            assert p.locator('#levelsDialog').is_visible(), 'cancel must return to level list'
            assert snap(p)['challenge']['index'] == 0
            p.locator('[data-level="1"]').click()
            p.locator('#leaveClaim').click(); idle(p)
            assert snap(p)['challenge']['index'] == 1, 'claim-and-leave must navigate after save'
            assert snap(p)['profile']['challenges']['0']['claimed']
            # solve level 2, claim returns home directly
            for x, z in [(0, 0), (1, 0), (2, 0)]: place(p, x, z, touch)
            assert snap(p)['challenge']['complete']
            p.locator('#claim').click(); idle(p)
            assert snap(p)['inHome'], 'claim must return home directly'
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
            # expedition + journey unclaimed-leave routes
            level(p, 'exp:sunreef')
            for x, z in [(-1, -1), (0, 1), (2, 1)]: place(p, x, z, touch)
            assert snap(p)['challenge']['complete']
            p.locator('#expeditionOpen').click()
            p.locator('.expedition-card').nth(1).click()
            assert p.locator('#leaveConfirm').is_visible(), 'expedition leave must confirm'
            p.locator('#leaveDiscard').click(); p.wait_for_timeout(200)
            assert snap(p)['challenge']['special'] == {'kind': 'expedition', 'id': 'fernveil'}
            assert 'sunreef' not in snap(p)['profile']['expeditions'], 'discard must not credit'
            assert not snap(p)['challenge']['complete']
            assert not errors, errors
            results.append(dict(device=name, status='PASS' if len(failures) == failures_before else 'FAIL', mode=snap(p)['mode'], failures=failures[failures_before:]))
            print(results[-1], flush=True); p.close()
        # journey: real rotating solutions, unclaimed-leave guard, no seeds
        if not shots_only:
            for kind, fb in [('daily', False), ('weekly', True), ('seasonal', False)]:
                cfg = json.loads(subprocess.check_output(
                    ['node', '--input-type=module', '-e',
                     f"import {{rotatingLevel}} from './src/content.js';console.log(JSON.stringify(rotatingLevel('{kind}')))"], cwd=root))
                p = b.new_page(viewport={'width': 390, 'height': 844}, has_touch=True, is_mobile=True)
                errors = []; p.on('pageerror', lambda e: errors.append(str(e)))
                p.goto(base + ('?fallback' if fb else ''))
                p.wait_for_function('window.sproutDebug'); p.wait_for_timeout(500)
                level(p, kind)
                for x, z in cfg['level']['solution']: place(p, x, z, True)
                assert snap(p)['challenge']['complete'], (kind, snap(p)['challenge'])
                seeds_before = len(snap(p)['profile']['challenges']) + len(snap(p)['profile']['expeditions'])
                if kind == 'daily':
                    # discard to home resets the round; returning shows it incomplete
                    p.locator('#switchMode').click()
                    assert p.locator('#leaveConfirm').is_visible()
                    p.locator('#leaveDiscard').click(); p.wait_for_timeout(200)
                    assert snap(p)['inHome']
                    level(p, kind)
                    assert not snap(p)['challenge']['complete'] and snap(p)['planted'] == 0, 'discarded journey round must reset'
                    for x, z in cfg['level']['solution']: place(p, x, z, True)
                    assert snap(p)['challenge']['complete']
                p.locator('#claim').click(); idle(p)
                assert snap(p)['inHome'], f'{kind} claim returns home'
                toast = p.locator('#toast').inner_text()
                assert '已記錄成績' in toast and '種子' not in toast, (kind, toast)
                seeds_after = len(snap(p)['profile']['challenges']) + len(snap(p)['profile']['expeditions'])
                assert seeds_after == seeds_before, f'{kind} must not award seeds'
                assert snap(p)['profile']['records'], f'{kind} record saved'
                shot(p, f'journey-{kind}-claimed')
                assert not errors, errors
                results.append(dict(device=f'journey-{kind}', status='PASS'))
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
