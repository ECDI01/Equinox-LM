"""Runs the shared screens with a stand-in for the phone app and checks live metering."""
import base64, io, json, math
from PIL import Image, ImageDraw
from playwright.sync_api import sync_playwright

im = Image.new('RGB', (480, 360), (118, 118, 118)); ImageDraw.Draw(im).ellipse((180, 120, 300, 240), fill=(200, 120, 80))
b = io.BytesIO(); im.save(b, 'JPEG'); IMG = base64.b64encode(b.getvalue()).decode()

with sync_playwright() as p:
    br = p.chromium.launch(executable_path='/usr/bin/google-chrome')
    q = br.new_page(viewport={'width': 360, 'height': 740}, device_scale_factor=2)
    q.set_default_timeout(4000); errs = []
    q.on('pageerror', lambda e: errs.append(str(e)))
    q.add_init_script("window.sent=[];window.EquinoxAndroid={post:m=>window.sent.push(JSON.parse(m))}")
    q.goto('http://localhost:8123/index.html');q.wait_for_function('Splash.done',timeout=8000)
    T = q.inner_text
    sent = lambda t: q.evaluate(f"sent.filter(m=>m.type==='{t}')")
    trio = lambda: q.eval_on_selector_all('.trio b', 'e=>e.map(x=>x.textContent)')
    def frame(t, iso, n=1.8, y=.18, ys=.18, times=1):
        for _ in range(times):
            q.evaluate("m=>EquinoxNative.receive(m)", dict(type='frame', t=t, iso=iso, n=n, y=y, ys=ys, img=IMG))
    assert sent('meter') == [{'type': 'meter', 'on': True}]
    assert '–' in T('.ev')
    frame(1/250, 50); q.wait_for_timeout(300)
    ev = math.log2(1.8**2*250) + 1
    assert f'{ev:.1f}' in T('.ev'), T('.ev'); print('live', T('.ev').split('\n'), trio())
    q.screenshot(path='/tmp/live.png')
    q.evaluate("EquinoxNative.receive({type:'light',lux:640})"); q.click('#source');q.click('#cm-inc'); assert 'EV 8.0' in T('.ev'); q.click('#source');q.click('#cam-on')
    bx=q.locator('#vf').bounding_box(); q.click('#vf', position={'x': bx['width']/2, 'y': bx['height']/2}); s = sent('spot')[-1]; assert abs(s['x']-.5) < .02
    frame(1/250, 50, ys=.36); q.wait_for_timeout(300); assert f'{ev+1:.1f}' in T('.ev'); assert 'Spot' in T('.ev')
    q.click('#hold'); frame(1/30, 800, times=5); assert f'{ev+1:.1f}' in T('.ev') and 'held' in T('.ev'); q.click('#hold')
    q.click('#nospot'); frame(1/30, 800); q.wait_for_timeout(300); print('dim', T('.ev').split('\n'), trio())
    q.click('#a\\+'); m = trio(); q.click('#use'); assert m[0] in T('#sheet'); assert q.evaluate('EquinoxNative.back()')
    q.click('[data-tab=learn]'); assert sent('meter')[-1]['on'] is False
    q.click('[data-lesson=fireworks]'); assert q.evaluate('EquinoxNative.back()') and q.locator('.list').count()
    assert q.evaluate('EquinoxNative.back()') and sent('meter')[-1]['on'] is True and not q.evaluate('EquinoxNative.back()')
    for r in ('denied', 'busy', 'none', 'values'):
        q.evaluate(f"EquinoxNative.receive({{type:'camerror',reason:'{r}'}})"); print(r, '|', T('.camoff').replace('\n', ' '))
    q.click('#source');q.click('#sc-park'); assert sent('meter')[-1]['on'] is False and 'EV 12.0' in T('.ev') and q.locator('#light').count()
    q.click('#source');q.click('#cam-on'); assert sent('meter')[-1]['on'] is True and not q.locator('#light').count()
    frame(1/250, 50); assert q.locator('#camimg').count()
    print('overflow', q.evaluate('main.scrollWidth-main.clientWidth'), errs); assert not errs
    br.close()
