import {add,chrome,THREE,scene,start,V,D,X,rot,lerp,ss,out,pose,dir,fk,redSide} from './_wM.js';
import {strapFrame,uT,nT} from './_wG.js';
import {trxHandles} from './_wC.js';
import {handOnHip} from './_f_glutes_core_neck.js';
// suspension curl: straight body turning about the heels, upper arms fixed in front of the shoulders, hands to the temples
export function trxCurl({one=false,t0=52,AZ=1.4,z=2.8,...ex}){const rects=strapFrame({y:20.6,z}),an=V(one?.6:0,20.5,z),hs=trxHandles(an),rg=add(new THREE.TorusGeometry(.26,.07,12,30),chrome,V(an.x,20.72,z)),gx=one?2.1:1.55;if(one){redSide(1);for(let i=0;i<4;i++)scene.remove(scene.children[scene.children.length-1])}
 const ft=t=>(90-t)*.8,ank=t=>{const f=ft(t)*D;return V(0,.71*Math.cos(f)+.62*Math.sin(f)-.02,AZ)};
 const S0=ank(t0).addScaledVector(uT(t0*D),13.33),a0=Math.atan2(an.z-S0.z,-(an.y-S0.y))/D,ph=a0-(90-t0)+1;let SL=0;
 const body=(t,r,b,q)=>{const sag=one?0:15*b,A=ank(t),H=A.clone().addScaledVector(uT((t-sag)*D),7.94),p=-(90-t)+(one?0:17*b),lean=90-t;
  const T=(S,s)=>{const row=one?b:0,ua=lerp(ph,28,row)+lean,o=fk(S,s,{u:dir(s,ua,.03),fa:dir(s,lerp(lerp(ph+4,ph+104,r)+lean,ph+22+lean,row),-.03),g:lerp(12,6,r)+60*row,gx});
    if(q){const e=S.clone().add(V(0,-1.3,3.4)).setX(gx*s),d=e.sub(an).normalize();const G=an.clone().addScaledVector(d,SL);o.G=G.lerp(o.G,1-ss(0,.35,q));o.f=undefined;o.pole=V(.3*s,-1,-.2)}return o};
  pose({pelvis:H,pitch:p,spine:one?0:6*b,neck:5+(one?0:4*b),head:2,twist:0,clav:one?{L:{e:lerp(1,2,r),p:9-12*b},R:{e:0}}:{e:lerp(1,2,r),p:9},thumb:one?{R:.3}:undefined,arm:(S,s)=>one&&s<0?handOnHip(H,s,p):T(S,s),leg:(h,s)=>({A:V((one?1.35:1.0)*s,A.y,A.z),pole:V(.05*s,1,.4),foot:rot(X,-ft(t))})})};
 const dist=()=>out.L.G.distanceTo(an);body(t0,0,0,0);SL=dist();
 start({cam:[33,6,9],cam2:[13,8,33],setup:{cam:[33,6,9]},rects,...ex,update(r,m){const b=m.bad,q=1-m.set;if(q)body(t0+17*q,0,0,q);else if(r===0&&!b)body(t0,0,0,0);else{let lo=t0-14,hi=88;for(let i=0;i<20;i++){const t=(lo+hi)/2;body(t,r,b,0);dist()>SL?lo=t:hi=t}}
  hs[0].set(out.L);if(!one)hs[1].set(out.R)}})}
