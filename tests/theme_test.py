"""Light and dark theme: follows the phone, then the toggle, is remembered, and stays readable with no red left."""
import re
from playwright.sync_api import sync_playwright
lum = lambda c: sum(w*((v/255/12.92) if v/255 <= .03928 else ((v/255+.055)/1.055)**2.4) for w, v in zip((.2126, .7152, .0722), c))
ratio = lambda a, b: (max(lum(a), lum(b))+.05)/(min(lum(a), lum(b))+.05)
rgb = lambda s: tuple(float(x) for x in re.findall(r'[\d.]+', s)[:3])
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome'); errs = []
    for scheme in ('dark', 'light'):
        q = b.new_page(viewport={'width': 320, 'height': 669}, device_scale_factor=2, color_scheme=scheme); q.set_default_timeout(5000); q.on('pageerror', lambda e: errs.append(str(e)))
        q.add_init_script("window.sent=[];window.EquinoxAndroid={post:m=>sent.push(JSON.parse(m))}")
        go = lambda: (q.goto('http://localhost:8123/index.html'), q.wait_for_function('Splash.done', timeout=9000), q.wait_for_timeout(700))
        col = lambda v: rgb(q.evaluate("v=>{const e=document.createElement('i');e.style.color=`var(${v})`;document.body.append(e);const c=getComputedStyle(e).color;e.remove();return c}", v))
        dark = lambda: lum(col('--bg')) < .1
        told = lambda: q.evaluate("sent.filter(m=>m.type==='theme').at(-1).dark")
        go(); assert dark() == (scheme == 'dark') == told()
        for tab in ('learn', 'practice', 'gear'):
            q.click(f'[data-tab={tab}]'); was = dark(); q.click('#theme'); assert dark() != was and told() == dark()
            assert q.evaluate("document.activeElement.id") == 'theme'
            assert ratio(col('--bg'), col('--rustink')) > 4.5 and ratio(col('--soft'), col('--rustink')) > 4.5 and ratio((255,)*3, col('--rust')) > 4.5 and ratio(col('--bg'), col('--rust')) > 3, (tab, dark())
        q.click('#th-light'); assert not dark() and q.get_attribute('#th-light', 'aria-pressed') == 'true'; go(); assert not dark() and not told()
        q.click('[data-tab=gear]'); q.click('#th-dark'); assert dark(); go(); assert dark() and told()
        if scheme == 'light':
            for t in ('light', 'dark'):
                q.click('[data-tab=gear]'); q.click(f'#th-{t}'); q.wait_for_timeout(50); q.screenshot(path=f'/tmp/th_{t}_gear.png')
                q.evaluate("EquinoxNative.receive({type:'light',lux:640})")
                q.click('[data-tab=practice]'); q.screenshot(path=f'/tmp/th_{t}_list.png'); q.click('[data-task=t35]'); q.screenshot(path=f'/tmp/th_{t}_shot.png'); q.click('[data-act=tasks]')
        q.close()
    # nothing is left of the old red theme
    import pathlib
    src = pathlib.Path('web/index.html').read_text()+pathlib.Path('web/app.js').read_text()
    assert not re.search(r'#c4231a|#d8372c|#b31d15|#ff8a7f|var\(--red', src, re.I)
    assert not errs, errs; print('theme ok')
