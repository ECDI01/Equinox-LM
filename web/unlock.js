// The free version and the one-off unlock. The phone's own shop says whether this copy is paid for.
// The copy from GitHub has no shop: everything is open, with a switch in My gear to see what a free user sees.
const FREE={lessons:['exposure','aperture','shutter','iso','metering','crop'],tasks:['t1','t2','t3','t4','t5'],tools:['crop']};
function Unlock(S,{$,open,shut,toast,sheetLabel}){
 const shop=()=>S.shop?.mode==='play'||S.shop?.mode==='ios',locked=()=>shop()?!S.shop.owned:!!S.tryFree;
 const free=(kind,id)=>!locked()||FREE[kind].includes(id);
 const lock='<svg class="lock" viewBox="0 0 16 16" role="img" aria-label="Full version"><path d="M4 7V5a4 4 0 0 1 8 0v2h1v7H3V7zm2 0h4V5a2 2 0 0 0-4 0z" fill="currentColor"/></svg>';
 // leave a page that this copy can't open any more
 const tidy=()=>{if(!locked())return;if(S.lesson&&S.lesson!=='_progress'&&!free('lessons',S.lesson))S.lesson=null;if(S.task&&!free('tasks',S.task))S.task=null;if(S.tool&&!free('tools',S.tool)&&!S.ndRun)S.tool=null};
 let showing=false;
 function show(){const price=shop()?S.shop.price:'A$14.99';sheetLabel('Unlock the full version');showing=true;
  $('sheet').innerHTML=`<div class="pay"><h2>Unlock everything</h2><p>Pay once and keep it. No subscription.</p><ul><li><b>All ${LESSONS.length} lessons</b>, from portraits to the Milky Way</li><li><b>All ${TASKS.length} practice shots</b>, with lenses and studio lights</li><li><b>Timed tests</b> and personal bests</li><li><b>Sun, moon and Milky Way planner</b> with saved places</li><li><b>Every tool</b>: SD card, depth of field, long exposure, stars, time-lapse, flash and film</li></ul>
  <button class="big red" id="buy" data-act="buy">${price?`Unlock for ${price}`:'Unlock the full version'}</button><button class="ghost" id="restore" data-act="restore">I’ve already paid</button><button class="ghost" id="close" data-act="close">Not now</button><p class="fine">The meter, the crop sensor calculator, ${FREE.lessons.length} lessons and ${FREE.tasks.length} practice shots stay free.${shop()?'':' This is a preview, so no payment is taken.'}</p></div>`;
  $('sheet').hidden=false;$('main').inert=true;$('sheet').scrollTop=0;$('buy').focus({preventScroll:true})}
 return{locked,lock,free,show,tidy,
  mark:(kind,id)=>free(kind,id)?'':lock,
  // true when the button leads to something in the full version, after showing the offer
  stops(d){if(!locked())return false;
   const next=d.act==='nexttask'&&TASKS[TASKS.findIndex(t=>t.id===S.task)+1];
   if(d.race||d.act==='starttest'||d.lesson&&!free('lessons',d.lesson)||d.task&&!free('tasks',d.task)||d.tool&&!free('tools',d.tool)||next&&!free('tasks',next.id)){show();return true}return false},
  got(m){const was=locked();S.shop={mode:m.mode,owned:m.owned??S.shop?.owned??false,price:m.price??S.shop?.price};tidy();
   if(was!==locked()){if(!$('sheet').hidden&&showing)shut();open(S.tab,false);if(was&&shop())toast('Thank you. Everything is unlocked.')}
   else if(!$('sheet').hidden&&showing&&m.price&&$('buy'))$('buy').textContent=`Unlock for ${m.price}`;
   if(m.note)toast(m.note)},
  card:()=>`<div class="sec"><h3>Your version</h3></div>${shop()?(locked()?'<p>Free version.</p><button class="big red" id="unlock" data-act="unlock">Unlock everything</button><button class="ghost" id="restore2" data-act="restore">I’ve already paid</button>':'<p>Full version. Thank you for supporting Equinox LM.</p>'):`<p>Full version. This is your own copy, so everything is open.</p><label class="tog"><input type="checkbox" id="tryfree"${S.tryFree?' checked':''}>Show the app as a free user sees it</label>`}`,
  change(t){if(t.id!=='tryfree')return false;S.tryFree=t.checked;tidy();open('gear',false);toast(t.checked?'Showing the free version. Turn this off to open everything again.':'Everything is open again.');return true},
  acts:{unlock:show,buy(){if(shop()){Native.post('store',{ask:'buy'});return}S.tryFree=false;shut();open(S.tab,false);toast('Preview finished and everything is open. No payment was taken.')},
   restore(){if(shop()){toast('Checking…');Native.post('store',{ask:'restore'})}else toast('This is a preview, so there is no payment to find.')}}}
}
