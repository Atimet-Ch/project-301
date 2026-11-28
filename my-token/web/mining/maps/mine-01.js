// One connected cave; # is solid rock, . is walkable. 80 px cells.
export const tiles=[
'##############################',
'##############################',
'##......####.......###......##',
'##......####.......###......##',
'##.................###......##',
'##......####.......###......##',
'####..########..########..####',
'####..###.......###.......####',
'####..###.......###..#########',
'##......#.......###..#......##',
'##...................#......##',
'##......###..######.........##',
'##......###..######..#......##',
'####..#####..######..#########',
'####..#####..######..#########',
'####.......................###',
'###########..######........###',
'###########..######........###',
'##############################',
'##############################'];
export const cell=80;
export function open(c,r){return tiles[r]?.[c]==='.'}
export function walkable(x,y,radius=15){return [-radius,radius].every(dx=>[-radius,radius].every(dy=>open(Math.floor((x+dx)/cell),Math.floor((y+dy)/cell))))}
const center=(c,r)=>({x:(c+.5)*cell,y:(r+.5)*cell});
export const map={width:2400,height:1600,spawn:center(23,16),collect:{...center(23,16),r:100},obstacles:[]};
// One deposit per solid tile, shared HP across all accessible faces.
export function spawnPoints(){const points=[];for(let r=1;r<tiles.length-1;r++)for(let c=1;c<tiles[0].length-1;c++)if(!open(c,r)){
 const stands=[];for(const [dx,dy] of [[0,-1],[-1,0],[1,0],[0,1]])if(open(c-dx,r-dy)){
 const stand=center(c-dx,r-dy);stands.push({...stand,dx,dy});}
 if(stands.length&&stands.every(s=>Math.hypot(s.x-map.collect.x,s.y-map.collect.y)>=260)){const stand=stands[0];points.push({...center(c,r),wallC:c,wallR:r,stands,stand,dx:stand.dx,dy:stand.dy});}
 }return points;}
export function miningStand(p,n,range=55){return n.stands.filter(s=>Math.hypot(p.x-s.x,p.y-s.y)<range && walkable(p.x,p.y) && Array.from({length:9},(_,i)=>i/8).every(t=>walkable(p.x+(s.x-p.x)*t,p.y+(s.y-p.y)*t))).sort((a,b)=>Math.hypot(p.x-a.x,p.y-a.y)-Math.hypot(p.x-b.x,p.y-b.y))[0];}
export function pathfind(a,b){const start=[Math.floor(a.x/cell),Math.floor(a.y/cell)],end=[Math.floor(b.x/cell),Math.floor(b.y/cell)];if(!open(...start)||!open(...end))return [];const key=(c,r)=>`${c},${r}`,q=[start],prev=new Map([[key(...start),null]]);for(let i=0;i<q.length;i++){const [c,r]=q[i];if(c===end[0]&&r===end[1]){const out=[];let cur=[c,r];while(cur){out.push(center(...cur));cur=prev.get(key(...cur))}out.reverse();out.push(b);return out;}for(const [dx,dy] of [[0,1],[1,0],[0,-1],[-1,0]]){const n=[c+dx,r+dy],k=key(...n);if(open(...n)&&!prev.has(k)){prev.set(k,[c,r]);q.push(n)}}}return [];}

// Connected rooms, broad corridors, optional loops; all coordinates in world pixels.
export function generateMap(rng=Math.random){
 const ri=(a,b)=>a+Math.floor(rng()*(b-a+1));
 const cols=ri(24,38),rows=ri(18,28),g=Array.from({length:rows},()=>Array(cols).fill('#'));
 const styles=['branching','labyrinth','cavern','loop'],style=styles[ri(0,3)],count=ri(3,12),rooms=[];
 function carve(x,y){if(x>0&&y>0&&x<cols-1&&y<rows-1)g[y][x]='.';}
 const sectors=Array.from({length:12},(_,i)=>i);for(let i=11;i>0;i--){let j=ri(0,i);[sectors[i],sectors[j]]=[sectors[j],sectors[i]];}
 for(const k of sectors.slice(0,count)){
  const i=k%4,j=Math.floor(k/4),x0=2+Math.floor(i*(cols-4)/4),y0=2+Math.floor(j*(rows-4)/3),x1=1+Math.floor((i+1)*(cols-4)/4),y1=1+Math.floor((j+1)*(rows-4)/3);
  const w=ri(4,Math.max(4,x1-x0+1)),h=ri(4,Math.max(4,y1-y0+1)),x=ri(x0,Math.max(x0,x1-w+1)),y=ri(y0,Math.max(y0,y1-h+1));
  for(let r=y;r<y+h;r++)for(let c=x;c<x+w;c++){if((c===x||c===x+w-1)&&(r===y||r===y+h-1)&&rng()<.7)continue;carve(c,r);}
  rooms.push([x+Math.floor(w/2),y+Math.floor(h/2)]);
 }
 function connect(a,b){let [x,y]=a;const [u,v]=b,width=style==='labyrinth'?1:ri(2,3);const dig=()=>{for(let j=0;j<width;j++)for(let i=0;i<width;i++)carve(x+i,y+j)};dig();const X=()=>{while(x!==u){x+=Math.sign(u-x);dig()}},Y=()=>{while(y!==v){y+=Math.sign(v-y);dig()}};if(rng()<.5){X();Y()}else{Y();X()}}
 if(style==='labyrinth'){for(let i=1;i<count;i++)connect(rooms[i-1],rooms[i]);}else{for(let i=1;i<count;i++){const prev=rooms.slice(0,i).sort((a,b)=>Math.hypot(a[0]-rooms[i][0],a[1]-rooms[i][1])-Math.hypot(b[0]-rooms[i][0],b[1]-rooms[i][1]));connect(style==='cavern'?rooms[0]:prev[0],rooms[i]);}}
 if(style==='loop')for(let i=0;i<count;i++)connect(rooms[i],rooms[(i+1)%count]);
 if(style==='cavern'){const [x,y]=rooms[0];for(let dy=-3;dy<=3;dy++)for(let dx=-4;dx<=4;dx++)if(dx*dx/16+dy*dy/9<=1)carve(x+dx,y+dy);}
 // Remove isolated corner fragments if any, retaining the connected component.
 const seen=new Set(),q=[rooms[0]];seen.add(q[0].join(','));for(let i=0;i<q.length;i++){const [x,y]=q[i];for(const [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1]]){const a=x+dx,b=y+dy,k=`${a},${b}`;if(g[b]?.[a]==='.'&&!seen.has(k)){seen.add(k);q.push([a,b]);}}}for(let y=0;y<rows;y++)for(let x=0;x<cols;x++)if(g[y][x]==='.'&&!seen.has(`${x},${y}`))g[y][x]='#';
 tiles.splice(0,tiles.length,...g.map(r=>r.join('')));const spawn=center(...rooms[0]),down=center(...rooms[count-1]),up=center(...rooms[1]);
 Object.assign(map,{width:cols*cell,height:rows*cell,style,roomCount:count,spawn,collect:{...spawn,r:100},stairs:[{...down,stand:down,delta:1},{...up,stand:up,delta:-1}]});return map;
}

// Exactly one collection point per floor: near the entrance / stairs back up.
export function placeCollect(floor){if(floor===1){map.collect={...map.spawn,r:100};return map.collect;}const up=map.stairs.find(s=>s.delta===-1);const options=[];for(let r=1;r<tiles.length-1;r++)for(let c=1;c<tiles[0].length-1;c++){const p=center(c,r),d=Math.hypot(p.x-up.x,p.y-up.y);if(d<145||d>400||!open(c,r)||!walkable(p.x+45,p.y-12,8)||map.stairs.some(s=>Math.hypot(p.x-s.x,p.y-s.y)<145))continue;const route=pathfind(up.stand,p);if(route.length)options.push({p,d,len:route.length});}options.sort((a,b)=>a.len-b.len||a.d-b.d);if(!options.length){ // narrow corridors: keep stairs accessible by interaction priority
 const candidates=[];for(let r=1;r<tiles.length-1;r++)for(let c=1;c<tiles[0].length-1;c++)if(open(c,r)){const p=center(c,r),d=Math.hypot(p.x-up.x,p.y-up.y);if(d>=145&&map.stairs.every(s=>Math.hypot(p.x-s.x,p.y-s.y)>=145))candidates.push({p,d});}candidates.sort((a,b)=>a.d-b.d);map.collect={...(candidates[0]?.p||map.spawn),r:100};}else map.collect={...options[0].p,r:100};return map.collect;}
