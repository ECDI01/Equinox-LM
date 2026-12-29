// Lesson photos, kept in this browser only. Falls back to memory when storage is blocked.
const Photos={list:[],receipts:[],urls:{},db:null,temp:false,
 async load(){
  try{this.db=await new Promise((ok,no)=>{const r=indexedDB.open('equinox-lm',1);r.onupgradeneeded=()=>r.result.createObjectStore('photos',{keyPath:'id'});r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error)});
   this.list=await new Promise((ok,no)=>{const r=this.db.transaction('photos').objectStore('photos').getAll();r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error)});
  }catch{this.temp=true}
  this.list.sort((a,b)=>a.at-b.at);this.receipts=this.list.filter(p=>p.order);this.list=this.list.filter(p=>!p.order)},
 async write(fn){if(this.db)try{await new Promise((ok,no)=>{const t=this.db.transaction('photos','readwrite');fn(t.objectStore('photos'));t.oncomplete=ok;t.onerror=t.onabort=()=>no(t.error)});return}catch{}
  this.temp=true},
 url(p){return this.urls[p.id]||(this.urls[p.id]=URL.createObjectURL(p.blob))},
 async add(file,info){
  let ex=null;try{ex=readExif(await file.arrayBuffer())}catch{}
  const src=await createImageBitmap(file),k=Math.min(1,(info.order?2000:1400)/Math.max(src.width,src.height)),c=document.createElement('canvas');
  c.width=Math.round(src.width*k);c.height=Math.round(src.height*k);
  const g=c.getContext('2d');g.fillStyle='#fff';g.fillRect(0,0,c.width,c.height);g.drawImage(src,0,0,c.width,c.height);src.close();
  const s=document.createElement('canvas');s.width=s.height=128;const h=s.getContext('2d',{willReadFrequently:true});h.drawImage(c,0,0,128,128);
  const d=h.getImageData(0,0,128,128).data;let sum=0,cut=0,r=0,b=0;
  for(let i=0;i<d.length;i+=4){sum+=.2126*d[i]+.7152*d[i+1]+.0722*d[i+2];if(d[i]>250&&d[i+1]>250&&d[i+2]>250)cut++;r+=d[i];b+=d[i+2]}
  const n=d.length/4,blob=await new Promise(ok=>c.toBlob(ok,'image/jpeg',.86));
  const p={id:Date.now()+'-'+Math.random().toString(36).slice(2,7),at:Date.now(),...info,w:c.width,h:c.height,blob,ex,light:sum/n,cut:cut/n,warm:Math.log2((r+n)/(b+n))};
  (p.order?this.receipts:this.list).push(p);await this.write(o=>o.put(p));return p},
 async remove(id){this.list=this.list.filter(p=>p.id!==id);this.receipts=this.receipts.filter(p=>p.id!==id);if(this.urls[id]){URL.revokeObjectURL(this.urls[id]);delete this.urls[id]}await this.write(o=>o.delete(id))}
};
const expo=e=>`f/${+e.n.toFixed(1)}, ${e.t<.3?'1/'+Math.round(1/e.t):+e.t.toFixed(1)} s, ISO ${e.iso}`;
// Plain-language differences of photo b compared with photo a
function differences(a,b){
 const out=[],dl=b.light-a.light,dw=b.warm-a.warm,pc=v=>v<.005?'none':v<.1?(v*100).toFixed(1)+'%':Math.round(v*100)+'%';
 out.push(['Brightness',Math.abs(dl)<8?'About the same':`${Math.abs(dl)>45?'Much ':''}${dl>0?'brighter':'darker'}`.replace(/^b/,'B').replace(/^d/,'D')]);
 out.push(['Blank white areas',`${pc(a.cut)} before, ${pc(b.cut)} now`]);
 out.push(['Colour',Math.abs(dw)<.1?'About the same':dw>0?'Warmer, more orange':'Cooler, more blue']);
 if(a.ex&&b.ex){const f=(n,d,w1,w2)=>{const t=Math.round(d*3);if(t)out.push([n,`${stops(Math.abs(t))} ${t>0?w1:w2}`])};
  f('Aperture',2*Math.log2(a.ex.n/b.ex.n),'wider','narrower');f('Shutter',Math.log2(a.ex.t/b.ex.t),'faster','slower');f('ISO',Math.log2(b.ex.iso/a.ex.iso),'higher','lower')}
 return out;
}
