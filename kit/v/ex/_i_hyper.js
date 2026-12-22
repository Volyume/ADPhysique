// 45 degree hip extension bench
import {V,D,rot,box,add,rod,bx,pad,cyl,steel,vinyl,dark,scene,X} from './_i_legs.js';
const c=Math.SQRT1_2,u=V(0,c,c),n=V(0,-c,c);
export const HH=V(0,7.75,0),A0=HH.clone().addScaledVector(u,-7.88),FQ=rot(X,45);
const P=(x,a,b)=>HH.clone().addScaledVector(u,a).addScaledVector(n,b).setX(x);
export function hyper(){const tilt=o=>{o.quaternion.copy(rot(X,45));return o},m=(p)=>[p.x,p.y,p.z];
 for(const s of [1,-1]){tilt(pad(1.55,2.9,.75,...m(P(.95*s,-1.95,1.38))));}
 tilt(add(box(3.0,2.2,.25),steel,P(0,-1.95,1.85)));tilt(add(box(.75,7.6,.6),steel,P(0,-5.0,2.2)));
 tilt(add(box(4.0,.22,3.0),steel,P(0,-7.88-.71-.12,.6)));tilt(add(box(3.8,.06,2.6),dark,P(0,-7.88-.71+.0,.6)));
 const rp=P(0,-6.95,-1.02);cyl(.42,4.0,vinyl(),scene,rp);cyl(.15,5.0,steel,scene,rp);for(const s of [1,-1]){rod(rp.clone().setX(2.4*s),P(2.4*s,-6.95,2.1),.17,steel)}rod(P(-2.4,-6.95,2.1),P(2.4,-6.95,2.1),.17,steel);
 const t=P(0,-2.0,2.2);bx(.75,t.y,.75,steel,0,t.y/2,t.z);bx(.75,.45,9.0,steel,0,.24,-3.3);bx(4.4,.45,.75,steel,0,.24,.9);bx(4.4,.45,.75,steel,0,.24,-7.5);
 return [[0,-3.3,.75,9],[0,.9,4.4,.75],[0,-7.5,4.4,.75]]}
export const legs=(h,s)=>({A:V(1.0*s,A0.y,A0.z),pole:V(.08*s,-.7,.7),foot:FQ.clone().multiply(rot(V(0,1,0),4*s))});
