import {walkable} from '../maps/mine-01.js';
export const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
export function move(p,dx,dy,dt,speed=260){const n=Math.hypot(dx,dy);if(!n)return false;const step=Math.min(n,speed*dt),old={...p}; // keyboard inputs are scaled by caller
const x=p.x+dx/n*step,y=p.y+dy/n*step;if(walkable(x,p.y))p.x=x;if(walkable(p.x,y))p.y=y;return distance(old,p)>.01;}
