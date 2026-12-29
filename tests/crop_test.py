"""Crop sensor calculator: known answers both ways, bad numbers, the learner's own lenses, and getting there and back."""
from playwright.sync_api import sync_playwright
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome'); q = b.new_page(viewport={'width': 320, 'height': 669}, device_scale_factor=2, color_scheme='dark'); errs = []
    q.set_default_timeout(5000); q.on('pageerror', lambda e: errs.append(str(e))); q.goto('http://localhost:8123/'); q.wait_for_function('Splash.done', timeout=9000); q.wait_for_timeout(600)
    big = lambda: q.inner_text('.calc .time'); out = lambda: q.inner_text('[data-part=calc]')
    q.click('[data-tab=gear]'); q.click('#calc'); assert big() == '75 mm'
    fits = lambda s: q.evaluate("s=>{const e=document.querySelector(s).getBoundingClientRect(),m=main.getBoundingClientRect();return e.top>=m.top&&e.bottom<=m.bottom&&main.scrollWidth<=main.clientWidth}", s)
    assert fits('.calc .time')
    for k, f1, f2, n, want, more in [('1.6', '50', '', '1.8', '80 mm', ['Still f/1.8', 'Like f/2.9', '1/80']), ('1.5', '18', '55', '', '27–83 mm', ['1/80 at 55 mm']), ('2', '25', '', '', '50 mm', ['Standard', '40°']), ('1.3', '100', '', '', '130 mm', []), ('2.7', '8,8', '', '', '24 mm', []), ('1.6', '10', '18', '', '16–29 mm', ['Very wide to wide'])]:
        q.select_option('#c-k', k); q.fill('#c-f1', f1); q.fill('#c-f2', f2); q.fill('#c-n', n); assert big() == want, (k, f1, big()); assert all(m in out() for m in more), out(); assert fits('.calc .time')
    for f1, f2, n in [('', '', ''), ('abc', '', ''), ('0', '', ''), ('70', '50', ''), ('50', '', '99')]:
        q.fill('#c-f1', f1); q.fill('#c-f2', f2); q.fill('#c-n', n); assert q.locator('.calc .bad').count() and not q.locator('.calc .time').count(), (f1, f2, n)
    # the other way round, keeping the same view when switching
    q.select_option('#c-k', '1.6'); q.fill('#c-f1', '50'); q.fill('#c-f2', ''); q.fill('#c-n', '2'); q.screenshot(path='/tmp/k1.png')
    q.click('#cw-want'); assert q.input_value('#c-f1') == '80' and big() == '50 mm'; q.fill('#c-f1', '85'); assert big() == '53 mm' and '50 mm, looks like 80 mm' in out(); q.screenshot(path='/tmp/k2.png')
    q.locator('[data-calclens]').nth(3).click(); assert big() == '112–320 mm' and q.input_value('#c-n') == '2.8'
    assert 'Looks like 136 mm' in q.inner_text('[data-part=calclens]'); q.evaluate("document.querySelector('.calc .demo').scrollIntoView()"); q.screenshot(path='/tmp/k3.png')
    q.reload(); q.wait_for_function('Splash.done', timeout=9000); q.click('[data-tab=tools]'); (q.click('#tool-crop') if q.locator('#tool-crop').count() else None); assert big() == '112–320 mm'
    assert q.evaluate('EquinoxNative.back()') and q.locator('#tool-crop').count(); q.click('#tool-crop'); q.click('[data-act=alltools]'); assert q.locator('#tool-crop').count()
    q.click('[data-tab=learn]'); q.click('[data-lesson=crop]'); q.click('#opencalc'); assert big()
    assert not errs, errs; print('crop ok')
