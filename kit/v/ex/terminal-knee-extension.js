import {slouch,snapFault,redSide,start,pose,V,lerp,rot,hip,add,box,rod,link,steel,dark,bandM,THREE,out,toe,Y} from './_i_legs.js';
import {handOnHip} from './_f_glutes_core_neck.js';
// band pulls the knee forward from a rack upright in front, so straightening the knee works against it
const ZP=8.4,PY=4.75,xL=.99;
add(box(.8,14.5,.8),steel,V(xL,7.25,ZP));add(box(6.2,.5,.9),steel,V(xL-1.8,.26,ZP));add(box(.9,.5,4),steel,V(xL,.26,ZP+1.4));for(let i=0;i<10;i++)add(box(.83,.16,.16,.02),dark,V(xL,3.2+i*1.05,ZP));
add(box(.95,.34,.95,.1),bandM,V(xL,PY,ZP));bandM.side=THREE.DoubleSide;const lp=add(new THREE.CylinderGeometry(.66,.64,.4,40,1,true),bandM),st=[link(.085,bandM),link(.085,bandM)];
redSide(1);start({primary:'quads',secondary:[],cam:[31,5,7],cam2:[24,5,24],setup:{cam:[24,5,24]},fault:{red:['knees'],phase:snapFault},rects:[[xL-1.8,ZP,6.2,.9],[xL,ZP+1.4,.9,4]],update(r,m){const b=m.bad*r,q=1-m.set,H=hip(lerp(27,1,r)-5*b-22*q,lerp(16,3,r)-4*b-10*q),sl=slouch(q);H.y-=.02;
 pose({pelvis:H,pitch:lerp(4,1,r)-7*b+sl.pitch,spine:sl.spine-6*b,neck:sl.neck,head:sl.head+6*b,arm:(S,s)=>handOnHip(H,s),leg:(h,s)=>s>0?{A:V(xL,.71,0),pole:V(.04,0,1),foot:rot(Y,3)}:{...toe(V(-1.05,.71,-1.9),-1,lerp(30,20,r),-6),pole:V(-.06,0,1)}});
 const {H:h,K,A}=out.legL,u=h.clone().sub(A).normalize(),c=K.clone().add(V(0,.02,-.12));lp.position.copy(c);lp.quaternion.setFromUnitVectors(Y,u);[1,-1].forEach((s,i)=>st[i].set(c.clone().add(V(.62*s,0,.05)),V(xL+.44*s,PY,ZP)))}});
