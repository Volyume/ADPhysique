import {slouch,bounceFault,start,pose,V,bx,steel,dark,relaxed,THREE} from './_i_legs.js';
import {calfStand} from './_d_leg_machines.js';
const h=1.6,m=calfStand(h,1.05),mt=new THREE.MeshStandardMaterial({color:'#6d6a62',roughness:.9});
bx(6.4,h-.2,2.75,mt,0,(h-.2)/2,1.12);bx(6.5,.2,2.85,dark,0,h-.1,1.12);bx(6.4,2*h-.2,2.7,mt,0,h-.1,3.85);bx(6.5,.2,2.85,dark,0,2*h-.1,3.83);
start({primary:'calves',secondary:[],cam:[24,6,-27],cam2:[-24,6,-27],setup:{cam:[31,6,-12]},fault:{red:['ankles'],cam:[33,4,-11],phase:bounceFault},rects:[[0,2.5,6.4,5.4]],update(r,M){const q=1-M.set,sl=slouch(q),P=m(q>0?.34*q:r);pose({...P,pitch:P.pitch+sl.pitch,spine:sl.spine,neck:sl.neck,head:sl.head,clav:{p:sl.p},arm:relaxed})}});
