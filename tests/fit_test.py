"""Everything needed for a shot must fit on one screen: meter and all 40 practice shots."""
import sys, base64, io
from PIL import Image, ImageDraw
from playwright.sync_api import sync_playwright
im = Image.new('RGB', (480, 360), (110, 122, 118)); ImageDraw.Draw(im).ellipse((180, 120, 300, 240), fill=(200, 120, 80))
b = io.BytesIO(); im.save(b, 'JPEG'); IMG = base64.b64encode(b.getvalue()).decode()
SEEN = """s=>{const m=main.getBoundingClientRect();return [...document.querySelectorAll(s)].filter(e=>{const r=e.getBoundingClientRect();return r.height<8||r.top<m.top-1||r.bottom>m.bottom+1}).map(e=>e.id||e.className||e.tagName)}"""
with sync_playwright() as p:
    br = p.chromium.launch(executable_path='/usr/bin/google-chrome'); errs = []
    for w, h, strict in ((320, 669, 1), (360, 753, 1), (390, 763, 1), (412, 860, 1), (360, 592, 1), (320, 520, 0)):   # 320x669 is Casey's Oppo
        q = br.new_page(viewport={'width': w, 'height': h}, device_scale_factor=2, color_scheme='dark'); q.set_default_timeout(4000)
        q.on('pageerror', lambda e: errs.append(str(e)))
        q.add_init_script("window.sent=[];window.EquinoxAndroid={post:m=>sent.push(JSON.parse(m))}")
        q.goto('http://localhost:8123/index.html'); q.wait_for_function('Splash.done', timeout=8000); q.wait_for_timeout(350)
        q.evaluate("m=>EquinoxNative.receive(m)", dict(type='frame', t=1/30, iso=800, n=1.8, y=.18, ys=.18, img=IMG)); q.evaluate("EquinoxNative.receive({type:'light',lux:640})"); q.wait_for_timeout(200)
        out = q.evaluate(SEEN, '#vf,.read,.fx button,.trio,.trio button,.note,#use,#about'); pic = q.locator('#vf').bounding_box()['height']
        print(w, h, 'meter off screen:', out, 'picture', round(pic)); assert not out or not strict
        q.screenshot(path=f'/tmp/fm{w}x{h}.png')
        # nothing may cover the picture
        assert q.evaluate("(()=>{const r=vf.getBoundingClientRect();for(let i=1;i<20;i++)for(let j=1;j<20;j++){const e=document.elementFromPoint(r.x+r.width*i/20,r.y+r.height*j/20);if(!e.closest('#vf'))return e.outerHTML.slice(0,80)}return ''})()") == ''
        # tapping a spot must land on the same place in the picture
        bx = q.locator('#vf').bounding_box(); q.click('#vf', position={'x': bx['width']/2+60, 'y': bx['height']/2}); s = q.evaluate("sent.filter(m=>m.type==='spot').at(-1)")
        ring = q.locator('.ring').bounding_box(); assert abs(ring['x']+ring['width']/2-(bx['x']+bx['width']/2+60)) < 2 and abs(s['y']-.5) < .02, (ring, s)
        q.click('#about'); q.wait_for_timeout(100); assert not q.evaluate(SEEN, '.mini,#lens'); q.screenshot(path=f'/tmp/fa{w}x{h}.png')
        small = 999
        for n in range(1, 41):
            q.click('[data-tab=practice]')
            if q.locator('[data-act=tasks]').count(): q.click('[data-act=tasks]')
            q.click(f'[data-task=t{n}]'); out = q.evaluate(SEEN, '.vf,.scale,.kit,.slide,#shoot'); small = min(small, q.locator('.vf').bounding_box()['height'])
            assert not out or not strict, (n, out)
            if n in (11, 13, 16, 24, 28, 31, 37, 40): q.screenshot(path=f'/tmp/fp{n}_{w}x{h}.png')
            q.click('#shoot'); out = q.evaluate(SEEN, '.vf,[data-act=retry],.checks li'); assert not out or not strict, (n, 'result', out)
            if n == 13: q.screenshot(path=f'/tmp/fr{n}_{w}x{h}.png')
            q.click('[data-act=retry]')
        print('  practice picture at least', round(small), 'sideways', q.evaluate('main.scrollWidth-main.clientWidth')); q.close()
    print(errs); assert not errs; br.close()
