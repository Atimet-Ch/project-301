export const SIGHT=370;
// Original V4.1 tile visibility: allow the surface of the target wall to be seen.
export function tileVisible(p,c,r,isOpen,cell=80,radius=SIGHT){
 const x=(c+.5)*cell,y=(r+.5)*cell,d=Math.hypot(x-p.x,y-p.y);
 if(d>radius)return false;
 for(let t=12;t<d-35;t+=12){
  const tc=Math.floor((p.x+(x-p.x)*t/d)/cell),tr=Math.floor((p.y+(y-p.y)*t/d)/cell);
  if(tc===c&&tr===r)break;
  if(!isOpen(tc,tr))return false;
 }
 return true;
}
export function sightContains(p,q,isOpen,cell=80,radius=SIGHT){
 return Math.hypot(q.x-p.x,q.y-p.y)<=radius&&tileVisible(p,Math.floor(q.x/cell),Math.floor(q.y/cell),isOpen,cell,radius);
}
