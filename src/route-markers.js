import * as T from "three";

// Use a single instanced mesh. Distances are measured back from the stop so
// the chevrons stay attached to the pavement as the driver moves.
export function routeMarkers(scene) {
  const shape=new T.Shape();
  shape.moveTo(1.1,0);
  shape.lineTo(-.24,1.38);
  shape.lineTo(-.96,1.38);
  shape.lineTo(.38,0);
  shape.lineTo(-.96,-1.38);
  shape.lineTo(-.24,-1.38);
  shape.closePath();
  const geometry=new T.ShapeGeometry(shape);
  geometry.rotateX(-Math.PI/2);
  const signs=new T.InstancedMesh(geometry,new T.MeshBasicMaterial({color:0x72ffe9,transparent:true,opacity:.88,depthWrite:false}),22);
  signs.frustumCulled=false;
  signs.count=0;
  scene.add(signs);
  const marker=new T.Object3D();
  let previous;
  return (route)=>{
    if(route===previous)return;
    previous=route;
    signs.count=0;
    if(!route)return;
    const {path,total}=route;
    let at=total%65+45;
    for(let i=1;i<path.length && signs.count<22;i++){
      const a=path[i-1],b=path[i];
      for(;at<b.at && signs.count<22;at+=65){
        const f=(at-a.at)/(b.at-a.at);
        marker.position.set((a.x+(b.x-a.x)*f)/10,.137,(a.y+(b.y-a.y)*f)/10);
        marker.rotation.y=-Math.atan2(b.y-a.y,b.x-a.x);
        marker.updateMatrix();
        signs.setMatrixAt(signs.count++,marker.matrix);
      }
    }
    signs.instanceMatrix.needsUpdate=true;
  };
}
