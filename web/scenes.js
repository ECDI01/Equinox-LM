// Illustrated sample scenes. ev is the average reading, bias the correction the scene really needs.
// data-ev on a shape: how many stops brighter or darker than average that spot is.
const rep=(n,f)=>Array.from({length:n},(_,i)=>f(i)).join('');
const SCENES={
park:{name:'Park portrait',ev:12,bias:0,dist:2,focal:85,move:'still',v:[8,0],
 bg:`<defs><linearGradient id="pk" x2="0" y2="1"><stop stop-color="#cfe3a0"/><stop offset="1" stop-color="#5f8f4a"/></linearGradient></defs>
 <g data-ev="0.7"><rect width="400" height="300" fill="url(#pk)"/></g>
 <g data-ev="-1">${rep(7,i=>`<path d="M${20+i*62} 210v-${90+i*37%50}" stroke="#4a3b2c" stroke-width="${7+i%3*3}"/><circle cx="${20+i*62}" cy="${70+i*29%40}" r="${36+i*13%18}" fill="${['#3f7438','#578f3f','#2f5f35'][i%3]}"/>`)}</g>
 <g data-ev="2">${rep(26,i=>`<circle cx="${(i*83)%400}" cy="${14+(i*47)%120}" r="${3+i%4}" fill="#fff6c4"/>`)}</g>
 <path data-ev="0" d="M0 205h400v95H0z" fill="#86b155"/><path data-ev="1.3" d="M230 205q60 30 20 95h120q-20-60-110-95z" fill="#e4d3ac"/>
 <g data-ev="-1" stroke="#7d3a24" stroke-width="5"><path d="M38 196h82M38 208h82M46 196v34M112 196v34"/></g>`,
 sub:`<path data-ev="-1.3" d="M148 128q-8-86 56-86t58 80q2 44 12 62l-134 2q12-22 8-58z" fill="#3a221b"/>
 <path data-ev="0.3" d="M184 150h42v48h-42z" fill="#b9744f"/><path data-ev="-0.3" d="M96 300q4-78 76-94l33 20 33-20q72 16 78 94z" fill="#c8402f"/><path data-ev="-1" d="M205 226l33-20q72 16 78 94h-90z" fill="#9e2c22"/>
 <path data-ev="0.7" d="M166 106q0-46 40-46t40 46q0 56-40 62-40-6-40-62z" fill="#dc9a70"/><path data-ev="0" d="M212 60q34 4 34 46 0 56-40 62 22-22 18-58z" fill="#c07d56"/>
 <path data-ev="-1.3" d="M160 108q4-54 50-54 42 2 42 52-26-8-38-34-14 26-54 36z" fill="#3a221b"/>
 <g fill="#2b1a15"><circle cx="190" cy="112" r="3.6"/><circle cx="224" cy="112" r="3.6"/></g><path d="M192 139q14 11 28 0" stroke="#8d3f31" stroke-width="3.5" fill="none" stroke-linecap="round"/><path d="M206 114l-4 14h7" stroke="#a9653f" stroke-width="2" fill="none"/>`},
street:{name:'Cyclist in sun',ev:15,bias:0,dist:8,focal:70,move:'run',v:[850,0],
 bg:`<rect data-ev="1" width="400" height="300" fill="#7cc0e2"/>
 ${rep(5,i=>`<g><path data-ev="${[1,0,.3,1,0][i]}" d="M${i*84-10} ${36+i*31%40}h84v190h-84z" fill="${['#f0c987','#d9785a','#eee4cf','#e8a75c','#8fb0a5'][i]}"/>${rep(6,j=>`<path data-ev="-1.7" d="M${i*84+4+j%2*36} ${88+(j>>1)*42}h20v26h-20z" fill="#3d4d57"/>`)}</g>`)}
 <path data-ev="-1" d="M0 206h400v12H0z" fill="#8d877c"/><path data-ev="0.3" d="M0 218h400v82H0z" fill="#75777a"/><g data-ev="1.7" fill="#f4f1e8">${rep(6,i=>`<path d="M${i*76} 276h42v6h-42z"/>`)}</g>
 <path data-ev="-2" d="M96 262q100-16 210 0-100 12-210 0z" fill="#4a4c50"/>`,
 sub:`<g fill="none" stroke="#1d1f22" stroke-width="6"><circle cx="140" cy="222" r="38"/><circle cx="262" cy="222" r="38"/></g><g stroke="#8a8d90" stroke-width="1.3">${rep(8,i=>{const c=Math.cos(i*.785)*36,s=Math.sin(i*.785)*36;return `<path d="M140 222l${c} ${s}M262 222l${c} ${s}"/>`})}</g>
 <path data-ev="0" d="M140 222l32-54h70l-46 56h-56M172 168l24 56M242 168l20 54M236 150l6 18M236 150h18" stroke="#c9281f" stroke-width="6" fill="none" stroke-linejoin="round"/>
 <path data-ev="-1.7" d="M174 150q18 8 30 34l-6 38h18" stroke="#23313d" stroke-width="15" fill="none" stroke-linejoin="round" stroke-linecap="round"/>
 <path data-ev="1.3" d="M170 154q2-56 50-66l12 18q-26 18-30 52z" fill="#f7f3ea"/><path data-ev="0.3" d="M224 102q8 26 30 44" stroke="#d99a72" stroke-width="10" fill="none" stroke-linecap="round"/>
 <circle data-ev="0.3" cx="240" cy="78" r="16" fill="#d99a72"/><path data-ev="0.7" d="M220 74q4-24 26-22 16 4 14 20z" fill="#f2b632"/>`},
fall:{name:'Waterfall',ev:10,bias:0,dist:12,focal:35,move:'water',v:[0,480],clip:'M118 101h164v150H108z',
 bg:`<rect data-ev="1.7" width="400" height="120" fill="#cddbd3"/><g data-ev="-1.3">${rep(13,i=>`<path d="M${i*34-18} 130l22-${70+i*41%50} 22 ${70+i*41%50}z" fill="${i%2?'#2d5644':'#3f6b50'}"/>`)}</g>
 <path data-ev="-1" d="M0 104l60-16 70 20 20 100-30 92H0z" fill="#5d6157"/><path data-ev="-1.7" d="M60 88l70 20 20 100-60 20z" fill="#444a45"/>
 <path data-ev="-1" d="M400 96l-70-10-62 22-12 100 40 92h104z" fill="#666a5e"/><path data-ev="-1.7" d="M330 86l-62 22-12 100 50 10z" fill="#4b504a"/><path data-ev="-2" d="M130 104h140v110H130z" fill="#38403f"/>
 <path data-ev="-0.3" d="M60 226q140-30 290 0l50 74H0z" fill="#4f8285"/>
 <g data-ev="-1"><ellipse cx="70" cy="272" rx="58" ry="26" fill="#4c5149"/><ellipse cx="60" cy="262" rx="44" ry="14" fill="#7f9250"/><ellipse cx="346" cy="280" rx="48" ry="22" fill="#4c5149"/></g>`,
 sub:`<path data-ev="1.7" d="M138 102h124l8 122H130z" fill="#a9c6cb"/><g data-ev="2.3" fill="#fff">${rep(46,i=>`<path d="M${136+(i*37)%126} ${100+(i*53)%112}q${2+i%4} ${6+i%7} 0 ${11+i%5*4}q-${3+i%3}-8 0-${11+i%5*4}z"/>`)}${rep(16,i=>`<circle cx="${122+(i*41)%158}" cy="${208+(i*23)%26}" r="${2+i%4}"/>`)}</g>`},
cafe:{name:'Café at night',ev:6,bias:0,dist:.7,focal:50,move:'still',v:[3,0],
 bg:`<rect data-ev="-1" width="400" height="300" fill="#4b2c22"/><path data-ev="-3" d="M28 40h130v132H28z" fill="#1b2a3c"/><g data-ev="-1">${rep(9,i=>`<circle cx="${42+(i*43)%106}" cy="${66+(i*31)%90}" r="4" fill="${i%2?'#f3b04c':'#e36a4a'}"/>`)}</g><path data-ev="-1.7" d="M28 40h130v132H28zM93 40v132" fill="none" stroke="#7d5237" stroke-width="7"/>
 <g data-ev="-1.3"><path d="M206 92h180v7H206zM206 146h180v7H206z" fill="#8b5a39"/>${rep(12,i=>`<rect x="${212+(i%6)*29}" y="${i<6?62:114}" width="${14+i%3*3}" height="${i<6?30:32}" rx="3" fill="${['#c98343','#5d8078','#e1c9a0','#9c3f2f'][i%4]}"/>`)}</g>
 <g data-ev="3">${[110,232,350].map(x=>`<path d="M${x} 0v18" stroke="#1a110d" stroke-width="3"/><path d="M${x-22} 38q4-22 22-22t22 22z" fill="#241712"/><ellipse cx="${x}" cy="40" rx="15" ry="8" fill="#ffe3a1"/>`).join('')}</g>`,
 sub:`<path data-ev="-0.3" d="M0 214h400v86H0z" fill="#a9683c"/><path data-ev="-1" d="M0 252h400v48H0z" fill="#8b5130"/><ellipse data-ev="-2" cx="206" cy="268" rx="112" ry="17" fill="#5f351f"/>
 <ellipse data-ev="1" cx="196" cy="260" rx="98" ry="17" fill="#e9e2d6"/><ellipse data-ev="0" cx="196" cy="257" rx="58" ry="9" fill="#c3b8a8"/>
 <path data-ev="0.7" d="M258 176q44-8 38 24-6 28-50 28" stroke="#efe9de" stroke-width="12" fill="none"/><path data-ev="1" d="M128 160h136q0 88-46 98h-44q-46-10-46-98z" fill="#f7f2e8"/><path data-ev="0" d="M218 160h46q0 88-46 98h-20q26-30 20-98z" fill="#cfc4b3"/>
 <ellipse data-ev="1" cx="196" cy="160" rx="68" ry="15" fill="#fffdf7"/><ellipse data-ev="-2" cx="196" cy="162" rx="58" ry="10.500" fill="#6b3b20"/><path data-ev="0.7" d="M196 170q-22-7-14-12 8-3 14 3 6-6 14-3 8 5-14 12z" fill="#f0d7ad"/>`},
snow:{name:'Snowy field',ev:15,bias:1.5,dist:5,focal:50,move:'walk',v:[70,0],
 bg:`<rect data-ev="0.3" width="400" height="300" fill="#c9e2f1"/><path data-ev="0" d="M0 128l70-62 66 48 74-72 96 74 50-34 44 40v60H0z" fill="#a3c2d8"/><path data-ev="1" d="M70 66l66 48-54-14zM210 42l96 74-78-32z" fill="#fff"/>
 <g data-ev="-3">${rep(9,i=>`<path d="M${i*50-14} 172l16-${40+i*17%22} 16 ${40+i*17%22}z" fill="#3c6460"/>`)}</g>
 <path data-ev="0.7" d="M0 166q120-20 230 2t170-6v138H0z" fill="#f4f9fc"/><path data-ev="0" d="M0 246q150-40 400-6v60H0z" fill="#dce9f2"/>`,
 sub:`<path data-ev="-1" d="M150 270q50 16 122 0-50-12-122 0z" fill="#a9c3d6"/><path data-ev="-3" d="M184 226h16l-2 46h-20zM210 226h16l6 46h-20z" fill="#26313d"/>
 <path data-ev="-2" d="M172 150q32-20 66 0l10 84h-86z" fill="#d1261f"/><path data-ev="-2.700" d="M212 143q18 2 26 7l10 84h-30z" fill="#a01813"/><path data-ev="-2" d="M174 156l-26 44M236 156l28 38" stroke="#d1261f" stroke-width="16" stroke-linecap="round"/>
 <circle data-ev="-1" cx="205" cy="120" r="23" fill="#e0a57e"/><path data-ev="-2.300" d="M180 116q0-34 26-34t26 34z" fill="#e3a72b"/><circle data-ev="0" cx="206" cy="80" r="8" fill="#fff"/><g fill="#2b1a15"><circle cx="198" cy="123" r="2.500"/><circle cx="213" cy="123" r="2.500"/></g>`}};

let picN=0;
// Draw a scene as the DSLR would record it with settings x = {a,t,s}.
// o: {focal, dist, crop, tripod, is, spot:[x,y], thirds}
function pic(sc,x,o={}){
 if(sc.studio)return studioPic(sc,x);
 const id='p'+picN++,f=o.focal||sc.focal,d=o.dist||sc.dist,crop=o.crop||1,sec=secs(x.t);
 const clear=v=>v<.3?0:v;
 const bg=clear(f*f/(AP[x.a]*d*1000)/(36/crop)*400/3.2);
 const sub=typeof sc.sub==='function'?sc.sub(sec):sc.sub,deep=sc.deep?clear(sc.deep[1]*(1/AP[x.a]-1/(sc.deep[2]||8))):0;   // sharp from f/8, or from the scene's own f-number
 const mv=sc.v.map(v=>clear(Math.min(v*sec*(sc.world?f/14:1),110)/3.2));
 // a scene drawn as one wide view: a longer lens shows a smaller part of it
 const z=sc.world?f/14:1,cam=h=>z===1||!h?h:`<g transform="translate(200 150) scale(${z.toFixed(3)}) translate(${-clamp(sc.mid[0],200/z,400-200/z).toFixed(2)} ${-clamp(sc.mid[1],150/z,300-150/z).toFixed(2)})">${h}</g>`;
 const shake=o.tripod?0:clear(clamp((2**((handT(f,crop,o.is)-x.t)/3)-1.3)*.55,0,7));
 const light=2**(clamp(sc.ev-sc.bias-setEV(x)-(o.nd||0),-6,6)*.5);
 const noise=clamp((x.s-9)*.022,0,.42);
 const back=o.zoom?`<g transform="translate(200 150) scale(${o.zoom.toFixed(3)}) translate(-200 -150)">${sc.bg}</g>`:cam(sc.bg);
 const F=(n,sd)=>`<filter id="${id}${n}" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="${sd}"/></filter>`;
 const use=(n,on)=>on?` filter="url(#${id}${n})"`:'';
 return `<svg viewBox="0 0 400 300" preserveAspectRatio="xMidYMid slice" role="img" aria-label="${sc.name}, shown at ${fA(x.a)}, ${fT(x.t)}, ${fS(x.s)}"><defs>${sc.clip?`<clipPath id="${id}c"><path d="${sc.clip}"/></clipPath>`:''}${F('b',bg.toFixed(1))}${F('m',mv.map(v=>v.toFixed(1)).join(' '))}${F('e',deep.toFixed(1))}${F('k',`${shake.toFixed(1)} ${(shake*.5).toFixed(1)}`)}<filter id="${id}n"><feTurbulence type="fractalNoise" baseFrequency=".8" numOctaves="2"/><feColorMatrix type="saturate" values=".5"/></filter></defs>
 <g style="filter:brightness(${light.toFixed(3)})">${back}<g${use('k',shake)}>${o.pan?`<g${use('m',mv[0])}>${back}</g>`:`<g${use('b',bg)}>${back}</g>`}<g${sc.clip?` clip-path="url(#${id}c)"`:''}><g${use('m',!o.pan&&(mv[0]||mv[1]))}>${sc.deep?`<g${use('e',deep)}>${cam(sc.deep[0])}</g>`:''}${cam(sub)}</g></g></g></g>
 ${noise?`<rect width="400" height="300" filter="url(#${id}n)" opacity="${noise.toFixed(2)}" style="mix-blend-mode:hard-light;pointer-events:none"/>`:''}
 ${o.thirds?'<path d="M133 0v300M267 0v300M0 100h400M0 200h400" stroke="#fff" stroke-width="1.500" pointer-events="none"/>':''}
 ${o.spot?`<g pointer-events="none" fill="none" stroke-width="2.500"><circle cx="${o.spot[0]}" cy="${o.spot[1]}" r="17" stroke="#000"/><circle cx="${o.spot[0]}" cy="${o.spot[1]}" r="15" stroke="#fff"/></g>`:''}</svg>`;
}
