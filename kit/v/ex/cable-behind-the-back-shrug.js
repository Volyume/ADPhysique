import {start,V,shr,hangArm,rollFault,out,tower,pulley,link,rod,box,add,steel,chrome,dark,vinyl,THREE,scene} from './_wN.js';
// low pulley behind the lifter, straight bar held behind the hips
const PZ=-5.4,PY=1.25,TZ=-7.4,tw=tower({z:TZ,h:15,travel:5}),bar=new THREE.Group();scene.add(bar);
rod(V(-3.1,0,0),V(3.1,0,0),.14,chrome,bar);for(const s of [1,-1]){rod(V(1.5*s,0,0),V(3.0*s,0,0),.17,vinyl(),bar);rod(V(3.1*s,0,0),V(3.16*s,0,0),.2,dark,bar)}
const ring=link(.09,steel),cab=link(.06,dark),back=link(.06,dark);
pulley(V(0,PY,PZ));for(const s of [1,-1]){add(box(.14,1.1,1.0,.05),steel,V(.28*s,PY,PZ-.25));add(box(.4,.5,3.2),steel,V(1.5*s,.26,PZ-.4))}add(box(1.6,.7,.5),steel,V(0,PY,PZ-.95));add(box(.7,.5,1.4),steel,V(0,PY,PZ-1.7));add(box(3.4,.5,.5),steel,V(0,.26,PZ+1.1));
let L0=null;const P=V(0,PY,PZ+.42),Z=-1.75;
start({primary:'traps',cam:[26,10,-20],cam2:[-27,9,-17],setup:{cam:[30,7,15]},fault:{red:['shoulders','neck'],cam:[33,9,-9],phase:rollFault},rects:[...tw.rects,[0,PZ-.4,3.4,3.2]],update(r,m){
 shr(r,(S,s)=>hangArm(S,s,2.3,Z,{pole:[.55,0,-1]}),m,{e:[-6,15],p:[-4,-5],pitch:4,roll:m.bad*(m.f||0)});
 const G=V(0,out.L.G.y,Z);bar.position.copy(G);const d=P.clone().sub(G),l=d.length(),a=G.clone().addScaledVector(d.normalize(),.9);ring.set(G,a);cab.set(a,P);back.set(V(0,PY-.4,PZ),V(0,PY-.4,TZ));if(r===0&&m.set===1&&!m.bad)L0=l;tw.set(((L0??l)<l?l-L0:0)/5)}});
