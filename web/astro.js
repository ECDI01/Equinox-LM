// Sun, moon and Milky Way positions, worked out on the phone. Angles are in degrees, times are milliseconds since 1970.
// Low-precision series from Meeus, Astronomical Algorithms: about 0.01° for the sun and 0.1° for the moon.
const Astro=(()=>{
 const R=Math.PI/180,sin=d=>Math.sin(d*R),cos=d=>Math.cos(d*R),mod=(v,n=360)=>((v%n)+n)%n,DAY=864e5;
 const cent=ms=>(ms/DAY+2440587.5-2451545)/36525;
 const eps=T=>23.439291-.0130042*T;
 const equ=(lon,lat,T)=>{const e=eps(T);return{ra:mod(Math.atan2(sin(lon)*cos(e)-Math.tan(lat*R)*sin(e),cos(lon))/R),dec:Math.asin(sin(lat)*cos(e)+cos(lat)*sin(e)*sin(lon))/R}};
 function sunLon(T){const M=357.52911+35999.05029*T;
  return mod(280.46646+36000.76983*T+(1.914602-.004817*T)*sin(M)+.019993*sin(2*M)+.000289*sin(3*M)-.00569-.00478*sin(125.04-1934.136*T))}
 function moonPos(T){const L=218.3164477+481267.88123421*T,D=297.8501921+445267.1114034*T,M=357.5291092+35999.0502909*T,m=134.9633964+477198.8675055*T,F=93.272095+483202.0175233*T;
  const lon=L+6.288774*sin(m)+1.274027*sin(2*D-m)+.658314*sin(2*D)+.213618*sin(2*m)-.185116*sin(M)-.114332*sin(2*F)+.058793*sin(2*D-2*m)+.057066*sin(2*D-M-m)+.053322*sin(2*D+m)+.045758*sin(2*D-M)-.040923*sin(M-m)-.03472*sin(D)-.030383*sin(M+m)+.015327*sin(2*D-2*F)-.012528*sin(m+2*F)+.01098*sin(m-2*F)+.010675*sin(4*D-m)+.010034*sin(3*m)+.008548*sin(4*D-2*m)-.007888*sin(2*D+M-m)-.006766*sin(2*D+M)-.005163*sin(D-m);
  const lat=5.128122*sin(F)+.280602*sin(m+F)+.277693*sin(m-F)+.173237*sin(2*D-F)+.055413*sin(2*D-m+F)+.046271*sin(2*D-m-F)+.032573*sin(2*D+F)+.017198*sin(2*m+F)+.009266*sin(2*D+m-F)+.008822*sin(2*m-F);
  const km=385000.56-20905.355*cos(m)-3699.111*cos(2*D-m)-2955.968*cos(2*D)-569.925*cos(2*m);
  return{lon:mod(lon),lat,km}}
 function altaz(q,ms,p){const T=cent(ms),H=280.46061837+360.98564736629*(ms/DAY+2440587.5-2451545)+.000387933*T*T+p.lon-q.ra;
  return{alt:Math.asin(sin(p.lat)*sin(q.dec)+cos(p.lat)*cos(q.dec)*cos(H))/R,az:mod(Math.atan2(-sin(H)*cos(q.dec),sin(q.dec)*cos(p.lat)-cos(q.dec)*cos(H)*sin(p.lat))/R)}}
 const sun=(ms,p)=>{const T=cent(ms);return altaz(equ(sunLon(T),0,T),ms,p)};
 const moon=(ms,p)=>{const T=cent(ms),m=moonPos(T),a=altaz(equ(m.lon,m.lat,T),ms,p);a.alt-=Math.asin(6378.14/m.km)/R*cos(a.alt);return a};   // seen from the ground, not the Earth's centre
 const core=(ms,p)=>{const y=cent(ms)*100;return altaz({ra:266.4168+57.2/3600*y,dec:-29.0078-1.25/3600*y},ms,p)};                                 // the bright centre of the Milky Way
 const elong=ms=>{const T=cent(ms);return mod(moonPos(T).lon-sunLon(T))};
 const lit=ms=>(1-cos(elong(ms)))/2;
 // when f passes the level v between two times, going up or down
 function cross(f,v,from,to,step=6e5){const out=[];let a=f(from)-v;for(let t=from;t<to;t+=step){const e=Math.min(to,t+step),b=f(e)-v;if(a<0!==b<0){let lo=t,hi=e;while(hi-lo>5e3){const m=(lo+hi)/2;if(f(m)-v<0===a<0)lo=m;else hi=m}out.push({t:(lo+hi)/2,up:a<0})}a=b}return out}
 // the next time the moon reaches an angle from the sun: 0 is new, 180 is full
 function phase(target,from){let t=from+mod(target-elong(from))/360*29.530589*DAY;for(let i=0;i<6;i++)t+=(mod(target-elong(t)+180)-180)/360*29.530589*DAY;return t<from?phase(target,from+2*DAY):t}
 return{sun,moon,core,elong,lit,cross,phase,DAY}})();

// Clock times in the place's own time zone
const Zone=(()=>{const cache={},f=(tz,o)=>cache[tz+JSON.stringify(o)]??=new Intl.DateTimeFormat('en-AU',{timeZone:tz,...o});
 const parts=(ms,tz)=>Object.fromEntries(f(tz,{year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',second:'2-digit',hourCycle:'h23'}).formatToParts(ms).map(p=>[p.type,p.value]));
 const offset=(ms,tz)=>{const p=parts(ms,tz);return Date.UTC(p.year,p.month-1,p.day,p.hour,p.minute,p.second)-Math.floor(ms/1e3)*1e3};
 return{
  here:Intl.DateTimeFormat().resolvedOptions().timeZone||'UTC',
  day:(ms,tz)=>{const p=parts(ms,tz);return`${p.year}-${p.month}-${p.day}`},
  // midnight or another time of day on a date written as 2026-12-29
  at:(date,min,tz)=>{const u=Date.parse(date+'T00:00:00Z')+min*6e4;let t=u-offset(u,tz);return u-offset(t,tz)},
  time:(ms,tz)=>f(tz,{hour:'numeric',minute:'2-digit',hour12:true}).format(ms).replace(/\s/g,' ').toLowerCase(),
  date:(ms,tz,long)=>f(tz,long?{weekday:'long',day:'numeric',month:'long',year:'numeric'}:{weekday:'short',day:'numeric',month:'short'}).format(ms),
  shift:(date,n)=>new Date(Date.parse(date+'T00:00:00Z')+n*Astro.DAY).toISOString().slice(0,10)}})();

function dayPlan(p,date){
 const a=Zone.at(date,0,p.tz),b=Zone.at(Zone.shift(date,1),0,p.tz),s=t=>Astro.sun(t,p).alt;
 const mid=(a+b)/2,get=v=>{const c=Astro.cross(s,v,a,b);return{am:c.find(x=>x.up)?.t,pm:c.findLast(x=>!x.up)?.t}};
 const m=Astro.cross(t=>Astro.moon(t,p).alt,-.833,a,b),noon=Zone.at(date,720,p.tz);
 return{a,b,mid,rise:get(-.833),gold:get(6),blue:get(-4),dusk:get(-6),dark:get(-18),moonUp:m.find(x=>x.up)?.t,moonDown:m.find(x=>!x.up)?.t,lit:Astro.lit(noon),elong:Astro.elong(noon),high:s(mid)}}

// Longest stretch of a night (noon to noon) with a dark sky, the core at least 10° up and no strong moonlight
function coreNight(p,date,step=9e5){
 const from=Zone.at(date,720,p.tz),to=from+Astro.DAY,faint=Astro.lit(from+Astro.DAY/2)<.15;let best=null,cur=null,moonlit=0;
 for(let t=from;t<=to;t+=step){
  const up=Astro.sun(t,p).alt<-18&&Astro.core(t,p).alt>10,ok=up&&(faint||Astro.moon(t,p).alt<-.8);if(up&&!ok)moonlit+=step;
  if(ok){cur??={from:t,to:t};cur.to=t;if(!best||cur.to-cur.from>best.to-best.from)best=cur}else cur=null}
 return{best:best&&best.to-best.from>=18e5?best:null,moonlit}}

const CITIES=[
['Australia','Brisbane',-27.47,153.03,'Australia/Brisbane'],['Australia','Gold Coast',-28.02,153.40,'Australia/Brisbane'],['Australia','Sunshine Coast',-26.65,153.07,'Australia/Brisbane'],['Australia','Toowoomba',-27.56,151.95,'Australia/Brisbane'],['Australia','Bundaberg',-24.87,152.35,'Australia/Brisbane'],['Australia','Rockhampton',-23.38,150.51,'Australia/Brisbane'],['Australia','Townsville',-19.26,146.82,'Australia/Brisbane'],['Australia','Cairns',-16.92,145.77,'Australia/Brisbane'],
['Australia','Sydney',-33.87,151.21,'Australia/Sydney'],['Australia','Byron Bay',-28.64,153.61,'Australia/Sydney'],['Australia','Coffs Harbour',-30.30,153.11,'Australia/Sydney'],['Australia','Newcastle',-32.93,151.78,'Australia/Sydney'],['Australia','Wollongong',-34.42,150.89,'Australia/Sydney'],['Australia','Canberra',-35.28,149.13,'Australia/Sydney'],['Australia','Melbourne',-37.81,144.96,'Australia/Melbourne'],['Australia','Geelong',-38.15,144.36,'Australia/Melbourne'],['Australia','Hobart',-42.88,147.33,'Australia/Hobart'],['Australia','Launceston',-41.43,147.14,'Australia/Hobart'],
['Australia','Adelaide',-34.93,138.60,'Australia/Adelaide'],['Australia','Darwin',-12.46,130.84,'Australia/Darwin'],['Australia','Alice Springs',-23.70,133.88,'Australia/Darwin'],['Australia','Uluru',-25.34,131.04,'Australia/Darwin'],['Australia','Perth',-31.95,115.86,'Australia/Perth'],['Australia','Albany',-35.02,117.88,'Australia/Perth'],['Australia','Broome',-17.96,122.24,'Australia/Perth'],
['New Zealand and Pacific','Auckland',-36.85,174.76,'Pacific/Auckland'],['New Zealand and Pacific','Wellington',-41.29,174.78,'Pacific/Auckland'],['New Zealand and Pacific','Christchurch',-43.53,172.64,'Pacific/Auckland'],['New Zealand and Pacific','Queenstown',-45.03,168.66,'Pacific/Auckland'],['New Zealand and Pacific','Suva',-18.14,178.44,'Pacific/Fiji'],['New Zealand and Pacific','Honolulu',21.31,-157.86,'Pacific/Honolulu'],
['Asia','Singapore',1.35,103.82,'Asia/Singapore'],['Asia','Denpasar, Bali',-8.65,115.22,'Asia/Makassar'],['Asia','Bangkok',13.76,100.50,'Asia/Bangkok'],['Asia','Hong Kong',22.32,114.17,'Asia/Hong_Kong'],['Asia','Manila',14.60,120.98,'Asia/Manila'],['Asia','Tokyo',35.68,139.69,'Asia/Tokyo'],['Asia','Delhi',28.61,77.21,'Asia/Kolkata'],['Asia','Dubai',25.20,55.27,'Asia/Dubai'],
['Europe and Africa','London',51.51,-.13,'Europe/London'],['Europe and Africa','Dublin',53.35,-6.26,'Europe/Dublin'],['Europe and Africa','Paris',48.86,2.35,'Europe/Paris'],['Europe and Africa','Berlin',52.52,13.41,'Europe/Berlin'],['Europe and Africa','Rome',41.90,12.50,'Europe/Rome'],['Europe and Africa','Reykjavik',64.15,-21.94,'Atlantic/Reykjavik'],['Europe and Africa','Cape Town',-33.92,18.42,'Africa/Johannesburg'],['Europe and Africa','Johannesburg',-26.20,28.05,'Africa/Johannesburg'],
['Americas','New York',40.71,-74.01,'America/New_York'],['Americas','Chicago',41.88,-87.63,'America/Chicago'],['Americas','Denver',39.74,-104.99,'America/Denver'],['Americas','Los Angeles',34.05,-118.24,'America/Los_Angeles'],['Americas','Vancouver',49.28,-123.12,'America/Vancouver'],['Americas','Mexico City',19.43,-99.13,'America/Mexico_City'],['Americas','São Paulo',-23.55,-46.63,'America/Sao_Paulo'],['Americas','Santiago',-33.45,-70.67,'America/Santiago']];
