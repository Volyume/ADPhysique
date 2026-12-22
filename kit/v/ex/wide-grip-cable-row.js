import {start,pose,V,lerp,reach,lap,hold0,rowStation,link,rod,chrome,dark,steel,THREE,scene} from './_wA.js';
const st=rowStation(),bar=new THREE.Group(),c=link(.06,dark);scene.add(bar);rod(V(-5,0,0),V(5,0,0),.15,chrome,bar);for(const s of [1,-1]){rod(V(2.9*s,0,0),V(4.9*s,0,0),.185,dark,bar);rod(V(1.6*s,0,0),V(0,0,1.2),.09,chrome,bar)}rod(V(0,0,0),V(0,0,1.25),.11,steel,bar);
start({primary:'back',secondary:['rear_delts'],cam:[-27,13,-21],cam2:[30,9,-17],setup:{cam:[-31,10,-12]},fault:{red:['lower_back','upper_back'],phase:hold0},rects:st.rects,update(r,m){const b=m.bad,q=1-m.set;
 const G=V(0,lerp(8.0,8.05,r)-.3*b,lerp(5.2,1.62,r)+2.4*b);
 pose({pelvis:V(0,4.25,0),pitch:lerp(4,-3,r)+5*b,spine:36*b,neck:lerp(-3,1,r)+8*b,clav:{e:lerp(1,-2,r),p:lerp(11,-13,r)},
  arm:(S,s)=>reach({G:V(3.85*s,G.y,G.z),k:V(-s,0,0),pole:V(s,lerp(-.55,-.22,r),lerp(-.15,-.6,r))},q,{...lap(s,4.45,2.2),via:V(3.6*s,8.6,4.2)}),leg:st.leg});
 bar.position.copy(G);bar.lookAt(st.P);bar.updateMatrixWorld();c.set(V(0,0,1.25).applyMatrix4(bar.matrixWorld),st.P);st.tw.set(r)}});
