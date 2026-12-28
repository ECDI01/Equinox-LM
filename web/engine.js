// Exposure maths. Aperture, shutter and ISO are counted in third-stops:
// a = thirds above f/1, t = thirds faster than 1 s, s = thirds above ISO 100.
const AP=[1,1.1,1.2,1.4,1.6,1.8,2,2.2,2.5,2.8,3.2,3.5,4,4.5,5,5.6,6.3,7.1,8,9,10,11,13,14,16,18,20,22,25,29,32];
const SH=['30 s','25 s','20 s','15 s','13 s','10 s','8 s','6 s','5 s','4 s','3.2 s','2.5 s','2 s','1.6 s','1.3 s','1 s','0.8 s','0.6 s','0.5 s','0.4 s','0.3 s','1/4','1/5','1/6','1/8','1/10','1/13','1/15','1/20','1/25','1/30','1/40','1/50','1/60','1/80','1/100','1/125','1/160','1/200','1/250','1/320','1/400','1/500','1/640','1/800','1/1000','1/1250','1/1600','1/2000','1/2500','1/3200','1/4000','1/5000','1/6400','1/8000'];
const IS=[50,64,80,100,125,160,200,250,320,400,500,640,800,1000,1250,1600,2000,2500,3200,4000,5000,6400,8000,10000,12800,16000,20000,25600,32000,40000,51200];
const T0=-15,S0=-3;
const fA=a=>'f/'+AP[a],fT=t=>SH[t-T0],fS=s=>'ISO '+IS[s-S0].toLocaleString('en-US');
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const nearA=n=>AP.reduce((b,v,i)=>Math.abs(v-n)<Math.abs(AP[b]-n)?i:b,0);
const secs=t=>2**(-t/3);
const setEV=x=>(x.a+x.t-x.s)/3;            // the light level these settings suit
const stops=n=>{const w=Math.floor(n/3),r=n%3,f=['','⅓','⅔'][r];return (w?w+(f?' '+f:''):f||'0')+(n>3?' stops':' stop')};

const EFFECTS={
 blur:{name:'Blurred background',lead:'a'},
 sharp:{name:'Everything sharp',lead:'a'},
 freeze:{name:'Freeze movement',lead:'t'},
 motion:{name:'Show movement',lead:'t'},
 clean:{name:'Cleanest image',lead:'s'},
 low:{name:'Dim light, handheld',lead:'t'}};
const MOVES={
 still:{name:'Not moving',floor:-99,freeze:21,motion:0},
 walk:{name:'Walking',floor:21,freeze:24,motion:6},
 run:{name:'Running or cycling',floor:27,freeze:30,motion:15},
 fast:{name:'Cars, birds, sport',floor:30,freeze:33,motion:18},
 water:{name:'Flowing water',floor:-99,freeze:30,motion:3}};

// widest aperture of a lens at a focal length
function wide(l,f){const k=l.f2===l.f1?0:(f-l.f1)/(l.f2-l.f1);return nearA(l.n1+(l.n2-l.n1)*k)}
// slowest shutter that is safe to hold by hand
function handT(f,crop,is){return Math.ceil(3*Math.log2(f*crop)-.35)-(is?6:0)}

function limits(c){return{aMin:wide(c.lens,c.focal),aMax:27,tMin:T0,tMax:c.body.tMax,sMin:c.body.sMin,sMax:c.body.sMax,
 hand:c.tripod?T0:clamp(handT(c.focal,c.body.crop,c.lens.is),T0,c.body.tMax)}}

// Move the settings through the listed steps until they match the light.
// n = a+t-s the light asks for. A step is [setting, limit]; each moves only the way that helps.
function settle(x,n,brightSteps,darkSteps){
 let e=n-(x.a+x.t-x.s);
 for(const [k,lim] of e>0?brightSteps:darkSteps){
  if(!e)break;
  const sign=k==='s'?-1:1,want=x[k]+sign*e;
  const to=(want>x[k])?Math.min(want,Math.max(lim,x[k])):Math.max(want,Math.min(lim,x[k]));
  e-=sign*(to-x[k]);x[k]=to;
 }
 return e;                                  // >0 still too bright, <0 still too dark
}

// c: {ev, comp(thirds), effect, body, lens, focal, tripod, move}
function suggest(c){
 const L=limits(c),m=MOVES[c.move],n=Math.round(c.ev*3)-c.comp;
 const floor=clamp(Math.max(L.hand,m.floor),L.tMin,L.tMax),A=v=>clamp(v,L.aMin,L.aMax);
 const bright=[['t',L.tMax],['a',L.aMax]];
 let x,e,target=null;
 if(c.effect==='blur'){x={a:L.aMin,t:floor,s:L.sMin};e=settle(x,n,bright,[['s',L.sMax],['t',L.hand]])}
 else if(c.effect==='sharp'){x={a:A(c.body.crop>1.2?18:21),t:floor,s:L.sMin};e=settle(x,n,bright,[['s',Math.min(12,L.sMax)],['a',A(15)],['s',L.sMax],['a',L.aMin],['t',L.hand]])}
 else if(c.effect==='freeze'){target=Math.min(m.freeze,L.tMax);x={a:A(15),t:target,s:L.sMin};e=settle(x,n,bright,[['a',L.aMin],['s',L.sMax],['t',L.hand]])}
 else if(c.effect==='motion'){target=m.motion;x={a:A(18),t:target,s:L.sMin};e=settle(x,n,[['a',L.aMax],['t',L.tMax]],[['a',L.aMin],['s',L.sMax],['t',L.tMin]])}
 else if(c.effect==='clean'){x={a:A(15),t:floor,s:L.sMin};e=settle(x,n,bright,[['a',L.aMin],['s',L.sMax],['t',L.hand]])}
 else{x={a:L.aMin,t:L.hand,s:L.sMin};e=settle(x,n,bright,[['s',L.sMax]])}
 return{...x,e,target,L};
}

// The photographer changes one setting; the others move to keep the same brightness.
function rebalance(x,k,d,c){
 const L=limits(c),n=Math.round(c.ev*3)-c.comp,lo={a:L.aMin,t:L.tMin,s:L.sMin},hi={a:L.aMax,t:L.tMax,s:L.sMax};
 const y={a:x.a,t:x.t,s:x.s};y[k]+=d;
 if(y[k]<lo[k]||y[k]>hi[k])return null;
 const o={a:['t','s'],t:['s','a'],s:['t','a']}[k],st=dir=>o.map(j=>[j,(j==='s')!==dir?hi[j]:lo[j]]);
 const e=settle(y,n,st(true),st(false));
 return e&&d?null:{...y,e,target:null,L};
}

// sharp zone in metres
function depth(f,a,d,crop){
 const N=AP[a],c=.03/crop,H=f*f/(N*c)+f,s=d*1000;
 return{near:H*s/(H+s-f)/1000,far:H<=s?Infinity:H*s/(H-s+f)/1000};
}
const metres=m=>m===Infinity?'the horizon':m<1?Math.round(m*100)+' cm':(m<10?m.toFixed(1):Math.round(m))+' m';

// Exposure values that the phone wrote into a JPEG
function readExif(buf){
 const v=new DataView(buf);if(v.byteLength<4||v.getUint16(0)!==0xFFD8)return null;
 let p=2;
 while(p+4<v.byteLength){
  const mk=v.getUint16(p),len=v.getUint16(p+2);
  if(mk===0xFFE1&&v.getUint32(p+4)===0x45786966){
   const b=p+10,le=v.getUint16(b)===0x4949,u2=o=>v.getUint16(b+o,le),u4=o=>v.getUint32(b+o,le);
   const dir=o=>{const r={},n=u2(o);for(let i=0;i<n;i++){const q=o+2+i*12;r[u2(q)]={type:u2(q+2),at:q+8}}return r};
   const rat=e=>{const o=u4(e.at);return u4(o)/u4(o+4)};
   const d0=dir(u4(4));if(!d0[0x8769])return null;
   const d=dir(u4(d0[0x8769].at));
   if(!d[0x829A]||!d[0x829D]||!d[0x8827])return null;
   const t=rat(d[0x829A]),n=rat(d[0x829D]),iso=d[0x8827].type===3?u2(d[0x8827].at):u4(d[0x8827].at);
   const ev=Math.log2(n*n/t)-Math.log2(iso/100);
   return Number.isFinite(ev)?{t,n,iso,ev}:null;
  }
  if((mk&0xFF00)!==0xFF00||mk===0xFFDA)return null;
  p+=2+len;
 }
 return null;
}
