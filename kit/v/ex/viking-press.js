import {start,V,D,lerp,rot,ss,X,TS,pressBody,headBack,box,add,rod,steel,chrome,dark,plate,plates,VA,THREE,scene} from './_wF.js';
// frame behind the lifter: twin beams hinged at the back pass outside the shoulders, plates hang on the front, neutral handles inside
const PY=15.9,PZ=-8.2,HX=4.6,GX=2.35,HZ=1.75,Y0=13.75,L=new THREE.Group();L.position.set(0,PY,PZ);scene.add(L);
const e0=V(0,Y0-PY,HZ-PZ),R=Math.hypot(e0.y,e0.z),t0=Math.atan2(e0.y,e0.z)/D,t1=Math.asin((20.1-PY)/R)/D;
for(const s of [1,-1]){add(box(.6,PY+.7,.8),steel,V(HX*s,(PY+.7)/2,PZ));add(box(.7,.45,10.5),steel,V(HX*s,.24,PZ+3.6));rod(V(HX*s,.5,PZ+5.4),V(HX*s,8.6,PZ+.3),.2,steel);
 rod(V(HX*s,0,0),V(HX*s,0,R+2.3),.25,steel,L);const hub=add(new THREE.CylinderGeometry(.5,.5,.8,36),dark,V(HX*s,0,0),L);hub.rotation.z=Math.PI/2;
 for(const z of [-.75,.75])rod(V(HX*s,0,R+z),V(GX*s,0,R+z),.12,chrome,L);rod(V(GX*s,0,R-.86),V(GX*s,0,R+.86),.18,dark,L);plates(L,HX+.35,0,R+1.7,s,[[1.75,.42]])}
rod(V(-HX,0,R+2.3),V(HX,0,R+2.3),.22,steel,L);rod(V(-HX,0,0),V(HX,0,0),.2,steel,L);add(box(2*HX,.5,.6),steel,V(0,PY+.45,PZ-.35));add(box(2*HX,.45,.6),steel,V(0,.24,PZ-1.3));
start({secondary:TS,cam:[21,7,31],cam2:[-28,8,22],setup:{cam:[11,7,35]},rects:[[HX,PZ+3.6,.7,10.5],[-HX,PZ+3.6,.7,10.5],[0,PZ-1.3,9.4,.6]],fault:{red:['lower_back'],cam:[29,7,-19]},update(r,M){const j=1-M.set;r*=1-.24*M.bad;const t=lerp(t0,t1,r);L.rotation.x=-t*D;const c=V(0,Math.sin(t*D)*R+PY,Math.cos(t*D)*R+PZ),k=V(0,-Math.sin(t*D),-Math.cos(t*D)).multiplyScalar(-1);
 pressBody(r,M,{h:headBack(r)*.8,sq:.45,sl:.5,arm:(S,s)=>VA.grab({G:V(GX*s,c.y,c.z),k:k.clone().negate(),pole:V(s*lerp(.35,.8,r),-1,lerp(.35,.5,r))},s,j,V(2.95,8.1,1.0),V(.1,0,1.0),{k:V(-.2,0,1)})})}});
