import * as T from "three";
import { cloudMap } from "./surfaces.js";

export function atmosphereDome(scene) {
  const mesh = new T.Mesh(
    new T.SphereGeometry(580, 40, 26),
    new T.ShaderMaterial({
      side: T.BackSide,
      depthWrite: false,
      uniforms: {
        night: { value: 0 },
        top: { value: new T.Color() },
        bottom: { value: new T.Color() },
        sun: { value: new T.Color() },
        sunDir: { value: new T.Vector3() },
        skyNoise: { value: cloudMap() },
        time: { value: 0 },
      },
      vertexShader: `varying vec3 ray;
      void main(){ray=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader: `varying vec3 ray; uniform vec3 top,bottom,sun,sunDir;
      uniform sampler2D skyNoise; uniform float time,night;
      void main(){
        vec3 d=normalize(ray);
        float r=distance(d,sunDir);
        vec3 sky=mix(bottom,top,1.-exp(-max(.0,d.y+.016)*4.4));
        vec2 uv=d.xz/(max(d.y,.008)+.06)*.084+vec2(time*.0012,0.);
        float n=texture2D(skyNoise,uv).r*.72+texture2D(skyNoise,uv*3.04+time*.0007).r*.28;
        float clouds=smoothstep(.45,.77,n)*smoothstep(.015,.14,d.y);
        vec3 tint=mix(bottom*.85+sun*.24,top*.8,smoothstep(.49,.88,n));
        sky=mix(sky,tint,clouds*.83);
        sky+=sun*(.54*exp(-r*5.)+.32*exp(-r*14.)+3.2*(1.-smoothstep(.031,.033,r)))*(1.-clouds*.75);
        if(night>0. && d.y>.0){
          vec2 cell=d.xz/(d.y+.7)*235.;
          float seed=fract(sin(dot(floor(cell),vec2(12.83,38.19)))*4571.2);
          float star=(1.-smoothstep(.02,.26,length(fract(cell)-.5)))*smoothstep(.988,1.,seed);
          float moon=1.-smoothstep(.031,.034,r);
          sky+=night*(1.-clouds)*vec3(.72,.84,1.)*(star*.75*smoothstep(.06,.3,d.y)+moon*1.7+.09*exp(-r*13.));
        }
        float hills=.023+.038*texture2D(skyNoise,vec2(d.x*.9,d.z*.9)).r+.009*sin(39.*d.x+13.*d.z);
        sky=mix(sky,bottom*.59+top*.17,1.-smoothstep(hills-.002,hills+.003,d.y));
        gl_FragColor=vec4(sky,1.);
        #include <colorspace_fragment>
      }`,
    }),
  );
  scene.add(mesh);
  return mesh;
}
