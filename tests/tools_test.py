"""Tools tab: planner, saved places, depth of field, long exposure countdown and the shoot checklist."""
from playwright.sync_api import sync_playwright
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome'); errs = []
    c = b.new_context(viewport={'width': 320, 'height': 669}, device_scale_factor=2, color_scheme='dark', timezone_id='Australia/Brisbane'); q = c.new_page()
    q.set_default_timeout(5000); q.on('pageerror', lambda e: errs.append(str(e)))
    q.add_init_script("window.sent=[];window.EquinoxAndroid={post:m=>sent.push(JSON.parse(m))}")
    def start(): q.goto('http://localhost:8123/index.html'); q.wait_for_function('Splash.done', timeout=9000); q.wait_for_timeout(400)
    txt = lambda s='#main': q.inner_text(s)
    wide = lambda: q.evaluate('main.scrollWidth-main.clientWidth')
    def tool(k): q.click('[data-tab=tools]'); (q.click('[data-act=alltools]') if q.locator('[data-act=alltools]').count() else None); q.click('#tool-' + k)
    start(); q.click('[data-tab=tools]'); assert q.locator('[data-tool]').count() == 11; q.screenshot(path='/tmp/t0.png'); assert wide() <= 0
    # planner: Brisbane, checked against published almanac times
    tool('plan'); q.fill('#p-date', '2027-06-21'); q.dispatch_event('#p-date', 'change'); t = txt()
    assert 'Up 6:3' in t and 'Down 5:0' in t, t[:600]; assert wide() <= 0; q.screenshot(path='/tmp/t1.png'); print(txt('[data-part=light]')); print(txt('[data-part=moon]')); print(txt('[data-part=core]'))
    q.locator('[data-part=compass]').scroll_into_view_if_needed(); a = txt('[data-part=sky]'); q.fill('#p-min', '900'); assert txt('[data-part=sky]') != a and '3:00' in txt('[data-part=clock]'); q.screenshot(path='/tmp/t2.png')
    q.locator('[data-part=core]').scroll_into_view_if_needed(); q.screenshot(path='/tmp/t3.png')
    q.fill('#p-date', '2027-06-05'); q.dispatch_event('#p-date', 'change'); assert 'Good from' in txt('[data-part=core]') and 'New moon' in txt('[data-part=moon]'); q.click('#daymore'); assert q.input_value('#p-date') == '2027-06-06'; q.click('#dayless')
    q.select_option('#p-place', label='London'); assert 'Up 4:4' in txt('[data-part=light]') and 'Down 9:1' in txt('[data-part=light]'), txt('[data-part=light]')
    q.select_option('#p-place', label='Reykjavik'); print(txt('[data-part=light]')); assert 'Invalid' not in txt() and 'NaN' not in txt()
    # location from the phone, saving, planning and deleting a place
    q.click('#locate'); assert q.evaluate("sent.at(-1).type") == 'locate'; q.evaluate("EquinoxNative.receive({type:'location',lat:-28.1967,lon:153.1912})"); assert q.locator('#p-place option:checked').inner_text() == 'My location'
    q.fill('#p-name', 'Creek <b>'); q.fill('#p-note', 'Park by the gate'); q.click('#saveplace'); assert 'Creek <b>' in txt('[data-part=places]') and 'gate' in txt('[data-part=places]')
    q.evaluate("EquinoxNative.receive({type:'location',reason:'denied'})"); assert 'Location is off' in txt('body')
    q.click('#coords summary'); q.fill('#p-lat', '95'); q.fill('#p-lon', '10'); n = q.locator('[data-useplace]').count(); q.click('#saveplace'); assert q.locator('[data-useplace]').count() == n
    q.fill('#p-lat', '69.65'); q.fill('#p-lon', '18.96'); q.fill('#p-name', 'North'); q.click('#saveplace'); assert q.locator('[data-useplace]').count() == n + 1; assert 'stays up' in txt('[data-part=light]'), txt('[data-part=light]')
    q.click('#pu0'); assert q.locator('#p-place option:checked').inner_text() == 'Creek <b>'; q.click('#pd1'); assert q.locator('[data-useplace]').count() == 1; assert q.evaluate('EquinoxNative.back()') and q.locator('#tool-plan').count()
    # depth of field: 50 mm f/8 at 5 m on full frame has a hyperfocal distance of 10.5 m
    tool('dof'); q.fill('#d-f', '50'); q.fill('#d-a', '18'); q.fill('#d-d', '29.5'); r = txt('[data-part=dof2]'); print(r); assert '3.4 m to 9' in r and 'Focus at 10' in r; q.screenshot(path='/tmp/t4.png'); assert wide() <= 0
    q.click('#hyper'); assert 'to horizon' in txt('[data-part=dof2]'); q.fill('#d-f', '600'); q.fill('#d-d', '0'); assert 'focus that close' in txt('[data-part=dof2]'); q.fill('#d-d', '20'); assert 'NaN' not in txt() and q.locator('.zone').count(); q.fill('#d-f', 'x'); assert q.locator('.bad').count()
    # long exposure
    tool('nd'); q.select_option('#n-t', label='1/60'); q.select_option('#n-a', '10'); r = txt('[data-part=ndout]'); print(r); assert '15 s' in r; q.screenshot(path='/tmp/t5.png'); assert wide() <= 0
    q.select_option('#n-b', '3'); assert '2 min 8 s' in txt('[data-part=ndout]') and 'Bulb' in txt('[data-part=ndout]'); q.select_option('#n-b', '20'); assert not q.locator('#ndstart').count()
    q.select_option('#n-b', '0'); q.select_option('#n-a', '0'); assert '1/60' in txt('[data-part=ndout]') and not q.locator('#ndstart').count(); q.select_option('#n-t', label='1/4'); q.select_option('#n-a', '3')
    q.click('#ndstart'); assert 'Get ready' in txt() and q.evaluate("sent.at(-1).type==='awake'&&sent.at(-1).on"); q.wait_for_function("/Shutter open/.test(main.innerText)", timeout=7000); q.screenshot(path='/tmp/t6.png')
    q.click('[data-tab=learn]'); q.click('[data-tab=tools]'); q.wait_for_function("/Close the shutter now/.test(main.innerText)", timeout=5000); q.wait_for_function("ndstop.textContent==='Done'"); q.screenshot(path='/tmp/t7.png'); q.click('#ndstop'); assert not q.evaluate("sent.at(-1).on") and q.locator('#ndstart').count()
    # checklist, kept after a restart
    tool('pack'); r = txt(); assert '50 mm f/1.8' in r and '0 of' in r; q.select_option('#k-kind', 'night'); assert 'Red torch' in txt(); q.fill('#k-new', 'Umbrella'); q.press('#k-new', 'Enter'); assert 'Umbrella' in txt('[data-part=packs]')
    q.check('#pk0'); q.check('#pk1'); assert '2 of' in txt('[data-part=packed]'); q.screenshot(path='/tmp/t8.png'); assert wide() <= 0; q.click('#packedit'); q.click('#px2'); assert 'Spare battery' not in txt('[data-part=packs]'); q.screenshot(path='/tmp/t9.png')
    start(); tool('pack'); assert '2 of' in txt('[data-part=packed]') and 'Umbrella' in txt('[data-part=packs]'); q.click('#packback'); assert 'Spare battery' in txt('[data-part=packs]'); q.click('#packclear'); assert '0 of' in txt('[data-part=packed]')
    # lessons lead to the tools; light theme
    for l, k in (('milkyway', 'Milky Way'), ('nd', 'Long exposure'), ('depth', 'Depth of field')):
        q.click('[data-tab=learn]'); (q.click('[data-act=lessons]') if q.locator('[data-act=lessons]').count() else None); q.click(f'[data-lesson={l}]'); q.click('#totool'); assert k in txt('h2')
    q.click('[data-act=alltools]'); q.click('#theme'); q.click('#tool-plan'); q.screenshot(path='/tmp/t10.png')
    assert not errs, errs; print('tools ok'); b.close()
