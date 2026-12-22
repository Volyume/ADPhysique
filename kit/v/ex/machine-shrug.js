import {rollFault,start,V,D,shrug,drop,rod,box,add,steel,chrome,dark,plate,THREE,scene,rot} from './_c_squat_hinge.js';
// plate-loaded lever: arms pivot behind the lifter, neutral handles at the sides, plates on the front of the arms
const PZ=-4.6,PY=8.25,R=4.9,AX=3.75,HX=2.98,arms=[1,-1].map(s=>{const g=new THREE.Group();scene.add(g);g.position.set(0,PY,PZ);
 add(box(.55,.6,8.1),steel,V(AX*s,0,3.75),g);const c=add(new THREE.CylinderGeometry(.5,.5,.8,32),dark,V(AX*s,0,0),g);c.rotation.z=Math.PI/2;
 for(const z of [R-.95,R+.95])rod(V(AX*s,0,z),V(HX*s,0,z),.13,steel,g);rod(V(HX*s,0,R-1.0),V(HX*s,0,R+1.0),.16,dark,g);
 rod(V(AX*s,0,7.35),V((AX+1.75)*s,0,7.35),.2,chrome,g);for(let i=0;i<2;i++)for(const [r,w,m] of [[1.9,.4,plate],[1.62,.44,dark],[.6,.48,plate]]){const o=add(new THREE.CylinderGeometry(r,r,w,56),m,V((AX+.6+i*.46)*s,0,7.35),g);o.rotation.z=Math.PI/2}return g});
for(const s of [1,-1]){add(box(.6,PY+.3,.7),steel,V(AX*s-.0,(PY+.3)/2,PZ-.75));add(box(.35,.8,1.1),steel,V((AX-.48)*s,PY,PZ-.3));add(box(.35,.8,1.1),steel,V((AX+.48)*s,PY,PZ-.3));add(box(.7,.5,9.6),steel,V(AX*s,.26,-.6));add(box(.5,6.3,.5),steel,V(AX*s,3.4,1.6));add(box(.6,.2,.6),dark,V(AX*s,6.62,1.6));const b=rod(V(AX*s,3.6,PZ-.6),V(AX*s,.5,PZ+2.6),.2,steel)}
for(const y of [.26,4.4,PY])add(box(2*AX,.5,.55),steel,V(0,y,PZ-.85));add(box(2*AX,.5,.6),steel,V(0,.26,3.9));
start({primary:'traps',secondary:[],cam:[17,10,-29],cam2:[-17,10,-29],setup:{cam:[31,6,16]},fault:{red:['shoulders','neck'],cam:[33,9,-14],phase:rollFault},rects:[[AX,-.6,.7,9.6],[-AX,-.6,.7,9.6],[0,PZ-.85,7.5,.6],[0,3.9,7.5,.6]],update(r,m){let a=0;
 shrug(r,(S,s)=>{const x=HX*s;let z=.3,y;for(let i=0;i<4;i++){y=drop(S,x,z);a=Math.asin((y-PY)/R);z=PZ+R*Math.cos(a)}return {G:V(x,y,z),k:V(0,Math.sin(a),Math.cos(a)),pole:V(.3*s,0,-1)}},{x:1.25,m});
 arms.forEach(g=>g.rotation.x=-a)}});
