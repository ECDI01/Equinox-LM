// Loading screen: the logo with a working lens iris that closes and opens for 3.5 seconds.
const Splash={ms:3500,done:false,ready:null};
{
const box=document.getElementById('splash'),cv=document.getElementById('iris'),g=cv.getContext('2d',{willReadFrequently:true});   // drawn by the CPU, so it doesn't depend on the phone's graphics driver
// Measured from the logo artwork, in its pixels, from the middle of the lens: the radius of the
// blades, the gap between them, and the circle that the curved edge of the first blade follows.
const R=227,GAP=16,RC=563.4,C=[411.2,204.2],PIN=[60.5,-236.7];
const turn=(p,a)=>[p[0]*Math.cos(a)-p[1]*Math.sin(a),p[0]*Math.sin(a)+p[1]*Math.cos(a)];
// Turning a blade about its pin on the rim swings that circle, which changes the opening.
const mid=t=>{const d=turn([C[0]-PIN[0],C[1]-PIN[1]],t);return[PIN[0]+d[0],PIN[1]+d[1]]};
const hole=t=>RC-Math.hypot(...mid(t));                       // radius of the opening
const find=r=>{const s=hole(.01)>hole(0)===r>hole(0)?.001:-.001;let t=0;while((hole(t)-r)*(hole(0)-r)>0&&Math.abs(t)<2)t+=s;return t};
const REST=0,shut=find(1),wide=find(188);
// time in ms, and how far each blade has turned
const KEYS=[[0,REST],[1110,shut],[2475,wide],[3500,REST]];
const ease=u=>u<.5?4*u*u*u:1-(-2*u+2)**3/2;
const at=ms=>{for(let i=1;i<KEYS.length;i++)if(ms<=KEYS[i][0]){const[a,x]=KEYS[i-1],[b,y]=KEYS[i];return x+(y-x)*ease((ms-a)/(b-a))}return REST};

function draw(t){
 const w=cv.width,c=mid(t);g.setTransform(1,0,0,1,0,0);g.clearRect(0,0,w,w);g.setTransform(w/480,0,0,w/480,w/2,w/2);
 // light falls on the inner edges and fades toward the rim, as in the artwork
 const rim=g.createRadialGradient(0,0,0,0,0,R);for(const[r,v]of[[0,252],[90,246],[135,229],[165,201],[195,154],[R,106]])rim.addColorStop(r/R,`rgb(${v} ${v} ${v})`);
 for(let k=0;k<6;k++){
  const m=turn(c,k*Math.PI/3),n=turn(c,(k-1)*Math.PI/3);
  // a blade is the part of the disc outside its own edge and inside the edge of the blade before it
  g.save();g.beginPath();g.arc(0,0,R,0,7);g.clip();
  g.beginPath();g.arc(n[0],n[1],RC-GAP,0,7);g.clip();
  g.beginPath();g.rect(-300,-300,600,600);g.moveTo(m[0]+RC,m[1]);g.arc(m[0],m[1],RC,0,Math.PI*2);g.clip('evenodd');
  g.fillStyle=rim;g.fillRect(-R,-R,2*R,2*R);
  const s=g.createRadialGradient(m[0],m[1],RC,m[0],m[1],RC+130);s.addColorStop(0,'rgb(0 0 0/0)');s.addColorStop(1,'rgb(0 0 0/.5)');
  g.fillStyle=s;g.fillRect(-R,-R,2*R,2*R);g.restore();
 }
}
const size=()=>{const w=Math.round(cv.clientWidth*Math.min(3,devicePixelRatio||1));if(w&&cv.width!==w)cv.width=cv.height=w};
let start=null;
Splash.ready=new Promise(ok=>{
 const end=()=>{if(Splash.done)return;Splash.done=true;box.classList.add('gone');setTimeout(()=>box.remove(),320);ok()};
 const step=now=>{if(Splash.done)return;start??=now;const ms=now-start;size();draw(at(ms));ms>=Splash.ms?end():requestAnimationFrame(step)};
 size();draw(REST);
 // begin once the picture is on screen, so the animation is never cut short
 const logo=document.getElementById('logo');Promise.race([logo.decode().catch(()=>{}),new Promise(r=>setTimeout(r,800))]).then(()=>requestAnimationFrame(step));
 setTimeout(end,6000);                       // never trap anyone here
});
Splash.draw=ms=>{size();draw(at(ms))};
}
