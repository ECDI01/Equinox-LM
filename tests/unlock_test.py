"""Free version and paid unlock: what is open, what is locked, buying, restoring, refunds, and the GitHub copy."""
from playwright.sync_api import sync_playwright
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome'); errs = []
    def phone(dark=True):
        q = b.new_context(viewport={'width': 320, 'height': 669}, device_scale_factor=2, color_scheme='dark' if dark else 'light').new_page()
        q.set_default_timeout(5000); q.on('pageerror', lambda e: errs.append(str(e))); q.add_init_script("window.sent=[];window.EquinoxAndroid={post:m=>sent.push(JSON.parse(m))}"); start(q); return q
    def start(q): q.goto('http://localhost:8123/index.html'); q.wait_for_function('Splash.done', timeout=9000); q.wait_for_timeout(400)
    say = lambda q, m: q.evaluate("m=>EquinoxNative.receive({type:'store',...m})", m)
    offer = lambda q: q.locator('#buy').is_visible()
    def home(q, tab, act):
        q.click(f'[data-tab={tab}]')
        if q.locator(f'main [data-act={act}], #main [data-act={act}]').count(): q.locator(f'#main [data-act={act}]').first.click()
    # Play Store copy, not paid
    q = phone(); assert q.evaluate("sent.some(m=>m.type==='store'&&m.ask==='state')"); say(q, dict(mode='play', owned=False, price='A$14.99'))
    q.click('[data-tab=learn]'); assert q.locator('[data-lesson] .lock').count() == 44; q.screenshot(path='/tmp/v0.png')
    for l in ('exposure', 'aperture', 'shutter', 'iso', 'metering', 'crop'): home(q, 'learn', 'lessons'); q.click(f'[data-lesson={l}]'); assert not offer(q) and q.locator('#main .demo').count(), l
    q.click('#opencalc'); assert q.locator('.calc .time').count() and not offer(q)
    home(q, 'learn', 'lessons'); q.click('[data-lesson=milkyway]'); assert offer(q) and 'A$14.99' in q.inner_text('#buy'); q.screenshot(path='/tmp/v1.png'); assert q.evaluate("(()=>{const r=document.getElementById('close').getBoundingClientRect(),e=document.getElementById('sheet'),s=e.getBoundingClientRect();return r.bottom<=s.bottom+1&&e.scrollWidth<=e.clientWidth})()"); q.click('#close')
    home(q, 'practice', 'tasks'); assert q.locator('[data-task] .lock').count() == 35; q.screenshot(path='/tmp/v2.png'); q.click('#starttest'); assert offer(q); assert q.evaluate('EquinoxNative.back()') and not offer(q); q.click('[data-task=t5]'); assert not offer(q)
    q.click('[data-act=tasks]'); q.click('[data-task=t6]'); assert offer(q); q.click('#close')
    home(q, 'tools', 'alltools'); assert q.locator('[data-tool] .lock').count() == 10; q.screenshot(path='/tmp/v3.png'); q.click('#tool-plan'); assert offer(q); q.click('#close'); q.click('#tool-crop'); assert not offer(q)
    q.click('[data-tab=gear]'); q.click('#orders'); assert not offer(q); q.click('[data-act=orderup]'); q.click('#restore2'); assert q.evaluate("sent.at(-1).ask") == 'restore'; say(q, dict(mode='play', owned=False, note='No earlier purchase was found on this Google account.')); assert 'No earlier' in q.inner_text('#toast')
    # buying opens everything and survives a restart and lost signal
    q.click('#unlock'); q.click('#buy'); assert q.evaluate("sent.at(-1).ask") == 'buy' and offer(q); say(q, dict(mode='play', owned=True)); assert not offer(q) and 'Thank you' in q.inner_text('#toast'); q.click('[data-tab=learn]'); assert not q.locator('.lock').count()
    start(q); say(q, dict(mode='play')); home(q, 'learn', 'lessons'); q.click('[data-lesson=milkyway]'); assert not offer(q)
    # a refund locks it again and leaves the locked page
    say(q, dict(mode='play', owned=False)); assert q.locator('[data-lesson=milkyway] .lock').count()
    # no price yet
    r = phone(); say(r, dict(mode='ios', owned=False)); home(r, 'learn', 'lessons'); r.click('[data-lesson=golden]'); assert 'full version' in r.inner_text('#buy'); say(r, dict(mode='ios', owned=False, price='$9.99')); assert '$9.99' in r.inner_text('#buy')
    # GitHub copy: open, with a preview of the free version
    g = phone(); say(g, dict(mode='direct')); g.click('[data-tab=learn]'); assert not g.locator('.lock').count(); g.click('[data-tab=gear]'); g.check('#tryfree'); g.locator('#tryfree').scroll_into_view_if_needed(); g.screenshot(path='/tmp/v4.png'); g.click('[data-tab=tools]'); g.click('#tool-film'); assert offer(g) and 'preview' in g.inner_text('.pay'); g.click('#buy'); assert not offer(g) and not g.locator('.lock').count(); g.click('#tool-film'); assert not offer(g)
    assert not errs, errs; print('unlock ok'); b.close()
