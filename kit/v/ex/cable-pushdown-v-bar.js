import {start,V,lerp,pose,dir,fk,stand,out,link,add,steel,chrome,dark,THREE,pushStation,PUSH,mixA} from './_wL.js';
const st=pushStation(),c=link(.06,dark),a=[link(.15,chrome),link(.15,chrome)],g=[link(.19,dark),link(.19,dark)],ap=add(new THREE.SphereGeometry(.2,20,16),chrome),cap=[0,1].map(()=>add(new THREE.SphereGeometry(.19,16,12),steel)),h=link(.1,steel);
start({...PUSH,fault:{red:['elbows','shoulders'],cam:[36,5,-3]},rects:st.rects,update(r,M){const x=M.bad,j=1-M.set;
 pose({pelvis:V(0,8.5,-.4),pitch:9-5*j+9*x,spine:7*j,neck:-2,clav:{e:-3},leg:stand(1.3),arm:(S,s)=>fk(S,s,{u:dir(s,2+30*j+42*x,.06),fa:dir(s,lerp(116,11,r)+8*j-16*x,lerp(-.34,-.24,r)),g:142,gx:1.3})});
 // the two halves of the bar run from the hands up to a point in the middle
 const l=out.L,q=l.G.clone().addScaledVector(l.k,l.G.x/Math.max(.2,-l.k.x));q.x=0;ap.position.copy(q);['L','R'].forEach((k,i)=>{const o=out[k],e=o.G.clone().addScaledVector(o.k,-.8);a[i].set(e,q);g[i].set(e,o.G.clone().addScaledVector(o.k,.62));cap[i].position.copy(e)});
 const e=q.clone().addScaledVector(st.P.clone().sub(q).normalize(),.8);h.set(q,e);c.set(e,st.P);st.tw.set(r)}});
