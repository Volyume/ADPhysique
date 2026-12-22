import {rollout,abWheel} from './_wD.js';
// starts with the wheel right under the shoulders, rolls out until the body is just off the floor
rollout({place:abWheel(),a:[-3,68],p:[39,82],sp:[24,5],nk:[-22,-8],cam:[27,2,19],cam2:[-30,7,9],setup:{cam:[27,2,19]},bad:b=>({a:5*b,p:10*b,sp:-36*b,nk:4*b})});
