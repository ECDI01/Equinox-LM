from playwright.sync_api import sync_playwright
from PIL import Image
from PIL.TiffImagePlugin import IFDRational as R
im=Image.new('RGB',(800,600),(120,140,90));ex=Image.Exif();i=ex.get_ifd(0x8769);i[0x829A]=R(1,250);i[0x829D]=R(18,10);i[0x8827]=50
im.save('/tmp/real.jpg',exif=ex);im.save('/tmp/none.jpg')
with sync_playwright() as p:
    b=p.chromium.launch(executable_path='/usr/bin/google-chrome');errs=[]
    q=b.new_context(viewport={'width':360,'height':740},color_scheme='dark').new_page();q.set_default_timeout(4000);q.on('pageerror',lambda e:errs.append(str(e)))
    q.goto('http://localhost:8123/index.html');q.wait_for_function('Splash.done',timeout=8000);T=lambda s:q.inner_text(s)
    trio=lambda:q.eval_on_selector_all('.trio b','e=>e.map(x=>x.textContent)')
    over=lambda n:print(n,'overflow',q.evaluate("[document.documentElement.scrollWidth-innerWidth,main.scrollWidth-main.clientWidth]"))
    over('meter');print(trio());q.click('#a\\+');print('a+',trio());q.click('#s\\+');print('s+',trio());q.click('#auto');print('auto',trio())
    q.click('#vf',position={'x':185,'y':100});print(T('.ev'));q.click('#hold');q.evaluate("light.value=-9;light.dispatchEvent(new Event('input',{bubbles:true}))");print('held',T('.ev'),trio());q.click('#hold');print(T('.ev'),trio())
    q.set_input_files('#photo','/tmp/real.jpg');q.wait_for_timeout(300);print('photo',T('.ev'),T('[data-part=hint]'),trio());q.screenshot(path='/tmp/d1.png')
    q.set_input_files('#photo','/tmp/none.jpg');q.wait_for_timeout(300);print(T('#toast'))
    for s in ['park','street','fall','cafe','snow']:
        q.click('#source');q.click('#sc-'+s)
        for f in ['blur','sharp','freeze','motion','clean','low']:q.click('#fx-'+f)
    q.click('#source');q.click('#sc-fall');q.click('#fx-motion');q.screenshot(path='/tmp/d2.png')
    q.select_option('#lens','4');print('zoom',trio(),T('[data-part=dof]'));over('meter')
    q.click('#use');q.click('#save');q.click('[data-tab=gear]');over('gear');print(T('[data-part=saved]'),'|',T('[data-part=cal]'))
    q.fill('#l-f1','100');q.fill('#l-n1','2.8');q.click('#addlens');print(T('[data-part=lenses]').split('\n')[-3:]);
    q.select_option('#cal-t','14');q.click('#calon');print(T('[data-part=cal]'));q.click('#caloff')
    q.click('[data-tab=learn]');over('learn')
    ids=q.eval_on_selector_all('[data-lesson]','e=>e.map(x=>x.dataset.lesson)')
    for x in ids:
        q.click(f'[data-lesson={x}]')
        if x=='metering':
            q.evaluate("demo.value=5;demo.dispatchEvent(new Event('input',{bubbles:true}))");print(T('[data-part=demov]'));q.locator('.demo').screenshot(path='/tmp/d3.png')
        if x=='light':q.locator('.demo').screenshot(path='/tmp/d4.png')
        r=q.evaluate(f"LESSONS.find(l=>l.id=='{x}').r");q.click(f'#o{r}');assert 'Correct' in T('[data-part=quiz]');q.click('[data-act=lessons]')
    print(T('[data-part=prog]'))
    q.click('[data-tab=practice]');over('practice')
    for n in range(1,31):
        q.click(f'[data-task=t{n}]');q.click('#shoot');a=T('[data-part=res] h3');assert a=='Not there yet',n;msg=T('.checks');q.click('[data-act=answer]');q.click('#shoot');print(n,a,'->',T('[data-part=res] h3'));assert T('[data-part=res] h3')=='You got the shot',n;
        if n==5:print(msg)
        q.click('[data-act=tasks]')
    q.reload();q.wait_for_function('Splash.done',timeout=8000);q.wait_for_timeout(300);print(T('.head h2'),'solved',q.locator('small:has-text("Solved")').count())
