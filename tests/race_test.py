"""Timed tests: random shot, running clock, personal bests, and nothing saved when a test is ended."""
from playwright.sync_api import sync_playwright
SEEN = """s=>{const m=main.getBoundingClientRect();return [...document.querySelectorAll(s)].filter(e=>{const r=e.getBoundingClientRect();return r.height<8||r.top<m.top-1||r.bottom>m.bottom+1}).map(e=>e.className||e.tagName)}"""
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome'); q = b.new_page(viewport={'width': 320, 'height': 669}, device_scale_factor=2, color_scheme='dark'); errs = []
    q.set_default_timeout(5000); q.on('pageerror', lambda e: errs.append(str(e))); q.goto('http://localhost:8123/'); q.wait_for_function('Splash.done', timeout=9000)
    st = lambda: q.evaluate("JSON.parse(localStorage.getItem('light-meter-preview-1'))")
    def solve():
        q.evaluate("""id=>{const t=TASKS.find(t=>t.id===id),x=t.best;if(x.l)document.getElementById('kit-'+x.l).click();if(x.k)document.getElementById('light-'+x.k).click();
          for(const k of 'fpats')if(k in x&&!(k==='f'&&x.l!=='zoom')&&document.getElementById('try-'+k)){const e=document.getElementById('try-'+k);e.value=x[k];e.dispatchEvent(new Event('input',{bubbles:true}))}}""", st()['task']); q.click('#shoot')
    q.click('[data-tab=practice]'); assert not q.locator('dl').count(); q.screenshot(path='/tmp/x1.png')
    q.click('#starttest'); a = q.inner_text('#shoot .clock'); q.wait_for_timeout(1200); c = q.inner_text('#shoot .clock'); assert float(c[:-2])-float(a[:-2]) >= 1, (a, c)
    assert not q.locator('[data-act=answer]').count(); q.click('#shoot'); assert q.locator('.row .clock').count() and not q.locator('[data-act=answer]').count(); q.click('[data-act=retry]')
    q.click('[data-tab=learn]'); q.click('[data-tab=practice]'); assert q.locator('#shoot .clock').count()      # still running after a look at another tab
    q.screenshot(path='/tmp/x2.png'); solve(); first = st()['task']; t1 = st()['best'][first]; assert t1 > 1200 and 'First time' in q.inner_text('.pb'); q.screenshot(path='/tmp/x3.png')
    q.wait_for_timeout(400); assert st()['best'][first] == t1
    q.click('[data-race]'); assert st()['task'] == first; solve(); t2 = st()['best'][first]; assert t2 < t1 and 'New personal best' in q.inner_text('.pb')
    q.click('[data-race]'); q.wait_for_timeout(t2+300); solve(); assert st()['best'][first] == t2 and 'Your personal best is' in q.inner_text('.pb')
    # ending a test saves nothing
    q.click('[data-act=starttest]'); n = len(st()['times']); q.click('[data-act=tasks]'); assert 'No time' in q.inner_text('#toast') and len(st()['times']) == n and len(st()['best']) == 1
    # ordinary practice is not timed
    q.click('[data-task=t1]'); assert not q.locator('.clock').count(); solve(); assert 'nexttask' in q.inner_html('[data-part=res]') and len(st()['best']) == 1; q.click('[data-act=tasks]')
    # every shot can come up, none twice within ten, and everything stays on one screen
    seen = []
    for i in range(80):
        q.click('#starttest') if i == 0 else q.click('[data-act=starttest]'); k = st()['task']; assert k not in seen[-9:]; seen.append(k)
        out = q.evaluate(SEEN, '.vf,.kit,.slide,#shoot'); assert not out, (k, out); assert q.evaluate('main.scrollWidth<=main.clientWidth'), k
        q.click('#shoot'); out = q.evaluate(SEEN, '.vf,[data-act=retry],.checks li'); assert not out, (k, 'wrong', out); q.click('[data-act=retry]')
        solve(); assert 'You got the shot' in q.inner_text('[data-part=res]'), k; out = q.evaluate(SEEN, '.vf,.time,.pb,[data-act=starttest]'); assert not out, (k, 'right', out)
    print('different shots', len(set(seen))); assert len(set(seen)) > 30
    q.click('[data-act=tasks]'); assert len(st()['times']) == 10; q.click('#bests summary'); q.screenshot(path='/tmp/x4.png')
    q.reload(); q.wait_for_function('Splash.done', timeout=9000); q.click('[data-tab=practice]'); assert len(st()['best']) > 30 and q.locator('dl').count()
    assert not errs, errs; print('race ok')
