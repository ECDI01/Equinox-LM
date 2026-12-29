"""Studio practice: answers pass, starts fail, shutter leaves flash brightness alone, and the light and power controls work."""
from playwright.sync_api import sync_playwright
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome'); q = b.new_page(viewport={'width': 320, 'height': 669}, device_scale_factor=2, color_scheme='dark'); errs = []
    q.set_default_timeout(5000); q.on('pageerror', lambda e: errs.append(str(e))); q.goto('http://localhost:8123/'); q.wait_for_selector('#main .fit', timeout=15000)
    r = q.evaluate("""()=>TASKS.slice(30).map(t=>{const s=taskScene(t),ok=x=>Math.abs(offBy(s,x))<=.5&&t.want.every(w=>w[1](x));
      return [t.id,ok(t.best),ok(t.start),!t.lights||t.lights.length===4&&t.lights.includes(t.best.k)&&t.lights.includes(t.start.k)]})""")
    assert len(r) == 10 and all(x[1:] == [True, False, True] for x in r), r
    # shutter must not change flash exposure, and only faster than 1/200 draws the black band
    assert q.evaluate("()=>{const s=PSCENES.one,x=TASKS[31].best;return Math.abs(offBy(s,{...x,t:18})-offBy(s,{...x,t:23}))<.02&&offBy(s,{...x,t:-15})>3&&!hidden({t:23})&&hidden({t:24})>.1&&hidden({t:24})<.25&&hidden({t:39})<.85}")
    q.click('[data-tab=practice]'); q.click('[data-task=t32]')
    slide = lambda k, v: q.evaluate("([k,v])=>{const e=document.getElementById('try-'+k);e.value=v;e.dispatchEvent(new Event('input',{bubbles:true}))}", [k, v])
    # every slider must change the picture on the screen, in every new shot, and the line of help must fit
    from PIL import Image, ImageChops; import io
    def shot(): q.wait_for_timeout(40); return Image.open(io.BytesIO(q.locator('.vf').screenshot())).convert('L')
    for n in range(31, 41):
        if q.locator('[data-act=tasks]').count(): q.click('[data-act=tasks]')
        q.click(f'[data-task=t{n}]'); best = q.evaluate(f'TASKS[{n-1}].best')
        for k in [k for k in 'pats' if k in best]:
            for j in best: 
                if j in 'pats': slide(j, best[j])
            a = shot(); lo, hi = (int(q.get_attribute(f'#try-{k}', m)) for m in ('min', 'max'))
            for v in (lo, hi):
                if v == best[k]: continue
                slide(k, v); d = ImageChops.difference(a, shot()); assert sum(d.histogram()[12:]) > .03*d.width*d.height, (n, k, v)
                if n > 31: assert q.evaluate("(e=>e.textContent&&e.scrollWidth<=e.clientWidth)(document.querySelector('.say'))"), (n, k, v, q.inner_text('.say'))
    q.click('[data-act=tasks]'); q.click('[data-task=t32]')
    q.click('#light-angle'); assert q.get_attribute('#light-angle', 'aria-pressed') == 'true'
    slide('p', 0); assert q.inner_text('[data-part=vp]') == 'Full'; slide('p', -9); assert q.inner_text('[data-part=vp]') == '1/8'
    slide('a', 18); slide('t', 30); q.wait_for_timeout(150); q.screenshot(path='/tmp/u1.png'); q.click('#shoot'); assert 'black band' in q.inner_text('.checks')
    q.click('[data-act=retry]'); slide('t', 21); q.screenshot(path='/tmp/u2.png'); q.click('#shoot'); assert 'You got the shot' in q.inner_text('[data-part=res]'); assert 'Angled, 1/8' in q.inner_text('.used')
    q.screenshot(path='/tmp/u3.png')
    # every flash lesson opens, fits sideways, moves its picture, and leads to its practice shot
    ids = q.evaluate("GROUPS.find(g=>g[0]==='Flash and studio light')[1]"); assert len(ids) == 12
    for i in ids:
        q.click('[data-tab=learn]')
        if q.locator('[data-act=lessons]').count(): q.click('[data-act=lessons]')
        q.click(f'[data-lesson={i}]'); assert q.evaluate('main.scrollWidth<=main.clientWidth'), i
        if i == 'flash': continue
        lo, hi = q.get_attribute('#demo', 'min'), q.get_attribute('#demo', 'max'); seen = set()
        for v in (lo, hi):
            q.evaluate("v=>{demo.value=v;demo.dispatchEvent(new Event('input',{bubbles:true}))}", v); seen.add(q.inner_text('[data-part=demov]'))
        assert len(seen) == 2, i
        if i == 'position':
            q.locator('.demo').scroll_into_view_if_needed(); q.evaluate("()=>{demo.value=1;demo.dispatchEvent(new Event('input',{bubbles:true}))}"); q.wait_for_timeout(100); q.screenshot(path='/tmp/w2.png')
            q.evaluate("tryit.scrollIntoView({block:'center'})"); q.screenshot(path='/tmp/w3.png')
        t = q.evaluate("i=>LESSONS.find(l=>l.id===i).try", i)
        if t: q.click('#tryit'); assert q.locator('#shoot').count() and q.locator('.vf svg').count(), i
    q.click('[data-tab=learn]'); q.locator('[data-act=lessons]').count() and q.click('[data-act=lessons]')
    q.evaluate("[...document.querySelectorAll('.grp')].find(e=>/Flash/.test(e.textContent)).scrollIntoView()"); q.screenshot(path='/tmp/w1.png'); assert not errs, errs; print('studio ok')
