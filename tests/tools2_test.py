"""Star photos, time-lapse, flash, field of view and film: known answers, bad input, saving and going back."""
from playwright.sync_api import sync_playwright
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome'); errs = []
    q = b.new_context(viewport={'width': 320, 'height': 669}, device_scale_factor=2, color_scheme='dark', timezone_id='Australia/Brisbane').new_page()
    q.set_default_timeout(5000); q.on('pageerror', lambda e: errs.append(str(e)))
    q.add_init_script("window.sent=[];window.EquinoxAndroid={post:m=>sent.push(JSON.parse(m))}")
    def start(): q.goto('http://localhost:8123/index.html'); q.wait_for_function('Splash.done', timeout=9000); q.wait_for_timeout(400)
    txt = lambda s='#main': q.inner_text(s)
    def ok(n): assert q.evaluate('main.scrollWidth-main.clientWidth') <= 0 and 'NaN' not in txt() and 'undefined' not in txt(), n; q.screenshot(path=f'/tmp/u{n}.png')
    def tool(k):
        q.click('[data-tab=tools]')
        if q.locator('[data-act=alltools]').count(): q.click('[data-act=alltools]')
        q.click('#tool-' + k)
    time = lambda: q.inner_text('.time')
    start(); q.click('[data-tab=tools]'); ok(0)
    # stars: 24 mm f/2.8, 24 MP full frame gives 5.5 s; 500 rule 20 s
    tool('star'); assert time() == '5.4 s' or time() == '5.5 s', time(); assert '20 s' in txt('[data-part=star]'); ok(1); a = time(); q.select_option('#star-dec', '65'); assert time() != a; q.fill('#star-mp', '0'); assert q.locator('.bad').count(); q.fill('#star-mp', '24')
    # time-lapse: 30 min into 10 s at 25 fps is 250 photos, 7.2 s apart
    tool('lapse'); assert time() == '7.2 s' and '250' in txt('[data-part=lapse]') and '6.3 GB' in txt('[data-part=lapse]'), txt('[data-part=lapse]'); ok(2)
    q.click('#lapse-way-len'); q.fill('#lapse-gap', '5'); assert time() == '14.4 s' and '361' in txt('[data-part=lapse]'), txt('[data-part=lapse]'); q.fill('#lapse-gap', '99999'); assert q.locator('.bad').count(); q.fill('#lapse-gap', '0.5'); assert 'keep up' in txt('[data-part=lapse]'); q.click('#lapse-way-gap')
    # flash: GN 40 at 1/4 power is GN 20, so 2.0 m needs f/10
    tool('flash'); q.fill('#fl-d', '20'); assert '2.0 m' in txt('[data-part=fldv]') and time() == 'f/10', time(); q.select_option('#fl-mod', '2'); assert time() == 'f/5' and 'f/10' in txt('[data-part=flash]'); ok(3); q.select_option('#fl-p', '128'); q.fill('#fl-d', '48'); assert time() == 'Too dim'; q.select_option('#fl-p', '1'); q.select_option('#fl-iso', '3200'); q.select_option('#fl-mod', '0'); q.fill('#fl-d', '6'); assert time() == 'Too bright'
    # field of view: 50 mm full frame at 10 m sees 7.2 x 4.8 m; crop 1.5 sees 4.8 x 3.2 m
    tool('fov'); q.fill('#fov-d', '36.5'); assert '10 m' in txt('[data-part=fovdv]') and time().startswith('7.2 m × 4.8 m'), time(); ok(4); assert q.evaluate("['.fov','.fovn','#fov-d','#fov-f'].every(s=>document.querySelector(s).getBoundingClientRect().bottom<=main.getBoundingClientRect().bottom)"); q.select_option('#fov-k', '1.5'); assert time().startswith('4.8 m × 3.2 m')
    q.click('#fov-tall-tall'); assert time().startswith('3.2 m × 4.8 m'); ok(5); q.fill('#fov-f', '85'); q.fill('#fov-d', '20'); assert 'shoulders' in txt('[data-part=fov]') or 'face' in txt('[data-part=fov]'), txt('[data-part=fov]'); ok(6); q.click('#fov-tall-wide'); q.fill('#fov-f', '14'); q.fill('#fov-d', '40'); ok(7); q.locator('[data-fovlens]').nth(3).click(); assert q.input_value('#fov-f') == '70'
    # film: makers' own figures
    f = lambda k, t: q.evaluate("([k,t])=>slowFilm(filmOf(k)[1],t)", [k, t])
    for k, t, want in [('hp5', 10, 20.4), ('hp5', 1, 1), ('trix', 1, 2), ('trix', 10, 50), ('trix', 100, 1200), ('trix', .05, .05), ('tmy', 100, 300), ('tmx', 10, 15), ('acros', 120, 120), ('acros', 240, 339.4), ('velvia', 32, 64), ('provia', 100, 100), ('fp4', 100, 331)]: assert abs(f(k, t) - want) < want * .01, (k, t, f(k, t))
    assert f('velvia', 40) is None and f('acros', 1200) is None and f('trix', 300) is None
    tool('film'); q.click('#newroll'); assert 'Type the film' in txt('body'); q.fill('#r-name', 'HP5 <i>'); q.fill('#r-iso', '400'); ok(8); q.click('#newroll'); assert '0 of 36' in txt()
    q.select_option('#s-a', label='f/8'); q.select_option('#s-t', label='1/125'); q.fill('#s-note', 'Pier'); q.click('#addshot'); q.select_option('#s-t', 'B'); q.click('#addshot'); r = txt('[data-part=shots]'); assert '1. f/8, 1/125' in r and '2. f/8, Bulb' in r and 'Pier' in r; ok(9)
    q.evaluate("Object.defineProperty(navigator,'clipboard',{value:{writeText:async t=>{window.cp=t}}})"); q.click('#copyroll'); q.wait_for_function('window.cp'); print(q.evaluate('cp')); q.click('#sx1'); assert '1 of 36' in txt(); q.click('#rolldone'); assert not q.locator('#addshot').count()
    start(); tool('film'); assert '1 of 36' in txt(); assert q.evaluate('EquinoxNative.back()') and q.locator('[data-roll]').count() == 1 and 'HP5 <i>' in txt('[data-part=rolls]'); ok(10); q.click('[data-roll]'); q.click('#rolldel'); assert 'again' in txt('#rolldel'); q.click('#rolldel'); assert not q.locator('[data-roll]').count()
    q.click('#film-tab-slow'); assert time() == '20 s'; ok(11); q.select_option('#film-kind', 'velvia'); q.fill('#film-t', '100'); assert 'no figure' in txt('[data-part=slow]'); q.fill('#film-t', '4'); assert '5 s' in time() and 'magenta' in txt('[data-part=slow]')
    q.click('#filmrun'); assert 'Get ready' in txt(); q.click('#ndstop'); assert q.locator('#film-kind').count()
    assert q.evaluate('EquinoxNative.back()') and q.locator('#tool-film').count()
    for l, k in (('stars', 'Star photos'), ('lenses', 'Field of view'), ('power', 'Flash')):
        q.click('[data-tab=learn]'); (q.click('[data-act=lessons]') if q.locator('[data-act=lessons]').count() else None); q.click(f'[data-lesson={l}]'); q.click('#totool'); assert k in txt('h2')
    assert not errs, errs; print('tools2 ok'); b.close()
