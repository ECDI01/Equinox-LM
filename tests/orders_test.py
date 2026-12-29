"""Orders: log, tick on arrival, moves to gear, refund details, receipts, return, delete, restart."""
from playwright.sync_api import sync_playwright
from PIL import Image, ImageDraw
im = Image.new('RGB', (900, 1300), 'white'); d = ImageDraw.Draw(im)
for i in range(14): d.rectangle((80, 90+i*80, 500+i*29 % 300, 110+i*80), fill='#333')
im.save('/tmp/receipt.jpg')
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome'); errs = []
    c = b.new_context(viewport={'width': 320, 'height': 669}, device_scale_factor=2, color_scheme='dark', permissions=['clipboard-read', 'clipboard-write'])
    q = c.new_page(); q.set_default_timeout(4000); q.on('pageerror', lambda e: errs.append(str(e)))
    q.add_init_script("window.EquinoxAndroid={post(){}}")
    def start(): q.goto('http://localhost:8123/index.html'); q.wait_for_function('Splash.done', timeout=8000)
    T = q.inner_text; main = lambda: T('#main'); shot = lambda n: q.screenshot(path=f'/tmp/o_{n}.png')
    day = lambda n: q.evaluate("n=>{const d=new Date();d.setDate(d.getDate()+n);return new Date(d-d.getTimezoneOffset()*6e4).toISOString().slice(0,10)}", n)
    over = lambda: q.evaluate('main.scrollWidth-main.clientWidth')
    start(); q.click('[data-tab=gear]'); shot('gear0'); q.click('#orders'); shot('empty'); q.click('#neworder')
    q.click('#saveorder'); assert 'Enter what' in T('#toast')
    for n, want in {'Canon EF 50mm f/1.8 STM': '50,,1.8,', 'Canon RF 70-200mm F2.8 L IS': '70,200,2.8,', 'Nikon AF-S 85mm f/1.8G': '85,,1.8,', 'Canon EF-S 18-55mm f/3.5-5.6': '18,55,3.5,5.6',
                    'Fujifilm XF 35 mm F2': '35,,2,', 'Tamron 90mm 1:2.8 VC': '90,,2.8,', 'f/4 24-105mm': '24,105,4,', 'Canon EF 50mm': '50,,,'}.items():
        q.fill('#o-name', n); got = ','.join(q.input_value('#o-'+k) for k in ('f1', 'f2', 'n1', 'n2')); assert got == want, (n, got)
    q.fill('#o-name', 'Sigma 100-400mm f/5-6.3 DG OS'); assert [q.input_value('#o-'+k) for k in ('f1', 'f2', 'n1', 'n2')] == ['100', '400', '5', '6.3'] and q.is_checked('#o-is')
    shot('form')
    for k, v in dict(store='Lens Shop <b>', price='1,199.00', orderNo='A-1001', receiptNo='R-77', due=day(-1), refundBy=day(9), warranty=day(700), track='https://example.com/t/1', notes='Serial 123').items(): q.fill('#o-'+k, v)
    q.set_input_files('#lib', []) ; q.evaluate("document.getElementById('rc-lib').scrollIntoView()")
    with q.expect_file_chooser() as f: q.click('#rc-lib')
    f.value.set_files('/tmp/receipt.jpg'); q.wait_for_selector('.rc img'); assert over() == 0; shot('form2')
    # the app is closed half way through: the draft and the receipt are still there
    start(); q.click('[data-tab=gear]'); assert q.input_value('#o-receiptNo') == 'R-77' and q.locator('.rc img').count() == 1
    q.click('#saveorder'); m = main(); assert 'Not shipped yet, late, expected' in m and '$1,199.00' in m and '<b>' in m; shot('list')
    assert '100-400' not in q.evaluate("JSON.parse(localStorage['light-meter-preview-1']).lenses.map(l=>l.name).join()")
    q.click('[data-ship]'); m = main(); assert 'Shipped, on the way' in m and 'On its way, late' in m and not q.locator('[data-ship]').count(); shot('shipped')
    q.locator('[data-arrive]').check(); m = main(); assert 'Arrived, in My gear' in m.replace('ARRIVED', 'Arrived') and '9 days left' in m, m; shot('arrived')
    assert q.evaluate('EquinoxNative.back()'); assert 'Sigma 100-400mm' in T('[data-part=lenses]'); q.evaluate("document.querySelector('[data-part=lenses]').scrollIntoView({block:'center'})"); shot('gear')
    q.click('[data-tab=meter]'); opt = q.locator('#lens option', has_text='Sigma').get_attribute('value'); q.select_option('#lens', opt); assert 'Sigma' in T('#about')
    # details for a refund
    q.click('[data-tab=gear]'); q.locator('[data-part=lenses] [data-order]').click(); m = main(); assert all(x in m for x in ('R-77', 'A-1001', 'Serial 123', 'Open tracking')); assert over() == 0; shot('detail')
    q.click('#copyorder'); q.wait_for_function("/Copied/.test(toast.textContent)"); t = q.evaluate('navigator.clipboard.readText()'); assert 'Receipt or invoice number: R-77' in t; print(t)
    q.click('.rc button'); assert q.locator('#sheet img').count(); assert q.evaluate('EquinoxNative.back()')
    q.click('#editorder'); q.fill('#o-price', '1099'); q.click('#saveorder'); assert '$1099' in main()
    # untick, tick, return, and keep
    q.click('#st-way'); st = lambda: q.evaluate("(s=>[s.lenses.length,s.orders[0].status,s.lens<s.lenses.length])(JSON.parse(localStorage['light-meter-preview-1']))")
    assert st() == [5, 'way', True]; q.click('#st-new'); assert st() == [5, 'new', True] and 'Date shipped' not in main(); q.click('#st-way'); assert 'Date shipped' in main(); q.click('#st-here'); assert st() == [6, 'here', True]
    q.click('#returned'); assert st() == [5, 'returned', True] and 'Returned' in main(); q.click('#unreturn'); assert st() == [6, 'here', True]
    # something that isn't a lens, and a lens with no numbers
    q.click('[data-act=orderup]'); q.click('#neworder'); q.click('#ot-other'); q.fill('#o-name', 'Carbon tripod'); q.click('#saveorder')
    q.click('#neworder'); q.fill('#o-name', 'Mystery lens'); q.fill('#o-n1', '99'); q.click('#saveorder'); assert 'Check the lens' in T('#toast'); q.fill('#o-n1', ''); q.click('#saveorder')
    for n in ('Carbon tripod', 'Mystery lens'): q.get_by_label(n+' has arrived').check()
    q.click('[data-act=orderup]'); m = main(); assert 'Other gear' in m and 'Carbon tripod' in m and 'Add its length' in m
    q.click('#orders'); q.click('#neworder'); q.fill('#o-name', 'x'); q.click('#cancelorder'); assert 'Add an order' in main()
    q.locator('[data-order]', has_text='Sigma').click(); q.click('#delorder'); assert st()[0] == 6; q.click('#delorder'); q.wait_for_function("/lens stays/.test(toast.textContent)")
    start(); assert q.evaluate('Photos.receipts.length+Photos.list.length') == 0; q.click('[data-tab=gear]'); assert 'Sigma' in main() and 'Nothing on the way' in main()
    print(errs); assert not errs; b.close(); print('ok')
