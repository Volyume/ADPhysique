import {start,pose,V,lerp,rot,rod,bx,fk,steel,dark,bandM,link,add,box,THREE,out,Y} from './_i_legs.js';
// band anchored low in front, so curling the heel up behind works against it
const ZR=4.7,BY=11.0,LY=1.15,xl=1.0;
for(const s of [1,-1]){bx(.7,14.4,.7,steel,2.9*s,7.2,ZR);bx(.7,.45,5.0,steel,2.9*s,.24,ZR+.9);for(let i=0;i<10;i++)bx(.16,.16,.73,dark,2.9*s,3.2+i*1.05,ZR,undefined,.02)}bx(6.5,.6,.6,steel,0,14.1,ZR);rod(V(-2.9,BY,ZR-.1),V(2.9,BY,ZR-.1),.15,dark);rod(V(-2.9,LY,ZR),V(2.9,LY,ZR),.24,steel);
bandM.side=THREE.DoubleSide;const cf=add(new THREE.CylinderGeometry(.53,.5,.34,40,1,true),bandM),st=[link(.08,bandM),link(.08,bandM)],w=add(new THREE.CylinderGeometry(.32,.32,1.05,32),bandM,V(xl,LY,ZR));w.rotation.z=Math.PI/2;
start({primary:'hamstrings',secondary:[],cam:[30,5,-15],cam2:[34,5,8],setup:{cam:[34,5,8]},fault:{red:['hips','lower_back'],cam:[33,5,-9]},rects:[[2.9,ZR+.9,.7,5],[-2.9,ZR+.9,.7,5]],update(r,m){const b=m.bad,q=1-m.set,H=V(-.12-.35*b,8.52-.06*b,1.0*b);
 pose({pelvis:H,pitch:3-13*b+5*q,roll:4*b,spine:-8*b+10*q,neck:8*b+8*q,clav:{e:-2},arm:(S,s)=>({G:V(1.7*s,BY,ZR-.1),k:V(-s,0,0),pole:V(.7*s,-1,-.3)}),leg:(h,s)=>s>0?fk(h,1,lerp(3,-2,r)-9*b,lerp(36,108,r)-30*q-8*b,1,lerp(-18,0,r)*(1-q)):{A:V(-1.0,.71,.05),pole:V(-.08,0,1),foot:rot(Y,-6)}});
 const {K,A}=out.legL,u=K.clone().sub(A).normalize(),c=A.clone().addScaledVector(u,.6);cf.position.copy(c);cf.quaternion.setFromUnitVectors(Y,u);[1,-1].forEach((s,i)=>st[i].set(c.clone().add(V(.48*s,0,0)),V(xl+.42*s,LY,ZR)))}});
