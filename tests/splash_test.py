"""Checks the loading screen: 3.5 seconds, company name, and no camera request until it ends the first time."""
from playwright.sync_api import sync_playwright
NAME = 'East Coast Digital Industries Pty Ltd'
with sync_playwright() as p:
    br = p.chromium.launch(executable_path='/usr/bin/google-chrome'); errs = []
    for w, h in ((320, 568), (360, 800), (430, 932)):
        c = br.new_context(viewport={'width': w, 'height': h}, device_scale_factor=2); q = c.new_page()
        q.on('pageerror', lambda e: errs.append(str(e)))
        q.add_init_script("""window.sent=[];window.EquinoxAndroid={post:m=>sent.push([performance.now(),JSON.parse(m)])};
          const raf=requestAnimationFrame.bind(window);window.requestAnimationFrame=f=>raf(t=>{window.t0??=t;f(t)})""")
        q.goto('http://localhost:8123/index.html'); q.wait_for_timeout(900)
        r = q.evaluate("['.mark','#splash p'].map(s=>{const r=document.querySelector(s).getBoundingClientRect();return[r.left,r.top,r.right,r.bottom]})")
        assert q.inner_text('#splash p') == NAME
        assert r[0][3] < r[1][1] and r[1][3] <= h and r[0][0] >= 0 and r[0][2] <= w, r
        assert q.evaluate("document.fonts.check('500 14px Montserrat')&&logo.naturalWidth===1055")
        assert not any(m['type'] == 'meter' and m['on'] for _, m in q.evaluate('sent')), 'camera asked too early'
        q.screenshot(path=f'/tmp/load{w}.png')
        q.wait_for_function('!document.getElementById("splash")', timeout=8000)
        s = q.evaluate('sent'); ready = next(t for t, m in s if m['type'] == 'ready')
        ran = ready - q.evaluate('t0'); print(w, h, 'ran', round(ran), 'ms'); assert 3450 < ran < 3700
        assert any(m['type'] == 'meter' and m['on'] for _, m in s)
    # once the camera has worked, the meter warms up behind the loading screen
    q.evaluate("localStorage.setItem('light-meter-preview-1-camera','1')"); q.reload(); q.wait_for_timeout(900)
    assert any(m['type'] == 'meter' and m['on'] for _, m in q.evaluate('sent')) and not q.evaluate('Splash.done')
    assert not errs, errs; print('ok'); br.close()
