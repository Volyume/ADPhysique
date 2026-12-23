import {start,V,D,lerp,ss,out,pose,dir} from './_wM.js';
import {B,bi} from '../kit.js';
// the skull rolls on the mat: centre of a ball fitted to the crown, kept at one height
export const RB=1.22,C0=V(0,8.12,.52),ballC=()=>{const b=B[bi.head];return C0.clone().sub(b.h).applyQuaternion(b.R).add(b.p)};
