"""Use real UI entry points, not internal handlers or debug mutations."""
def home_click(p, selector):
    if not p.locator('#homeTools').is_visible():
        p.locator('#homeManage').click()
    p.locator(selector).click()
    if selector=='#expand':p.wait_for_function("!document.querySelector('#stage').inert")
def home_select(p, selector, value):
    if not p.locator('#homeTools').is_visible():
        p.locator('#homeManage').click()
    p.locator(selector).select_option(value)
def level(p, value):
    if value.startswith('exp:'):
        p.locator('#expeditionOpen').click()
        ids=['sunreef','fernveil','reedmirror','frostbloom','emberreach']
        p.locator('.expedition-card').nth(ids.index(value[4:])).click()
    elif value in ('daily','weekly','seasonal'):
        p.locator('#journeyOpenChallenge').click()
        p.locator('.journey-card[data-kind="'+value+'"]').click()
    else:
        p.locator('#currentNav').click()
        p.locator('[data-level="'+value+'"]').click()
def reset(p):
    p.locator('#settingsOpen').click()
    p.locator('#reset').click()
def collapse(p, expanded=False):
    control=p.locator('#collapseMission')
    if control.is_visible() and (control.get_attribute('aria-expanded')=='true')!=expanded:
        control.click()
def zoom_click(p, selector):
    if not p.locator(selector).is_visible():
        p.locator('#cameraToggle').click()
    p.locator(selector).click()
