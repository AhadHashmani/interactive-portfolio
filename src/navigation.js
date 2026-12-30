import { lanes, stops } from "./network.js";

// Join the roads at shared sample positions, including intermediate junctions.
const vertices = new Map();
const segments = [];
const key = p => p.x + "," + p.y;
function vertex(p) {
  if (!vertices.has(key(p))) vertices.set(key(p), {x:p.x,y:p.y,edges:[]});
  return vertices.get(key(p));
}
const gap = (a,b) => Math.hypot(b.x-a.x,b.y-a.y);
const heading = (a,b) => Math.atan2(b.y-a.y,b.x-a.x);
const wrap = r => Math.atan2(Math.sin(r),Math.cos(r));
for (const lane of lanes) {
  for (let i=1;i<lane.line.length;i++){
    const a=vertex(lane.line[i-1]),b=vertex(lane.line[i]);
    const length=gap(a,b);
    a.edges.push({to:b,lane,length});
    b.edges.push({to:a,lane,length});
    segments.push({a,b,lane,length});
  }
}

// Solve backwards once per destination. Even after a missed exit, the next
// road is a table lookup from the car's new position.
const routes = new Map();
function pathsTo(id) {
  if(routes.has(id)) return routes.get(id);
  const end=vertices.get(key(stops.get(id)));
  const paths=new Map([[end,{length:0}]]);
  const queue=[end];
  while(queue.length){
    queue.sort((a,b)=>paths.get(b).length-paths.get(a).length);
    const node=queue.pop();
    for(const edge of node.edges){
      const length=paths.get(node).length+edge.length;
      if(length >= (paths.get(edge.to)?.length ?? Infinity))continue;
      paths.set(edge.to,{length,next:node,lane:edge.lane});
      if(!queue.includes(edge.to))queue.push(edge.to);
    }
  }
  routes.set(id,paths);
  return paths;
}

function snap(car){
  let nearest, best=Infinity;
  for (const {a,b,lane,length} of segments){
    const dx=b.x-a.x,dy=b.y-a.y;
    const t=Math.min(1,Math.max(0,((car.x-a.x)*dx+(car.y-a.y)*dy)/(length*length)));
    const x=a.x+t*dx,y=a.y+t*dy;
    const error=(x-car.x)**2+(y-car.y)**2;
    if(error<best){
      best=error;
      nearest={a,b,lane,x,y,off:Math.sqrt(error)};
    }
  }
  return nearest;
}

export function navigate(car,target) {
  const paths=pathsTo(target.id);
  const start=snap(car);
  const cost=p=>gap(start,p)+paths.get(p).length;
  let node=cost(start.a)<cost(start.b)?start.a:start.b;
  const path=[];
  if(gap(start,node)>1)path.push({x:start.x,y:start.y,lane:start.lane});
  while(node){
    const step=paths.get(node);
    path.push({x:node.x,y:node.y,lane:step.lane});
    node=step.next;
  }
  // Ease from the centreline into the actual bay on the last stretch.
  const end=path.at(-1);
  const dx=target.x-end.x,dy=target.y-end.y;
  let along=0;
  for(let i=path.length-1;i>=0;i--){
    const p=path[i], blend=Math.max(0,1-along/340);
    if(i>0)along+=gap(path[i-1],p);
    p.x+=dx*blend;p.y+=dy*blend;
  }
  if(gap(car,path[0])>12)path.unshift({x:car.x,y:car.y,lane:start.lane,link:true});
  let total=0;
  path.forEach((p,i)=>{
    if(i)total+=gap(path[i-1],p);
    p.at=total;
  });
  const near=gap(car,target);
  const grid=target.id==="grid-f1-racing";
  const result=(symbol,instruction,meters=total)=>({path,total,symbol,instruction,meters:Math.round(meters/10)});
  if(start.off>165)return result("↩","Rejoin "+start.lane.name,start.off);
  const beginning=path[0].link?1:0;
  const first=path[beginning],ahead=path.find(p=>p.at>first.at+85)||path.at(-1);
  if(gap(first,ahead)>5 && Math.abs(wrap(heading(first,ahead)-car.heading))>2.25 && near>85)
    return result("↶","Make a U-turn",0);
  if(grid && near<480)return result("↑","Drive through the gates");
  if(near<130)return result("P","Slow to park",near);
  for(let i=beginning+1;i<path.length-1;i++){
    const p=path[i],before=path[i-1];
    if(before.lane===p.lane||p.at<16)continue;
    const from=path[Math.max(beginning,i-3)],to=path[Math.min(path.length-1,i+3)];
    const change=wrap(heading(p,to)-heading(from,p));
    const name=p.lane.name;
    if(Math.abs(change)<.34)return result("↑","Stay on "+name,p.at);
    return result(change>0?"↱":"↰",(change>0?"Right · ":"Left · ")+name,p.at);
  }
  // The network stores each bay relative to the direction the road was drawn.
  // Reverse the instruction when approaching from the other end of the street.
  const approach = path.at(-2) ?? car;
  const reversed = Math.cos(heading(approach, end) - target.heading) < 0;
  const onRight = (target.parkingSide > 0) !== reversed;
  return result("P", onRight ? "Park on the right" : "Park on the left", total);
}
