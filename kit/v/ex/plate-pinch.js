import {start,V,D,lerp,ss,pose,dir,fk,stand,hang,platePair,thumbTo,PINCH,keepAmber,redSide,vHinge,kp} from './_wL.js';
import {holdP} from './_wJ.js';
keepAmber({12:'1.'},1);redSide(1);
const p=platePair(1.6,.22);
// brings the plates down to the side, holds them there, eases back. mistake: they turn and slide out of the fingers
start({primary:'forearms',secondary:[],follow:0,reps:1.4,phase:holdP,cam:[24,5,25],cam2:[29,6,-19],setup:{cam:[24,5,25]},fault:{red:['wrists','forearms'],dim:0,cam:[30,4,18],phase:kp([[0,0,0],[.2,1,0],[.28,1,0],[.44,1,1],[.60,1,1],[.72,1,0],[.80,1,0],[.985,0,0],[1,0,0]])},update(r,m){const x=m.bad,q=1-m.set;
 pose({...vHinge({pelvis:V(0,8.55,0),pitch:1,clav:{L:{e:-4},R:{e:-1}}},q,30),leg:stand(1.35),thumb:{R:0,L:0},arm:(S,s)=>s>0?fk(S,s,{u:dir(s,lerp(2,-1,r)+14*q,.15),fa:dir(s,lerp(66,6,r)-12*q,.13),g:90,curl:lerp(-.06,-.02,x)}):hang(S,s)});
 thumbTo('L',PINCH);p.hold('L',{depth:lerp(.74,1.14,x),tip:-24*x})}});
