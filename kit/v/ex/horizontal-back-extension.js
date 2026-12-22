import {start,pose,V,lerp,at,dirOf,rot,box,add,rod,steel,vinyl,dark,cyl,pad,scene,X} from './_i_legs.js';
import {riseFault} from './_vf.js';
// flat Roman chair: thigh pad, two ankle rollers and a foot plate
const Y0=8.2,ZA=-7.86;
pad(3.4,.8,2.9,0,Y0-.93-.4,-1.95);add(box(2.4,.2,2.3),steel,V(0,Y0-1.8,-1.95));add(box(.75,Y0-1.9,.75),steel,V(0,(Y0-1.9)/2,-1.95));
for(const [y,z] of [[Y0+.95,ZA+.75],[Y0-1.05,ZA+.95]]){cyl(.42,4.0,vinyl(),scene,V(0,y,z));cyl(.15,5.0,steel,scene,V(0,y,z))}
for(const s of [1,-1]){rod(V(2.4*s,Y0+.95,ZA+.75),V(2.4*s,.4,ZA+.85),.2,steel)}add(box(4.2,3.4,.22),steel,V(0,Y0-.7,ZA-.84));for(const s of [1,-1])rod(V(1.7*s,Y0-1.6,ZA-.9),V(2.4*s,Y0-1.6,ZA+.85),.16,steel);
add(box(.75,.45,9.2),steel,V(0,.24,-4.3));add(box(4.6,.45,.8),steel,V(0,.24,.1));add(box(5.6,.45,.8),steel,V(0,.24,ZA+.85));
start({primary:'back',secondary:['glutes','hamstrings'],first:'lower',cam:[30,10,-15],cam2:[-27,12,-20],setup:{cam:[32,7,9]},fault:{red:['knees'],cam:[36,5,3],phase:riseFault(.45)},rects:[[0,-4.3,.75,9.2],[0,.1,4.6,.8],[0,ZA+.85,5.6,.8]],
 update(r,m){const b=m.bad,q=1-m.set,p=lerp(90,162,r)+42*q-12*b;
 pose({pelvis:V(0,Y0+1.05*b,-.55*b*1.4),pitch:p,spine:14*q,neck:-5+8*q,head:-4+4*q,clav:{p:12},arm:(S,s)=>{const f=V(-.72*s,.62,-.12).normalize(),pm=V(0,0,-1);pm.addScaledVector(f,-pm.dot(f)).normalize();const k=pm.clone().cross(f).multiplyScalar(s);
   return {G:at(V(-1.15*s,5.45,s>0?1.72:1.22)),f:dirOf(f),k:dirOf(k),pole:dirOf(V(.55*s,-1,.45)),curl:.2}},leg:(h,s)=>({A:V(1.0*s,Y0,ZA),pole:V(0,-1,.05),foot:rot(X,90)})})}});
