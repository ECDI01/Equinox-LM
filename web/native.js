// Bridge to the Android and iPhone app. In a normal browser Native.on is false and nothing here runs.
const Native={
 on:!!(self.EquinoxAndroid||self.webkit?.messageHandlers?.equinox),
 android:!!self.EquinoxAndroid,
 post(type,data={}){const m=JSON.stringify({type,...data});
  if(self.EquinoxAndroid)self.EquinoxAndroid.post(m);else self.webkit?.messageHandlers?.equinox?.postMessage(m)},
 handlers:{},receive(m){this.handlers[m.type]?.(m)},back(){return this.handlers.back?.()===true}
};
self.EquinoxNative=Native;
if(Native.on)document.documentElement.classList.add('native');

// Light level from one camera frame: what the phone's exposure implies, corrected by how
// bright the picture actually came out compared with mid-grey (18% linear).
function frameEV(m,spot){
 const set=Math.log2(m.n*m.n/m.t)-Math.log2(m.iso/100),y=spot?m.ys:m.y;
 return set+clamp(Math.log2(Math.max(y,.0008)/.18),-5,2.5);
}
// Light falling on the subject, from a front light sensor in lux
const luxEV=lux=>Math.log2(Math.max(lux,.05)/2.5);
// Steady the number: follow big changes at once and ignore flicker
function steady(prev,next){return prev==null||Math.abs(next-prev)>1?next:prev+(next-prev)*.25}
