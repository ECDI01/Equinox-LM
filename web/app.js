{
const $=i=>document.getElementById(i),esc=s=>String(s).replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
const KEY='light-meter-preview-1';
const BODIES={ff:{name:'Full-frame DSLR',crop:1},n:{name:'APS-C DSLR (1.5× crop)',crop:1.5},c:{name:'APS-C DSLR (1.6× crop)',crop:1.6}};
const S={tab:'meter',scene:'park',light:0,hold:null,spot:null,effect:'blur',manual:null,comp:0,tripod:false,move:'still',focal:85,dist:2,lens:1,
 body:'ff',sMin:0,sMax:24,tMax:39,cal:0,calIn:{a:18,t:21,s:0},
 lenses:[{name:'50 mm f/1.8',f1:50,f2:50,n1:1.8,n2:1.8},{name:'85 mm f/1.8',f1:85,f2:85,n1:1.8,n2:1.8},{name:'24–70 mm f/2.8',f1:24,f2:70,n1:2.8,n2:2.8},{name:'70–200 mm f/2.8, stabilised',f1:70,f2:200,n1:2.8,n2:2.8,is:true},{name:'18–55 mm f/3.5–5.6, stabilised',f1:18,f2:55,n1:3.5,n2:5.6,is:true}],
 orders:[],draft:null,page:null,saved:[],done:{},shot:{},tasks:{},best:{},times:[],recent:[],theme:null,calc:null,tool:null,plan:{},places:[],dof:{k:'1',f:'24',a:18,d:24},nd:{t:18,a:10,b:0,wait:true},ndRun:null,shop:null,tryFree:false,pack:{kind:'any',on:{},extra:[],hide:[]},star:{k:'1',mp:'24',f:'24',dec:'0',a:9},lapse:{way:'gap',min:'30',v:'10',gap:'5',fps:'25',mb:'25'},fl:{gn:'40',iso:'100',p:'4',mod:'0',d:20},fov:{k:'1',f:'50',d:28,tall:'wide'},film:{tab:'log',roll:null,kind:'hp5',t:'10'},rolls:[],sd:{way:'photo',g:'64',n:'1',mp:'24',kind:'raw',own:'',clip:'k4',mbps:'100',photos:'500',min:'20'},cam:'dslr',cmpMode:'slide',lesson:null,demo:{},answer:null,task:null,try:null,checked:false};
try{Object.assign(S,JSON.parse(localStorage.getItem(KEY)||'{}'))}catch{}
if(S.draft&&!S.draft.status)S.draft.status='new';
if(!SCENES[S.scene]){S.scene='park'}
if(Native.on){S.hold=S.spot=S.manual=null;if(S.page!=='form')S.page=null;S.tool=S.ndRun?'nd':null}
let photo=null,picked=null;           // a real photo lasts only while the page is open
let test=null;                        // a running or just finished test: {id,t0,ms,old,tries}
let target=null,cmp={a:null,b:null,w:50},viewing=null;
// live camera: ev from the camera, inc from the front light sensor
const cam={on:Native.on,ev:null,inc:null,error:null,src:'',spot:null,mode:'ref',r:4/3,at:0,hasLight:false};
const camEV=()=>cam.mode==='inc'?cam.inc:cam.ev;
const keep=()=>{try{localStorage.setItem(KEY,JSON.stringify(S))}catch{}};

// ---- meter
const sc=()=>SCENES[S.scene],lens=()=>S.lenses[S.lens]||S.lenses[0];
const live=()=>cam.on?camEV()??10:photo?photo.ev:sc().ev+S.light+(S.spot?S.spot.d:0);
const rawEV=()=>S.hold??live(),EV=()=>rawEV()+S.cal/3;
const ctx=()=>({ev:EV(),comp:S.comp,effect:S.effect,body:{crop:BODIES[S.body].crop,sMin:S.sMin,sMax:S.sMax,tMax:S.tMax},lens:lens(),focal:S.focal,tripod:S.tripod,move:S.move});
function result(){
 const c=ctx();
 if(S.manual){const y=rebalance(S.manual,'a',0,c);const L=limits(c);
  const n=Math.round(c.ev*3)-c.comp;if(y&&y.a<=L.aMax&&y.a>=L.aMin)return{...y,e:n-(y.a+y.t-y.s),target:null,manual:true}}
 return suggest(c);
}
const signed=n=>(n>0?'+':n<0?'−':'')+(n?stops(Math.abs(n)):'0');
function warnings(r){
 const w=[],L=r.L;
 if(r.e>0)w.push(['Too bright for these limits',`Add an ND filter of about ${stops(r.e)}, or the photo will be overexposed.`]);
 if(r.e<0)w.push(['Not enough light',`The photo would be ${stops(-r.e)} too dark. Use a tripod, add light, or allow a higher ISO in My gear.`]);
 if(S.effect==='motion'&&r.target!=null&&r.t>r.target&&!r.e)w.push(['Movement will be weaker than ideal',`An ND filter of about ${stops(r.t-r.target)} would let you reach ${fT(r.target)}.`]);
 if(S.effect==='freeze'&&r.target!=null&&r.t<r.target)w.push(['Movement may still blur',`There isn’t enough light to reach ${fT(r.target)}.`]);
 if(!S.tripod&&r.t<L.hand)w.push(['Use a tripod',`${fT(r.t)} is too slow to hold by hand with this lens. ${fT(L.hand)} or faster is safer.`]);
 if(!['motion','freeze'].includes(S.effect)&&MOVES[S.move].floor>r.t)w.push(['Your subject may blur',`Aim for ${fT(MOVES[S.move].floor)} or faster while they move.`]);
 if(r.s>=18)w.push(['Expect visible noise',`${fS(r.s)} will look grainy in the shadows.`]);
 return w;
}
function why(r){
 if(r.manual)return'You changed the settings by hand. The others moved to keep the same brightness.';
 const A=fA(r.a),T=fT(r.t),I=fS(r.s);
 return{blur:r.a===r.L.aMin?`${A} is the widest your lens opens here, which gives the softest background.`:`It’s very bright, so the aperture had to close to ${A}.`,
 sharp:`${A} keeps a deep zone in focus. The shutter and ISO fill in the light.`,
 freeze:`${T} is chosen first to stop ${S.move==='water'?'the water':'the movement'}. The aperture and ISO fill in the light.`,
 motion:`${T} is slow enough for movement to show. ${S.move==='water'||S.move==='still'?'Keep the camera completely still.':'Turn with your subject to keep them recognisable.'}`,
 clean:r.s<=S.sMin?`${I} is your camera’s cleanest setting, and the light allows it.`:`${I} is the lowest that still gives a sharp photo.`,
 low:`${T} is about the slowest you can hold by hand, and the lens is wide open so ISO stays low.`}[S.effect];
}
const trio=(r,lead,act)=>[['a','Aperture',fA(r.a)],['t','Shutter',fT(r.t)],['s','ISO',fS(r.s).slice(4)]].map(([k,n,v])=>`<div class="${k===lead?'lead':''}"><span>${n}</span><b class="num">${v}</b><div class="step"><button id="${k}-" data-step="${k},-1" aria-label="Lower ${n}">−</button><button id="${k}+" data-step="${k},1" aria-label="Raise ${n}">+</button></div></div>`).join('');
const opts=(list,v)=>list.map(([k,n])=>`<option value="${k}"${String(k)===String(v)?' selected':''}>${esc(n)}</option>`).join('');
// ---- light and dark theme: follows the phone until the toggle is used
const phoneDark=matchMedia('(prefers-color-scheme:dark)'),isDark=()=>S.theme?S.theme==='dark':phoneDark.matches;
function setTheme(t=S.theme){S.theme=t;if(t)document.documentElement.dataset.theme=t;else delete document.documentElement.dataset.theme;if(Splash.done)Native.post('theme',{dark:isDark()})}
phoneDark.addEventListener('change',()=>setTheme());setTheme();
const themeIcon=()=>isDark()?'<circle cx="12" cy="12" r="4.500"/><path d="M12 2v2.500M12 19.500V22M2 12h2.500M19.500 12H22M4.900 4.900l1.800 1.800M17.300 17.300l1.800 1.800M4.900 19.100l1.800-1.800M17.300 6.700l1.800-1.800"/>':'<path d="M20 14.500A8.500 8.500 0 0 1 9.500 4a8.500 8.500 0 1 0 10.500 10.500z"/>';
const head=(t,p)=>`<div class="head"><h2>${t}</h2><button class="theme" id="theme" data-theme-to="${isDark()?'light':'dark'}" aria-label="Switch to ${isDark()?'light':'dark'} theme"><svg viewBox="0 0 24 24" aria-hidden="true">${themeIcon()}</svg></button><p>${p}</p></div>`;

// Where the reading comes from: shown on its own page so nothing covers the picture
function sourceSheet(){sheetLabel('Measure from');
 $('sheet').innerHTML=`<h2 style="font-size:28px;margin-bottom:6px">Measure from</h2><p>With the camera, tap the picture to measure one spot, such as a face.</p><div class="srcs">${(Native.on?`<button id="cam-on" data-act="camera" aria-pressed="${cam.on&&cam.mode==='ref'}">Camera</button>${cam.hasLight?`<button id="cm-inc" data-cammode="inc" aria-pressed="${cam.on&&cam.mode==='inc'}">Light sensor</button>`:''}`:'')+`<button id="pickphoto" data-act="photo" aria-pressed="${!!photo}">Use my photo</button>`+Object.entries(SCENES).map(([k,s])=>`<button id="sc-${k}" data-scene="${k}" aria-pressed="${!photo&&!cam.on&&S.scene===k}">${s.name}</button>`).join('')}</div><button class="ghost" id="close" data-act="close">Back to the meter</button>`;
 $('sheet').hidden=false;$('main').inert=true;$('sheet').scrollTop=0;$('close').focus({preventScroll:true})}
const views={
meter:{
 shell:()=>`<div class="fit"><div class="vf"><div class="img" data-part="vf" id="vf"></div></div>
 <div class="read"><div class="ev" data-part="ev"></div><button id="source" data-act="source" data-part="source" aria-label="Change where the reading comes from"></button><button id="hold" data-act="hold" data-part="hold"></button></div>
 <div class="pad"><div class="fx" data-part="fx" role="group" aria-label="What do you want?"></div>
 <div class="trio" data-part="trio"></div><div class="note" data-part="note"></div>
 <button class="big red" id="use" data-act="sheet">Set these on my DSLR</button>
 <button class="about" id="about" data-act="about" data-part="about"></button></div></div>
 <div class="mini num" data-part="mini"></div><div class="pad" id="shot"><h3>About the shot</h3><p class="mute" data-part="hint"></p><div data-part="why"></div><div data-part="warn"></div>
 <label>Lens<select id="lens" data-set="lens">${opts(S.lenses.map((l,i)=>[i,l.name]),S.lens)}</select></label>
 <div data-part="zoom"></div>
 <label>Your subject is<select id="move" data-set="move">${opts(Object.entries(MOVES).map(([k,m])=>[k,m.name]),S.move)}</select></label>
 <label for="dist"><span class="row"><span>Distance to subject</span><span data-part="distv"></span></span></label><input type="range" id="dist" min="-3" max="17" step="1" value="${Math.round(Math.log2(S.dist)*3)}">
 <p class="mute" data-part="dof"></p>
 <label for="comp"><span class="row"><span>Brighter or darker than metered</span><span data-part="compv"></span></span></label><input type="range" id="comp" min="-9" max="9" step="1" value="${S.comp}">
 <label class="tog"><input type="checkbox" id="tripod"${S.tripod?' checked':''}>Camera is on a tripod</label>
 ${cam.on||photo?'':`<div class="sec"><h3>Change the light</h3><p class="mute">${Native.on?'This is a drawn sample scene. Tap its name under the picture and choose Camera to measure real light.':'Only in this preview, where drawn scenes stand in for your camera.'}</p></div>
 <label for="light"><span class="row"><span>Light in the scene</span><span data-part="lightv"></span></span></label><input type="range" id="light" min="-15" max="6" step="1" value="${S.light*3}">`}</div>`,
 parts(){const r=result(),w=warnings(r),d=depth(S.focal,r.a,S.dist,BODIES[S.body].crop);
  const shown=photo||cam.on?null:{...sc(),ev:sc().ev+S.light+S.cal/3};
  return{vf:cam.on?camView():photo?`<img src="${photo.url}" alt="Your photo">`:pic(shown,r,{focal:S.focal,dist:S.dist,crop:BODIES[S.body].crop,tripod:S.tripod,is:lens().is,spot:S.spot&&[S.spot.x,S.spot.y]}),
  ev:`<b class="num">EV ${cam.on&&S.hold==null&&camEV()==null?'–':EV().toFixed(1)}</b><span>${S.hold!=null?'Reading held':cam.on?(cam.mode==='inc'?'Light sensor':cam.spot?SPOT:'Whole scene'):photo?'Your photo':S.spot?SPOT:'Whole scene'}</span>`,
  hold:S.hold!=null?'Release':'Hold',
  source:`<span>${cam.on?(cam.mode==='inc'?'Light sensor':'Camera'):photo?'My photo':sc().name}</span>`,
  hint:cam.on?camHint():photo?`Your phone took this at f/${+photo.n.toFixed(1)}, ${photo.t<1?'1/'+Math.round(1/photo.t):photo.t} s, ISO ${photo.iso}. That gives the light level.`:'Tap the picture to measure one spot, such as a face. Tap Spot ✕ to measure the whole scene again.',
  fx:Object.entries(EFFECTS).map(([k,e])=>`<button id="fx-${k}" data-fx="${k}" aria-pressed="${S.effect===k}">${e.name}</button>`).join(''),
  trio:trio(r,r.manual?null:EFFECTS[S.effect].lead),
  why:`<p>${why(r)}</p>`,mini:`<span>${fA(r.a)}</span><span>${fT(r.t)}</span><span>${fS(r.s)}</span>`,
  // one line of advice, always the same height so the picture doesn't jump
  note:`<p>${w.length?`<b>${w[0][0]}.</b> ${w[0][1]}`:r.manual?'You changed these. The others moved to keep the same brightness.':why(r)}</p>${r.manual?'<button class="link" id="auto" data-act="auto">Reset</button>':w.length>1?`<button class="link" id="more" data-act="about">${w.length-1} more</button>`:''}`,
  about:`<span>${lens().f1===lens().f2?'':S.focal+' mm, '}${esc(lens().name)}. ${MOVES[S.move].name}, ${metres(S.dist)} away${S.tripod?', tripod':''}</span><b>Change</b>`,
  warn:w.map(([a,b])=>`<p class="warn"><b>${a}</b>${b}</p>`).join('<br>').replace(/<br>/g,'<div style="height:8px"></div>'),
  zoom:lens().f1===lens().f2?'':`<label for="focal"><span class="row"><span>Zoom</span><span id="focalv">${S.focal} mm</span></span></label><input type="range" id="focal" min="${lens().f1}" max="${lens().f2}" value="${S.focal}">`,
  distv:metres(S.dist),dof:`Sharp from ${metres(d.near)} to ${metres(d.far)}.`,compv:signed(S.comp),lightv:signed(Math.round(S.light*3))}}},

learn:{
 shell:()=>S.lesson==='_progress'?progressShell():S.lesson?lessonShell(LESSONS.find(l=>l.id===S.lesson)):head('Learn',`${LESSONS.length} short lessons, from first steps to full recipes. Each ends with photos to take, on your DSLR or your phone.`)+`<div class="pad"><div data-part="prog"></div>${GROUPS.map(([g,ids])=>`<h3 class="grp">${g}</h3><ul class="list">${ids.map(i=>LESSONS.find(l=>l.id===i)).map(l=>`<li><button data-lesson="${l.id}"><span class="th">${thumb(l)}</span><span><b>${l.title}${paid.mark('lessons',l.id)}</b><small>${S.done[l.id]?(S.shot[l.id]?'Done, photo taken':'Lesson done, photo to take'):l.min+' min'}</small></span></button></li>`).join('')}</ul>`).join('')}</div>`,
 parts(){if(S.lesson==='_progress')return progressParts();if(!S.lesson){const n=LESSONS.filter(l=>S.done[l.id]).length;return{prog:`<p class="row"><span>${n} of ${LESSONS.length} lessons done</span></p><div class="bar"><i style="width:${n/LESSONS.length*100}%"></i></div><button class="ghost" id="myprog" data-act="progress" style="margin-top:14px">My photos and progress${Photos.list.length?` (${Photos.list.length})`:''}</button>`}}
  const l=LESSONS.find(l=>l.id===S.lesson),p={};
  if(l.demo?.ball)p.demo=ball(S.demo.v??40);
  else if(l.demo?.draw){const r=DRAW[l.demo.draw](S.demo.v??l.demo.start);p.demo=r.svg;p.demov=r.label}
  else if(l.demo){p.demo=demoPic(l);p.demov=demoX(l).label}
  p.quiz=l.o.map((o,i)=>`<button class="opt ${S.answer!=null?(i===l.r?'r':i===S.answer?'w':''):''}" id="o${i}" data-ans="${i}">${o}</button>`).join('')+(S.answer!=null?`<p style="margin-top:10px"><b class="${S.answer===l.r?'good':'bad'}">${S.answer===l.r?'Correct.':'Not quite.'}</b> ${l.why}</p>`:'');
  Object.assign(p,shootParts(l));
  const i=LESSONS.indexOf(l);p.next=S.done[l.id]&&LESSONS[i+1]?`<button class="big" data-lesson="${LESSONS[i+1].id}" id="next">Next: ${LESSONS[i+1].title}</button>`:'';return p}},

practice:{
 shell(){if(!S.task)return head('Practice','Set the camera yourself and see the photo you would get.')+`<div class="pad">${testCard()}<h3 class="grp">Practise without a clock</h3><ul class="list">${TASKS.map(t=>`<li><button data-task="${t.id}"><span class="th">${pic(taskScene(t),t.start,{tripod:t.tripod||t.pan,pan:t.pan,focal:t.start.f})}</span><span><b>${t.title}${paid.mark('tasks',t.id)}</b><small>${S.tasks[t.id]?'Solved':'Not solved yet'}${S.best[t.id]?`, best ${secsT(S.best[t.id])}`:''}</small></span></button></li>`).join('')}</ul></div>`;
  const t=TASKS.find(t=>t.id===S.task),x=S.try;
  return `<div class="fit prac${x.l||x.k?' lensed':''}${x.k?' lamps':''}${x.k&&S.checked?' tight':''}"><div class="vf"><div class="img" data-part="vf" style="cursor:default"></div></div>${S.checked?'<div class="pad" data-part="res" tabindex="0"></div>':`<div class="pad"><div><div class="row"><h3>${t.title}</h3><button class="link" data-act="tasks">${test?'End test':'All shots'}</button></div><p class="brief">${t.brief}</p></div>
  <div class="scale" data-part="scale" role="img" aria-label="${x.k?'Flash meter':'Your camera’s meter'}"></div>
  ${x.l?`<div class="kit" role="group" aria-label="Lens">${Object.entries(KIT).map(([k,l])=>`<button id="kit-${k}" data-kit="${k}" aria-pressed="${x.l===k}"><b>${l.name}</b><small>${l.f1===l.f2?l.f1:l.f1+'–'+l.f2} mm</small></button>`).join('')}</div>
  <div class="slide"${KIT[x.l].f1===KIT[x.l].f2?' style="visibility:hidden"':''}><label for="try-f">Zoom</label><input type="range" id="try-f" min="70" max="300" step="5" value="${x.f}"><b class="num" data-part="vmm"></b></div>`:''}
  ${x.k?`<p class="say" data-part="say" aria-live="polite"></p><div class="kit" role="group" aria-label="Light">${t.lights.map(k=>`<button id="light-${k}" data-light="${k}" aria-pressed="${x.k===k}"><b>${LIGHTS[k][0]}</b><small>${LIGHTS[k][1]}</small></button>`).join('')}</div>
  <div class="slide"><label for="try-p">Power</label><input type="range" id="try-p" min="-21" max="0" step="3" value="${x.p}"><b class="num" data-part="vp"></b></div>`:''}
  ${[['a','Aperture',x.l?kitMin(x):t.a0??9,27],['t','Shutter',T0,39],['s','ISO',0,24]].map(([k,n,lo,hi])=>`<div class="slide"><label for="try-${k}">${n}</label><input type="range" id="try-${k}" min="${lo}" max="${hi}" value="${x[k]}"><b class="num" data-part="v${k}"></b></div>`).join('')}
  <button class="big red" id="shoot" data-act="shoot">Take the photo${test?`<span class="clock num" aria-hidden="true">${clockT()}</span>`:''}</button></div>`}</div>`},
 parts(){if(!S.task)return{};const t=TASKS.find(t=>t.id===S.task),s=taskScene(t),x=S.try,m=clamp(s.studio?-offBy(s,x):setEV(x)-s.ev,-3.4,3.4);
  return{vf:pic(s,x,{tripod:t.tripod||t.pan,pan:t.pan,focal:x.f}),vmm:x.f+' mm',vp:fP(x.p),say:s.studio?studioNote(s,x):'',va:fA(x.a),vt:s.studio&&x.t>SYNC?`<span class="bad">${fT(x.t)}</span>`:fT(x.t),vs:fS(x.s).slice(4),
  scale:Array.from({length:19},(_,i)=>`<i class="${i%3?'s':''}" style="left:${i/18*100}%"></i>`).join('')+[-3,-2,-1,0,1,2,3].map(n=>`<span style="left:${(n+3)/6*100}%">${n>0?'+'+n:String(n).replace('-','−')}</span>`).join('')+`<u style="left:${clamp((-m+3)/6*100,-2,102)}%"></u>`,
  res:S.checked?judge(t,s,x):''}}},

gear:{
 shell:()=>gearPage()??head('My gear','The app only suggests settings your camera and lenses can use.')+`<div class="pad"><button class="ghost next" id="orders" data-act="orders"><span>Orders and deliveries<small>${((n,w)=>[n&&n+' not shipped',w&&w+' on the way'].filter(Boolean).join(', ')||(S.orders.length?'Nothing on the way':'Log a purchase and tick it when it arrives'))(...['new','way'].map(k=>S.orders.filter(o=>o.status===k).length))}</small></span></button>
 <button class="ghost next" id="calc" data-act="calc"><span>Crop sensor calculator<small>See what a lens looks like on your camera</small></span></button>
 <p class="fld">Theme</p><div class="seg" role="group" aria-label="Theme">${[['light','Light'],['dark','Dark']].map(([k,n])=>`<button id="th-${k}" data-theme-to="${k}" aria-pressed="${isDark()===(k==='dark')}">${n}</button>`).join('')}</div>
 <label>Camera<select id="body" data-set="body">${opts(Object.entries(BODIES).map(([k,b])=>[k,b.name]),S.body)}</select></label>
 <div class="two"><label>Lowest ISO<select id="sMin" data-set="sMin">${opts([-3,0,3].map(s=>[s,fS(s).slice(4)]),S.sMin)}</select></label><label>Highest ISO you accept<select id="sMax" data-set="sMax">${opts([12,15,18,21,24,27].map(s=>[s,fS(s).slice(4)]),S.sMax)}</select></label></div>
 <label>Fastest shutter speed<select id="tMax" data-set="tMax">${opts([[36,'1/4000'],[39,'1/8000']],S.tMax)}</select></label>
 <div class="sec"><h3>Lenses</h3></div><div data-part="lenses"></div>${extras().length?`<div class="sec"><h3>Other gear</h3></div><div>${extras().map(o=>`<div class="saved"><span>${esc(o.name)}${o.type==='lens'?'<br><small class="mute">Add its length and f-number to use it on the Meter screen.</small>':''}</span><button class="link" data-order="${o.id}">Details</button></div>`).join('')}</div>`:''}
 <p class="fld">Add a lens</p><div class="two"><label>Shortest, mm<input type="number" id="l-f1" min="8" max="800" placeholder="100"></label><label>Longest, mm<input type="number" id="l-f2" min="8" max="800" placeholder="100"></label></div>
 <div class="two"><label>Widest f-number<input type="number" id="l-n1" min="1" max="8" step="0.1" placeholder="2.8"></label><label>At longest zoom<input type="number" id="l-n2" min="1" max="8" step="0.1" placeholder="2.8"></label></div>
 <label class="tog"><input type="checkbox" id="l-is">Has image stabilisation</label><button class="ghost" id="addlens" data-act="addlens">Add lens</button>
 ${paid.card()}<div class="sec"><h3>Match the meter to your DSLR</h3></div><p>Point the phone and the DSLR at the same plain wall. Hold the reading here, then enter what the DSLR’s own meter suggests.</p>
 <div class="three"><label>Aperture<select id="cal-a">${opts(AP.slice(0,28).map((_,i)=>[i,fA(i)]),S.calIn.a)}</select></label><label>Shutter<select id="cal-t">${opts(SH.map((n,i)=>[i+T0,n]),S.calIn.t)}</select></label><label>ISO<select id="cal-s">${opts(IS.map((n,i)=>[i+S0,n.toLocaleString('en-US')]),S.calIn.s)}</select></label></div>
 <div data-part="cal"></div>
 <div class="sec"><h3>Saved settings</h3></div><div data-part="saved"></div></div>`,
 parts(){if(S.page==='form'&&S.draft)return{rcpt:thumbs(S.draft.id)||'<p class="mute" style="grid-column:1/-1">None yet. A photo or a screenshot of the email works.</p>'};if(gearPage())return{};const raw=rawEV(),off=Math.round((setEV(S.calIn)-raw)*3),big=Math.abs(off)>9;
  return{lenses:S.lenses.map((l,i)=>`<div class="saved"><span>${esc(l.name)}</span>${order(l.order)?`<button class="link" data-order="${l.order}" aria-label="Purchase details for ${esc(l.name)}">Details</button>`:''}${S.lenses.length>1?`<button class="link" id="rm${i}" data-rm="${i}" aria-label="Remove ${esc(l.name)}">Remove</button>`:''}</div>`).join(''),
  cal:`<p>The phone reads EV ${raw.toFixed(1)} and your DSLR reads EV ${setEV(S.calIn).toFixed(1)}. ${big?'<span class="bad">That is more than 3 stops apart, so check that both point at the same thing.</span>':`The difference is <b>${signed(off)}</b>.`}</p><p class="mute">${S.cal?`Correction in use: ${signed(S.cal)}.`:'No correction in use.'}</p><button class="ghost" id="calon" data-act="calon"${big?' disabled':''}>Use this correction</button>${S.cal?'<button class="link" id="caloff" data-act="caloff">Remove correction</button>':''}`,
  saved:S.saved.length?S.saved.map((s,i)=>`<div class="saved"><span><b class="num">${esc(s.v)}</b><br><small class="mute">${esc(s.n)}</small></span><button class="link" id="ds${i}" data-ds="${i}">Delete</button></div>`).join(''):'<p class="mute">Settings you save from the Meter screen appear here.</p>'}}}
};
// ---- crop sensor calculator: what a lens looks like on another sensor size
const SENSORS=[['1.5','APS-C: Nikon DX, Sony, Fujifilm, Pentax (1.5×)'],['1.6','APS-C: Canon (1.6×)'],['1.3','APS-H: older Canon 1D (1.3×)'],['2','Micro Four Thirds (2×)'],['2.7','1-inch sensor (2.7×)']];
const COMMON=[8,10,12,14,16,18,20,24,28,35,40,50,60,85,100,135,200,300,400,500,600,800];
const calc=()=>S.calc??={way:'have',k:S.body==='c'?'1.6':'1.5',f1:'50',f2:'',n:''};
const num=s=>parseFloat(String(s).replace(',','.')),mmR=v=>v<10?+v.toFixed(1):Math.round(v);
function calcOut(){const c=calc(),k=+c.k,f1=num(c.f1),f2=c.f2===''?f1:num(c.f2),n=num(c.n);
 if(!(f1>=1&&f1<=2000))return{bad:'Enter a lens length from 1 to 2000 mm.'};
 if(!(f2>=f1&&f2<=2000))return{bad:'The longest length must be the bigger number.'};
 if(c.n!==''&&!(n>=.7&&n<=64))return{bad:'Enter an f-number from 0.7 to 64.'};
 return{k,f1,f2,n:c.n===''?null:n,zoom:f2>f1}}
const span=(a,b)=>mmR(a)===mmR(b)?`${mmR(a)} mm`:`${mmR(a)}–${mmR(b)} mm`;
const kindOf=f=>f<24?'Very wide':f<35?'Wide':f<=60?'Standard, close to how we see':f<=135?'Portrait length':f<=300?'Telephoto':'Long telephoto';
const angle=f=>Math.round(2*Math.atan(18/f)*180/Math.PI)+'°';
const cropPic=k=>{const w=400/k,h=300/k,x=200-w/2,y=150-h/2,s=SCENES.street;return `<svg viewBox="0 0 400 300" role="img" aria-label="The bright frame is the part of the picture a ${k}× sensor records">${s.bg}${s.sub}<path fill-rule="evenodd" d="M0 0h400v300H0zM${x} ${y}v${h}h${w}v${-h}z" fill="#000" opacity=".68"/><rect x="${x+1.5}" y="${y+1.5}" width="${w-3}" height="${h-3}" fill="none" stroke="#fff" stroke-width="3"/></svg>`};
function calcShell(){const c=calc(),have=c.way==='have';
 return `<div class="pad calc"><button class="link" data-act="alltools">All tools</button><h2 style="font-size:32px;margin:0">Crop sensor calculator</h2>
 <div class="seg" role="group" aria-label="What to work out">${[['have','I have a lens'],['want','I want a view']].map(([k,n])=>`<button id="cw-${k}" data-calcway="${k}" aria-pressed="${c.way===k}">${n}</button>`).join('')}</div>
 <label>Your camera’s sensor<select id="c-k">${opts(SENSORS,c.k)}</select></label>
 <div class="${have?'three':'two'}"><label>${have?'Lens, mm':'Full-frame mm'}<input type="text" inputmode="decimal" id="c-f1" value="${esc(c.f1)}"></label><label>Zoom to<input type="text" inputmode="decimal" id="c-f2" value="${esc(c.f2)}" placeholder="None"></label>${have?`<label>f-number<input type="text" inputmode="decimal" id="c-n" value="${esc(c.n)}" placeholder="Any"></label>`:''}</div>
 <div data-part="calc" aria-live="polite"></div>
 <div class="demo"><div class="img" data-part="calcpic"></div><div class="in"><p class="mute">The full picture is what a full-frame camera sees. The bright frame is what your sensor records with the same lens.</p></div></div>
 <div class="sec"><h3>My lenses on this sensor</h3></div><div data-part="calclens"></div>
 <p class="mute">These use standard crop factors. Cameras differ slightly, so treat the results as close, not exact.</p></div>`}
function calcParts(){const c=calc(),r=calcOut(),k=+c.k;let out;
 if(r.bad)out=`<p class="bad">${r.bad}</p>`;
 else if(c.way==='have'){const a=r.f1*k,b=r.f2*k;
  out=`<div class="rec"><p>${span(r.f1,r.f2)} on your camera looks like</p><p class="time num">${span(a,b)}</p><p class="mute">on a full-frame camera</p>
  <div><span>Kind of view</span><b>${kindOf(a)}${r.zoom&&kindOf(a)!==kindOf(b)?' to '+kindOf(b).toLowerCase():''}</b></div><div><span>Width of view</span><b>${angle(a)}${r.zoom?' to '+angle(b):''}</b></div>
  <div><span>Slowest by hand</span><b>${fT(clamp(handT(r.f2,k),T0,39))}${r.zoom?' at '+mmR(r.f2)+' mm':''}</b></div>
  ${r.n?`<div><span>Exposure</span><b>Still f/${r.n}</b></div><div><span>Background blur</span><b>Like f/${+(r.n*k).toFixed(1)}</b></div>`:''}</div>`}
 else{const a=r.f1/k,b=r.f2/k,near=COMMON.reduce((p,v)=>Math.abs(Math.log(v/a))<Math.abs(Math.log(p/a))?v:p);
  out=`<div class="rec"><p>For the view of ${span(r.f1,r.f2)} on full frame, use</p><p class="time num">${span(a,b)}</p><p class="mute">on your camera</p>
  ${r.zoom?'':`<div><span>Closest common lens</span><b>${near} mm, looks like ${mmR(near*k)} mm</b></div>`}<div><span>Kind of view</span><b>${kindOf(r.f1)}${r.zoom&&kindOf(r.f1)!==kindOf(r.f2)?' to '+kindOf(r.f2).toLowerCase():''}</b></div></div>`}
 return{calc:out,calcpic:cropPic(k),calclens:S.lenses.map((l,i)=>`<div class="saved"><span>${esc(l.name)}<br><small class="mute">Looks like ${span(l.f1*k,l.f2*k)}</small></span><button class="link" id="cl${i}" data-calclens="${i}" aria-label="Use ${esc(l.name)} in the calculator">Use</button></div>`).join('')}}

// ---- orders and deliveries
const ORDER=[['store','Shop','text','Shop name or website'],['price','Price paid','text','899.00'],['orderNo','Order number','text',''],['receiptNo','Receipt or invoice number','text',''],['ordered','Date ordered','date',''],['shipped','Date shipped','date',''],['due','Expected delivery','date',''],['track','Tracking number or link','text',''],['refundBy','Refund or return by','date',''],['warranty','Warranty until','date',''],['notes','Notes','area','Serial number, who you spoke to, return terms']];
const order=id=>S.orders.find(o=>o.id===id),rcpts=id=>Photos.receipts.filter(p=>p.order===id);
const today=()=>{const d=new Date();return new Date(d.getTime()-d.getTimezoneOffset()*6e4).toISOString().slice(0,10)};
const daysTo=d=>Math.round((Date.parse(d)-Date.parse(today()))/864e5);
const nice=d=>new Date(d+'T00:00').toLocaleDateString(undefined,{day:'numeric',month:'short',year:'numeric'});
const money=v=>/^[\d.,\s]+$/.test(v)?'$'+v.trim():v;
const shown=(o,k)=>k==='price'?money(o[k]):ORDER.find(f=>f[0]===k)[2]==='date'?nice(o[k]):o[k];
// "Canon EF 24-70mm f/2.8L IS" gives the length, widest f-number and stabilisation
function readLens(s){const f=s.match(/(\d{1,3})(?:\s*(?:mm)?\s*[-–]\s*(\d{1,3}))?\s*mm/i),n=s.match(/(?:(?:^|[^a-z])f\s*\/?\s*|1:)(\d+(?:\.\d+)?)(?![\d.]*\s*mm)(?:\s*[-–]\s*(\d+(?:\.\d+)?))?/i);
 return{f1:f?f[1]:'',f2:f&&f[2]||'',n1:n?n[1]:'',n2:n&&n[2]||'',is:/\b(IS|VR|OS|VC|OSS|OIS)\b/.test(s)||/stabili[sz]/i.test(s)}}
function lensOf(o){const v=k=>parseFloat(o[k]),f1=v('f1'),f2=v('f2')||f1,n1=v('n1'),n2=v('n2')||n1;
 return f1>=8&&f2>=f1&&f2<=800&&n1>=1&&n1<=8&&n2>=n1&&n2<=8?{f1,f2,n1,n2,is:!!o.is}:null}
function dropLens(i){S.lenses.splice(i,1);setLens(i<S.lens?S.lens-1:Math.min(S.lens,S.lenses.length-1))}
// keep the lens list in step with an order: there once it arrives, gone if it is unticked or returned
function syncGear(o){const i=S.lenses.findIndex(l=>l.order===o.id),l=o.type==='lens'&&o.status==='here'&&!o.gone&&lensOf(o);
 if(l){l.name=o.name;l.order=o.id;if(i<0)S.lenses.push(l);else{S.lenses[i]=l;if(i===S.lens)setLens(i)}}
 else if(i>=0){if(S.lenses.length>1)dropLens(i);else delete S.lenses[i].order}}
const extras=()=>S.orders.filter(o=>o.status==='here'&&!o.gone&&!S.lenses.some(l=>l.order===o.id));
function when(o){
 if(o.status==='returned')return'Returned';
 if(o.status==='here'){if(!o.refundBy)return'Arrived'+(o.arrived?' '+nice(o.arrived):'');const n=daysTo(o.refundBy);return n<0?`Refund period ended ${nice(o.refundBy)}`:`Refund until ${nice(o.refundBy)}${n<15?n===0?', last day today':`, ${n} day${n>1?'s':''} left`:''}`}
 const s=o.status==='new'?'Not shipped yet':'On its way';if(!o.due)return s;const n=daysTo(o.due);return n<0?`${s}, late, expected ${nice(o.due)}`:n===0?`${s}, expected today`:`${s}, expected ${nice(o.due)}`}
const orderRow=o=>`<div class="ord"><input type="checkbox" id="ar-${o.id}" data-arrive="${o.id}"${o.status==='here'?' checked':''}${o.status==='returned'?' disabled':''} aria-label="${esc(o.name)} has arrived"><button id="od-${o.id}" data-order="${o.id}"><b>${esc(o.name)}</b><small>${[o.store,o.price&&money(o.price)].filter(Boolean).map(esc).join(', ')}</small><small class="${(o.status==='way'||o.status==='new')&&o.due&&daysTo(o.due)<0?'bad':''}">${when(o)}</small></button>${o.status==='new'?`<button class="ghost ship" id="sh-${o.id}" data-ship="${o.id}" aria-label="${esc(o.name)} has shipped">Shipped</button>`:''}</div>`;
function ordersShell(){const by=s=>S.orders.filter(o=>o.status===s),part=(t,l)=>l.length?`<div class="sec"><h3>${t}</h3></div><div>${l.map(orderRow).join('')}</div>`:'';
 const soon=s=>by(s).sort((a,b)=>(a.due||'9').localeCompare(b.due||'9'));
 return `<div class="pad"><button class="link" data-act="orderup">My gear</button><h2 style="font-size:32px;margin:0">Orders and deliveries</h2>
 <button class="big red" id="neworder" data-act="neworder">${S.draft&&!order(S.draft.id)?'Continue your order':'Add an order'}</button>
 ${S.orders.length?`<p class="mute">Tap Shipped when the shop sends it. Tick it when it arrives and it moves to My gear.</p>`:'<p>Log what you buy online, with the price, receipt number and refund date. Tick it when it arrives and it moves to My gear.</p>'}
 ${part('Ordered, not shipped',soon('new'))}${part('Shipped, on the way',soon('way'))}${part('Arrived, in My gear',by('here'))}${part('Returned',by('returned'))}
 <p class="mute">Orders and receipts are kept on this phone only. Keep the shop’s emails too, because removing the app deletes them.</p></div>`}
const thumbs=id=>rcpts(id).map((p,i)=>`<button data-receipt="${p.id}" aria-label="Open receipt ${i+1}"><img src="${Photos.url(p)}" alt="Receipt ${i+1}"></button>`).join('');
function orderShell(o){const L=o.type==='lens'&&!lensOf(o);
 return `<div class="pad"><button class="link" data-act="orderup">All orders</button><h2 style="font-size:28px;margin:0">${esc(o.name)}</h2><p>${when(o)}</p>
 ${o.status==='returned'?'':`<div class="seg three3" role="group" aria-label="Order status">${[['new','Ordered'],['way','On the way'],['here','Arrived']].map(([k,n])=>`<button id="st-${k}" data-status="${k}" aria-pressed="${o.status===k}">${n}</button>`).join('')}</div>`}
 ${L?'<p class="warn"><b>Add the lens details</b>The meter needs its length in mm and widest f-number. Tap Edit to add them.</p>':''}
 <div class="rec"><h3>Purchase details</h3>${ORDER.filter(([k])=>o[k]).map(([k,n])=>`<div><span>${n}</span><b>${k==='track'&&/^https:\/\/\S+$/i.test(o[k])?`<a href="${esc(o[k])}" target="_top" rel="noopener">Open tracking</a>`:esc(shown(o,k))}</b></div>`).join('')||'<p style="padding-bottom:8px">Nothing added yet. Tap Edit to add the price, receipt number and more.</p>'}</div>
 ${rcpts(o.id).length?`<div class="gal rc">${thumbs(o.id)}</div>`:''}
 <div class="two"><button class="ghost" id="editorder" data-act="editorder">Edit</button><button class="ghost" id="copyorder" data-act="copyorder">Copy details</button></div>
 ${o.status==='here'?'<button class="ghost" id="returned" data-act="returned">I returned this</button>':o.status==='returned'?'<button class="ghost" id="unreturn" data-act="unreturn">I still have this</button>':''}
 <button class="link bad" id="delorder" data-act="delorder">Delete this order</button></div>`}
function orderForm(){const d=S.draft,old=order(d.id),v=k=>esc(d[k]??''),num=(k,n,p)=>`<label>${n}<input type="text" inputmode="decimal" id="o-${k}" value="${v(k)}" placeholder="${p}"></label>`;
 return `<div class="pad"><h2 style="font-size:30px;margin:0">${old?'Edit order':'Add an order'}</h2>
 <div class="seg">${[['lens','Lens'],['other','Other gear']].map(([k,n])=>`<button id="ot-${k}" data-otype="${k}" aria-pressed="${d.type===k}">${n}</button>`).join('')}</div>
 <label>What did you buy?<input type="text" id="o-name" value="${v('name')}" placeholder="${d.type==='lens'?'Canon EF 50mm f/1.8 STM':'Tripod, filter, camera bag'}" autocomplete="off"></label>
 ${d.type==='lens'?`<div class="two">${num('f1','Shortest, mm','50')}${num('f2','Longest, mm','Zooms only')}</div><div class="two">${num('n1','Widest f-number','1.8')}${num('n2','At longest zoom','If different')}</div><label class="tog"><input type="checkbox" id="o-is"${d.is?' checked':''}>Has image stabilisation</label>`:''}
 ${ORDER.map(([k,n,t,p])=>`<label>${n}${t==='area'?`<textarea id="o-${k}" rows="3" placeholder="${p}">${v(k)}</textarea>`:`<input type="${t}" id="o-${k}" value="${v(k)}" placeholder="${p}"${k==='price'?' inputmode="decimal"':''} autocomplete="off">`}</label>`).join('')}
 <div><p class="fld">Photos of the receipt</p><div class="gal rc" data-part="rcpt"></div><div class="two" style="margin-top:8px"><button class="ghost" id="rc-cam" data-rcpt="cam">Take photo</button><button class="ghost" id="rc-lib" data-rcpt="lib">Choose</button></div></div>
 <button class="big red" id="saveorder" data-act="saveorder">Save order</button><button class="ghost" id="cancelorder" data-act="cancelorder">Cancel</button></div>`}
const gearPage=()=>S.page==='form'&&S.draft?orderForm():S.page==='list'?ordersShell():order(S.page)?orderShell(order(S.page)):null;
const goGear=(p,top=true)=>{S.page=p;open('gear',top)};
const ship=(id,on)=>{const o=order(id);o.status=on?'way':'new';if(on)o.shipped=o.shipped||today();else o.shipped='';o.arrived='';syncGear(o);goGear(S.page,false);
 toast(!on?'Moved back to Ordered.':o.track?'Marked as on the way.':'Marked as on the way. Tap the order, then Edit, to add a tracking number.')};
const arrive=(id,on)=>{const o=order(id);o.status=on?'here':o.shipped?'way':'new';o.arrived=on?today():'';o.gone=false;syncGear(o);goGear(S.page,false);
 toast(!on?o.status==='way'?'Moved back to On the way.':'Moved back to Ordered.':o.type==='lens'&&!lensOf(o)?'Moved to My gear. Add its length and f-number so the meter can use it.':o.type==='lens'?'Moved to My gear. You can now choose it on the Meter screen.':'Moved to My gear.')};
function viewReceipt(id){const p=Photos.receipts.find(p=>p.id===id);if(!p)return;viewing=id;sheetLabel('Receipt');
 $('sheet').innerHTML=`<h2 style="font-size:26px;margin-bottom:12px">Receipt</h2><img src="${Photos.url(p)}" alt="Receipt" style="width:100%;border-radius:10px;display:block"><button class="big" id="close" data-act="close">Close</button><button class="ghost" data-act="delreceipt">Delete photo</button>`;
 $('sheet').hidden=false;$('main').inert=true;$('sheet').scrollTop=0;$('close').focus({preventScroll:true})}
async function addReceipts(files,id){let ok=0;for(const f of files)try{await Photos.add(f,{order:id});ok++}catch{}
 paint();toast(!ok?'That photo couldn’t be opened.':Photos.temp?'Added, but storage is blocked, so it will be lost when you close the app.':ok>1?`${ok} photos added.`:'Photo added.')}
const orderText=o=>[o.name,...ORDER.filter(([k])=>o[k]).map(([k,n])=>`${n}: ${shown(o,k)}`)].join('\n');
let sureDel=null;
const orderActs={
 orders(){goGear('list')},orderup(){goGear(S.page==='list'?null:'list')},
 neworder(){if(!S.draft||order(S.draft.id))S.draft={id:Date.now().toString(36)+Math.random().toString(36).slice(2,6),type:'lens',status:'new',ordered:today()};goGear('form')},
 editorder(){S.draft={...order(S.page)};goGear('form')},
 async cancelorder(){const d=S.draft,old=order(d.id);S.draft=null;goGear(old?d.id:'list');if(!old)for(const p of rcpts(d.id))await Photos.remove(p.id)},
 saveorder(){const d=S.draft;d.name=(d.name||'').trim();if(!d.name){$('o-name').focus();return toast('Enter what you bought.')}
  if(d.type==='lens'&&['f1','f2','n1','n2'].some(k=>d[k])&&!lensOf(d)){$('o-f1').focus();return toast('Check the lens length and widest f-number, such as 50 and 1.8.')}
  const i=S.orders.findIndex(o=>o.id===d.id);if(i<0)S.orders.unshift(d);else S.orders[i]=d;syncGear(d);S.draft=null;goGear(i<0?'list':d.id);toast('Order saved.')},
 returned(){const o=order(S.page);o.status='returned';syncGear(o);goGear(o.id);toast('Marked as returned and removed from My gear.')},
 unreturn(){arrive(S.page,true)},
 async delorder(){const id=S.page;if(sureDel!==id){sureDel=id;$('delorder').textContent='Tap again to delete the order and its receipts';return}
  sureDel=null;const o=order(id),i=S.lenses.findIndex(l=>l.order===id);if(i>=0)delete S.lenses[i].order;S.orders=S.orders.filter(x=>x!==o);goGear('list');for(const p of rcpts(id))await Photos.remove(p.id);toast(i>=0?'Order deleted. The lens stays in My gear.':'Order deleted.')},
 async copyorder(){const t=orderText(order(S.page));let ok=false;try{await navigator.clipboard.writeText(t);ok=true}catch{const a=document.createElement('textarea');a.value=t;$('main').append(a);a.select();try{ok=document.execCommand('copy')}catch{}a.remove()}toast(ok?'Copied. Paste it into an email to the shop.':'This phone didn’t allow copying.')},
 async delreceipt(){await Photos.remove(viewing);shut();if(S.page==='form')paint();else goGear(S.page,false);toast('Photo deleted.')}
};
function lessonShell(l){return `<div class="pad"><button class="link" data-act="lessons">All lessons</button><h2 style="font-size:32px;margin:0">${l.title}</h2>${l.body.slice(0,2).map(p=>`<p>${p}</p>`).join('')}
 ${l.demo?`<div class="demo"><div class="img" data-part="demo"></div><div class="in"><label for="demo">${l.demo.cap}</label>${l.demo.ball?`<input type="range" id="demo" min="0" max="180" value="${S.demo.v??40}">`:l.demo.vary?`<input type="range" id="demo" min="${l.demo.from}" max="${l.demo.to}" value="${S.demo.v??l.demo.start}">`:''}<p class="row num" style="font-size:19px" data-part="demov"></p></div></div>`:''}
 ${l.recipe?`<div class="rec"><h3>Starting settings</h3>${l.recipe.map(([a,b])=>`<div><span>${a}</span><b>${b}</b></div>`).join('')}</div>`:''}<p>${l.body[2]}</p><div class="sec"><h3>Quick check</h3></div><p>${l.q}</p><div data-part="quiz"></div>
 <div class="sec"><h3>Take your photos</h3></div><div class="seg" data-part="cam"></div><p data-part="task"></p><div data-part="slots"></div><div data-part="meterlink"></div><div data-part="cmp"></div><div data-part="next"></div></div>`}
const day=p=>new Date(p.at).toLocaleDateString(undefined,{day:'numeric',month:'short'});
const slotsOf=(id,by)=>by==='phone'&&SHOOTS[id].ps||SHOOTS[id].s;
const nameOf=p=>slotsOf(p.lesson,p.by)[p.slot]||'Photo';
const img=(p,alt)=>`<img src="${Photos.url(p)}" alt="${alt}">`;
const mine=(id,by)=>Photos.list.filter(p=>p.lesson===id&&(!by||p.by===by));
const PLAN=['plan','Plan it: sun, moon and Milky Way'],DOF=['dof','Open the depth of field tool'],LINK={raw:['sd','See how many photos fit on your card'],golden:PLAN,milkyway:PLAN,stars:['star','Work out the shutter speed for stars'],lenses:['fov','See what each lens fits in the frame'],power:['flash','Open the flash calculator'],flash:['flash','Open the flash calculator'],depth:DOF,landscapes:DOF,nd:['nd','Open the long exposure tool']};
function shootParts(l){
 const t=SHOOTS[l.id],by=S.cam,ph=mine(l.id,by),slots=slotsOf(l.id,by);
 const pickers=i=>by==='phone'?`<button class="ghost" id="tk${i}" data-shot="cam,${i}">Take photo</button><button class="link" id="ch${i}" data-shot="lib,${i}">Choose</button>`:`<button class="ghost" id="ch${i}" data-shot="lib,${i}">Add photo</button>`;
 return{cam:[['dslr','DSLR'],['phone','Phone camera']].map(([k,n])=>`<button id="by-${k}" data-cam="${k}" aria-pressed="${by===k}">${n}</button>`).join(''),
 task:by==='phone'?t.p:l.shoot+' Then copy the photos to this device and add them here.',
 slots:slots.map((n,i)=>{const all=ph.filter(p=>p.slot===i),p=all.at(-1);
  return `<div class="slot">${p?`<button class="th" id="vw${i}" data-view="${p.id}" aria-label="Open ${n}">${img(p,n)}</button>`:'<span class="th none"></span>'}<div><b>${n}</b><small>${p?(p.ex?expo(p.ex):'Added '+day(p))+(all.length>1?`, try ${all.length}`:''):'No photo yet'}</small></div><div class="btns">${pickers(i)}</div></div>`}).join('')+(Photos.temp?'<p class="mute">This browser is blocking storage, so photos last only until you close the page.</p>':''),
 meterlink:(l.id==='crop'?'<button class="ghost" id="opencalc" data-act="calc">Open the crop sensor calculator</button>':l.try?`<button class="ghost" id="tryit" data-task="${l.try}">Practise: ${TASKS.find(t=>t.id===l.try).title}</button>`:by==='dslr'?'<button class="ghost" id="tryfx" data-act="tryfx">Open the meter for this</button>':'')+(LINK[l.id]?`<button class="ghost" id="totool" data-tool="${LINK[l.id][0]}">${LINK[l.id][1]}</button>`:''),
 cmp:compareBox(ph,l)}}
function compareBox(ph,l){
 if(ph.length<2){
  const d=l?.demo;if(!d?.vary&&!d?.ball)return l?'<div class="sec"><h3>Compare</h3></div><p>Add two photos to see them side by side.</p>':'';
  const[x,y]=d.ball?[ball(10),ball(95)]:[demoPic(l,{f:35,n:0,w:32,d:0}[d.vary]??d.from),demoPic(l,{f:120,n:8,w:75,d:9,h:8,c:6}[d.vary]??d.to)];
  return `<div class="sec"><h3>Compare</h3></div><p>Add two photos to compare them here. This is a drawn example.</p>${frame(x,y,'Example 1','Example 2',4/3)}`}
 const latest=i=>ph.filter(p=>p.slot===i).at(-1),used=l?[0,1,2].map(latest).filter(Boolean):[];
 const da=used[0]&&used[1]?used[0]:ph[0],dn=used[0]&&used[1]?used[1]:ph.at(-1);
 const a=ph.find(p=>p.id===cmp.a)||da,b=ph.find(p=>p.id===cmp.b)||dn;
 const os=v=>opts(ph.map((p,i)=>[p.id,`${l?'':LESSONS.find(x=>x.id===p.lesson).title+': '}${nameOf(p)}, ${day(p)}${ph.some((q,j)=>j<i&&q.slot===p.slot&&q.lesson===p.lesson&&q.by===p.by)?' (again)':''}`]),v);
 return `<div class="sec"><h3>${l?'Compare':'Compare any two'}</h3></div><div class="cmpsel"><label>Before<select id="cmpa">${os(a.id)}</select></label><label>Now<select id="cmpb">${os(b.id)}</select></label></div>
 ${frame(img(a,'Before: '+nameOf(a)),img(b,'Now: '+nameOf(b)),'Before','Now',clamp(a.w/a.h,.8,1.8))}
 ${a===b?'':`<button class="big red" id="share" style="margin-top:12px" data-pair="${a.id},${b.id}">Share as one image</button>`}
 <div class="rec"><h3>What changed</h3>${a===b?'<p class="mute">Choose two different photos.</p>':differences(a,b).map(([n,v])=>`<div><span>${n}</span><b>${v}</b></div>`).join('')}</div>${l?`<p><b>Look for:</b> ${SHOOTS[l.id].look}</p>`:''}`}
function frame(x,y,n1,n2,ratio){
 const m=S.cmpMode;return `<div class="seg" style="margin:12px 0 8px">${[['slide','Slide'],['side','Side by side']].map(([k,n])=>`<button id="md-${k}" data-mode="${k}" aria-pressed="${m===k}">${n}</button>`).join('')}</div>${m==='slide'?
 `<div class="wipe" style="--w:${cmp.w}%;aspect-ratio:${ratio}"><div>${y}</div><div class="top">${x}</div><i></i><span>${n1}</span><span class="r">${n2}</span><input type="range" id="wipe" min="0" max="100" value="${cmp.w}" aria-label="Slide between the two photos"></div>`:
 `<div class="pair"><figure><div style="aspect-ratio:${ratio}">${x}</div><figcaption>${n1}</figcaption></figure><figure><div style="aspect-ratio:${ratio}">${y}</div><figcaption>${n2}</figcaption></figure></div>`}`}
function progressShell(){return `<div class="pad"><button class="link" data-act="lessons">All lessons</button><h2 style="font-size:32px;margin:0">My progress</h2><div data-part="sum"></div><div data-part="cmp"></div><div data-part="gal"></div></div>`}
function progressParts(){
 const ph=Photos.list,n=LESSONS.filter(l=>mine(l.id).length);
 return{sum:ph.length?`<p>${ph.length} photo${ph.length>1?'s':''} from ${n.length} lesson${n.length>1?'s':''}. ${ph.length>1?'The comparison starts with your first photo and your latest.':'Add one more to start comparing.'}</p>`:'<p>Photos you add in a lesson appear here, so you can compare your first with your latest. Repeat a lesson later and add new photos to see how far you’ve come.</p><button class="big" data-lesson="exposure" style="margin-top:14px">Start with the first lesson</button>',
 cmp:compareBox(ph,null),gal:n.map(l=>`<div class="sec"><h3>${l.title}</h3></div><div class="gal">${mine(l.id).map(p=>`<button data-view="${p.id}" id="g${p.id}">${img(p,nameOf(p))}<small>${nameOf(p)}<br>${day(p)}, ${p.by==='phone'?'phone':'DSLR'}</small></button>`).join('')}</div><button class="link" data-lesson="${l.id}">Open lesson</button>`).join('')}}
// ---- one image from two photos
let card={a:null,b:null,shape:'side',labels:true,blob:null,url:null},saver=null;
if(self.claude?.use)claude.use('downloads').then(d=>{saver=d;const s=$('savecard');if(s&&d)s.hidden=false}).catch(()=>{});
let cardRun=0;
async function drawCard(){
 const run=++cardRun;
 const{a,b,shape,labels}=card,side=shape==='side',W=side?1600:1080,gap=8,bar=labels?84:0,foot=92;
 const pw=side?(W-gap)/2:W,ph=p=>Math.round(pw/clamp(p.w/p.h,.75,1.8)),h=side?Math.min(ph(a),ph(b)):Math.min(Math.round((ph(a)+ph(b))/2),Math.floor((1920-foot-gap)/2-bar));
 const c=document.createElement('canvas');c.width=W;c.height=side?h+bar+foot:2*(h+bar)+gap+foot;
 const g=c.getContext('2d');g.fillStyle='#fff';g.fillRect(0,0,c.width,c.height);
 const font='"Barlow Semi Condensed",Barlow,system-ui,sans-serif';try{await document.fonts.load('600 40px "Barlow Semi Condensed"')}catch{}
 const im=await Promise.all([a,b].map(p=>createImageBitmap(p.blob)));
 [a,b].forEach((p,i)=>{const s=im[i],x=side?i*(pw+gap):0,y=side?0:i*(h+bar+gap),k=Math.max(pw/s.width,h/s.height),sw=pw/k,sh=h/k;
  g.drawImage(s,(s.width-sw)/2,(s.height-sh)/2,sw,sh,x,y,pw,h);
  if(labels){g.fillStyle='#161616';g.font=`600 38px ${font}`;g.textBaseline='middle';const t=nameOf(p);g.fillText(t,x+24,y+h+bar/2+2,pw-48);
   const tw=g.measureText(t).width;if(p.ex){g.font=`500 28px ${font}`;g.fillStyle='#5a5a56';const e=expo(p.ex),ew=g.measureText(e).width;if(tw+ew+76<pw){g.textAlign='right';g.fillText(e,x+pw-24,y+h+bar/2+3);g.textAlign='left'}}}});
 im.forEach(s=>s.close());
 const fy=c.height-foot;g.fillStyle='#111';g.fillRect(0,fy,W,foot);g.fillStyle='#b5480f';g.fillRect(0,fy,14,foot);g.fillStyle='#fff';g.textBaseline='middle';
 g.font=`600 38px ${font}`;const br='Equinox LM',bw=g.measureText(br).width;g.fillText(br,W-bw-28,fy+foot/2+2);
 const l1=LESSONS.find(l=>l.id===a.lesson).title,l2=LESSONS.find(l=>l.id===b.lesson).title;g.font=`500 32px ${font}`;g.fillText(l1===l2?l1:'My progress',38,fy+foot/2+2,W-bw-110);
 const blob=await new Promise(ok=>c.toBlob(ok,'image/jpeg',.92));if(run!==cardRun)return;card.blob=blob;if(card.url)URL.revokeObjectURL(card.url);card.url=URL.createObjectURL(card.blob);
 const el=$('cardimg');if(el){el.src=card.url;el.width=c.width;el.height=c.height}
}
const sendCard=how=>{if(!card.blob)return;const r=new FileReader();r.onload=()=>Native.post(how,{name:'equinox-lm-comparison.jpg',data:r.result.split(',')[1]});r.readAsDataURL(card.blob)};
const pressed=()=>document.querySelectorAll('[data-shape]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.shape===card.shape));
function shareSheet(pair){
 const[a,b]=pair.split(',').map(i=>Photos.list.find(p=>p.id===i));if(!a||!b)return;Object.assign(card,{a,b});sheetLabel('Share your comparison');
 $('sheet').innerHTML=`<h2 style="font-size:26px;margin-bottom:12px">Share your comparison</h2><div class="seg dark"><button data-shape="side" id="sh-side">Side by side</button><button data-shape="stack" id="sh-stack">One above the other</button></div>
 <img id="cardimg" alt="Your two photos joined into one image" style="width:100%;height:auto;max-height:46vh;object-fit:contain;display:block;margin:12px 0"><label class="tog"><input type="checkbox" id="cardlabels"${card.labels?' checked':''}>Show labels and camera settings</label>
 ${Native.on?`<button class="big red" id="sharecard" data-act="sharecard">Share</button>${Native.android?'<button class="ghost" id="savecard" data-act="savecard">Save to my photos</button>':''}`:`<button class="big" id="savecard" data-act="savecard"${saver?'':' hidden'}>Save image</button><p style="margin-top:12px;font-size:15px">Then post it to any social app. On a phone you can also press and hold the image. In the finished app, one tap will open your phone’s share menu.</p>`}<p style="font-size:14px;margin-top:8px">Location details from your photos are not included.</p><button class="ghost" data-act="close">Back</button>`;
 pressed();$('sheet').hidden=false;$('main').inert=true;$('sheet').scrollTop=0;$('sheet').focus();drawCard().catch(()=>toast('The image couldn’t be made. Try two other photos.'))}
function viewPhoto(id){const p=Photos.list.find(p=>p.id===id);if(!p)return;viewing=id;sheetLabel('Photo');
 $('sheet').innerHTML=`<h2 style="font-size:26px;margin-bottom:12px">${nameOf(p)}</h2><img src="${Photos.url(p)}" alt="${nameOf(p)}" style="width:100%;border-radius:10px;display:block"><p style="margin-top:12px">${LESSONS.find(l=>l.id===p.lesson).title}, ${day(p)}, ${p.by==='phone'?'phone camera':'DSLR'}</p><p>${p.ex?expo(p.ex):'This photo has no camera settings saved in it.'}</p><button class="big" data-act="close">Close</button><button class="ghost" data-act="del">Delete photo</button>`;
 $('sheet').hidden=false;$('main').inert=true;$('sheet').scrollTop=0;$('sheet').focus()}
async function addPhotos(files,to){
 const n=slotsOf(to.lesson,to.by).length;let ok=0;toast('Adding your photo…');
 for(const[i,f]of files.slice(0,n-to.slot).entries())try{await Photos.add(f,{lesson:to.lesson,slot:to.slot+i,by:to.by});ok++}catch{}
 if(!ok)return toast('That file couldn’t be opened as a photo. Try a JPEG or PNG.');
 S.shot[to.lesson]=true;cmp={a:null,b:null,w:50};paint();toast(ok>1?`${ok} photos added.`:'Photo added.')}
function demoX(l,v=S.demo.v??l.demo.start){const d=l.demo,s=SCENES[d.scene],k=d.vary,x={...d.base},o={thirds:d.thirds};
 // work from the metered brightness, so compensation 0 shows what a meter would give
 if(k==='c'||k==='h'){x.t=clamp(Math.round(s.ev*3)-v-x.a+x.s,T0,39);return{x,o,label:`<span>${k==='c'?'Compensation':'Exposure'}</span><b>${signed(v)}</b>`}}
 if(k==='g')return{x,o,label:`<span>Colour</span><b>${100-v}%</b>`};
 if(k==='p'){x.t=v;x.a=clamp(Math.round((s.ev-s.bias)*3)-v,5,27);x.s=clamp(x.a+v-Math.round((s.ev-s.bias)*3),-3,24);o.pan=true;o.tripod=true;o.nd=s.ev-s.bias-setEV(x);return{x,o,label:`<span>Shutter speed</span><b>${fT(v)}</b>`}}
 if(k==='w')return{x,o,label:`<span>White balance</span><b>${v*100} K</b>`};
 if(k==='d'){o.dist=2**(v/3);const z=depth(85,x.a,o.dist,1);return{x,o,label:`<span>${metres(o.dist)} away</span><b>${metres(z.far-z.near)} sharp</b>`}}
 if(k==='f'){o.focal=v;o.dist=2*v/85;o.zoom=v/35;return{x,o,label:`<span>${v} mm lens</span><b>${metres(o.dist)} away</b>`}}
 if(k==='n'){x.t-=3*v;o.nd=v;o.tripod=true;return{x,o,label:`<span>${v?v+'-stop filter':'No filter'}</span><b>${fT(x.t)}</b>`}}
 if(d.dim)o.nd=d.dim;
 const n=Math.round((s.ev-s.bias-(d.dim||0))*3);if(k){x[k]=v;
  if(d.balance==='t')x.t=clamp(n-x.a+x.s,T0,39);else if(d.balance==='s'){x.s=clamp(x.a+x.t-n,0,27);x.a=clamp(n-x.t+x.s,5,27)}else if(d.balance==='a'){x.a=clamp(n-x.t+x.s,5,27);x.s=clamp(x.a+x.t-n,0,24)}}
 return{x,o,label:k?`<b>${fA(x.a)}</b><b>${fT(x.t)}</b><b>${fS(x.s)}</b>`:''}}
function demoPic(l,v){if(l.demo.draw)return DRAW[l.demo.draw](v??S.demo.v??l.demo.start).svg;const{x,o}=demoX(l,v),p=pic(SCENES[l.demo.scene],x,o),d=l.demo;v=v??S.demo.v??d.start;
 if(d.vary==='w'){const m=Math.log2(v/32)/1.32;return `<div class="tint" style="--c:rgb(${m>0?`255 ${255-m*70|0} ${255-m*165|0}`:`${255+m*200|0} ${255+m*90|0} 255`})">${p}</div>`}
 if(d.vary==='g')return `<div style="height:100%;filter:grayscale(${v}%)">${p}</div>`;
 if(d.vary==='h'){const b=Array(32).fill(0);for(let i=0;i<600;i++){const u=(i+.5)/600,z=u<.35?.24+.1*Math.sin(u*60):u<.8?.5+.13*Math.sin(u*90):.74+.08*Math.sin(u*70);b[clamp(Math.floor(z*2**(v/3*.5)*32),0,31)]++}
  const top=Math.max(...b);return `<div class="hist">${p}<div aria-hidden="true">${b.map((n,i)=>`<i style="height:${n/top*100}%"${(i===31||!i)&&n>40?' class="cut"':''}></i>`).join('')}</div></div>`}
 return p}
function ball(v){const r=v*Math.PI/180,x=200+Math.sin(r)*62,front=Math.cos(r),lit=Math.max(0,front),lx=200+Math.sin(r)*165,ly=150+front*105,name=v<30?'Front light: flat, little shape':v<70?'Angled light: clear, natural shape':v<115?'Side light: strong shape and texture':v<155?'Light from behind: a bright edge':'Backlight: a silhouette with a glow';
 return `<svg viewBox="0 0 400 300" role="img" aria-label="${name}"><defs><radialGradient id="bl" gradientUnits="userSpaceOnUse" cx="${200+Math.sin(r)*70}" cy="${125}" r="${60+lit*85}"><stop stop-color="#fff" stop-opacity="${v>150?0:1}"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient></defs><rect width="400" height="300" fill="#6d6d6a"/>${v>90?`<circle cx="200" cy="140" r="${78+(v-90)/18}" fill="#fff" opacity="${(v-90)/100}"/>`:''}<circle cx="200" cy="140" r="76" fill="#33312f"/><circle cx="200" cy="140" r="76" fill="url(#bl)"/>
 <g transform="translate(330 60)"><circle r="44" fill="#1d1d1c"/><circle r="10" fill="#8f8f8b"/><circle cx="${Math.sin(r)*33}" cy="${front*33}" r="7" fill="#fff"/><path d="M-6 38h12l-3-6h-6z" fill="#e0382c"/></g><text x="200" y="272" text-anchor="middle" fill="#fff" font-size="19" font-weight="600">${name}</text><text x="330" y="122" text-anchor="middle" fill="#fff" font-size="13">From above</text></svg>`}
const THUMBS={modes:['street',{a:15,t:30,s:0}],spot:['cafe',{a:5,t:18,s:5}],golden:['park',{a:21,t:23,s:0}],flash:['cafe',{a:5,t:15,s:5}],closeup:['cafe',{a:5,t:18,s:5}],pets:['snow',{a:12,t:28,s:0}],food:['cafe',{a:9,t:14,s:5}],street:['street',{a:18,t:27,s:0}],stars:['cafe',{a:5,t:24,s:5}],colour:['snow',{a:15,t:25,s:0}],choose:['park',{a:15,t:21,s:0}],focus:['cafe',{a:5,t:18,s:5}],background:['street',{a:15,t:30,s:0}],portraits:['park',{a:6,t:30,s:0}],landscapes:['fall',{a:21,t:9,s:0}],night:['cafe',{a:5,t:21,s:8}],raw:['snow',{a:18,t:23,s:0}],manual:['fall',{a:18,t:12,s:0}]};
const PEEK={fillflash:3,balance:-6,sync:25,power:2,freezeflash:3,softlight:0,position:2,threelights:2,backdrop:2,shiny:3,headshot:4,crop:1,fireworks:6,milkyway:20,unsharp:3,contrast:-4,panning:15,bw:100,aperture:5,shutter:18,iso:18,comp:5,histogram:6,wb:62,depth:2,lenses:100,nd:6,action:30};
function thumb(l){const t=THUMBS[l.id];return l.demo?.ball?ball(65):t?pic(SCENES[t[0]],t[1],{tripod:true}):demoPic(l,PEEK[l.id])}
function judge(t,s,x){
 const err=offBy(s,x),okE=Math.abs(err)<=.5;
 const list=[[ 'Brightness is right',okE,`The photo is ${stops(Math.round(Math.abs(err)*3))} too ${err>0?'bright':'dark'}.${' '+(t.tip||s.tip||'Bring the red marker to 0.')}`],...t.want.map(([n,f,h])=>[n,f(x),typeof h==='function'?h(x):h])];
 const ok=list.every(l=>l[1]);
 return `<div><div class="row"><h3 class="${ok?'good':''}">${ok?'You got the shot':'Not there yet'}</h3>${running()?`<span class="clock num" aria-hidden="true">${clockT()}</span>`:''}<button class="link" data-act="tasks">${running()?'End test':'All shots'}</button></div>${test&&ok?testResult():''}<p class="num used">${fA(x.a)} &nbsp; ${fT(x.t)} &nbsp; ${fS(x.s)}${x.l?` &nbsp; ${x.f} mm`:''}${x.k?` &nbsp; ${LIGHTS[x.k][0]}, ${fP(x.p)}${x.p?'':' power'}`:''}</p></div><ul class="checks">${list.map(([n,g,h])=>`<li><b class="${g?'good':'bad'}">${g?'✓':'✕'} ${n}</b>${g?'':h}</li>`).join('')}</ul>${test?(ok?`<div class="two"><button class="ghost" data-race="${test.id}">Race it again</button><button class="big red" data-act="starttest">Next test</button></div>`:'<button class="big" data-act="retry">Try again</button>'):ok?`<button class="big" data-act="nexttask">${TASKS.indexOf(t)<TASKS.length-1?'Next practice shot':'All practice shots'}</button>`:'<div class="two"><button class="ghost" data-act="answer">Show answer</button><button class="big" data-act="retry">Try again</button></div>'}`}
const solved=(t,s,x)=>Math.abs(offBy(s,x))<=.5&&t.want.every(w=>w[1](x));

// ---- drawing
function paint(){
 const p=views[S.tab].parts(),had=document.activeElement?.id;
 for(const k in p)for(const el of $('main').querySelectorAll(`[data-part="${k}"]`))if(el._h!==p[k]){el.innerHTML=p[k];el._h=p[k]}
 if(S.tab==='meter'){$('hold').setAttribute('aria-pressed',S.hold!=null)}
 if(had&&document.activeElement===document.body)$(had)?.focus({preventScroll:true});
 keep();
}
function open(tab,top=true){
 $('toast').hidden=true;S.tab=tab;meterSwitch();const y=$('main').scrollTop;$('main').innerHTML=views[tab].shell();paint();$('main').scrollTop=top?0:y;
 document.querySelectorAll('nav button').forEach(b=>b.dataset.tab===tab?b.setAttribute('aria-current','page'):b.removeAttribute('aria-current'));
 if(location.hash.slice(1)!==tab)try{history.replaceState(null,'','#'+tab)}catch{}
}
let tm;const toast=t=>{$('toast').textContent=t;$('toast').hidden=false;clearTimeout(tm);tm=setTimeout(()=>$('toast').hidden=true,3200)};
function setLens(i,f){S.lens=i;const l=lens();S.focal=clamp(f??S.focal,l.f1,l.f2);S.manual=null}
function setScene(k){photo=null;cam.on=false;S.scene=k;const s=SCENES[k];S.spot=S.hold=S.manual=null;S.light=0;S.move=s.move;S.dist=s.dist;S.tripod=k==='fall';S.comp=0;
 const w=l=>l.f1<=s.focal&&l.f2>=s.focal;let i=w(lens())?S.lens:S.lenses.findIndex(w);setLens(i<0?S.lens:i,s.focal)}
function setLesson(id){cmp={a:null,b:null,w:50};S.lesson=id;S.demo={};S.answer=null}
// ---- timed tests: a random practice shot against the clock
const secsT=ms=>ms<6e4?(Math.floor(ms/100)/10).toFixed(1)+' s':Math.floor(ms/6e4)+':'+(Math.floor(ms%6e4/100)/10).toFixed(1).padStart(4,'0');
const clockT=()=>secsT(test.ms??Date.now()-test.t0),running=()=>test&&test.ms==null;
setInterval(()=>{if(running())document.querySelectorAll('.clock').forEach(e=>e.textContent=clockT())},100);
function startTest(id){
 if(!id){const pool=TASKS.filter(t=>!S.recent.includes(t.id));id=pool[Math.floor(Math.random()*pool.length)].id}
 S.recent=[...S.recent.filter(r=>r!==id),id].slice(-10);setTask(id);test={id,t0:Date.now(),ms:null,old:S.best[id]??null,tries:0};open('practice')}
function finishTest(){test.ms=Math.max(1,Date.now()-test.t0);S.times=[...S.times,test.ms].slice(-10);if(test.old==null||test.ms<test.old)S.best[test.id]=test.ms}
function testResult(){const d=test.old==null?null:test.old-test.ms;
 return `<p class="time num">${secsT(test.ms)}</p><p class="pb${d==null||d>0?' good':''}">${d==null?'First time on this shot. Now beat it!':d>0?(g=>g?`New personal best, ${secsT(g)} faster.`:'New personal best, by a whisker!')(Math.floor(test.old/100)*100-Math.floor(test.ms/100)*100):`Your personal best is ${secsT(test.old)}.`}</p>`}
function testCard(){const b=Object.entries(S.best).sort((x,y)=>x[1]-y[1]),n=S.times.length;
 return `<section class="tcard"><h3>Test yourself${paid.locked()?paid.lock:''}</h3><p>Get a random shot right as fast as you can. The clock starts straight away.</p><button class="big red" id="starttest" data-act="starttest">Start a test</button>${b.length?`<dl><div><dt>Fastest</dt><dd class="num">${secsT(b[0][1])}</dd></div><div><dt>Average of last ${n}</dt><dd class="num">${secsT(S.times.reduce((x,y)=>x+y)/n)}</dd></div><div><dt>Shots timed</dt><dd class="num">${b.length} of ${TASKS.length}</dd></div></dl>
 <details id="bests"><summary>Personal bests</summary><ol>${b.map(([id,ms])=>`<li><button data-race="${id}" aria-label="Race ${TASKS.find(t=>t.id===id).title} again"><span>${TASKS.find(t=>t.id===id).title}</span><b class="num">${secsT(ms)}</b></button></li>`).join('')}</ol><p class="mute">Tap a shot to race it again.</p></details>`:''}</section>`}
function setTask(id){test=null;S.task=id;S.try={...TASKS.find(t=>t.id===id).start};S.checked=false}
function sheet(){const r=result();picked=r;sheetLabel('Settings for your DSLR');
 $('sheet').innerHTML=`<h2 style="font-size:28px;margin-bottom:12px">Set these on your DSLR</h2>${[['Aperture',fA(r.a)],['Shutter',fT(r.t)],['ISO',fS(r.s).slice(4)]].map(([n,v])=>`<div class="val"><span>${n}</span><b class="num">${v}</b></div>`).join('')}
 <ol><li>Turn the mode dial to M.</li><li>Turn Auto ISO off.</li><li>Set the three values above.</li>${!S.tripod&&r.t<r.L.hand?'<li>Put the camera on a tripod. This shutter speed is too slow to hold by hand.</li>':''}${S.tripod||r.t<r.L.hand?'<li>Use the self-timer so pressing the button doesn’t shake the camera.</li>':''}<li>Take a test shot and check the histogram.</li></ol>
 ${r.e?`<p>These settings leave the photo ${stops(Math.abs(r.e))} too ${r.e>0?'bright':'dark'}. See the note on the Meter screen.</p>`:''}
 <button class="big" id="save" data-act="save">Save these settings</button><button class="ghost" id="close" data-act="close">Back to the meter</button>`;
 $('sheet').hidden=false;$('main').inert=true;$('sheet').focus()}
function shut(){$('sheet').hidden=true;$('main').inert=false;$('use')?.focus({preventScroll:true})}
const sheetLabel=t=>$('sheet').setAttribute('aria-label',t);

const SPOT='<button class="link" id="nospot" data-act="nospot" aria-label="Spot reading. Measure the whole scene">Spot ✕</button>';
const camView=()=>cam.error?`<div class="camoff"><p>${{denied:'Equinox LM needs the camera to measure light. Pictures from the meter are not saved.',none:'No back camera was found on this phone.',busy:'Another app is using the camera. Close it and try again.',values:'This phone does not share its camera exposure, so the camera can’t be used as a meter.'}[cam.error]||'The camera stopped.'}</p>${cam.error==='none'||cam.error==='values'?'':`<button class="ghost" data-act="camretry">${cam.error==='denied'?'Allow camera':'Try again'}</button>`}</div>`:`<div class="cam"><div class="fill" style="--r:${cam.r}"><img id="camimg" alt="Live camera view"${cam.src?` src="${cam.src}"`:''}>${cam.spot&&cam.mode==='ref'?`<i class="ring" style="left:${cam.spot[0]*100}%;top:${cam.spot[1]*100}%"></i>`:''}</div></div>`;
const paid=Unlock(S,{$,open,shut,toast,sheetLabel});paid.tidy();Native.handlers.store=m=>paid.got(m);
const tools=Tools(S,{paid,$,esc,opts,head,open,paint,toast,calcShell,calcParts,SENSORS,meterNow:()=>result().t});views.tools=tools.view;
const camHint=()=>(cam.mode==='inc'?'Hold the phone at your subject, with its screen facing the DSLR':cam.error?'':'Tap the picture to measure one spot, such as a face. Tap Spot ✕ to measure the whole scene again.');
let meterOn=false,camOK=false;
try{camOK=localStorage.getItem(KEY+'-camera')==='1'}catch{}
// The first time, wait for the loading screen to finish before asking to use the camera.
const waiting=()=>!Splash.done&&!camOK;
Splash.ready.then(()=>{Native.post('ready');Native.post('store',{ask:'state'});setTheme();meterSwitch()});
function meterSwitch(){if(!Native.on)return;const want=S.tab==='meter'&&cam.on&&!waiting();if(want!==meterOn){meterOn=want;Native.post('meter',{on:want})}}
function useCamera(mode='ref'){photo=null;cam.on=true;cam.mode=mode;if(!$('sheet').hidden)shut();if(mode==='inc')toast('Hold the phone at your subject, with its screen facing the DSLR.');S.spot=S.hold=S.manual=null;open('meter')}
Native.handlers.frame=m=>{
 if(!cam.on||S.hold!=null)return;
 if(!camOK){camOK=true;try{localStorage.setItem(KEY+'-camera','1')}catch{}}
 const was=cam.error;cam.error=null;cam.src='data:image/jpeg;base64,'+m.img;cam.ev=steady(cam.ev,frameEV(m,cam.spot));
 const i=$('camimg');if(i){i.onload=()=>{const r=i.naturalWidth/i.naturalHeight;if(Math.abs(r-cam.r)>.01){cam.r=r;i.parentNode.style.setProperty('--r',r)}};i.src=cam.src}tick(was!=null)};
Native.handlers.light=m=>{const first=!cam.hasLight;cam.hasLight=true;if(S.hold==null)cam.inc=steady(cam.inc,luxEV(m.lux));tick(first)};
Native.handlers.camerror=m=>{cam.error=m.reason;tick(true)};
Native.handlers.toast=m=>toast(m.text);
Native.handlers.back=()=>{if(!$('sheet').hidden){shut();return true}
 if(S.tab==='learn'&&S.lesson){acts.lessons();return true}if(S.tab==='practice'&&S.task){acts.tasks();return true}
 if(S.tab==='gear'&&gearPage()){goGear(S.page==='form'?(order(S.draft.id)?S.draft.id:'list'):S.page==='list'?null:'list');return true}
 if(S.tab==='tools'&&tools.back())return true;
 if(S.tab!=='meter'){open('meter');return true}return false};
// numbers change at most four times a second, and only when the light really changed
let shownEV=null;
function tick(force){const now=performance.now(),e=camEV();
 if(S.tab!=='meter'||!cam.on)return;
 if(!force&&shownEV!=null&&(now-cam.at<250||(e!=null&&Math.abs(e-shownEV)<.08)))return;
 cam.at=now;shownEV=e;paint()}
Native.handlers.location=m=>{if(m.lat==null)tools.failed(m.reason);else tools.located(m.lat,m.lon)};
const acts={...orderActs,...tools.acts,...paid.acts,
 camera(){useCamera()},about(){$('main').scrollTop=$('shot').offsetTop-$('main').querySelector('.mini').offsetHeight},
 camretry(){cam.error=null;paint();Native.post('meter',{on:true,ask:true})},
 sharecard(){sendCard('share')},
 async savecard(){if(Native.on)return sendCard('save');if(!saver||!card.blob)return;try{await saver.save({filename:'equinox-lm-comparison.jpg',data:card.blob});toast('Image saved.')}catch{toast('The image wasn’t saved. Press and hold it to save it instead.')}},
 progress(){S.lesson='_progress';cmp={a:null,b:null,w:50};open('learn')},
 async del(){await Photos.remove(viewing);cmp={a:null,b:null,w:50};shut();open('learn',false);toast('Photo deleted.')},
 hold(){S.hold=S.hold!=null?null:live();paint()},auto(){S.manual=null;paint()},nospot(){S.spot=cam.spot=cam.ev=shownEV=null;Native.post('spot',{x:-1,y:-1});paint()},
 source:sourceSheet,photo(){if(!$('sheet').hidden)shut();$('photo').click()},sheet,close:shut,
 save(){const r=picked;S.saved.unshift({v:`${fA(r.a)}, ${fT(r.t)}, ${fS(r.s)}`,n:`${EFFECTS[S.effect].name}, ${cam.on?'live reading':photo?'your photo':sc().name}, ${new Date().toLocaleDateString()}`});S.saved=S.saved.slice(0,30);keep();shut();toast('Saved. Find it under My gear.')},
 lessons(){S.lesson=null;open('learn')},tasks(){const r=running();test=null;S.task=null;open('practice');if(r)toast('Test ended. No time was saved.')},starttest(){startTest()},
 tryfx(){const l=LESSONS.find(l=>l.id===S.lesson);if(l.demo?.scene)setScene(l.demo.scene);S.effect=l.effect;S.manual=null;open('meter')},
 shoot(){S.checked=true;const t=TASKS.find(t=>t.id===S.task);if(solved(t,taskScene(t),S.try)){S.tasks[t.id]=true;if(running())finishTest()}open('practice');$('main').querySelector('[data-part=res]').focus({preventScroll:true})},retry(){S.checked=false;open('practice')},
 answer(){const t=TASKS.find(t=>t.id===S.task);S.try={...t.best};S.checked=false;open('practice');toast('One answer is set. Press Take the photo.')},
 nexttask(){const t=TASKS[TASKS.findIndex(t=>t.id===S.task)+1];if(t)setTask(t.id);else S.task=null;open('practice')},
 calon(){S.cal=Math.round((setEV(S.calIn)-rawEV())*3);S.manual=null;paint();toast('Correction applied to every reading.')},caloff(){S.cal=0;S.manual=null;paint()},
 addlens(){const n=i=>parseFloat($(i).value),f1=n('l-f1'),f2=n('l-f2')||f1,n1=n('l-n1'),n2=n('l-n2')||n1;
  if(!(f1>=8&&f2>=f1&&f2<=800&&n1>=1&&n1<=8&&n2>=n1&&n2<=8))return toast('Enter at least the shortest length and the widest f-number.');
  const is=$('l-is').checked;S.lenses.push({name:`${f1===f2?f1:f1+'–'+f2} mm f/${n1===n2?n1:n1+'–'+n2}${is?', stabilised':''}`,f1,f2,n1,n2,is});open('gear',false);toast('Lens added. Choose it on the Meter screen.')}
};
const go={blur(){setScene('park');S.effect='blur';open('meter')},motion(){setScene('fall');S.effect='motion';open('meter')},photo(){open('meter');acts.photo()},lesson(){setLesson('aperture');open('learn')},compare(){setLesson('exposure');open('learn');$('main').querySelector('[data-part=cam]').scrollIntoView()},task(){setTask('t1');open('practice')}};

document.addEventListener('click',e=>{
 const b=e.target.closest('button');
 if(!b){
  if(S.tab==='meter'&&cam.on&&!cam.error&&cam.mode==='ref'&&e.target.closest('#vf')){const q=$('camimg').getBoundingClientRect(),x=(e.clientX-q.left)/q.width,y=(e.clientY-q.top)/q.height;
   cam.spot=[x,y];cam.ev=shownEV=S.hold=S.manual=null;Native.post('spot',{x,y});paint();return}
  if(S.tab==='meter'&&!photo&&e.target.closest('#vf')){
   const z=e.target.closest('[data-ev]');if(!z)return;
   const m=$('vf').querySelector('svg').getScreenCTM(),v=new DOMPoint(e.clientX,e.clientY).matrixTransform(m.inverse());S.spot={d:+z.dataset.ev,x:v.x,y:v.y};S.hold=S.manual=null;paint()}
  return}
 const d=b.dataset;if(paid.stops(d))return;
 if(d.tab){if(!$('sheet').hidden)shut();if(S.tab===d.tab){S.lesson=d.tab==='learn'?null:S.lesson;if(d.tab==='practice'){S.task=null;test=null}if(d.tab==='gear')S.page=null;if(d.tab==='tools')S.tool=null}open(d.tab)}
 else if(d.go){if(!$('sheet').hidden)shut();go[d.go]()}
 else if(d.act)acts[d.act]();
 else if(tools.click(d))return;
 else if(d.cammode)useCamera(d.cammode)
 else if(d.scene){if(!$('sheet').hidden)shut();setScene(d.scene);open('meter')}
 else if(d.fx){S.effect=d.fx;S.manual=null;paint()}
 else if(d.step){const[k,n]=d.step.split(','),r=result();
  if(r.e)return toast('Settings are already at their limit in this light.');
  const y=rebalance(r,k,+n,ctx());if(y){S.manual={a:y.a,t:y.t,s:y.s};paint()}else toast('Your camera and lens can’t go further in this light.')}
 else if(d.cam){S.cam=d.cam;cmp={a:null,b:null,w:50};paint()}
 else if(d.mode){S.cmpMode=d.mode;paint()}
 else if(d.shot){const[how,slot]=d.shot.split(',');target={lesson:S.lesson,slot:+slot,by:S.cam};$(how).click()}
 else if(d.view)viewPhoto(d.view)
 else if(d.pair)shareSheet(d.pair)
 else if(d.shape){card.shape=d.shape;pressed();drawCard()}
 else if(d.lesson){setLesson(d.lesson);open('learn')}
 else if(d.ans){S.answer=+d.ans;if(S.answer===LESSONS.find(l=>l.id===S.lesson).r)S.done[S.lesson]=true;paint()}
 else if(d.light){S.try.k=d.light;S.checked=false;open('practice');$('light-'+d.light).focus({preventScroll:true})}
 else if(d.kit){const x=S.try,l=KIT[d.kit];x.l=d.kit;x.f=l.f1;x.a=Math.max(x.a,kitMin(x));S.checked=false;open('practice');$('kit-'+d.kit).focus({preventScroll:true})}
 else if(d.calcway){const r=calcOut(),c=calc();if(c.way!==d.calcway){c.way=d.calcway;if(!r.bad){const m=v=>String(mmR(d.calcway==='want'?v*r.k:v/r.k));c.f1=m(r.f1);c.f2=r.zoom?m(r.f2):''}}tools.openCalc(false);$('cw-'+d.calcway).focus({preventScroll:true})}
 else if(d.calclens){const l=S.lenses[d.calclens],c=calc();c.way='have';c.f1=String(l.f1);c.f2=l.f2>l.f1?String(l.f2):'';c.n=l.n1===l.n2?String(l.n1):'';tools.openCalc()}
 else if(d.themeTo){setTheme(d.themeTo);const id=e.target.closest('button').id;open(S.tab,false);$(id)?.focus({preventScroll:true})}
 else if(d.race)startTest(d.race)
 else if(d.task){setTask(d.task);open('practice')}
 else if(d.rm){const i=+d.rm,o=order(S.lenses[i].order);if(o)o.gone=true;dropLens(i);open('gear',false)}
 else if(d.ship)ship(d.ship,true)
 else if(d.status){const o=order(S.page);if(o.status!==d.status){d.status==='here'?arrive(o.id,true):ship(o.id,d.status==='way');$('st-'+d.status).focus({preventScroll:true})}}
 else if(d.order){sureDel=null;goGear(d.order)}
 else if(d.otype){S.draft.type=d.otype;open('gear',false);$('ot-'+d.otype).focus({preventScroll:true})}
 else if(d.rcpt){target={order:S.draft.id};$(d.rcpt).click()}
 else if(d.receipt)viewReceipt(d.receipt)
 else if(d.ds){S.saved.splice(+d.ds,1);paint()}
});
document.addEventListener('input',e=>{
 const t=e.target,v=+t.value;
 if(t.id==='wipe'){cmp.w=v;t.parentNode.style.setProperty('--w',v+'%');return}
 if(tools.input(t))return;
 if(/^c-(f1|f2|n)$/.test(t.id)){calc()[t.id.slice(2)]=t.value.trim();paint();return}
 if(t.id.startsWith('o-')){const k=t.id.slice(2),d=S.draft;d[k]=t.type==='checkbox'?t.checked:t.value;if(/^(f1|f2|n1|n2|is)$/.test(k))d.typed=true;
  if(k==='name'&&d.type==='lens'&&!d.typed){const r=readLens(t.value);Object.assign(d,r);for(const x in r)if(x==='is')$('o-is').checked=r.is;else $('o-'+x).value=r[x]}
  keep();return}
 if(t.id==='dist')S.dist=2**(v/3);else if(t.id==='comp')S.comp=v,S.manual=null;else if(t.id==='light')S.light=v/3;
 else if(t.id==='focal'){S.focal=v;S.manual=null;$('focalv').textContent=v+' mm';const p=views.meter.parts();const el=t.closest('[data-part=zoom]');el._h=p.zoom}
 else if(t.id==='demo')S.demo.v=v;else if(t.id.startsWith('try-')){const x=S.try;x[t.id[4]]=v;S.checked=false;if(t.id==='try-f'){const m=kitMin(x);x.a=Math.max(x.a,m);$('try-a').min=m;$('try-a').value=x.a}}else return;
 paint()});
document.addEventListener('change',e=>{
 const t=e.target;
 if(paid.change(t)||tools.change(t))return;
 if(t.id==='c-k'){calc().k=t.value;paint();return}
 if(t.dataset.set){const k=t.dataset.set;if(k==='lens')setLens(+t.value);else{S[k]=['body','move'].includes(k)?t.value:+t.value;S.manual=null}paint()}
 else if(t.id==='cardlabels'){card.labels=t.checked;drawCard()}
 else if(t.id==='cmpa'||t.id==='cmpb'){cmp[t.id[3]]=t.value;paint()}
 else if((t.id==='cam'||t.id==='lib')&&t.files.length){const fs=[...t.files],to=target;t.value='';if(to?.order)addReceipts(fs,to.order);else if(to)addPhotos(fs,to)}
 else if(t.dataset.arrive)arrive(t.dataset.arrive,t.checked)
 else if(t.id==='tripod'){S.tripod=t.checked;S.manual=null;paint()}
 else if(/^cal-/.test(t.id)){S.calIn[t.id[4]]=+t.value;paint()}
 else if(t.id==='photo'&&t.files[0]){const f=t.files[0];t.value='';f.arrayBuffer().then(b=>{let x=null;try{x=readExif(b)}catch{}
  if(!x)return toast('This photo has no exposure details. Use an original JPEG from a camera, not a screenshot or a photo sent through a chat app.');
  if(photo)URL.revokeObjectURL(photo.url);photo={...x,url:URL.createObjectURL(f)};cam.on=false;S.spot=S.hold=S.manual=null;S.light=0;open('meter')})}
});
document.addEventListener('submit',e=>{e.preventDefault();if(e.target.id==='packform')acts.packadd()});
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!$('sheet').hidden)shut()});
addEventListener('hashchange',()=>{const h=location.hash.slice(1);if(views[h]&&h!==S.tab)open(h)});
const h=location.hash.slice(1);open(Native.on?(S.ndRun?'tools':'meter'):views[h]?h:S.tab);
if(Native.on)navigator.storage?.persist?.().catch(()=>{});
Photos.load().then(()=>{if(Photos.list.length&&S.tab==='learn')paint();if(Photos.receipts.length&&S.tab==='gear'&&S.page)open('gear',false)});
}
