// Tools tab: planner, depth of field, long exposure and shoot checklist. app.js passes in its state and helpers.
function Tools(S,{paid,$,esc,opts,head,open,paint,toast,calcShell,calcParts,SENSORS,span,meterNow}){
const num=s=>parseFloat(String(s).replace(',','.')),go=(t,top=true)=>{S.tool=t;open('tools',top)};
const page=(title,html)=>`<div class="pad tool"><button class="link" data-act="alltools">All tools</button><h2 style="font-size:32px;margin:0">${title}</h2>${html}</div>`;
const row=(a,b)=>`<div><span>${a}</span><b>${b}</b></div>`;

// ---- planner
const cityOf=c=>({name:c[1],lat:c[2],lon:c[3],tz:c[4]});
const place=()=>S.plan.place??=cityOf(CITIES.find(c=>c[4]===Zone.here)||CITIES[0]);
const date=()=>S.plan.date||Zone.day(Date.now(),place().tz);
const same=(a,b)=>a.name===b.name&&a.lat===b.lat&&a.lon===b.lon;
const DIR=['north','north-northeast','northeast','east-northeast','east','east-southeast','southeast','south-southeast','south','south-southwest','southwest','west-southwest','west','west-northwest','northwest','north-northwest'];
const dir=az=>DIR[Math.round(az/22.5)%16];
const phaseName=e=>['New moon','Waxing crescent','First quarter','Waxing gibbous','Full moon','Waning gibbous','Last quarter','Waning crescent'][e<8||e>352?0:e<82?1:e<98?2:e<172?3:e<188?4:e<262?5:e<278?6:7];
// lit part of the moon as it looks from this side of the equator
function moonPic(e,south){const k=Math.cos(e*Math.PI/180),r=20,wax=e<180;
 return `<svg viewBox="0 0 48 48" class="moon" aria-hidden="true"><circle cx="24" cy="24" r="21" fill="#3a3a42"/><g transform="rotate(${wax===!south?0:180} 24 24)"><path d="M24 ${24-r}A${r} ${r} 0 0 1 24 ${24+r}A${Math.abs(k)*r} ${r} 0 0 ${k>0?0:1} 24 ${24-r}z" fill="#f6efd9"/></g></svg>`}
let memo={};const once=(k,f)=>{if(memo.k!==k)memo={k};return memo.v??=f()};
const day=()=>{const p=place(),d=date();return once([p.lat,p.lon,p.tz,d].join(),()=>({x:dayPlan(p,d),n:coreNight(p,d,6e5),next:nextCore(p,d)}))};
// the next nights with at least an hour of dark sky and the bright centre up
function nextCore(p,d){for(let i=1;i<240;i++){const q=Zone.shift(d,i),n=coreNight(p,q,12e5);if(n.best&&n.best.to-n.best.from>=36e5)return{date:q,...n.best}}return null}
const hrs=ms=>{const m=Math.round(ms/6e4);return m<60?m+' min':Math.floor(m/60)+'\u00a0h'+(m%60?' '+m%60+'\u00a0min':'')};
function compass(p,x,t){
 const at=(az,r)=>[100+Math.sin(az*Math.PI/180)*r,100-Math.cos(az*Math.PI/180)*r].map(v=>v.toFixed(1)),s=Astro.sun(t,p),m=Astro.moon(t,p),g=Astro.core(t,p);
 const ray=(ms,f,c,dash)=>{if(ms==null)return'';const[a,b]=at(f(ms,p).az,78);return `<path d="M100 100L${a} ${b}" stroke="${c}" stroke-width="2.500"${dash?' stroke-dasharray="5 4"':''}/>`};
 const dot=(q,c,r,line)=>{if(q.alt<-.8)return'';const[a,b]=at(q.az,78*(1-Math.max(0,q.alt)/90));return `<circle cx="${a}" cy="${b}" r="${r}" fill="${c}" stroke="${line}" stroke-width="1.500"/>`};
 return `<svg viewBox="0 0 200 200" role="img" aria-label="Compass seen from above. Sunrise in the ${x.rise.am?dir(Astro.sun(x.rise.am,p).az):'none'}, sunset in the ${x.rise.pm?dir(Astro.sun(x.rise.pm,p).az):'none'}"><circle cx="100" cy="100" r="78" fill="none" stroke="var(--line)" stroke-width="1.500"/><circle cx="100" cy="100" r="39" fill="none" stroke="var(--line)"/>
 ${ray(x.rise.am,Astro.sun,'#f0a020')}${ray(x.rise.pm,Astro.sun,'var(--rust)')}${ray(x.moonUp,Astro.moon,'#8f9bb8',1)}${ray(x.moonDown,Astro.moon,'#8f9bb8',1)}
 ${s.alt<-12?dot(g,'#b58ae0',6,'#fff'):''}${dot(m,'#e9e6da',7,'#555')}${dot(s,'#ffcc33',9,'#b5480f')}
 ${[['N',100,14],['E',190,105],['S',100,197],['W',10,105]].map(([n,a,b])=>`<text x="${a}" y="${b}" text-anchor="middle" font-size="15" font-weight="600" fill="currentColor">${n}</text>`).join('')}</svg>`}
function planShell(){const p=place(),mine=S.places,saved=mine.find(q=>same(q,p)),known=mine.some(q=>same(q,p))||CITIES.some(c=>same(cityOf(c),p)),groups=[...new Set(CITIES.map(c=>c[0]))];
 return page('Sun, moon and Milky Way',`<div class="two"><label>Place<select id="p-place">${known?'':`<option value="now" selected>${esc(p.name)}</option>`}${mine.length?`<optgroup label="My places">${mine.map((q,i)=>`<option value="m${i}"${same(q,p)?' selected':''}>${esc(q.name)}</option>`).join('')}</optgroup>`:''}${groups.map(g=>`<optgroup label="${g}">${CITIES.map((c,i)=>c[0]===g?`<option value="c${i}"${same(cityOf(c),p)&&!mine.some(q=>same(q,p))?' selected':''}>${c[1]}</option>`:'').join('')}</optgroup>`).join('')}</select></label>
 <div class="fldbtn"><button class="ghost" id="locate" data-act="locate">Use my location</button></div></div>
 <div class="dates"><button class="ghost" id="dayless" data-act="dayless" aria-label="Day before">‹</button><input type="date" id="p-date" aria-label="Date" value="${date()}"><button class="ghost" id="daymore" data-act="daymore" aria-label="Day after">›</button></div>
 <div data-part="light"></div>
 <div class="rec"><h3>Where the light comes from</h3><div class="comp" data-part="compass"></div><label for="p-min"><span class="row"><span>Time</span><span class="num" data-part="clock"></span></span></label><input type="range" id="p-min" min="0" max="1435" step="5" value="${S.plan.min??720}"><p data-part="sky" class="sky"></p></div>
 <div data-part="moon"></div><div data-part="core"></div>
 <button class="ghost" id="copyplan" data-act="copyplan">Copy this plan</button>
 <div class="sec"><h3>My places</h3></div><p class="mute">Save the place you have chosen above, with a name and notes for next time.</p>
 <label>Name<input type="text" id="p-name" maxlength="60" placeholder="${esc(p.name)}" value="${esc(saved?.name||'')}"></label><label>Notes<textarea id="p-note" rows="2" maxlength="600" placeholder="Parking, tides, best angle">${esc(saved?.note||'')}</textarea></label>
 <details id="coords"><summary>Enter map coordinates instead</summary><div class="two"><label>Latitude<input type="text" id="p-lat" placeholder="-27.4698"></label><label>Longitude<input type="text" id="p-lon" placeholder="153.0251"></label></div><p class="mute">Copy these from a map app. South and west are minus numbers. Times use this phone’s time zone.</p></details>
 <button class="big" id="saveplace" data-act="saveplace">Save place</button><div data-part="places"></div>
 <p class="mute">Worked out on your phone, without internet. Hills and buildings can hide the sun or moon for longer, and cloud is not included.</p>`)}
function planParts(){const p=place(),{x,n,next}=day(),tz=p.tz,T=ms=>ms==null?'None':Zone.time(ms,tz),pair=(a,b)=>a==null&&b==null?'None':a==null?'Until '+T(b):b==null?'From '+T(a):T(a).slice(-2)===T(b).slice(-2)?T(a).slice(0,-3)+'–'+T(b):T(a)+'–'+T(b);
 const min=S.plan.min??720,t=Zone.at(date(),min,tz),s=Astro.sun(t,p),m=Astro.moon(t,p),nw=Astro.phase(0,x.a),fu=Astro.phase(180,x.a);
 const tr=(a,b,c,h)=>`<tr${h?' class="key"':''}><th scope="row">${a}</th><td>${b}</td><td>${c}</td></tr>`;
 const noSun=x.rise.am==null&&x.rise.pm==null;
 return{light:`<table class="day"><thead><tr><td></td><th scope="col">Morning</th><th scope="col">Evening</th></tr></thead><tbody>${tr('Dark sky',x.dark.am==null?'None':'Until '+T(x.dark.am),x.dark.pm==null?'None':'From '+T(x.dark.pm))}${tr('Blue hour',pair(x.dusk.am,x.blue.am),pair(x.blue.pm,x.dusk.pm))}${tr('Sun',x.rise.am==null?'None':'Up '+T(x.rise.am),x.rise.pm==null?'None':'Down '+T(x.rise.pm),1)}${tr('Golden hour',pair(x.blue.am,x.gold.am),pair(x.gold.pm,x.blue.pm))}</tbody></table>${noSun?`<p class="mute">The sun ${x.high>0?'stays up':'doesn’t rise'} here on this date.</p>`:''}`,
 clock:T(t),compass:compass(p,x,t),
 sky:s.alt>-.8?`Sun ${Math.max(0,Math.round(s.alt))}° up in the ${dir(s.az)}.${s.alt>3?` Shadows are ${(1/Math.tan(s.alt*Math.PI/180)).toFixed(1)} times as long as things are tall.`:' Shadows are very long.'}`:`The sun is ${Math.round(-s.alt)}° below the horizon.${m.alt>0?` Moon ${Math.round(m.alt)}° up in the ${dir(m.az)}.`:' The moon is down.'}`,
 moon:`<div class="rec"><h3>Moon</h3><p class="mrow">${moonPic(x.elong,p.lat<0)}<span><b>${phaseName(x.elong)}</b><br>${Math.round(x.lit*100)}% lit</span></p>${row('Rises',x.moonUp==null?'Not on this date':`${T(x.moonUp)}, ${dir(Astro.moon(x.moonUp,p).az)}`)}${row('Sets',x.moonDown==null?'Not on this date':`${T(x.moonDown)}, ${dir(Astro.moon(x.moonDown,p).az)}`)}${row('Next new moon',Zone.date(nw,tz))}${row('Next full moon',Zone.date(fu,tz))}</div>`,
 core:`<div class="rec"><h3>Milky Way centre, night of ${Zone.date(x.mid,tz)}</h3>${n.best?`<p class="good"><b>Good from ${T(n.best.from)} to ${T(n.best.to)}</b></p>${row('Look',`${dir(Astro.core(n.best.from,p).az)}, then ${dir(Astro.core(n.best.to,p).az)}`)}${row('Highest',Math.round(Math.max(Astro.core(n.best.from,p).alt,Astro.core((n.best.from+n.best.to)/2,p).alt,Astro.core(n.best.to,p).alt))+'° up')}`:`<p>${n.moonlit?'Moonlight will wash it out on this night.':'The bright centre isn’t up in a dark sky on this night.'}</p>`}${next?row('Next good night',`${Zone.date(Zone.at(next.date,720,tz),tz)}, for ${hrs(next.to-next.from)}`):''}<p class="mute">You also need clear sky, away from town lights.</p></div>`,
 places:S.places.length?S.places.map((q,i)=>`<div class="saved"><span>${esc(q.name)}${q.note?`<br><small class="mute">${esc(q.note)}</small>`:''}</span><button class="link" id="pu${i}" data-useplace="${i}" aria-label="Plan for ${esc(q.name)}">Plan</button><button class="link" id="pd${i}" data-delplace="${i}" aria-label="Delete ${esc(q.name)}">Delete</button></div>`).join(''):''}}
function planText(){const p=place(),{x,n}=day(),T=ms=>ms==null?'none':Zone.time(ms,p.tz),q=S.places.find(q=>same(q,p));
 return[`${p.name}, ${Zone.date(x.mid,p.tz,true)}`,`Sunrise ${T(x.rise.am)}, sunset ${T(x.rise.pm)}`,`Golden hour until ${T(x.gold.am)}, then from ${T(x.gold.pm)}`,`Blue hour ${T(x.dusk.am)} to ${T(x.blue.am)}, and ${T(x.blue.pm)} to ${T(x.dusk.pm)}`,`${phaseName(x.elong)}, ${Math.round(x.lit*100)}% lit. Moonrise ${T(x.moonUp)}, moonset ${T(x.moonDown)}`,n.best?`Milky Way centre: ${T(n.best.from)} to ${T(n.best.to)}`:'',`Map: ${p.lat}, ${p.lon}`,q?.note?'Notes: '+q.note:'','Planned with Equinox LM'].filter(Boolean).join('\n')}
const setPlace=p=>{S.plan.place=p;go('plan',false)};
const failed=why=>toast(why==='denied'?'Location is off for Equinox LM. Allow it in the phone’s settings, or choose a town.':'Your location wasn’t found. Try outside, or choose a town.');
function located(lat,lon){const r=v=>+v.toFixed(2);setPlace({name:'My location',lat:r(lat),lon:r(lon),tz:Zone.here});toast('Using your rough location. It stays on this phone.')}

// ---- depth of field
const dofD=()=>.3*10**(S.dof.d/24);
const dofAt=(f,a,d,k)=>{const r=depth(f,a,Math.max(d,f/1e3*1.2),k),H=(f*f/(AP[a]*.03/k)+f)/1e3;return{...r,H}};
function dofShell(){return page('Depth of field',`<div class="two"><label>Camera sensor<select id="d-k">${opts([['1','Full frame'],...SENSORS],S.dof.k)}</select></label><label>Lens, mm<input type="text" inputmode="decimal" id="d-f" value="${esc(S.dof.f)}"></label></div>
 <label for="d-a"><span class="row"><span>Aperture</span><b class="num" data-part="dofa"></b></span></label><input type="range" id="d-a" min="0" max="30" value="${S.dof.a}">
 <label for="d-d"><span class="row"><span>Focus distance</span><b class="num" data-part="dofd"></b></span></label><input type="range" id="d-d" min="0" max="60" step="0.5" value="${S.dof.d}">
 <div data-part="dof2" aria-live="polite"></div>`)}
function dofParts(){const f=num(S.dof.f),k=+S.dof.k,a=S.dof.a,d=dofD(),p={dofa:fA(a),dofd:metres(d)};
 if(!(f>=4&&f<=2000))return{...p,dof2:'<p class="bad">Enter a lens length from 4 to 2000 mm.</p>'};
 if(d<f/500)return{...p,dof2:`<p class="bad">A ${f} mm lens can’t focus that close. Move the focus distance further away.</p>`};
 const r=dofAt(f,a,d,k),X=m=>m===Infinity?392:Math.min(392,Math.max(34,34+350*Math.log(m/.3)/Math.log(1000))),x1=X(r.near),x2=X(r.far),xf=X(d),tot=r.far===Infinity?'Everything beyond '+metres(r.near):metres(r.far-r.near);
 const mark=[1,3,10,30,100].map(m=>`<path d="M${X(m)} 96v6" stroke="currentColor" stroke-width="1.500"/><text x="${X(m)}" y="120" text-anchor="middle" font-size="18" fill="currentColor">${m} m</text>`).join('');
 return{...p,dof2:`<div class="rec"><p>Sharp from</p><p class="time num">${metres(r.near)} to ${r.far===Infinity?'horizon':metres(r.far)}</p>
 <svg class="zone" viewBox="0 0 400 124" role="img" aria-label="The sharp zone drawn along the ground from the camera"><rect x="${x1}" y="24" width="${Math.max(3,x2-x1)}" height="72" rx="5" fill="var(--rust)" opacity=".32"/><path d="M8 96h388" stroke="currentColor" stroke-width="2"/><path d="M8 74h18v15H8zM26 78h6v7h-6zM13 70h8v4h-8zM17 89v7" fill="currentColor" stroke="currentColor"/><g transform="translate(${xf} 96)"><circle cy="-49" r="8" fill="currentColor"/><path d="M-9 0l3-38h12l3 38z" fill="currentColor"/></g>${mark}</svg>
 ${row('Sharp in total',tot)}${row('In front of the subject',metres(d-r.near))}${row('Behind the subject',r.far===Infinity?'To the horizon':metres(r.far-d))}</div>
 <div class="rec"><h3>Whole landscape sharp</h3><p>Focus at <b>${metres(r.H)}</b>. Everything from <b>${metres(r.H/2)}</b> to the horizon will look sharp. This is the hyperfocal distance.</p>${r.H<=95&&r.H>=.3?'<button class="ghost" id="hyper" data-act="hyper">Set the focus there</button>':'<p class="mute">For this lens, use a bigger f-number to bring it closer.</p>'}</div>
 <p class="mute">For normal-size prints and screens. For very large prints, use an f-number about one stop bigger.</p>`}}

// ---- long exposure
const NDS=[0,1,2,3,4,5,6,8,10,13,15,16,20],ndName=n=>n?`${n} stop${n>1?'s':''} (ND${n===10?1000:n===20?'1,000,000':n===13?8000:n===15?32000:n===16?64000:2**n})`:'None';
// up to 30 s use the camera's own steps and names, so a "30 s" shutter is not shown as 32
const ndT=()=>S.nd.t-3*(+S.nd.a+ +S.nd.b),ndName2=()=>ndT()>=T0?fT(ndT()):tell(ndSec()),ndSec=()=>{const t=ndT();return t>=T0&&t<=0?parseFloat(fT(t)):secs(t)};
const tell=s=>{if(s<60)return(s<10?+s.toFixed(1):Math.round(s))+' s';const r=Math.round(s);return r<3600?`${Math.floor(r/60)} min${r%60?` ${r%60} s`:''}`:`${Math.floor(r/3600)} h${Math.round(r%3600/60)?` ${Math.round(r%3600/60)} min`:''}`};
const clk=ms=>{const s=Math.ceil(ms/1e3),p=v=>String(v).padStart(2,'0');return s>=3600?`${Math.floor(s/3600)}:${p(Math.floor(s%3600/60))}:${p(s%60)}`:`${Math.floor(s/60)}:${p(s%60)}`};
let audio=null;const beep=()=>{try{for(const d of[0,.3,.6]){const o=audio.createOscillator(),g=audio.createGain();o.frequency.value=880;g.gain.value=.3;o.connect(g).connect(audio.destination);o.start(audio.currentTime+d);o.stop(audio.currentTime+d+.18)}}catch{}try{navigator.vibrate?.([300,150,300,150,500])}catch{}};
function ndShell(){if(S.ndRun)return page('Long exposure',`<div class="count" data-part="count"></div><p class="mute">Keep this screen open. The phone beeps and buzzes when the time is up.</p><button class="big" id="ndstop" data-act="ndstop">${S.ndRun.rang?'Done':'Stop'}</button>`);
 return page('Long exposure',`<label>Shutter speed without the filter<select id="n-t">${opts(SH.map((n,i)=>[i+T0,n]),S.nd.t)}</select></label><button class="ghost" id="ndmeter" data-act="ndmeter">Use the Meter screen’s shutter speed</button>
 <div class="two"><label>ND filter<select id="n-a">${opts(NDS.map(n=>[n,ndName(n)]),S.nd.a)}</select></label><label>Second filter<select id="n-b">${opts(NDS.map(n=>[n,ndName(n)]),S.nd.b)}</select></label></div>
 <div data-part="ndout" aria-live="polite"></div><label class="tog"><input type="checkbox" id="n-wait"${S.nd.wait?' checked':''}>Count me in for 5 seconds first</label><div data-part="ndgo"></div>
 <p class="mute">Set your DSLR to M, manual focus and the same aperture and ISO. Focus before you fit a dark filter. Cover the viewfinder so stray light can’t get in.</p>`)}
function ndParts(){if(S.ndRun)return{count:ndCount()};const s=ndSec();
 return{ndout:`<div class="rec"><p>With the filter, use</p><p class="time num">${ndName2()}</p>${s>30.5?'<p class="mute">Longer than 30 seconds, so set the shutter to Bulb (B) and use a remote.</p>':s<1/30?'<p class="mute">Still short. Use a darker filter to blur movement.</p>':'<p class="mute">Use a tripod.</p>'}</div>`,
 ndgo:s>=1&&s<=86400?`<button class="big red" id="ndstart" data-act="ndstart">Start the countdown</button>`:s>86400?'<p class="mute">That is more than a day, so there is no countdown.</p>':'<p class="mute">The countdown is for exposures of 1 second or longer.</p>'}}
function ndCount(){const r=S.ndRun,now=Date.now(),wait=r.start-now,left=r.start+r.ms-now;
 return wait>0?`<p>Get ready</p><b class="num">${Math.ceil(wait/1e3)}</b><p>Open the shutter at zero</p>`:left>0?`<p>Shutter open</p><b class="num">${clk(left)}</b><p>of ${r.name}</p><div class="bar"><i style="width:${Math.min(100,(1-left/r.ms)*100).toFixed(1)}%"></i></div>`:`<p class="good"><strong>Close the shutter now</strong></p><b class="num">0:00</b><p>${-left<1500?'Time is up':`${clk(-left)} past the end`}</p>`}
setInterval(()=>{const r=S.ndRun;if(!r)return;if(!r.rang&&Date.now()>=r.start+r.ms){r.rang=true;if(Date.now()-r.start-r.ms<5e3)beep();if(S.tab==='tools'&&S.tool==='nd')$('ndstop').textContent='Done'}if(S.tab==='tools'&&S.tool==='nd')paint()},200);
const awake=on=>Native.post('awake',{on});if(S.ndRun){if(Date.now()>S.ndRun.start+S.ndRun.ms+6e5)S.ndRun=null;else awake(true)}

// ---- shoot checklist, built from My gear
const KINDS={any:['General',[]],land:['Landscape',['Tripod','Remote or self-timer','Polarising filter','Head torch','Water and a warm layer']],night:['Night sky',['Tripod','Remote or self-timer','Red torch','Warm clothes','Dew heater or hand warmers']],port:['Portrait',['Flash and spare batteries','Reflector or white card','Stool','Model release form']],long:['Long exposure',['Tripod','ND filters','Remote or self-timer','Viewfinder cover']],sport:['Sport and wildlife',['Monopod or tripod','Rain cover','Extra memory card','Binoculars']],studio:['Studio and flash',['Flash and spare batteries','Wireless trigger','Light stands and sandbags','Softbox or umbrella','Tape for cables']]};
const BASE=['Camera body','Battery, charged','Spare battery','Memory cards, empty','Lens cloth and blower'];
function packList(){const P=S.pack,mine=[...S.lenses.map(l=>['l:'+l.name,l.name,'Lenses']),...S.orders.filter(o=>o.status==='here'&&!o.gone&&!S.lenses.some(l=>l.order===o.id)).map(o=>['o:'+o.id,o.name,'My other gear'])];
 return[...BASE.map(n=>['b:'+n,n,'Always']),...mine,...KINDS[P.kind][1].map(n=>['k:'+n,n,'For '+KINDS[P.kind][0].toLowerCase()]),...P.extra.map(e=>['x:'+e.id,e.name,'My extras'])].filter(i=>!P.hide.includes(i[0]))}
function packShell(){const P=S.pack;return page('Shoot checklist',`<label>Kind of shoot<select id="k-kind">${opts(Object.entries(KINDS).map(([k,v])=>[k,v[0]]),P.kind)}</select></label><div data-part="packed"></div><div data-part="packs"></div>
 <form id="packform" class="addrow"><label>Add your own item<input type="text" id="k-new" maxlength="60" placeholder="Umbrella"></label><button class="ghost" id="packadd" data-act="packadd" type="button">Add</button></form>
 <div class="two"><button class="ghost" id="packclear" data-act="packclear">Start again</button><button class="ghost" id="packedit" data-act="packedit" aria-pressed="${!!P.edit}">${P.edit?'Finish editing':'Remove items'}</button></div>${P.hide.length?'<button class="link" id="packback" data-act="packback">Bring back removed items</button>':''}<p class="mute">Lenses and other gear come from My gear, including orders that have arrived.</p>`)}
function packParts(){const P=S.pack,L=packList(),n=L.filter(i=>P.on[i[0]]).length;let g='';
 return{packed:`<p class="row"><span>${n===L.length&&n?'<b class="good">Everything is packed</b>':`${n} of ${L.length} packed`}</span></p><div class="bar"><i style="width:${L.length?n/L.length*100:0}%"></i></div>`,
 packs:L.map(([k,name,group],i)=>`${group!==g?(g=group,`<h3 class="grp">${group}</h3>`):''}<div class="saved"><label class="tog"><input type="checkbox" id="pk${i}" data-pack="${esc(k)}"${P.on[k]?' checked':''}>${esc(name)}</label>${P.edit?`<button class="link" id="px${i}" data-unpack="${esc(k)}" aria-label="Remove ${esc(name)}">Remove</button>`:''}</div>`).join('')}}

// ---- the tab
const copy=async(t,what='Plan')=>{let ok=false;try{await navigator.clipboard.writeText(t);ok=true}catch{const a=document.createElement('textarea');a.value=t;$('main').append(a);a.select();try{ok=document.execCommand('copy')}catch{}a.remove()}toast(ok?what+' copied. Paste it into a message or notes.':'This phone didn’t allow copying.')};
const runFor=(sec,name,from='nd')=>{try{audio??=new(window.AudioContext||window.webkitAudioContext)();audio.resume()}catch{}S.ndRun={start:Date.now()+(S.nd.wait?5e3:0),ms:Math.round(sec*1e3),name,from,rang:false};awake(true);go('nd')};
const more=MoreTools(S,{$,esc,opts,page,row,go,paint,toast,copy,tell,SENSORS,num,runFor});
const LIST={plan:['Sun, moon and Milky Way','Golden hour, moonrise and dark skies'],pack:['Shoot checklist','Pack from your own gear'],dof:['Depth of field','How much will be sharp, and where to focus'],nd:['Long exposure','New shutter speed with an ND filter, and a countdown'],crop:['Crop sensor calculator','What a lens looks like on your camera'],...more.LIST};
const GROUPS2=[['Plan a shoot',['plan','pack','sd','lapse']],['Work out the settings',['dof','nd','star','flash']],['Lenses',['fov','crop']],['Film',['film']]];
const SHELL={plan:planShell,dof:dofShell,nd:ndShell,pack:packShell,crop:calcShell,...more.SHELL},PARTS={plan:planParts,dof:dofParts,nd:ndParts,pack:packParts,crop:calcParts,...more.PARTS};
return{
 view:{shell:()=>SHELL[S.tool]?.()??head('Tools','Plan a shoot and work out the numbers. Everything here works without internet.')+`<div class="pad">${GROUPS2.map(([g,ks])=>`<div class="tgrp"><h3>${g}</h3><ul class="tools">${ks.map(k=>[k,...LIST[k]]).map(([k,n,d])=>`<li><button class="ghost next" id="tool-${k}" data-tool="${k}"><span>${n}${paid.mark('tools',k)}<small>${k==='nd'&&S.ndRun?'Countdown running':d}</small></span></button></li>`).join('')}</ul></div>`).join('')}</div>`,parts:()=>PARTS[S.tool]?.()??{}},
 openCalc(top){go('crop',top)},
 back(){if(!S.tool)return false;if(more.back())return true;S.tool=null;open('tools');return true},
  located,failed,
 acts:{...more.acts,alltools(){go(null)},calc(){go('crop')},
  locate(){toast('Finding your location…');if(Native.on)Native.post('locate');else if(navigator.geolocation)navigator.geolocation.getCurrentPosition(g=>located(g.coords.latitude,g.coords.longitude),e=>failed(e.code===1?'denied':'none'),{timeout:15e3,maximumAge:6e5});else toast('This browser can’t share a location. Choose a town.')},
  dayless(){S.plan.date=Zone.shift(date(),-1);go('plan',false);$('dayless').focus({preventScroll:true})},daymore(){S.plan.date=Zone.shift(date(),1);go('plan',false);$('daymore').focus({preventScroll:true})},
  copyplan(){copy(planText())},
  saveplace(){const la=$('p-lat').value.trim(),lo=$('p-lon').value.trim(),typed=la||lo,lat=num(la),lon=num(lo);if(typed&&!(Math.abs(lat)<=89&&Math.abs(lon)<=180)){toast('Check the coordinates. Latitude must be between -89 and 89, and longitude between -180 and 180.');return}
   const p=typed?{lat,lon,tz:Zone.here}:{...place()},q={name:$('p-name').value.trim()||(typed?`${lat}, ${lon}`:p.name),lat:p.lat,lon:p.lon,tz:p.tz,note:$('p-note').value.trim()},i=S.places.findIndex(o=>same(o,q));if(i<0)S.places.push(q);else S.places[i]=q;S.plan.place=q;go('plan',false);toast('Place saved.')},
  hyper(){const f=num(S.dof.f),H=dofAt(f,S.dof.a,1,+S.dof.k).H;S.dof.d=Math.min(60,Math.ceil(Math.log10(H/.3)*48)/2);$('d-d').value=S.dof.d;paint()},
  ndmeter(){S.nd.t=meterNow();go('nd',false);toast(`Set to ${fT(S.nd.t)} from the Meter screen.`)},
  ndstart(){runFor(ndSec(),ndName2())},
  ndstop(){const to=S.ndRun?.from||'nd';S.ndRun=null;awake(false);go(to)},
  packadd(){const n=$('k-new').value.trim();if(!n){toast('Type the item first.');return}S.pack.extra.push({id:Date.now().toString(36),name:n});go('pack',false);$('k-new').focus()},
  packclear(){S.pack.on={};go('pack');toast('All ticks cleared.')},packedit(){S.pack.edit=!S.pack.edit;go('pack',false)},packback(){S.pack.hide=[];go('pack',false)}},
 click(d){
  if(more.click(d))return true;
  if(d.tool)go(d.tool);else if(d.useplace){S.plan.place=S.places[d.useplace];go('plan')}else if(d.delplace){S.places.splice(d.delplace,1);go('plan',false);toast('Place deleted.')}
  else if(d.unpack){const k=d.unpack;if(k.startsWith('x:'))S.pack.extra=S.pack.extra.filter(e=>'x:'+e.id!==k);else S.pack.hide.push(k);delete S.pack.on[k];go('pack',false)}else return false;return true},
 input(t){if(more.input(t))return true;const v=t.value;if(t.id==='p-min')S.plan.min=+v;else if(t.id==='d-a')S.dof.a=+v;else if(t.id==='d-d')S.dof.d=+v;else if(t.id==='d-f')S.dof.f=v.trim();else return false;paint();return true},
 change(t){const v=t.value;
  if(t.id==='p-place'){if(v!=='now')setPlace(v[0]==='m'?S.places[+v.slice(1)]:cityOf(CITIES[+v.slice(1)]))}
  else if(t.id==='p-date'){S.plan.date=/^\d{4}-\d\d-\d\d$/.test(v)&&v>='1950'&&v<'2100'?v:null;go('plan',false)}
  else if(t.id==='d-k')S.dof.k=v;else if(/^n-[tab]$/.test(t.id))S.nd[t.id[2]]=+v;else if(t.id==='n-wait')S.nd.wait=t.checked;
  else if(t.id==='k-kind'){S.pack.kind=v;go('pack',false)}else if(t.dataset.pack){if(t.checked)S.pack.on[t.dataset.pack]=true;else delete S.pack.on[t.dataset.pack]}else return false;paint();return true}}
}
