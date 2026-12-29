"""SD card calculator: close to the camera makers' own figures, every mode, bad numbers, and fitting a phone screen."""
from playwright.sync_api import sync_playwright
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome'); errs = []; q = b.new_page(viewport={'width': 320, 'height': 669}, device_scale_factor=2, color_scheme='dark')
    q.set_default_timeout(5000); q.on('pageerror', lambda e: errs.append(str(e))); q.goto('http://localhost:8123/'); q.wait_for_function('Splash.done', timeout=9000); q.wait_for_timeout(500)
    q.click('[data-tab=tools]'); q.click('#tool-sd'); out = lambda: q.inner_text('[data-part=sd]'); big = lambda: q.inner_text('.time'); n = lambda: int(big().replace(',', ''))
    def ok(i): assert q.evaluate('main.scrollWidth-main.clientWidth') <= 0 and 'NaN' not in out() and 'undefined' not in out(); assert q.evaluate("document.querySelector('.time').getBoundingClientRect().bottom<=main.getBoundingClientRect().bottom"), i; q.screenshot(path=f'/tmp/w{i}.png')
    ok(0); assert n() == 2303, big()
    # Canon EOS R, 32 GB, 30.3 MP: RAW 970, C-RAW 1770, RAW + JPEG 760. Nikon Z 6 file sizes: 28.2, 9.4 and 44.1 MB
    q.select_option('#sd-g', '32'); q.fill('#sd-mp', '30.3')
    for k, want in (('raw', 970), ('craw', 1770), ('rawj', 760)): q.select_option('#sd-kind', k); assert abs(n() / want - 1) < .15, (k, n())
    q.fill('#sd-own', '31.3'); assert abs(n() - 970) < 5, n(); q.fill('#sd-own', '0'); assert q.locator('.bad').count(); q.fill('#sd-own', ''); a = n(); q.select_option('#sd-n', '2'); assert abs(n() - 2 * a) <= 1; q.select_option('#sd-n', '1'); q.fill('#sd-mp', 'x'); assert q.locator('.bad').count(); q.fill('#sd-mp', '24')
    # Canon EOS R 4K at 120 Mbps: 35 min on 32 GB; Full HD 2 h 20 min
    q.click('#sd-way-video'); assert big() == '33 min', big(); ok(1); assert 'V30' in out(); q.select_option('#sd-clip', 'hd'); assert big() == '2 h 15 min', big(); q.select_option('#sd-clip', 'own'); q.fill('#sd-mbps', '2600'); assert 'faster than SD' in out(); q.fill('#sd-mbps', ''); assert q.locator('.bad').count(); q.select_option('#sd-clip', 'k4')
    q.click('#sd-way-both'); assert 'too much' not in out() and 'fits' in out() or 'too much' in out(); q.select_option('#sd-g', '64'); q.select_option('#sd-kind', 'raw'); assert big() == '31 GB' and 'fits on a 64 GB card' in out(), out(); ok(2); q.fill('#sd-photos', '5000'); assert 'too much' in out() and '256 GB' in out() and '3' in out(), out(); q.screenshot(path='/tmp/w3.png'); q.fill('#sd-photos', ''); assert 'NaN' not in out(); q.fill('#sd-photos', '-5'); assert q.locator('.bad').count()
    q.click('[data-tab=learn]'); q.click('[data-lesson=raw]'); q.click('#totool'); assert q.inner_text('h2') == 'SD card'
    assert not errs, errs; print('sd ok'); b.close()
