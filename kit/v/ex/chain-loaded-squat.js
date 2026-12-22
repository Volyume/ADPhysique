import {start,V,sq,barbell,rackArm,barOnBack,chain,cyl,steel,upFault} from './_wC.js';
const CX=8.0,bar=barbell({plates:[[2.25,.42],[1.75,.3]],half:9.6,grip:6.5}),ch=[chain(CX),chain(-CX)];for(const s of [1,-1])cyl(.34,.3,steel,bar,V(CX*s,0,0));
start({primary:'quads',secondary:['glutes'],first:'lower',cam:[22,5,30],cam2:[-29,6,16],setup:{cam:[22,5,30]},fault:{red:['lower_back','hips'],cam:[25,8,-24],phase:upFault(.38)},rects:[[CX,0,1.5,1.5],[-CX,0,1.5,1.5]],update(r,m){const b=m.bad;
 sq(r,m,{x:1.85,yaw:18,sh:[1,33],th:[4,95],dip:.6,barZ:[-.15,.5],dp:19*b,dz:-.75*b,spine:9*b,nk:-6*b,clav:{e:4,p:-10},arm:rackArm(3.8)});barOnBack(bar);ch.forEach(c=>c.set(bar.position))}});
