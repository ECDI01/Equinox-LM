from playwright.sync_api import sync_playwright
from PIL import Image,ImageDraw
from PIL.TiffImagePlugin import IFDRational as R
def mk(n,c,t,iso,size=(1600,1200)):
    im=Image.new('RGB',size,c);d=ImageDraw.Draw(im);d.ellipse((500,300,1100,900),fill=tuple(min(255,int(x*1.7)) for x in c))
    e=Image.Exif();i=e.get_ifd(0x8769);i[0x829A]=R(1,t);i[0x829D]=R(18,10);i[0x8827]=iso;im.save(n,exif=e)
mk('/tmp/a.jpg',(70,90,120),250,100);mk('/tmp/b.jpg',(160,150,120),60,200);mk('/tmp/c.jpg',(100,110,110),125,100,(1200,1600));open('/tmp/bad.jpg','w').write('x')
with sync_playwright() as p:
    b=p.chromium.launch(executable_path='/usr/bin/google-chrome');c=b.new_context(viewport={'width':360,'height':780});q=c.new_page();q.set_default_timeout(4000);errs=[];q.on('pageerror',lambda e:errs.append(str(e)))
    q.goto('http://localhost:8123/');q.wait_for_function('Splash.done',timeout=8000);T=q.inner_text
    print('slots ok',q.evaluate("LESSONS.every(l=>SHOOTS[l.id]&&SHOOTS[l.id].s.length>1&&SHOOTS[l.id].p&&SHOOTS[l.id].look)&&Object.keys(SHOOTS).length===LESSONS.length"))
    q.click('[data-tab=learn]');q.click('#myprog');print(T('[data-part=sum]')[:60]);q.click('[data-act=lessons]')
    q.click('[data-lesson=exposure]')
    q.locator('[data-part=cam]').scroll_into_view_if_needed();q.evaluate("document.querySelector('[data-part=cam]').scrollIntoView()");q.screenshot(path='/tmp/p0.png')
    q.click('#by-phone');print(T('[data-part=task]'))
    def add(sel,f):
        with q.expect_file_chooser() as fc:q.click(sel)
        n=q.evaluate('Photos.list.length');fc.value.set_files(f)
        if 'bad' in str(f):q.wait_for_function("toast.textContent.startsWith('That')")
        else:q.wait_for_function(f"Photos.list.length>{n}&&/added/.test(toast.textContent)")
    print('capture',q.get_attribute('#cam','capture'))
    add('#tk0','/tmp/a.jpg');print(T('[data-part=slots]').replace('\n',' | '));add('#ch1','/tmp/bad.jpg');print(T('#toast'));add('#ch1',['/tmp/b.jpg','/tmp/c.jpg'])
    print(T('[data-part=cmp] .rec').replace('\n',' | '));q.wait_for_timeout(3300)
    q.evaluate("document.querySelector('[data-part=task]').scrollIntoView()");q.screenshot(path='/tmp/p1.png')
    q.evaluate("document.querySelector('[data-part=cmp]').scrollIntoView()");bx=q.locator('.wipe').bounding_box();q.mouse.move(bx['x']+bx['width']/2,bx['y']+90);q.mouse.down();q.mouse.move(bx['x']+bx['width']*.3,bx['y']+90);q.mouse.up();print('wipe',q.eval_on_selector('.wipe',"e=>e.style.getPropertyValue('--w')"));q.screenshot(path='/tmp/p2.png')
    q.click('#md-side');q.evaluate("toast.textContent=''");add('#tk0','/tmp/c.jpg');print(T('[data-part=slots]')[:80].replace('\n',' | '))
    q.reload();q.wait_for_function('Splash.done',timeout=8000);q.wait_for_timeout(400);print('kept',q.evaluate('Photos.list.length'))
    q.click('[data-act=lessons]');q.click('#myprog');q.screenshot(path='/tmp/p3.png');print('overflow',q.evaluate("main.scrollWidth-main.clientWidth"))
    q.locator('.gal button').first.click();q.click('[data-act=del]');q.wait_for_timeout(300);print('after delete',q.evaluate('Photos.list.length'))
    n=q.evaluate("document.querySelectorAll('.gal').length")
    for id,v in [('panning',12),('bw',100),('unsharp',3),('contrast',6)]:
        q.click('[data-tab=meter]');q.click('[data-tab=learn]')
        if q.locator('[data-act=lessons]').count():q.click('[data-act=lessons]')
        q.click(f'[data-lesson={id}]');q.evaluate(f"demo.value={v};demo.dispatchEvent(new Event('input',{{bubbles:true}}))");q.locator('.demo').screenshot(path=f'/tmp/q{id}.png')
    print(errs);b.close()
o=Image.new('RGB',(1460,1180))
for i in range(4):o.paste(Image.open(f'/tmp/p{i}.png'),(i*366,0))
[o.paste(Image.open(f'/tmp/q{n}.png'),(i*366,785)) for i,n in enumerate(['panning','bw','unsharp','contrast'])]
o.save('/tmp/p.png')
