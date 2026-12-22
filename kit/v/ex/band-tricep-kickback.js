import {start,V,link,box,add,rod,steel,chrome,out} from '../kit.js';
import {kick,band,dhandle} from './_e_arms.js';
// upright behind the figure with a low ring: the band lengthens as the hand rises, so the loading is real
const m=band(),h=dhandle(m),b=link(.1,m),F=V(2.3,.75,-4.75);add(box(.7,10.5,.7),steel,V(2.3,5.25,-5.6));add(box(3.2,.4,2.6),steel,V(2.3,.2,-5.8));rod(V(2.3,.75,-5.3),F,.12,chrome);rod(V(2.0,.75,-4.75),V(2.6,.75,-4.75),.12,chrome);
start({primary:'triceps',secondary:[],cam:[33,11,2],rects:[[2.3,-5.8,3.2,2.6]],update(r){kick(r);b.set(h.set(out.L.G,out.L.k,F),F)}});
