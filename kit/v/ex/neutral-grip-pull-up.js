import {start,pullstation,pu,jerk,V,lerp,rod,add,steel,dark,chrome,THREE} from './_wA.js';
// two parallel handles welded under a cross bar
const y=21.6,GX=2.2,rects=pullstation({y:22.5});
for(const s of [1,-1]){rod(V(GX*s,y,-1.15),V(GX*s,y,1.15),.165,dark);for(const z of [1,-1])rod(V(GX*s,y,1.1*z),V(GX*s,22.5,.1*z),.12,chrome);add(new THREE.SphereGeometry(.165,14,10),dark,V(GX*s,y,1.15));add(new THREE.SphereGeometry(.165,14,10),dark,V(GX*s,y,-1.15))}
start({primary:'back',secondary:['biceps'],cam:[-20,3,-31],cam2:[31,4,-12],setup:{cam:[-34,2,8]},fault:{red:['elbows','shoulders'],phase:jerk(.45)},rects,update(r,m){
 pu(r,{y,m,arm:(S,s,{g})=>({G:V(GX*s,y-1.5*g,.5*g),k:V(0,0,-1),pole:V(.45*s,-1,lerp(.7,.05,r))})})}});
