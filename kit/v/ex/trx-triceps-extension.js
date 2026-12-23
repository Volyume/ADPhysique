import {start,V,D,lerp,pose,dir,fk,vWing,out,handles,DIM} from './_wL.js';
import {trxFrame} from './_wH.js';
import {plank,toes} from './_a_press.js';
const F=trxFrame({AY:19.2,AZ:3.6,PZ:12.2,x:1.9}),h=handles(F.T),TZ=-7.6,LEN=6.35,memo={};
// the straps keep their length: as the elbows bend the straight body sinks forward until the forehead meets the hands
start({primary:'triceps',secondary:[],first:'lower',follow:0,cam:[30,5,15],cam2:[-28,6,-16],setup:{cam:[30,5,15]},fault:{red:['elbows'],cam:[29,15,-15]},rects:[...F.rects,[.95,TZ+.3,.9,1.2],[-.95,TZ+.3,.9,1.2]],update(r,M){const x=M.bad,j=1-M.set,key=[r,x,j].join(),phi=lerp(48,60,r);
 const mk=H0=>{let pt=45,g;const arm=(S,s)=>{const a=180-pt;return vWing(fk(S,s,{u:dir(s,a-lerp(20,12,r)-30*j,-.06),fa:dir(s,a+lerp(-12,104,r)-34*j,lerp(-.10,-.12,r)),g:180,gx:1.65}),s,x*.8)},o={toe:V(0,.12,TZ),sh:H0,phi,neck:-9,head:-5,clav:{e:12,p:6},arm,kneel:0};
  for(let i=0;i<3;i++){g=plank(o);pt=g.pt}pose({pelvis:g.P,pitch:pt,neck:-9,head:-5,clav:o.clav,arm,leg:(H,s)=>{const t=toes(V(s*.95,.12,TZ),phi,s);return {A:t.A,foot:t.foot,pole:V(.05*s,-1,0)}}})};
 let H0=memo[key]??lerp(10.2,7.6,r)+1.0*j;if(memo[key]==null){for(let i=0;i<9;i++){mk(H0);const G=out.L.G,t=F.T(1),d=LEN*LEN-(G.x-t.x)**2-(G.z-t.z)**2;H0+=(t.y-Math.sqrt(Math.max(1,d))-G.y)*.8}memo[key]=H0}mk(H0);h()}});
