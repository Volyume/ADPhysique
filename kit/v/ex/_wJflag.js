// side lever on a vertical pole. left hand high (palm away), right hand low (palm in)
import {start,pose,V,D,X,Y,Z,lerp,ss,rot,rod,add,box,steel,chrome,dark,out,DIM,THREE,HOLD,win,liveFeet} from './_wJ.js';
export function flag({tuck=false,...e}){const SX=4.45,SY=9.3,HT=15.0,HB=3.55,LL=7.9,RE=5.6;
 rod(V(0,.2,0),V(0,18.6,0),.2,chrome);add(new THREE.CylinderGeometry(1.7,1.8,.35,48),steel,V(0,.17,0));add(new THREE.CylinderGeometry(.42,.42,.7,32),steel,V(0,.6,0));add(new THREE.CylinderGeometry(.3,.3,.3,32),steel,V(0,18.6,0));
 // ro = trunk lean from upright (90 = level), legs: straight line or knees to the chest
 start({primary:'abs',secondary:['back','front_delts'],cam:[5,3,36],cam2:[-22,5,28],setup:{cam:[5,3,36]},follow:0,...HOLD,rects:[[0,0,3.4,3.4]],...e,update(r,m){const b=m.bad,q=1-m.set;
  const drop=tuck?0:b,col=tuck?b:0,ro=lerp(33,tuck?84:90,r)-(tuck?26:4)*col-0*drop,sd=lerp(-6,0,r)-(tuck?0:32)*drop,lift=ss(0,.45,r),str=ss(.25,1,r);
  let P=V(9,8,0);const body=()=>pose({pelvis:P,roll:ro,side:sd,neck:0,head:0,clav:{L:{e:16-22*col,p:0},R:{e:2,p:3}},
   arm:(S,s)=>{const hi=s>0,G=V(0,hi?HT:HB,0),R0={G,f:V(-1,hi?.42:-.42,0),k:V(0,-1,0),pole:V(.15,hi?.5:-.5,-1),gp:.3};if(!q)return R0;const e1=win(q,hi?0:.3,hi?.6:.95),F={G:V(S.x+(hi?1.5:-.6),S.y-5.55,hi?1.0:.5),f:V(0,-1,.1),k:V(0,0,1),pole:V(0,0,-1)};
    const w=Math.sin(Math.PI*e1);return {G:F.G.lerp(G,e1).add(V(.6*w,0,1.7*w)),f:F.f.lerp(R0.f,e1).normalize(),k:F.k.lerp(R0.k,e1).normalize(),pole:F.pole.lerp(R0.pole,e1),curl:1-.7*w}},
   leg:(h,s)=>{const u=V(-Math.sin(ro*D),Math.cos(ro*D),0),dn=u.clone().negate();if(!tuck){const a=(sd*-1.0-4*drop)*D;dn.applyAxisAngle(Z,-Math.abs(a)*0-30*drop*D)}
    const fl=V(P.x+(s>0?1.35:-1.15)+.35,.71,s>0?.2:.5),fpole=V(.2,.0,1);
    if(tuck){const th=112,kn=128,f=V(0,0,1),t=dn.clone().multiplyScalar(Math.cos(th*D)).addScaledVector(f,Math.sin(th*D)),K=h.clone().addScaledVector(t,DIM.LT),g=dn.clone().multiplyScalar(Math.cos((th-kn)*D)).addScaledVector(f,Math.sin((th-kn)*D)),A=K.clone().addScaledVector(g,DIM.LS-.01),ft=rot(Z,ro).multiply(rot(X,-(th-kn)+20));
     const e2=ss(s>0?0:.05,s>0?.62:.72,r);return {A:fl.lerp(A,e2).add(V(0,.5*Math.sin(Math.PI*e2),.6*Math.sin(Math.PI*e2))),pole:fpole.lerp(t,e2),foot:rot(Y,8*s).slerp(ft,e2)}}
    const sp=V(0,0,.0),A=h.clone().addScaledVector(dn,LL).add(V(-Math.cos(ro*D),-Math.sin(ro*D),0).multiplyScalar(.5*s)),e2=ss(s>0?0:.06,s>0?.8:.88,r);const G=fl.lerp(A,e2).add(sp);const w=Math.sin(Math.PI*e2);G.z+=1.3*w;G.y+=.7*w;return {A:G,pole:fpole.lerp(V(0,.02,1),e2),foot:rot(Y,8*s).slerp(rot(Z,ro-30*drop).multiply(rot(X,34)),e2)}}});
  for(let i=0;i<9;i++){body();const M=out.L.S.clone().add(out.R.S).multiplyScalar(.5),a=out.L.S.clone().sub(M),p=V(-a.x,HT-a.y,0),g=V(a.x,HB+a.y,0),d=p.clone().sub(g),l=d.length()/2,h=Math.sqrt(Math.max(.1,RE*RE-l*l));const C=p.add(g).multiplyScalar(.5).add(V(d.y,-d.x,0).normalize().multiplyScalar(h));P=P.clone().add(V(C.x-M.x,C.y-M.y,-M.z*0))}body();liveFeet([[0,0,3.4,3.4]])}})}
