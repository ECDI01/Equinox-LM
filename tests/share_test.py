from playwright.sync_api import sync_playwright
from PIL import Image,ImageDraw
from PIL.TiffImagePlugin import IFDRational as R
def mk(n,c,t,size):
    im=Image.new('RGB',size,c);d=ImageDraw.Draw(im);d.ellipse((400,300,1000,900),fill=tuple(min(255,int(x*1.6)) for x in c))
    e=Image.Exif();i=e.get_ifd(0x8769);i[0x829A]=R(1,t);i[0x829D]=R(18,10);i[0x8827]=100;im.save(n,exif=e)
mk('/tmp/a.jpg',(70,90,120),250,(1600,1200));mk('/tmp/b.jpg',(150,120,90),60,(1200,1600))
import base64
with sync_playwright() as p:
    b=p.chromium.launch(executable_path='/usr/bin/google-chrome');q=b.new_page(viewport={'width':360,'height':780});q.set_default_timeout(5000);errs=[];q.on('pageerror',lambda e:errs.append(str(e)))
    q.add_init_script("window.saved=null;window.claude={use:async n=>n==='downloads'?{save:async f=>{window.saved=[f.filename,f.data.size,f.data.type]}}:null}")
    q.goto('http://localhost:8123/#learn');q.wait_for_function('Splash.done',timeout=8000);q.click('[data-lesson=exposure]');q.click('#by-phone')
    with q.expect_file_chooser() as f:q.click('#ch0')
    f.value.set_files(['/tmp/a.jpg','/tmp/b.jpg']);q.wait_for_selector('#share');q.click('#share')
    def grab(n):
        q.wait_for_function("cardimg.complete&&cardimg.naturalWidth>0");q.wait_for_timeout(1200)
        d=q.evaluate("fetch(cardimg.src).then(r=>r.blob()).then(b=>new Promise(k=>{const f=new FileReader();f.onload=()=>k(f.result);f.readAsDataURL(b)}))");open(n,'wb').write(base64.b64decode(d.split(',')[1]))
    grab('/tmp/c1.jpg');q.screenshot(path='/tmp/c0.png');q.click('#savecard');q.wait_for_function('window.saved');print(q.evaluate('saved'))
    q.click('#sh-stack');grab('/tmp/c2.jpg');q.uncheck('#cardlabels');grab('/tmp/c3.jpg');q.click('[data-act=close]');q.wait_for_selector('#share');print(errs);b.close()
ims=[Image.open('/tmp/c%s'%x) for x in('0.png','1.jpg','2.jpg','3.jpg')];print([i.size for i in ims],len(ims[1].getexif()))
o=Image.new('RGB',(1700,790),'#777');x=0
for i in ims:i.thumbnail((640,780));o.paste(i,(x,0));x+=i.width+10
o.save('/tmp/c.png')
