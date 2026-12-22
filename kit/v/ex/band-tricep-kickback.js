import {start,V,link,box,add,rod,steel,chrome,out,ss} from '../kit.js';
import {kick,band,dhandle,redSide} from './_e_arms.js';
// upright in front of the figure with a low ring: the band runs back to the hand and lengthens as the elbow straightens
const m0=band(),h=dhandle(m0),b=link(.1,m0),X=3.1,F=V(X,.75,8.6);add(box(.7,10.5,.7),steel,V(X,5.25,9.45));add(box(3.2,.4,2.6),steel,V(X,.2,9.65));rod(V(X,.75,9.15),F,.12,chrome);rod(V(X-.3,.75,8.6),V(X+.3,.75,8.6),.12,chrome);redSide(1);
start({primary:'triceps',secondary:[],cam:[33,11,2],cam2:[23,10,-25],setup:{cam:[33,11,2]},fault:{mode:'redo',red:['shoulders','rear_delts']},rects:[[X,9.65,3.2,2.6]],update(r,m){const w=m.f&&r<.6?Math.sin(Math.PI*r/.6):0,k=m.f?ss(.35,1,r):0;kick(r,{q:1-m.set,du:62*w-30*k,df:50*w-14*k});b.set(h.set(out.L.G,out.L.k,F),F)}});
