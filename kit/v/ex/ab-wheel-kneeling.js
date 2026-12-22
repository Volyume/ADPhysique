import {rollout,abWheel} from './_wD.js';
// short range. mistake: rolls on past the range and ends flat on the floor
rollout({place:abWheel(),a:[-4,33],p:[44,60],sp:[34,24],nk:[-14,-12],cl:[10,7],fault:{red:['lower_back','shoulders'],cam:[34,4,6]},bad:b=>({a:46*b,p:28*b,sp:-30*b,nk:-4*b})});
