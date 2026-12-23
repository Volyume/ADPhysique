import {start,V,ss,sq,barbell,rackArm,barOnBack,rack,link,bandM,bx,cyl,steel,dropFault,add,THREE} from './_wI.js';
// rack with a beam across the top; a band on each side takes part of the load at the bottom
const HT=19.4,ZB=.2,XB=4.75,bar=barbell({plates:[[2.25,.42],[2.25,.42]],half:9.6,grip:6.5}),R=rack({x:5.75,z0:-2.6,z1:3.0,h:HT}).rects,B=[];bx(11.5,.6,.6,steel,0,HT-.3,ZB);
for(const s of [1,-1]){cyl(.24,.42,bandM,bar,V(XB*s,0,0));bx(.42,.72,.72,bandM,XB*s,HT-.3,ZB);for(const o of [1,-1])B.push({l:link(.13,bandM),x:XB*s,o})}
start({primary:'quads',secondary:['glutes','hamstrings'],first:'lower',cam:[17,5,33],cam2:[-17,8,33],setup:{cam:[17,5,33]},follow:0,fault:{red:['lower_back','knees'],cam:[19,8,-30],phase:dropFault},rects:R,update(r,m){const b=m.bad;
 sq(r,m,{x:1.85,yaw:18,sh:[1,33],th:[4,95],dip:.6,barZ:[-.1,.45],dy:-.45*b,dz:-.3*b,cave:.3*b,dp:3*b,spine:24*b,nk:4*b,clav:{e:4,p:-10},arm:rackArm(3.8)});barOnBack(bar);const c=bar.position;B.forEach(q=>q.l.set(V(q.x,HT-.6,ZB+.3*q.o),V(q.x,c.y,c.z+.2*q.o)))}});
