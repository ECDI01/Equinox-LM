"""Lens choice in practice: every best answer passes, every start fails, and the lens limits the aperture."""
from playwright.sync_api import sync_playwright
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome'); q = b.new_page(viewport={'width': 320, 'height': 669}); errs = []
    q.on('pageerror', lambda e: errs.append(str(e))); q.goto('http://localhost:8123/'); q.wait_for_selector('#main .fit', timeout=15000)
    r = q.evaluate("""()=>TASKS.filter(t=>t.best.l).map(t=>{const ok=x=>t.want.every(w=>w[1](x));
      return [t.id, ok(t.best), ok(t.start), t.best.a>=kitMin(t.best), t.start.a>=kitMin(t.start)]})""")
    assert len(r) == 10, r
    for x in r: assert x[1:] == [True, False, True, True], x
    q.click('[data-tab=practice]')
    if not q.locator('[data-task=t24]').count(): q.click('[data-act=tasks]')
    q.locator('[data-task=t24]').click()
    q.click('#kit-port'); assert q.locator('#kit-port').get_attribute('aria-pressed') == 'true'
    q.evaluate("()=>{const a=document.getElementById('try-a');a.value=a.min;a.dispatchEvent(new Event('input',{bubbles:true}))}")
    wide = q.input_value('#try-a')
    q.click('#kit-zoom'); assert float(q.input_value('#try-a')) > float(wide)
    q.evaluate("()=>{const f=document.getElementById('try-f');f.value=300;f.dispatchEvent(new Event('input',{bubbles:true}))}")
    assert '300 mm' in q.inner_text('[data-part=vmm]')
    q.screenshot(path='/tmp/lens.png'); assert not errs, errs; print('lens ok')
