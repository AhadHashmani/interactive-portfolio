import * as T from "three";
import { FullScreenQuad } from "three/addons/postprocessing/Pass.js";

const vertexShader = `
  varying vec2 vUv;
  void main() { vUv=uv; gl_Position=vec4(position.xy,0.,1.); }
`;

// Integrate sunlight through the camera frustum up to the first opaque surface.
// Alpha carries optical scattering, RGB carries the HDR bright pass.
const scatter = `
  precision highp sampler2DShadow;
  varying vec2 vUv;
  uniform sampler2D sceneMap,depthMap;
  uniform sampler2DShadow shadowTex;
  uniform mat4 fromClip,toShadow;
  uniform vec3 origin,lightDir;
  uniform vec2 px;
  vec3 highlight(vec2 uv){
    vec3 c=texture2D(sceneMap,uv).rgb;
    return min(c,vec3(6.))*smoothstep(1.04,1.9,max(c.r,max(c.g,c.b)));
  }
  void main(){
    vec4 p=fromClip*vec4(vUv*2.-1.,texture2D(depthMap,vUv).r*2.-1.,1.);
    vec3 ray=p.xyz/p.w-origin;
    float dist=min(90.,length(ray));
    vec3 dir=normalize(ray);
    vec3 start=(toShadow*vec4(origin,1.)).xyz;
    vec3 stepRay=(toShadow*vec4(dir*dist/12.,0.)).xyz;
    float jitter=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.00583))));
    float lit=0.;
    for(int i=0;i<12;i++){
      vec3 q=start+stepRay*(float(i)+jitter);
      if(all(greaterThan(q,vec3(0.))) && all(lessThan(q,vec3(1.))))lit+=texture(shadowTex,q);
    }
    float phase=.075+.925*pow(max(dot(dir,lightDir),0.),8.);
    vec3 hot=highlight(vUv+px)+highlight(vUv-px)+highlight(vUv+px*vec2(1,-1))+highlight(vUv+px*vec2(-1,1));
    gl_FragColor=vec4(hot*.25,phase*(lit/12.)*(1.-exp(-dist*.026)));
  }`;

const finish = `
  varying vec2 vUv;
  uniform sampler2D sceneMap,lighting;
  uniform vec3 sunlight;
  uniform float shaft,exposure;
  uniform vec2 px;
  void main(){
    vec3 base=texture2D(sceneMap,vUv).rgb;
    vec4 glow=textureLod(lighting,vUv,1.)*.48+textureLod(lighting,vUv,2.4)*.32+textureLod(lighting,vUv,3.8)*.2;
    // Smooth high-contrast edges without blurring the underlying road grain.
    vec3 nearColor=(texture2D(sceneMap,vUv+px).rgb+texture2D(sceneMap,vUv-px).rgb+
      texture2D(sceneMap,vUv+px*vec2(1.,-1.)).rgb+texture2D(sceneMap,vUv+px*vec2(-1.,1.)).rgb)*.25;
    vec3 c=mix(base,nearColor,.31*smoothstep(.12,.6,length(base-nearColor)));
    c+=glow.rgb*.22+glow.a*sunlight*shaft;
    float edge=dot(vUv-.5,vUv-.5);
    c*=exposure*(1.025-.28*edge);
    c=max(c,vec3(0.));
    // Preserve midtones, with a soft shoulder for the sun and clearcoat highlights.
    vec3 high=max(c-.52,vec3(0.));
    c=min(c,vec3(.52))+.48*(1.-exp(-high*2.1));
    float l=dot(c,vec3(.2126,.7152,.0722));
    c=mix(vec3(l),c,1.07);
    c+=vec3(-.003,.001,.009)*(1.-smoothstep(.01,.24,l));
    gl_FragColor=vec4(max(c,vec3(0.)),1.);
    #include <colorspace_fragment>
  }`;

function pass(source, values) {
  const uniforms = Object.fromEntries(Object.entries(values).map(([name, value]) => [name, { value }]));
  return new FullScreenQuad(
    new T.ShaderMaterial({
      vertexShader,
      fragmentShader: source,
      uniforms,
      depthTest: false,
      depthWrite: false,
      blending: T.NoBlending,
    }),
  );
}
export function optics(renderer, light) {
  const scene = new T.WebGLRenderTarget(1, 1, {
    type: T.HalfFloatType,
    depthTexture: new T.DepthTexture(1, 1),
  });
  const haze = new T.WebGLRenderTarget(1, 1, {
    type: T.HalfFloatType,
    depthBuffer: false,
    generateMipmaps: true,
    minFilter: T.LinearMipmapLinearFilter,
  });
  const inverse = new T.Matrix4(),
    dir = new T.Vector3(),
    pixel = new T.Vector2();
  const low = pass(scatter, {
    sceneMap: scene.texture,
    depthMap: scene.depthTexture,
    shadowTex: null,
    fromClip: inverse,
    toShadow: light.shadow.matrix,
    origin: new T.Vector3(),
    lightDir: dir,
    px: pixel,
  });
  const grade = pass(finish, {
    sceneMap: scene.texture,
    lighting: haze.texture,
    sunlight: light.color,
    shaft: 0.3,
    exposure: 1,
    px: new T.Vector2(),
  });
  return (world, camera, mode) => {
    const { width: w, height: h } = renderer.domElement;
    scene.setSize(w, h);
    haze.setSize(Math.max(1, w >> 2), Math.max(1, h >> 2));
    renderer.setRenderTarget(scene);
    renderer.render(world, camera);
    inverse.multiplyMatrices(camera.matrixWorld, camera.projectionMatrixInverse);
    dir.subVectors(light.position, light.target.position).normalize();
    pixel.set(0.95 / w, 0.95 / h);
    const u = low.material.uniforms;
    u.origin.value.copy(camera.position);
    u.depthMap.value = scene.depthTexture;
    u.shadowTex.value = light.shadow.map.depthTexture;
    renderer.setRenderTarget(haze);
    low.render(renderer);
    renderer.setRenderTarget(null);
    const g = grade.material.uniforms;
    g.px.value.set(0.58 / w, 0.58 / h);
    g.shaft.value = mode === "golden-hour" ? 0.245 : mode === "midday" ? 0.15 : 0.05;
    g.exposure.value = mode === "night" ? 1.32 : mode === "midday" ? 0.92 : 1.01;
    grade.render(renderer);
  };
}
