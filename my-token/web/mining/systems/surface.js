import {placement,cellCenter} from './world-grid.js';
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

const at=cellCenter;
export function riverColumn(r){return r>=12&&r<=19?27:27+Math.round(2*Math.sin((r-15)*.22));}
const names={mine:'ทางเข้าเหมือง',gate:'ประตูเมือง',smith:'โรงตีเหล็ก',inn:'โรงเตี๊ยม',bar:'บาร์',auction:'โรงประมูล',shop:'ร้านอุปกรณ์'};
// Door offsets are measured against the visible sprite width (left to right).
const doorX={mine:.50,gate:.50,smith:.30,inn:.43,bar:.51,auction:.61,shop:.42};
function makeScene(style){
 const surface=style==='surface',cols=surface?54:44,rows=32;
 const grid=Array.from({length:rows},(_,r)=>Array.from({length:cols},(_,c)=>r===0||c===0||r===rows-1||c===cols-1?'#':'.'));
 const objects=[],roads=[],reserved=new Set(),services=[];
 const key=(c,r)=>`${c},${r}`;
 const reserve=(c,r)=>reserved.add(key(c,r));
 const road=(points,material,width)=>{const pts=points.map(([c,r])=>[c*cell,r*cell]);roads.push({points:pts,material,width});for(let i=1;i<pts.length;i++){const [ax,ay]=pts[i-1],[bx,by]=pts[i];const steps=Math.ceil(Math.hypot(bx-ax,by-ay)/20);for(let j=0;j<=steps;j++){const t=j/Math.max(1,steps),x=ax+(bx-ax)*t,y=ay+(by-ay)*t;for(let r=Math.floor((y-width/2)/cell);r<=Math.floor((y+width/2)/cell);r++)for(let c=Math.floor((x-width/2)/cell);c<=Math.floor((x+width/2)/cell);c++)reserve(c,r);}}};
 const obj=(kind,c,r,w=1,h=1,visual,opts={})=>{for(let y=r;y<r+h;y++)for(let x=c;x<c+w;x++)if(grid[y]?.[x]!=='.'||(!opts.structure&&reserved.has(key(x,y))))return null;const o=placement(kind,c,r,w,h,visual||w*cell);o.label=opts.label||names[kind];o.anchor={x:.5,y:1};if(opts.structure||opts.block!==false)for(let y=r;y<r+h;y++)for(let x=c;x<c+w;x++)grid[y][x]='#';objects.push(o);return o;};
 const building=(kind,c,r,w,h,visual,withDoor=true)=>{const o=obj(kind,c,r,w,h,visual,{structure:true});if(!o)throw Error('Building overlap: '+kind);if(withDoor){const dx=doorX[kind]??.5;const raw=o.x+(dx-.5)*o.visual;const ec=Math.max(c,Math.min(c+w-1,Math.floor(raw/cell)));o.entrance=at(ec,r+h);o.entrance.kind=kind;reserve(ec,r+h);if(grid[r+h]?.[ec]!=='.')throw Error('Blocked door '+kind);}return o;};
 const decor=(kind,c,r,visual)=>obj(kind,c,r,1,1,visual,{block:!['flowers','bush1','bush2','reeds'].includes(kind)});
 let entry,gate,bridge=null,spawn;
 if(surface){
  // A compact camp at the mountain foot, then a wooded road to the river and town.
  for(let r=1;r<rows-1;r++)for(let c=riverColumn(r);c<riverColumn(r)+4;c++)grid[r][c]='#';
  // Bridge deck slopes up-right like the original sprite. It is the only water crossing.
  for(let c=27;c<=30;c++)for(let r=15;r<=16;r++)grid[r][c]='.';
  bridge={x:29*cell,y:16*cell,width:440};
  const m=building('mine',3,3,8,4,640);entry=m.entrance;spawn=at(Math.floor(entry.x/cell),9);
  const shop=building('shop',13,4,4,3,315);const inn=building('inn',18,4,5,3,400);
  building('house',3,12,4,3,290,false);building('house5',8,13,4,3,310,false);building('house3',15,12,3,3,220,false);
  const g=building('gate',45,7,7,3,560);gate=g.entrance;
  building('wall',40,9,5,1,400,false);building('wall',52,9,1,1,80,false);
  road([[entry.x/cell,entry.y/cell],[entry.x/cell,10.5],[12,10.5],[17,10.5],[21,12.5],[24,15.8],[26.5,16.5],[29,16],[31.5,15.5],[35,14.5],[40,13.5],[gate.x/cell,13.5],[gate.x/cell,gate.y/cell]],'dirt',132);
  for(const b of [shop,inn])road([[b.entrance.x/cell,b.entrance.y/cell],[b.entrance.x/cell,10.5]],'dirt',100);
  road([[5,15.5],[5,10.5],[10,10.5],[10,16.5]],'dirt',85);
  for(const [k,c,r,v] of [['cart',9,8,88],['supplies',4,8,105],['crates',12,8,83],['market',11,12,140],['fence',2,10,100],['lamp',8,11,65],['sign',23,13,70],['lamp',24,18,65],['lamp',33,13,65],['lamp',43,12,65]])decor(k,c,r,v);
  for(const [c,r] of [[1,2],[2,4],[11,3],[12,2],[16,2],[19,2],[22,2],[24,4],[23,7],[21,8],[25,9],[20,15],[22,17],[24,20],[23,23],[20,24],[18,21],[15,20],[12,19],[9,22],[6,21],[3,20],[2,25],[7,27],[14,28],[22,28],[32,4],[34,6],[37,5],[39,7],[35,10],[32,11],[34,19],[38,18],[42,17],[47,18],[50,17],[51,22],[45,24],[38,26],[34,28],[52,27]]){decor('tree'+(1+(c+r)%4),c,r,150+(c*7+r*13)%65);decor('bush1',c+1,r+1,82);}
  for(const [c,r] of [[25,11],[26,20],[31,10],[32,20],[24,23],[35,24],[17,18],[5,17],[12,16]]){decor('rock',c,r,90);decor('flowers',c+1,r,68);}
 }else{
  const g=building('gate',18,1,8,3,640);entry=g.entrance;gate=entry;spawn=at(Math.floor(entry.x/cell),6);
  for(let c=1;c<18;c+=4)building('wall',c,3,Math.min(4,18-c),1,Math.min(4,18-c)*80,false);
  for(let c=26;c<43;c+=4)building('wall',c,3,Math.min(4,43-c),1,Math.min(4,43-c)*80,false);
  const main=[building('smith',4,6,5,3,400),building('inn',29,6,5,3,400),building('bar',4,19,5,3,400),building('auction',29,19,6,3,480)];services.push(...main.map(o=>o.entrance),g.entrance);
  for(const [k,c,r,w,h] of [['house',11,6,4,3],['house2',24,6,3,3],['house3',37,7,3,3],['house4',11,19,4,3],['house5',23,19,4,3],['house2',36,24,3,3],['house',5,26,4,3]])building(k,c,r,w,h,w*80,false);
  road([[entry.x/cell,entry.y/cell],[entry.x/cell,12],[entry.x/cell,17],[entry.x/cell,25],[entry.x/cell,29]],'stone',150);
  for(const y of [11.5,16.5,24.5])road([[3,y],[40,y]],'stone',140);
  for(const b of main){const e=b.entrance;road([[e.x/cell,e.y/cell],[e.x/cell,e.y<1000?11.5:24.5]],'stone',100);}
  for(const [k,c,r,v] of [['fountain',18,14,150],['market',13,13,130],['market',27,13,130],['bench',17,13,78],['bench',24,14,78],['planter',16,18,78],['planter',25,18,78],['lamp',9,12,66],['lamp',34,12,66],['lamp',10,23,66],['lamp',35,23,66]])decor(k,c,r,v);
  for(const [c,r] of [[2,5],[2,13],[2,21],[10,5],[16,7],[17,10],[27,5],[35,5],[40,12],[40,20],[12,27],[17,27],[26,27],[40,28]]){decor('tree'+(1+(c+r)%4),c,r,150);decor('bush2',c+1,r,80);}
 }
 // The gate, entrance and all service points must stay free. Remove unreachable decorative pockets.
 const sc=Math.floor(spawn.x/cell),sr=Math.floor(spawn.y/cell),q=[[sc,sr]],seen=new Set([key(sc,sr)]);
 for(let i=0;i<q.length;i++){const [c,r]=q[i];for(const [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1]]){const x=c+dx,y=r+dy,k=key(x,y);if(grid[y]?.[x]==='.'&&!seen.has(k)){seen.add(k);q.push([x,y]);}}}
 for(const e of [entry,gate,...services])if(!seen.has(key(Math.floor(e.x/cell),Math.floor(e.y/cell))))throw Error('Unreachable '+e.kind);
 for(let r=0;r<rows;r++)for(let c=0;c<cols;c++)if(grid[r][c]==='.'&&!seen.has(key(c,r)))grid[r][c]='#';
 return {tiles:grid.map(r=>r.join('')),map:{width:cols*cell,height:rows*cell,spawn,collect:null,stairs:[],style,roomCount:0,obstacles:[]},entry,gate,objects,river:surface?27:null,bridge,roads,services};
}
export const surfaceMap=()=>makeScene('surface');
export const townMap=()=>makeScene('town');
