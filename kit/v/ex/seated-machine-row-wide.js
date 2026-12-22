import {reach,lap,start,pose,V,D,lerp,rot,tower,box,add,rod,steel,chrome,dark,vinyl,tube,THREE,scene} from './_h_pull.js';
const ZT=10.2,PY=15.6,PZ=4.0,R=5.6,X=4.7,tw=tower({z:ZT,h:17,travel:3.4});
add(box(2.9,.6,2.9,.26),vinyl(),V(0,4.1,-.1));add(box(.8,3.7,.8),steel,V(0,2.0,-.1));add(box(.9,.5,ZT+1.6),steel,V(0,.3,ZT/2-.6));add(box(3.8,.5,.8),steel,V(0,.3,-1.2));
add(box(2.1,3.2,.6,.26),vinyl(),V(0,8.4,1.72));add(box(1.1,2.2,.2),steel,V(0,8.4,2.1));add(box(.7,16.2,.7),steel,V(0,8.3,6.4));add(box(.5,.5,4.3),steel,V(0,8.3,4.2));
add(box(.7,.6,ZT-PZ+.6),steel,V(0,16.6,(ZT+PZ)/2));add(box(2*X+.2,.6,.7),steel,V(0,16.6,PZ));for(const s of [1,-1])add(box(.6,1.2,.7),steel,V((X-.15)*s,16.1,PZ));
// foot plates
const FD=-38,foot=rot(V(1,0,0),FD),fn=V(0,-1,0).applyQuaternion(foot),A0=s=>V(1.65*s,1.75,3.5);
for(const s of [1,-1]){const o=add(box(1.8,.25,3.6,.08),steel,A0(s).addScaledVector(fn,.84).add(V(0,0,.75).applyQuaternion(foot)));o.quaternion.copy(foot);rod(V(1.65*s,1.6,4.8),V(.2*s,.6,5.4),.2,steel)}
const lev=[1,-1].map(s=>{const g=new THREE.Group();g.position.set(0,PY,PZ);scene.add(g);rod(V((X-.4)*s,0,0),V((X+.3)*s,0,0),.36,dark,g);tube([V(X*s,0,0),V(X*s,-R,0),V((X-.2)*s,-R,0)],.2,steel,g);rod(V((X-.1)*s,-R,0),V((X-1.85)*s,-R,0),.17,dark,g);return g});
start({primary:'back',secondary:['biceps'],cam:[-24,11,-26],cam2:[27,8,-25],setup:{cam:[-34,7,4]},fault:{red:['elbows']},rects:[[0,ZT,5.3,1.2],[0,-1.2,3.8,.8],[0,4,.9,11]],update(r,m){const b=m.bad,q=1-m.set;
 const a=lerp(23,-23,r);lev.forEach(g=>g.rotation.x=-a*D);const G=V(0,PY-R*Math.cos(a*D),PZ+R*Math.sin(a*D));
 pose({pelvis:V(0,5.25,0),pitch:3-13*q,neck:-2,clav:{e:lerp(1,-2,r),p:lerp(10,-13,r)},
  arm:(S,s)=>reach({G:V(3.7*s-.75*s*b,G.y,G.z),k:V(-s,0,0),pole:V(s*(1-1.15*b),lerp(-.6,-.22,r)-.9*b,lerp(-.1,-.5,r)-.3*b)},q,{...lap(s,5.25,1.9),via:V(3.9*s,8,4.4)}),leg:(H,s)=>({A:A0(s),pole:V(.15*s,1,.6),foot})});tw.set(r)}});
