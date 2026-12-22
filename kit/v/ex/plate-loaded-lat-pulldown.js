import {reach,lap,start,pose,V,D,lerp,rot,box,add,rod,steel,chrome,dark,vinyl,tube,stackPlates,THREE,scene,thighPads,pdLeg} from './_h_pull.js';
const PY=13.7,PZ=5.7,LX=4.0,GX=3.1,L=4.85;
add(box(2.9,.6,2.9,.26),vinyl(),V(0,4.42,-.1));add(box(.8,4.0,.8),steel,V(0,2.2,.1));add(box(.9,.5,9.4),steel,V(0,.3,2.9));for(const [z,w] of [[-1.3,3.8],[7.4,6.4]])add(box(w,.5,.9),steel,V(0,.3,z));thighPads(5.4);
add(box(.9,PY+.4,.9),steel,V(0,PY/2+.2,PZ));rod(V(0,.5,7.4),V(0,8.5,PZ+.3),.22,steel);rod(V(-LX-.3,PY,PZ),V(LX+.3,PY,PZ),.3,steel);
// each lever: handle arm towards the lifter, weight arm on the far side
const lev=[1,-1].map(s=>{const g=new THREE.Group();g.position.set(LX*s,PY,PZ);scene.add(g);rod(V(-.35,0,0),V(.35,0,0),.5,dark,g);tube([V(0,0,3.9),V(0,0,-L),V(-.25*s,0,-L)],.21,steel,g);rod(V(-.1*s,0,-L),V(-1.55*s,0,-L),.165,dark,g);rod(V(0,0,3.6),V(1.7*s,0,3.6),.2,chrome,g);stackPlates(.45,s,V(0,0,3.6),1.75,2,g);return g});
start({primary:'back',secondary:['biceps'],cam:[-27,9,-23],cam2:[31,9,-18],setup:{cam:[-34,6,12]},fault:{red:['biceps','elbows']},rects:[[0,2.9,.9,9.4],[0,-1.3,3.8,.9],[0,7.4,6.4,.9]],update(r,m){const b=m.bad,q=1-m.set;
 const a=(lerp(31,-39,r)+30*b)*D,G=V(0,PY+L*Math.sin(a),PZ-L*Math.cos(a));lev.forEach(g=>g.rotation.x=a);
 pose({pelvis:V(0,5.6,0),pitch:lerp(-3,-9,r)+9*b+4*q,neck:lerp(-6,0,r),head:lerp(-10,0,r),clav:{e:lerp(17,-3,r)+17*b-15*Math.min(1,q*1.6),p:lerp(2,-5,r)+16*b},
  arm:(S,s)=>reach({G:V(GX*s,G.y,G.z),k:V(-s,0,0),pole:V(.9*s-.2*s*b,-.7,lerp(.5,-.4,r)+1.5*b)},q,{...lap(s,5.6,1.15),via:V(4.3*s,12.3,3.4)}),leg:pdLeg})}});
