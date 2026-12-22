import {lerp} from './_f_glutes_core_neck.js';
import {hang} from './_fgcn_hang.js';
hang(r=>({th:lerp(2,100,r),kn:lerp(5,10,r),pf:32,t:lerp(0,26,r)}));
