import {start,pose,V,D,lerp,rot,reachY,onBench,legsBench,dumbbell,out,VA,keepAmber,Q,THREE} from './_wH.js';
keepAmber({0:'1.',5:'.4'});
const b=onBench(0),d=[1,-1].map(()=>dumbbell({r:.80,w:.8,h:1.35})),GX=.70,K=V(0,0,-1);
// flat sides of the two hex dumbbells stay pressed against each other
start({primary:'chest',secondary:['triceps'],first:'lower',cam:[22,17,24],cam2:[-22,21,21],setup:{cam:[-22,21,21]},fault:{red:['chest'],dim:0,cam:[14,29,16]},follow:0,rects:b.rects,update(r,M){const x=M.bad,j=1-M.set,L=VA.lie(j,b.P,b.pt,{inc:0,up:42});
 pose({pelvis:L.pelvis,pitch:L.pitch,spine:L.spine,neck:-19+L.nk,head:7,clav:{e:-3,p:lerp(2,-3,r)},arm:(S,s)=>VA.up({G:V(s*(GX+1.25*x),lerp(S.y+reachY(1.47,.2),7.75,r),lerp(-5.1,-4.15,r)),k:K.clone(),pole:V(s*lerp(.9,1,r),-1,.8)},S,s,L.sp,j,{x:GX,k:V(0,1,0)}),leg:legsBench()});
 ['L','R'].forEach((k,i)=>{d[i].position.copy(out[k].G);const y=out[k].k.clone().normalize(),up=V(0,0,0).copy(V(1,0,0)).addScaledVector(y,-y.x).normalize(),z=y.clone().cross(up);d[i].quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(y,up,z))})}});
