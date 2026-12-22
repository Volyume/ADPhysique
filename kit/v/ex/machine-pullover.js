import {start,pose,V,D,lerp,ss,rot,box,add,rod,steel,chrome,dark,vinyl,tube,stackPlates,THREE,scene,kp,reach,lap} from './_wG.js';
// levers turn about the shoulder line; the forearms lie on a padded bar, the hands hold the grips just beyond it, weights hang on the short arm behind the pivot
const PH=5.35,PT=-9,PV=V(0,10.75,-.55),RG=5.72,RP=3.75,X0=3.7;
add(box(2.9,.6,3.0,.26),vinyl(),V(0,PH-1.15,.1));add(box(.8,3.6,.8),steel,V(0,2.0,.0));const bk=add(box(2.5,4.6,.6,.24),vinyl(),V(0,PH+2.5,-1.85));bk.rotation.x=PT*D;const bs=add(box(.8,4.0,.5),steel,V(0,PH+1.4,-2.2));bs.rotation.x=PT*D;
add(box(.9,.5,6.0),steel,V(0,.3,-2.0));add(box(8.6,.5,.9),steel,V(0,.3,-4.6));for(const s of [1,-1])add(box(.8,.5,8.8),steel,V(4.0*s,.3,-.4));add(box(.8,PH,.8),steel,V(0,PH/2+.3,-2.6));
for(const s of [1,-1]){rod(V(4.0*s,.4,-4.4),V(4.0*s,PV.y,PV.z),.28,steel);rod(V(4.0*s,.4,3.6),V(4.0*s,PV.y,PV.z),.28,steel);rod(V(3.4*s,PV.y,PV.z),V(4.4*s,PV.y,PV.z),.45,dark)}
const lev=new THREE.Group();lev.position.copy(PV);scene.add(lev);// local +z = towards the grips
for(const s of [1,-1]){rod(V(X0*s,0,0),V(X0*s,0,RG),.2,steel,lev);rod(V(X0*s,0,RG),V(1.1*s,0,RG),.16,chrome,lev);rod(V(2.6*s,0,RG),V(1.3*s,0,RG),.18,dark,lev);rod(V(4.55*s,0,0),V(4.55*s,0,-2.5),.2,steel,lev);rod(V(3.7*s,0,0),V(4.6*s,0,0),.22,steel,lev);rod(V(4.5*s,0,-2.5),V(5.9*s,0,-2.5),.2,chrome,lev);stackPlates(4.95,s,V(0,0,-2.5),1.5,2,lev)}
rod(V(-1.1,0,RG),V(1.1,0,RG),.16,chrome,lev);rod(V(-X0,-.72,RP),V(X0,-.72,RP),.14,steel,lev);for(const s of [1,-1]){rod(V(X0*s,0,RP),V(X0*s,-.72,RP),.16,steel,lev);rod(V(.5*s,-.72,RP),V(3.2*s,-.72,RP),.4,vinyl(),lev)}
const pt=(a,s)=>V(1.95*s,PV.y+RG*Math.sin(a*D),PV.z+RG*Math.cos(a*D));
start({primary:'back',secondary:['chest'],cam:[29,9,-19],cam2:[33,8,11],setup:{cam:[33,8,11]},fault:{red:['elbows','triceps'],cam:[34,8,4],phase:kp([[0,0,0],[.20,.62,1],[.46,.62,1],[.60,.62,0],[.74,1,0],[.78,1,0],[.985,0,0],[1,0,0]])},rects:[[0,-2,.9,6],[0,-4.6,8.6,.9],[4,-.4,.8,8.8],[-4,-.4,.8,8.8]],update(r,m){const b=m.bad,q=1-m.set,a=lerp(112,-36,r);lev.quaternion.copy(rot(V(1,0,0),-a));
 pose({pelvis:V(0,PH,.45*b),pitch:PT+3+34*b+4*q,spine:12*b,neck:lerp(-2,6,r)-6*b,head:0,clav:{e:lerp(4,-3,r)*(1-q)+6*b,p:lerp(0,4,r)+8*b},
  arm:(S,s)=>reach({G:pt(a,s),k:V(-s,0,0),pole:V(lerp(.7,1,b)*s,-.6*Math.cos(a*D)-.3*b,-.5+.8*Math.sin(a*D)*0)},q,{...lap(s,PH,1.9),via:V(3.0*s,11.0,5.0)}),leg:(H,s)=>({A:V(1.7*s,.71,3.1),pole:V(.15*s,1,.9)})})}});
