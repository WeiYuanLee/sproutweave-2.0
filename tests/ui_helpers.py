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
def resolve_leave(p):
    # SW28-U01~03: completion auto-settles, so a settled round leaves
    # directly and this is a no-op. The leave guard only appears after a
    # real settle failure; navigation in tests then discards explicitly
    # (tests that want the reward retry it first), and verifies the dialog
    # closed and no save is still in flight.
    if p.locator('#leaveConfirm').is_visible():
        p.locator('#leaveDiscard').click()
        p.wait_for_function("!document.querySelector('#leaveConfirm').open && !document.querySelector('#stage').inert")
def level(p, value):
    if value.startswith('exp:'):
        (p.locator('#homeExpeditionOpen') if p.locator('#homeExpeditionOpen').is_visible() else p.locator('#expeditionOpen')).click()
        ids=['sunreef','fernveil','reedmirror','frostbloom','emberreach','maple','stardew','oasis']
        p.locator('.expedition-card').nth(ids.index(value[4:])).click();resolve_leave(p)
    elif value in ('daily','weekly','seasonal'):
        (p.locator('#journeyOpen') if p.locator('#journeyOpen').is_visible() else p.locator('#journeyOpenChallenge')).click()
        p.locator('.journey-card[data-kind="'+value+'"]').click();resolve_leave(p)
    else:
        if p.locator('#currentNav').inner_text().startswith('主島'):p.locator('#switchMode').click()
        p.locator('#currentNav').click()
        p.locator('[data-level="'+value+'"]').click();resolve_leave(p)
def reset(p):
    # P2: manager stays open after season/guide; close it before settings.
    if p.locator('#homeTools').is_visible():
        p.locator('#homeToolsClose').click()
    # Canceling reset returns to the settings dialog underneath.
    if not p.locator('#settings').is_visible():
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
