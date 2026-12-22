import {V,add,box,rod,steel,dark,out,bandLink,bandGrip,along,standPress} from './_wB.js';
const X=5.2,Z=-7.4,Y=1.5,b=[1,-1].map(()=>bandLink(.5,.09)),g=[1,-1].map(()=>bandGrip());
// low anchor bar behind the lifter
add(box(2*X+2.4,.4,2.4),steel,V(0,.22,Z-.2));for(const s of [1,-1]){add(box(.5,2.2,.7),steel,V((X+.9)*s,1.2,Z));}rod(V(-X-.9,Y,Z),V(X+.9,Y,Z),.2,dark);const bk=bandLink(.5,.09);bk.set(V(-X,Y,Z-.24),V(X,Y,Z-.24),V(0,0,1));
standPress({mis:'arch',pitch:12,G0:[3.25,13.0,2.0],G1:[1.55,16.85,5.75],pole:[.9,-1,-.3],k:[-1,.05,.1],cam:[25,6,28],cam2:[-27,8,25],rects:[[0,Z-.2,2*X+2.4,2.4]],fault:{red:['lower_back','abs'],cam:[36,5,12]}},()=>[1,-1].forEach((s,i)=>{const o=out[s>0?'L':'R'];b[i].set(V(s*X,Y+.05,Z-.2),o.G.clone(),V(1,0,0));along(g[i],o.G,o.k)}));
