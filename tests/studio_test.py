"""Studio practice: answers pass, starts fail, shutter leaves flash brightness alone, and the light and power controls work."""
from playwright.sync_api import sync_playwright
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome'); q = b.new_page(viewport={'width': 320, 'height': 669}, device_scale_factor=2, color_scheme='dark'); errs = []
    q.set_default_timeout(5000); q.on('pageerror', lambda e: errs.append(str(e))); q.goto('http://localhost:8123/'); q.wait_for_selector('#main .fit', timeout=15000)
    r = q.evaluate("""()=>TASKS.slice(30).map(t=>{const s=taskScene(t),ok=x=>Math.abs(offBy(s,x))<=.5&&t.want.every(w=>w[1](x));
      return [t.id,ok(t.best),ok(t.start),!t.lights||t.lights.length===4&&t.lights.includes(t.best.k)&&t.lights.includes(t.start.k)]})""")
    assert len(r) == 10 and all(x[1:] == [True, False, True] for x in r), r
    # shutter must not change flash exposure, and only faster than 1/200 draws the black band
    assert q.evaluate("()=>{const s=PSCENES.one,x=TASKS[31].best;return offBy(s,{...x,t:9})===offBy(s,{...x,t:23})&&!pic(s,{...x,t:23}).includes('opacity=\".93\"')&&pic(s,{...x,t:24}).includes('opacity=\".93\"')}")
    q.click('[data-tab=practice]'); q.click('[data-task=t32]')
    slide = lambda k, v: q.evaluate("([k,v])=>{const e=document.getElementById('try-'+k);e.value=v;e.dispatchEvent(new Event('input',{bubbles:true}))}", [k, v])
    q.click('#light-angle'); assert q.get_attribute('#light-angle', 'aria-pressed') == 'true'
    slide('p', 0); assert q.inner_text('[data-part=vp]') == 'Full'; slide('p', -9); assert q.inner_text('[data-part=vp]') == '1/8'
    slide('a', 18); slide('t', 30); q.wait_for_timeout(150); q.screenshot(path='/tmp/u1.png'); q.click('#shoot'); assert 'black band' in q.inner_text('.checks')
    q.click('[data-act=retry]'); slide('t', 21); q.screenshot(path='/tmp/u2.png'); q.click('#shoot'); assert 'You got the shot' in q.inner_text('[data-part=res]'); assert 'Angled, 1/8' in q.inner_text('.used')
    q.screenshot(path='/tmp/u3.png'); assert not errs, errs; print('studio ok')
