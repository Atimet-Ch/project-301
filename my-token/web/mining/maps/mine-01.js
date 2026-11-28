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
export function spawnPoints(){const points=[];for(let r=2;r<18;r++)for(let c=2;c<28;c++)if(open(c,r)){for(const [dx,dy] of [[0,-1],[-1,0],[1,0]])if(!open(c+dx,r+dy)){const stand=center(c,r);if(Math.hypot(stand.x-map.collect.x,stand.y-map.collect.y)<260)continue;points.push({x:stand.x+dx*40,y:stand.y+dy*40,stand,dx,dy});}}return points;}
export function pathfind(a,b){const start=[Math.floor(a.x/cell),Math.floor(a.y/cell)],end=[Math.floor(b.x/cell),Math.floor(b.y/cell)];if(!open(...start)||!open(...end))return [];const key=(c,r)=>`${c},${r}`,q=[start],prev=new Map([[key(...start),null]]);for(let i=0;i<q.length;i++){const [c,r]=q[i];if(c===end[0]&&r===end[1]){const out=[];let cur=[c,r];while(cur){out.push(center(...cur));cur=prev.get(key(...cur))}out.reverse();out.push(b);return out;}for(const [dx,dy] of [[0,1],[1,0],[0,-1],[-1,0]]){const n=[c+dx,r+dy],k=key(...n);if(open(...n)&&!prev.has(k)){prev.set(k,[c,r]);q.push(n)}}}return [];}
