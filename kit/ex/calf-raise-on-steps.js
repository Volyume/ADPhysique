import {start,pose,V,bx,steel,dark,relaxed,THREE} from './_i_legs.js';
import {calfStand} from './_d_leg_machines.js';
const h=1.6,m=calfStand(h,1.05),mt=new THREE.MeshStandardMaterial({color:'#6d6a62',roughness:.9});
bx(6.4,h-.2,2.75,mt,0,(h-.2)/2,1.12);bx(6.5,.2,2.85,dark,0,h-.1,1.12);bx(6.4,2*h-.2,2.7,mt,0,h-.1,3.85);bx(6.5,.2,2.85,dark,0,2*h-.1,3.83);
start({primary:'calves',secondary:[],cam:[24,6,-27],rects:[[0,2.5,6.4,5.4]],update(r){pose({...m(r),arm:relaxed})}});
