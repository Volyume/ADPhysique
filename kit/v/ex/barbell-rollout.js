import {rollout,barbell,rot,V,D} from './_wD.js';
const R=2.25,g=barbell({plates:[[2.25,.42]],half:9.4,grip:6.2});
rollout({R,hx:2.3,place:z=>{g.position.set(0,R,z);g.quaternion.copy(rot(V(1,0,0),z/R/D))},secondary:['back'],a:[-4,58],p:[38,75],sp:[30,6],cam:[17,3,31],cam2:[-24,13,-18],setup:{cam:[17,3,31]},fault:{cam:[28,9,-15]}});
