import {rollout,abWheel,bandLink,rod,box,add,V,steel,chrome} from './_wD.js';
// high anchor on one column at the far side, above the point where the wheel turns round
const w=abWheel(),AY=14.4,AZ=7.3,PX=-4.8,b=[1,-1].map(()=>bandLink(.3,.08));
add(box(.7,AY+1.3,.7),steel,V(PX,(AY+1.3)/2,AZ));add(box(6.6,.6,.6),steel,V(PX+3.0,AY+1.2,AZ));add(box(.8,.45,6.4),steel,V(PX,.24,AZ));add(box(2.6,.45,.8),steel,V(PX,.24,AZ));rod(V(PX,AY-1.6,AZ),V(PX+2.6,AY+1.0,AZ),.2,steel);
rod(V(-.85,AY,AZ),V(.85,AY,AZ),.15,chrome);for(const s of [1,-1])rod(V(.85*s,AY,AZ),V(.85*s,AY+1,AZ),.13,steel);
rollout({place:z=>{w(z);b.forEach((o,i)=>o.set(V((i?-1:1)*.45,1,z),V((i?-1:1)*.45,AY,AZ)))},secondary:['front_delts','back'],p:[47,79],a:[-4,60],rects:[[PX,AZ,.8,6.4]],cam:[27,5,20],cam2:[29,8,-13],setup:{cam:[27,5,20]},follow:0});
