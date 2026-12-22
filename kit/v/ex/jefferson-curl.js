import {start,pose,V,D,lerp,ss,rot,Y,LT,LS,LEN,dumbbell,bx,dark,THREE,slouch} from './_wK.js';
// spine rolls down from the neck, hips follow last; the weight ends below the toes
const BH=2.6,db=dumbbell({r:.6,w:.7,h:2.0}),mt=new THREE.MeshStandardMaterial({color:'#6d6a62',roughness:.9}),ZE=1.95;bx(4.6,BH-.2,4.6,mt,0,(BH-.2)/2,ZE-2.3);bx(4.7,.2,4.7,dark,0,BH-.1,ZE-2.3);
start({primary:'hamstrings',secondary:['back'],first:'lower',cam:[30,5,-14],cam2:[31,6,13],setup:{cam:[31,6,13]},fault:{red:['knees','quads'],cam:[34,5,1]},rects:[[0,ZE-2.3,4.6,4.6]],update(r,m){const w=m.bad*r,q=1-m.set,sl=slouch(q),nk=ss(0,.28,r),sp=ss(.04,.78,r)*.75+.25*r,hp=ss(.34,1,r);
 const a=(lerp(1,5,hp)+42*w)*D,b=(lerp(0,-7,hp)+31*w)*D,K=V(0,BH+.71+LS*Math.cos(b),LS*Math.sin(b)),H=V(0,K.y+LT*Math.cos(a)-.02,K.z-LT*Math.sin(a));
 pose({pelvis:H,pitch:68*hp-6*w+sl.pitch,spine:78*sp+sl.spine*.6,neck:24*nk+sl.neck*.5,head:14*nk+sl.head,clav:{e:-3,p:9*sp+sl.p},arm:(S,s)=>{const z=Math.max(lerp(1.42,2.72,ss(.15,.8,r)),0),x=.52,y=S.y-Math.sqrt(Math.max(.2,(LEN-.03)**2-(S.z-z)**2-(Math.abs(S.x)-x)**2));if(s>0)db.position.set(0,y,z);return {G:V(x*s,y,z),k:V(-s,0,0),pole:V(.5*s,0,-1)}},
  leg:(h,s)=>({A:V(.95*s,BH+.71,0),pole:V(.06*s,0,1),foot:rot(Y,4*s)})})}});
