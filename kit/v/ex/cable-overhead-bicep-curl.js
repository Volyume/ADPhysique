import {V,tower,pulley,box,add,steel,redSide} from './_wM.js';
import {handles} from './_g_press.js';
import {highCurl} from './_wM_high.js';
// one high pulley at the figure's left
const X=11.2,tw=tower({x:X,z:.2,h:19,w:3.4,travel:3.2});tw.rotation.y=Math.PI/2;const y=16.4,P=V(X-1.15,y,.2);pulley(P,V(0,0,1),.45);add(box(.7,.9,2.5),steel,V(X-.55,y,.2));for(const z of [.42,-.02])add(box(.55,.3,.16),steel,V(X-.95,y,z));
const h=handles(()=>P.clone().add(V(-.3,-.3,0)),['L']);redSide(1);
highCurl({one:true,cam:[8,4,37],cam2:[-20,7,29],rects:[[X,.2,1.2,4.8]]},r=>{h();tw.set(r)});
