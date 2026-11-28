import {map,tiles,cell,open,pathfind,walkable} from '../maps/mine-01.js';
export function placeSurfaceExit(){
 const options=[];
 for(let r=1;r<tiles.length-1;r++)for(let c=1;c<tiles[0].length-1;c++)if(open(c,r)){
  const p={x:(c+.5)*cell,y:(r+.5)*cell};const d=Math.hypot(p.x-map.collect.x,p.y-map.collect.y);
  if(d<160||Math.hypot(p.x-map.stairs[0].x,p.y-map.stairs[0].y)<145||!walkable(p.x,p.y))continue;
  const route=pathfind(map.collect,p);if(route.length)options.push({p,d,len:route.length});
 }
 options.sort((a,b)=>a.len-b.len||a.d-b.d);
 if(!options.length)throw new Error('No reachable surface exit');
 const p=options[0].p;return { ...p,stand:{...p},delta:0,surface:true};
}
// Outdoor areas use a world-space tile map with independent scenery objects.
const at=(c,r)=>({x:(c+.5)*cell,y:(r+.5)*cell});
// Shared world-space road and river geometry, also used by the renderer.
export function riverColumn(r){return 25+Math.round(2*Math.sin((r-10)*.20));}
function makeScene(style){
 const surface=style==='surface',cols=surface?46:40,rows=30;
 const grid=Array.from({length:rows},(_,r)=>Array.from({length:cols},(_,c)=>r===0||c===0||r===rows-1||c===cols-1?'#':'.'));
 const objects=[],roads=[];
 const clear=(c,r,w=1,h=1)=>{for(let y=r;y<r+h;y++)for(let x=c;x<c+w;x++)if(grid[y]?.[x]!=='.')return false;return true;};
 const obj=(kind,c,r,w=1,h=1,visual)=>{if(!clear(c,r,w,h))return;for(let y=r;y<r+h;y++)for(let x=c;x<c+w;x++)grid[y][x]='#';objects.push({kind,x:(c+w/2)*cell,y:(r+h)*cell,w:w*cell,h:h*cell,visual});};
 const road=(points,material,width)=>roads.push({points:points.map(([c,r])=>[c*cell,r*cell]),material,width});
 if(surface){
  for(let r=1;r<rows-1;r++)if(r<15||r>17)for(let c=riverColumn(r);c<riverColumn(r)+4;c++)grid[r][c]='#';
  road([[7.5,7.5],[7.5,10],[10,12],[15,12],[18,15],[22,16.5],[32,16.5],[37,14],[44.5,14.5]],'dirt',146);
  road([[4,9],[13,9],[14,11]],'dirt',112);
  obj('mine',3,2,9,5);obj('house',13,4,4,3);obj('house2',1,10,4,3);obj('market',11,8,2,2);obj('supplies',4,8);obj('cart',9,8);obj('crates',13,8);obj('lamp',6,9);obj('sign',43,13);
  // Forest groves flank the path rather than scattering uniformly on it.
  for(const [c,r] of [[2,3],[1,6],[15,2],[18,3],[20,5],[22,7],[19,8],[16,8],[13,14],[15,16],[18,19],[21,21],[23,24],[20,26],[16,25],[12,22],[9,19],[6,17],[3,16],[3,21],[5,25],[9,27],[31,3],[34,5],[37,4],[40,6],[43,8],[32,9],[35,11],[40,11],[33,20],[36,22],[39,21],[43,19],[44,24],[39,26],[34,27],[31,25]]){obj('tree',c,r,1,1,170+(c*13+r*7)%95);obj('bush1',c+1,r+1,1,1,95);}
  for(const [c,r] of [[23,3],[24,10],[25,13],[27,19],[26,23],[29,26],[30,5],[31,12],[32,19],[33,24],[5,14],[11,17]]){obj('rock',c,r);obj('flowers',c-1,r);}
  obj('lamp',16,11);obj('lamp',21,15);obj('lamp',32,15);obj('lamp',40,14);
 }else{
  road([[2.5,15.5],[9,15.5],[16,15.5],[23,15.5],[30,15.5],[37,15.5]],'stone',220);
  road([[19.5,5],[19.5,25]],'stone',184);road([[7,10],[32,10]],'stone',125);road([[7,22],[32,22]],'stone',125);
  obj('gate',16,1,8,3);obj('wall',1,1,14,1);obj('wall',25,1,14,1);
  obj('smith',4,5,5,4);obj('inn',27,5,5,4);obj('bar',4,17,5,4);obj('auction',27,17,6,4);
  obj('house',11,5,4,3);obj('house2',23,5,3,3);obj('house2',11,18,4,3);obj('house',34,18,4,3);obj('house',4,24,4,3);obj('house2',28,24,4,3);obj('house',34,5,4,3);
  obj('fountain',18,13,2,2);obj('market',12,12,2,2);obj('market',24,17,2,2);obj('bench',16,12);obj('bench',22,12);obj('planter',17,18);obj('planter',22,18);
  for(const o of objects.filter(o=>['smith','inn','bar','auction','house','house2','gate'].includes(o.kind)))road([[o.x/cell,o.y/cell],[o.x/cell,o.y/cell+(o.y<1100?1:1)]],'stone',100);
  for(const [c,r] of [[2,4],[2,10],[10,4],[16,5],[23,4],[33,4],[37,11],[2,20],[10,23],[16,24],[22,25],[33,25],[37,26],[2,27]]){obj('tree',c,r);obj('bush2',c+1,r);}
  for(const [c,r] of [[10,10],[15,10],[25,10],[33,10],[10,21],[15,21],[25,22],[34,22]])obj('lamp',c,r);
 }
 const services=surface?[]:objects.filter(o=>['smith','inn','bar','auction','gate'].includes(o.kind)).map(o=>({kind:o.kind,x:o.x,y:o.y+40}));
 return {tiles:grid.map(r=>r.join('')),map:{width:cols*cell,height:rows*cell,spawn:surface?at(7,8):at(3,15),collect:null,stairs:[],style,roomCount:0,obstacles:[]},entry:surface?at(7,7):at(2,15),gate:surface?at(44,14):at(19,5),objects,river:surface?25:null,roads,services};
}
export const surfaceMap=()=>makeScene('surface');
export const townMap=()=>makeScene('town');
