import {start,pose,V,lerp,ss,rot,hip,DIM,Y,stance,slouch,upFault,liveFeet} from './_i_legs.js';
start({primary:'quads',secondary:[],first:'lower',cam:[26,5,26],cam2:[-26,5,26],setup:{cam:[-20,5,30]},fault:{red:['knees'],cam:[6,5,34],phase:upFault()},update(r,m){const b=m.bad,q=1-m.set,st=stance(m,1.85,1.05,0),sl=slouch(q);
 const H=hip(lerp(1,33,r),lerp(3,97,r)),p=lerp(1,33,r),a=lerp(9,78,ss(0,1,r)*.55+r*.45)*Math.PI/180;
 H.x=st.dx;H.y+=st.dy;pose({pelvis:H,pitch:p+sl.pitch,spine:sl.spine,neck:-p*.4+sl.neck,head:-p*.25+sl.head,clav:{e:-1,p:sl.p},
  arm:(S,s)=>{const u=V(s*lerp(.13,-.1,r),-Math.cos(a),Math.sin(a)).normalize(),f=V(u.x,u.y+.16,u.z+.12).normalize();return {G:S.clone().addScaledVector(u,DIM.LUP).addScaledVector(f,DIM.LF+DIM.GR),f,k:V(-s*lerp(.1,.35,r),1,lerp(1,.2,r)),pole:V(.35*s,-.6,-1),curl:.14}},
  leg:(h,s)=>({A:V(st.foot(s).x,st.foot(s).y,0),pole:V((.38-.62*b)*s,.1,1),foot:rot(Y,17*s)})});liveFeet()}});
