// More tools for particular kinds of photography: star photos, time-lapse, flash, field of view and film.
// Fields marked data-f="group.name" are saved straight into the app's state.

// Longest exposure before stars trail: the NPF rule, with the pixel size worked out from the sensor. k is 1 for pinpoint stars.
const pixelSize=(mp,crop)=>Math.sqrt(864/(crop*crop)/mp);
const starTime=(N,f,p,dec,k=1)=>k*(16.856*N+.0997*f+13.713*p)/(f*Math.cos(dec*Math.PI/180));

// Longer times for film, from each maker's own data. p: corrected = metered to the power p. pts: [metered, corrected] in seconds. max: longest time with a figure.
const FILMS={
 'Ilford and Kentmere':{fp4:['FP4 Plus',{p:1.26}],hp5:['HP5 Plus',{p:1.31}],d100:['Delta 100',{p:1.26}],d400:['Delta 400',{p:1.41}],d3200:['Delta 3200',{p:1.33}],panf:['Pan F Plus',{p:1.33}],xp2:['XP2 Super',{p:1.31}],sfx:['SFX 200',{p:1.43}],ortho:['Ortho Plus',{p:1.25}],k100:['Kentmere 100',{p:1.26}],k400:['Kentmere 400',{p:1.3}]},
 Kodak:{trix:['Tri-X 400',{pts:[[.1,.1],[1,2],[10,50],[100,1200]]}],tmx:['T-Max 100',{pts:[[.1,.1],[1,1.26],[10,15],[100,200]]}],tmy:['T-Max 400',{pts:[[.1,.1],[1,1.26],[10,15],[100,300]]}]},
 Fujifilm:{acros:['Neopan Acros II',{free:120,plus:.5,max:1000}],velvia:['Velvia 50',{pts:[[1,1],[4,5.04],[8,11.31],[16,25.4],[32,64]],note:'Fujifilm also suggests a magenta filter to correct the colour at 4 seconds or longer.'}],provia:['Provia 100F',{pts:[[128,128],[240,302.4]]}]}};
const filmOf=k=>Object.values(FILMS).find(g=>g[k])?.[k];
function slowFilm(d,t){                    // corrected seconds, or null when the maker gives no figure
 if(d.p)return t<=1?t:t**d.p;
 if(d.free)return t<=d.free?t:t<=d.max?t*2**d.plus:null;
 const P=d.pts;if(t<=P[0][0])return t;if(t>P.at(-1)[0])return null;
 const i=P.findIndex(q=>t<=q[0]),[a,b]=P[i-1],[c,e]=P[i],w=Math.log(t/a)/Math.log(c/a);return b*(e/b)**w}

// Memory cards. Photo sizes are megabytes for each megapixel, averaged from the tables in Nikon's Z 6 and D850 and Canon's EOS R manuals.
const RAW=1.1,JPG=.42,FILES={raw:['RAW',RAW],rawj:['RAW + JPEG fine',RAW+JPG],jf:['JPEG fine',JPG],jn:['JPEG normal',.23],jb:['JPEG basic',.09],craw:['Compact RAW',.57],crawj:['Compact RAW + JPEG',.57+JPG],uraw:['Uncompressed RAW',1.95],urawj:['Uncompressed RAW + JPEG',1.95+JPG]};
const CLIPS={hd:['Full HD, 25/30p',30],hd50:['Full HD, 50/60p',60],k4:['4K, 25/30p',120],k450:['4K, 50/60p',200],all:['4K All-I',480],k8:['8K, 25/30p',400]};
const CARDS=[8,16,32,64,128,256,512,1024,2048],cardN=g=>g<1024?g+' GB':g/1024+' TB';
const cardMB=g=>(g<1024?g:g/1024*1000)*1000*.95;      // cameras keep about 5% for themselves
const clipMB=(mbps,min)=>mbps/8*60*min;

function MoreTools(S,{$,esc,opts,page,row,go,paint,toast,copy,tell,SENSORS,num,runFor}){
const FULL=[['1','Full frame'],...SENSORS],far=v=>.3*10**(v/24),bad=t=>`<p class="bad">${t}</p>`;
const field=(k,label,extra='')=>{const[g,n]=k.split('.');return `<label>${label}<input type="text" inputmode="decimal" id="${g}-${n}" data-f="${k}" value="${esc(S[g][n])}"${extra}></label>`};
const pick=(k,label,list)=>{const[g,n]=k.split('.');return `<label>${label}<select id="${g}-${n}" data-f="${k}">${opts(list,S[g][n])}</select></label>`};
const slide=(k,label,min,max,step=1)=>{const[g,n]=k.split('.');return `<label for="${g}-${n}"><span class="row"><span>${label}</span><b class="num" data-part="${g}${n}v"></b></span></label><input type="range" id="${g}-${n}" data-f="${k}" min="${min}" max="${max}" step="${step}" value="${S[g][n]}">`};
const seg=(k,label,list)=>{const[g,n]=k.split('.');return `<div class="seg${list.length===3?' three3':''}" role="group" aria-label="${label}">${list.map(([v,t])=>`<button id="${g}-${n}-${v}" data-pickf="${k}.${v}" aria-pressed="${S[g][n]===v}">${t}</button>`).join('')}</div>`};
const big=(top,v,note='')=>`<p>${top}</p><p class="time num">${v}</p>${note?`<p class="mute">${note}</p>`:''}`;

// ---- star photos
const SKY=[['0','Anywhere, or not sure'],['29','Milky Way centre'],['65','Around the pole']];
const starShell=()=>page('Star photos',`<div class="two">${pick('star.k','Camera sensor',FULL)}${field('star.mp','Megapixels')}</div><div class="two">${field('star.f','Lens, mm')}${pick('star.dec','Pointing at',SKY)}</div>${slide('star.a','Aperture',0,18)}<div data-part="star" aria-live="polite"></div>
 <p class="mute">Stars trail because the Earth turns. A shorter lens gives you more time. Take a test photo and zoom right in on the stars to check.</p><button class="ghost" id="star-plan" data-tool="plan">Find a dark night</button>`);
function starParts(){const s=S.star,k=+s.k,mp=num(s.mp),f=num(s.f),v={starav:fA(s.a)};
 if(!(mp>=2&&mp<=200))return{...v,star:bad('Enter your camera’s megapixels, from 2 to 200.')};if(!(f>=4&&f<=2000))return{...v,star:bad('Enter a lens length from 4 to 2000 mm.')};
 const t=starTime(AP[s.a],f,pixelSize(mp,k),+s.dec),say=x=>x<1?`${x.toFixed(1)} s`:x<10?`${+x.toFixed(1)} s`:`${Math.floor(x)} s`;
 return{...v,star:`<div class="rec">${big('Longest time for pinpoint stars',say(t))}${row('Fine for sharing online',say(2*t))}${row('The old “500 rule”',say(500/(f*k)))}<p class="mute">The 500 rule ignores your megapixels, so stars often show short trails with it.</p></div>`}}

// ---- time-lapse
const lapseShell=()=>page('Time-lapse',`${seg('lapse.way','What to work out',[['gap','Find the gap'],['len','Find the video length']])}<div class="two">${field('lapse.min','Shoot for, minutes')}${S.lapse.way==='gap'?field('lapse.v','Finished video, s'):field('lapse.gap','Gap between photos, s')}</div>
 <div class="two">${pick('lapse.fps','Video speed',[['24','24 frames a second'],['25','25 frames a second'],['30','30 frames a second']])}${field('lapse.mb','One photo, MB')}</div><div data-part="lapse" aria-live="polite"></div>
 <div class="rec"><h3>Gaps to start from</h3>${row('Fast clouds, traffic','1–3 s')}${row('Sunset, slow clouds','4–8 s')}${row('Stars','25–35 s')}${row('Shadows, building work','1–5 min')}</div><p class="mute">Use M, manual focus and one white balance setting, so the video doesn’t flicker.</p>`);
function lapseParts(){const s=S.lapse,m=num(s.min),fps=+s.fps,mb=num(s.mb),byGap=s.way==='gap',x=num(byGap?s.v:s.gap);
 if(!(m>0&&m<=1e5&&x>0&&x<=1e5))return{lapse:bad('Enter numbers above zero.')};
 const n=byGap?Math.max(2,Math.round(x*fps)):Math.floor(m*60/x+1e-9)+1,gap=byGap?m*60/(n-1):x,v=n/fps,len=v<60?`${+v.toFixed(1)} s`:tell(v),g=gap<60?`${+gap.toFixed(1)} s`:tell(gap),gb=n*mb/1000;
 if(n<2)return{lapse:bad('The gap is longer than the shoot. Shoot for longer or use a shorter gap.')};
 return{lapse:`<div class="rec">${big(byGap?'Take a photo every':'Your video will last',byGap?g:len)}${row('Photos',n.toLocaleString('en-AU'))}${byGap?row('Video length',len):row('Gap',g)}${row('Looks',`${Math.round(gap*fps).toLocaleString('en-AU')}× real speed`)}${mb>0?row('Card space',gb<1?`${Math.ceil(gb*1000)} MB`:`${gb<10?gb.toFixed(1):Math.ceil(gb)} GB`):''}${row('Smooth-looking shutter','About '+(gap/2<.3?fT(clamp(Math.round(-3*Math.log2(gap/2)),T0,39)):gap/2<60?`${+(gap/2).toFixed(1)} s`:tell(gap/2)))}</div>${gap<1?bad('Most cameras can’t keep up with a gap under 1 second. Shoot for longer, make the video shorter, or film a video and speed it up.'):''}`}}

// ---- flash
const POW=[1,2,4,8,16,32,64,128],powN=p=>+p===1?'Full power':'1/'+p;
const flashShell=()=>page('Flash',`<div class="two">${field('fl.gn','Guide number, m')}${pick('fl.iso','ISO',[100,200,400,800,1600,3200].map(n=>[n,n]))}</div><p class="mute">The guide number is in your flash’s manual, for ISO 100 in metres.</p><div class="two">${pick('fl.p','Flash power',POW.map(p=>[p,powN(p)]))}${pick('fl.mod','Softened by',[['0','Nothing'],['1','Small diffuser'],['2','Softbox, umbrella or bounce']])}</div>${slide('fl.d','Flash to subject',6,48,.5)}<div data-part="flash" aria-live="polite"></div>
 <p class="mute">Measure from the flash, not the camera. Keep the shutter at your camera’s flash sync speed or slower, often 1/200. Zooming the flash head changes its guide number.</p>`);
function flashParts(){const s=S.fl,gn=num(s.gn),d=far(s.d),v={fldv:metres(d)};if(!(gn>=2&&gn<=200))return{...v,flash:bad('Enter a guide number from 2 to 200.')};
 const N=p=>gn*Math.sqrt(s.iso/100/p/2**s.mod)/d,near=n=>AP.reduce((b,x)=>Math.abs(Math.log(x/n))<Math.abs(Math.log(b/n))?x:b,1),say=n=>n<.95?'Too dim':n>34?'Too bright':'f/'+near(n),n=N(+s.p);
 return{...v,flash:`<div class="rec">${big('Set the aperture to',say(n),n<.95?'Use more power, a higher ISO, or move the flash closer.':n>34?'Use less power, a lower ISO, or move the flash back.':'')}${row('Reaches at f/2.8',metres(n*d/2.8))}${row('Reaches at f/8',metres(n*d/8))}</div><div class="rec"><h3>Aperture at each power</h3>${POW.map(p=>row(powN(p)+(p===+s.p?' (chosen)':''),say(N(p)))).join('')}</div>`}}

// ---- field of view: how much fits in the frame at a distance
const frameAt=(f,d,k)=>{const four=k===2,W=four?17.3:36/k,H=four?13:24/k,a=W*d/f*1,b=H*d/f;return S.fov.tall==='tall'?[b,a]:[a,b]};
const mlen=m=>m<.995?`${Math.round(m*100)} cm`:m<9.95?`${m.toFixed(1)} m`:`${Math.round(m).toLocaleString('en-AU')} m`;
function fovPic(W,H){const k=300/Math.max(W,H),w=W*k,h=H*k,s=m=>m*k,x0=w/2,base=H<2.2?h/2+s(1.5):h-Math.min(h*.12,s(.6)+h*.04),
 person=(x,c)=>`<g transform="translate(${x0+s(x)} ${base}) scale(${k})"><circle cy="-1.57" r=".12" fill="#e9b48c"/><path d="M-.13-1.62a.13.13 0 0 1 .26 0l-.02-.02h-.22z" fill="#3b2a20"/><path d="M-.04-1.47h.08v.08h-.08z" fill="#e9b48c"/><path d="M-.21-1.36q0-.06.08-.06h.26q.08 0 .08.06l.04.62h-.09l-.04-.4v.38h-.24v-.38l-.04.4h-.09z" fill="${c}"/><path d="M-.12-.78h.24l-.02.78h-.08l-.02-.6-.02.6h-.08z" fill="#2c3a52"/><circle cx="-.04" cy="-1.58" r=".012"/><circle cx=".04" cy="-1.58" r=".012"/></g>`;
 return `<svg class="fov" viewBox="0 0 ${w.toFixed(1)} ${h.toFixed(1)}" role="img" aria-label="What fits in the frame, with an adult, a house and a tree to scale"><rect width="${w}" height="${h}" fill="#9cc3dc"/><rect y="${Math.min(base-s(.4),h)}" width="${w}" height="${h}" fill="#7d9a5a"/>
 <g transform="translate(${x0} ${base}) scale(${k})"><path d="M-11-.2v-3h8v3z" fill="#e8dcc4"/><path d="M-11.500-3.200l4.500-2.300 4.500 2.300z" fill="#8a4a32"/><path d="M-7.500-.2v-2.100h1v2.100zM-10-2.300h1.400v1h-1.400zM-5.400-2.300h1.400v1h-1.400z" fill="#5a6b78"/><path d="M6.700-.2v-5h.6v5z" fill="#6b4a30"/><circle cx="7" cy="-7" r="3" fill="#3f6b3a"/><circle cx="5.400" cy="-5.600" r="1.900" fill="#47763f"/><circle cx="8.600" cy="-5.600" r="1.900" fill="#39623a"/></g>${person(0,'#b5480f')}</svg>`}
const fovShell=()=>page('Field of view',`<div data-part="fov" aria-live="polite"></div>${slide('fov.d','Distance to the subject',6,80,.5)}<div class="two">${pick('fov.k','Camera sensor',FULL)}${field('fov.f','Lens, mm')}</div>${seg('fov.tall','Camera held',[['wide','Sideways'],['tall','Upright']])}<div class="sec"><h3>My lenses from here</h3></div><div data-part="fovs"></div>`);
function fovParts(){const s=S.fov,k=+s.k,f=num(s.f),d=far(s.d),v={fovdv:mlen(d)},size=f=>frameAt(f,d,k).map(mlen).join(' × '),fovs=S.lenses.map((l,i)=>`<div class="saved"><span>${esc(l.name)}<br><small class="mute">${l.f1===l.f2?size(l.f1):`${size(l.f1)} at ${l.f1} mm<br>${size(l.f2)} at ${l.f2} mm`}</small></span><button class="link" id="fv${i}" data-fovlens="${i}" aria-label="Show ${esc(l.name)}">Show</button></div>`).join('');
 if(!(f>=4&&f<=2000))return{...v,fovs,fov:bad('Enter a lens length from 4 to 2000 mm.')};const[W,H]=frameAt(f,d,k);
 return{...v,fovs,fov:`<div class="rec">${fovPic(W,H)}<p class="time num fovn">${mlen(W)} × ${mlen(H)}</p><p class="mute">${H<.2?'A detail, such as an eye.':H<.45?'An adult’s face.':H<.9?'An adult’s head and shoulders.':H<1.3?'An adult from the waist up.':H<1.9?'Most of a standing adult.':H<4?'A whole standing adult, with space around them.':`A standing adult fills about ${Math.max(1,Math.round(170/H))}% of the height.`}</p></div>`}}

// ---- film: a log for each roll, and longer times for slow exposures
const roll=()=>S.rolls.find(r=>r.id===S.film.roll),today=()=>Zone.day(Date.now(),Zone.here),nice=d=>Zone.date(Zone.at(d,720,Zone.here),Zone.here);
const TL=[['B','B (Bulb)'],...SH.map((n,i)=>[i+T0,n])],tN=t=>t==='B'?'Bulb':fT(+t);
function filmShell(){const r=roll(),tabs=seg('film.tab','Film tools',[['log','Shot log'],['slow','Slow exposures']]);
 if(S.film.tab==='slow')return page('Film',`${tabs}${pick('film.kind','Film',Object.values(FILMS).flatMap(g=>Object.entries(g).map(([k,x])=>[k,x[0]])))}${field('film.t','Metered time, in seconds')}<div data-part="slow" aria-live="polite"></div><p class="mute">Film gets less sensitive in long exposures, so it needs extra time. These figures come from the film makers. Take a second shot with a longer time if the photo matters.</p>`);
 if(!r)return page('Film',`${tabs}<div data-part="rolls"></div><div class="sec"><h3>Load a new roll</h3></div><label>Film<input type="text" id="r-name" maxlength="60" placeholder="HP5 Plus"></label><div class="two"><label>Shoot at ISO<input type="text" inputmode="numeric" id="r-iso" placeholder="400"></label><label>Shots<select id="r-max">${opts([[36,36],[24,24],[27,27],[16,16],[12,12],[10,10],[8,8]],36)}</select></label></div><label>Camera or notes<input type="text" id="r-note" maxlength="120"></label><button class="big" id="newroll" data-act="newroll">Start this roll</button>`);
 const last=r.shots.at(-1),n=r.shots.length;
 return page(esc(r.name),`<button class="link" id="allrolls" data-act="allrolls">All rolls</button><p class="mute">ISO ${esc(r.iso)}. Loaded ${nice(r.at)}.${r.note?' '+esc(r.note):''}</p><p><b>${n} of ${r.max} shots</b>${r.done?', finished':''}</p><div class="bar"><i style="width:${Math.min(100,n/r.max*100)}%"></i></div>
 ${r.done?'':`<div class="two"><label>Aperture<select id="s-a">${opts(AP.map((v,i)=>[i,'f/'+v]),last?last.a:18)}</select></label><label>Shutter<select id="s-t">${opts(TL,last?last.t:21)}</select></label></div><label>What was it?<input type="text" id="s-note" maxlength="120" placeholder="Pier at sunrise, 50 mm"></label><button class="big red" id="addshot" data-act="addshot">Log shot ${n+1}</button>`}
 <div data-part="shots"></div><button class="ghost" id="copyroll" data-act="copyroll">Copy this log</button><div class="two"><button class="ghost" id="rolldone" data-act="rolldone">${r.done?'Reopen roll':'Finish roll'}</button><button class="ghost" id="rolldel" data-act="rolldel">${sure===r.id?'Tap again to delete':'Delete roll'}</button></div>`)}
let sure=null;
function filmParts(){const r=roll();
 if(S.film.tab==='slow'){const[name,d]=filmOf(S.film.kind),t=num(S.film.t);if(!(t>0&&t<=36000))return{slow:bad('Enter the time your meter gave, in seconds.')};
  const c=slowFilm(d,t),show=x=>x<1?`${+x.toFixed(2)} s`:tell(x);if(c==null)return{slow:`<div class="rec"><p><b>The maker gives no figure for a time this long.</b></p><p>Use a wider aperture to bring the time to ${show(d.max||d.pts.at(-1)[0])} or less.</p></div>`};
  return{slow:`<div class="rec">${big(`Expose ${name} for`,show(c),c/t<1.02?'No extra time is needed.':`${show(c-t)} longer than the meter says, or ${(Math.log2(c/t)).toFixed(1)} stops.`)}${d.note&&t>=4?`<p class="mute">${d.note}</p>`:''}</div>${c>=1?'<button class="big red" style="margin-top:14px" id="filmrun" data-act="filmrun">Start the countdown</button>':''}`}}
 if(!r)return{rolls:S.rolls.length?S.rolls.map(q=>`<button class="ghost next rollb" id="roll-${q.id}" data-roll="${q.id}"><span>${esc(q.name)}<small>${q.shots.length} of ${q.max} shots${q.done?', finished':''}, loaded ${nice(q.at)}</small></span></button>`).join(''):'<p class="mute">No rolls yet. Film doesn’t record your settings, so log each shot here.</p>'};
 return{shots:r.shots.map((s,i)=>`<div class="saved"><span><b>${i+1}. f/${AP[s.a]}, ${tN(s.t)}</b>${s.note?`<br>${esc(s.note)}`:''}<br><small class="mute">${esc(s.when)}</small></span><button class="link" id="sx${i}" data-delshot="${i}" aria-label="Delete shot ${i+1}">Delete</button></div>`).reverse().join('')}}
const rollText=r=>[`${r.name}, shot at ISO ${r.iso}`,`Loaded ${nice(r.at)}`,r.note,'',...r.shots.map((s,i)=>`${i+1}. f/${AP[s.a]}, ${tN(s.t)}${s.note?', '+s.note:''} (${s.when})`),'','Logged with Equinox LM'].filter((x,i)=>x||i>2).join('\n');

// ---- SD card: how many photos or how much video fits
const vids=()=>[...Object.entries(CLIPS).map(([k,c])=>[k,`${c[0]} (${c[1]} Mbps)`]),['own','My own bit rate']],many=n=>Math.floor(n).toLocaleString('en-AU'),mbSay=x=>x<1?'under 1 MB':x<10?`${x.toFixed(1)} MB`:x<1000?`${Math.round(x)} MB`:x<1e6?`${(x/1000).toFixed(x<1e4?1:0)} GB`:`${(x/1e6).toFixed(1)} TB`;
const mins=m=>m<1?`${Math.floor(m*60)} s`:m<60?`${Math.floor(m)} min`:`${Math.floor(m/60).toLocaleString('en-AU')} h${Math.floor(m%60)?` ${Math.floor(m%60)} min`:''}`;
function sdShell(){const w=S.sd.way,ph=w!=='video',vi=w!=='photo';
 return page('SD card',`${seg('sd.way','What to store',[['photo','Photos'],['video','Video'],['both','Both']])}${w==='both'?`<div class="two">${field('sd.photos','Photos to take')}${field('sd.min','Video, minutes')}</div><div data-part="sd" aria-live="polite"></div>`:''}<div class="two">${pick('sd.g','Card size',CARDS.map(g=>[g,cardN(g)]))}${pick('sd.n','Number of cards',[1,2,3,4,5,6,8,10].map(n=>[n,n]))}</div>
 ${ph?`<div class="two">${field('sd.mp','Megapixels')}${pick('sd.kind','File type',Object.entries(FILES).map(([k,f])=>[k,f[0]]))}</div>`:''}${vi?`<div class="${S.sd.clip==='own'?'two':''}">${pick('sd.clip','Video quality',vids())}${S.sd.clip==='own'?field('sd.mbps','Bit rate, Mbps'):''}</div>`:''}
 ${w==='both'?'':'<div data-part="sd" aria-live="polite"></div>'}
 ${ph?`${field('sd.own','Size of one photo from your camera, MB (optional)',' placeholder="Worked out for you"')}<p class="mute">For the closest answer, look at the size of a photo you have already taken and enter it here. For RAW + JPEG, add the two together.</p>`:''}
 <p class="mute">These are estimates. Busy, detailed or high-ISO photos make bigger files, and your camera’s own counter may show a lower number to be safe.</p>`)}
function sdParts(){const s=S.sd,w=s.way,ph=w!=='video',vi=w!=='photo',room=cardMB(+s.g)*s.n,mp=num(s.mp),own=s.own===''?null:num(s.own),rate=s.clip==='own'?num(s.mbps):CLIPS[s.clip][1],where=+s.n===1?`a ${cardN(+s.g)} card`:`${s.n} × ${cardN(+s.g)} cards`;
 if(ph&&own==null&&!(mp>=1&&mp<=200))return{sd:bad('Enter your camera’s megapixels, from 1 to 200.')};if(ph&&own!=null&&!(own>=.1&&own<=1000))return{sd:bad('Enter a photo size from 0.1 to 1000 MB, or leave it empty.')};if(vi&&!(rate>=1&&rate<=10000))return{sd:bad('Enter a bit rate from 1 to 10000 Mbps.')};
 const one=own??mp*FILES[s.kind][1],V=[10,30,60,90].find(v=>rate/8<=v),speed=row('Card speed','At least '+(V?'V'+V:'V90'))+(V?'':'<p class="mute">This is faster than SD cards are rated for. Check which card your camera needs.</p>');
 if(w==='photo')return{sd:`<div class="rec">${big(`Photos on ${where}`,many(room/one))}${row('One photo','About '+mbSay(one))}</div>${own==null?`<div class="rec"><h3>Every file type at ${esc(s.mp)} MP</h3>${Object.entries(FILES).map(([k,f])=>row(f[0]+(k===s.kind?' (chosen)':''),many(room/(mp*f[1])))).join('')}</div>`:''}`};
 if(w==='video')return{sd:`<div class="rec">${big(`Video on ${where}`,mins(room/clipMB(rate,1)))}${row('One hour uses',mbSay(clipMB(rate,60)))}${speed}</div><div class="rec"><h3>Every quality</h3>${Object.values(CLIPS).map(c=>row(c[0],mins(room/clipMB(c[1],1)))).join('')}</div>`};
 const n=num(s.photos||0),m=num(s.min||0);if(!(n>=0&&n<=1e6&&m>=0&&m<=1e5))return{sd:bad('Enter how many photos and how many minutes of video you plan to take.')};
 const use=n*one+clipMB(rate,m),left=room-use,fit=CARDS.find(g=>cardMB(g)>=use),need=Math.ceil(use/cardMB(+s.g));
 return{sd:`<div class="rec"><p>You need about</p><p class="time num">${mbSay(use)}</p><p class="${left>=0?'good':'bad'}"><b>${left>=0?`That fits on ${where}.`:`That is too much for ${where}.`}</b></p><div class="bar" style="display:block;padding:0;border:0;margin-bottom:10px"><i style="width:${Math.min(100,use/room*100)}%"></i></div>
 ${left>=0?row('Room left',mbSay(left))+row('Enough for',`${many(left/one)} more photos, or ${mins(left/clipMB(rate,1))} of video`):row(`${cardN(+s.g)} cards needed`,need.toLocaleString('en-AU'))+(fit?row('Or one card of',cardN(fit)):'')}${row('Photos use',mbSay(n*one))}${row('Video uses',mbSay(clipMB(rate,m)))}${m>0?speed:''}</div>`}}

const set=(k,v)=>{const[g,n]=k.split('.');S[g][n]=v};
return{
 LIST:{sd:['SD card','How many photos and how much video will fit'],star:['Star photos','Longest shutter before stars trail'],lapse:['Time-lapse','How many photos, how often, how long'],flash:['Flash','The aperture for your flash and distance'],fov:['Field of view','What each lens fits in the frame'],film:['Film','Shot log for each roll, and slow exposures']},
 SHELL:{sd:sdShell,star:starShell,lapse:lapseShell,flash:flashShell,fov:fovShell,film:filmShell},PARTS:{sd:sdParts,star:starParts,lapse:lapseParts,flash:flashParts,fov:fovParts,film:filmParts},
 back(){if(S.tool==='film'&&S.film.tab==='log'&&roll()){S.film.roll=null;go('film');return true}return false},
 acts:{
  newroll(){const name=$('r-name').value.trim(),iso=$('r-iso').value.trim();if(!name){toast('Type the film’s name first.');return}const r={id:Date.now().toString(36),name,iso:iso||'as on the box',max:+$('r-max').value,note:$('r-note').value.trim(),at:today(),shots:[],done:false};S.rolls.unshift(r);S.film.roll=r.id;go('film')},
  allrolls(){S.film.roll=null;go('film')},
  addshot(){const r=roll(),t=$('s-t').value;r.shots.push({a:+$('s-a').value,t:t==='B'?t:+t,note:$('s-note').value.trim(),when:`${nice(today())}, ${Zone.time(Date.now(),Zone.here)}`});const n=r.shots.length;go('film',false);toast(n===r.max?`Shot ${n} logged. That is the last one on this roll.`:`Shot ${n} logged.`)},
  copyroll(){copy(rollText(roll()),'Log')},rolldone(){const r=roll();r.done=!r.done;go('film')},
  rolldel(){const r=roll();if(sure!==r.id){sure=r.id;go('film',false);return}sure=null;S.rolls=S.rolls.filter(q=>q!==r);S.film.roll=null;go('film');toast('Roll deleted.')},
  filmrun(){const c=slowFilm(filmOf(S.film.kind)[1],num(S.film.t));runFor(c,tell(c),'film')}},
 click(d){
  if(d.pickf){const[g,n,v]=d.pickf.split('.');S[g][n]=v;go(S.tool,false);$(`${g}-${n}-${v}`).focus({preventScroll:true})}
  else if(d.fovlens){const l=S.lenses[d.fovlens];S.fov.f=String(l.f1);go('fov')}
  else if(d.roll){sure=null;S.film.roll=d.roll;go('film')}
  else if(d.delshot){roll().shots.splice(+d.delshot,1);go('film',false)}else return false;return true},
 input(t){if(!t.dataset.f)return false;set(t.dataset.f,t.type==='range'?+t.value:t.value.trim());if(t.id==='sd-clip'){go('sd',false);$('sd-clip').focus({preventScroll:true})}else paint();return true}}
}
