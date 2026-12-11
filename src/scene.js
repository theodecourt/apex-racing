import * as T from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
const $ = (s) => document.getElementById(s),
  V = T.Vector3,
  S = new T.Scene(),
  C = new T.PerspectiveCamera(57, 1, 0.06, 1900),
  R = new T.WebGLRenderer({ antialias: true }),
  pi = Math.PI,
  cl = T.MathUtils.clamp;
document.body.append(R.domElement);
function resize() {
  R.setPixelRatio(
    Math.min(
      devicePixelRatio,
      1.65,
      Math.sqrt(2450000 / (innerWidth * innerHeight)),
    ),
  );
  R.setSize(innerWidth, innerHeight);
  C.aspect = innerWidth / innerHeight;
  C.updateProjectionMatrix();
}
onresize = resize;
resize();
S.fog = new T.FogExp2(0xeac9ab, 0.00345);
const hemi = new T.HemisphereLight(0xfffaff, 0x75758a, 0.68);
S.add(hemi);
let light = new T.DirectionalLight(0xffdba7, 3.75);
light.position.set(70, 42, -45);
S.add(light);
R.shadowMap.enabled = true;
R.shadowMap.type = T.PCFShadowMap;
light.castShadow = true;
S.add(light.target);
light.shadow.mapSize.set(2048, 2048);
Object.assign(light.shadow.camera, {
  left: -35,
  right: 35,
  top: 35,
  bottom: -35,
  near: 0.5,
  far: 155,
});
light.shadow.normalBias = 0.022;
light.shadow.bias = -0.00018;
const pano = new T.TextureLoader().load("./assets/sky.png");
pano.colorSpace = T.SRGBColorSpace;
pano.wrapS = T.MirroredRepeatWrapping;
const env = pano.clone();
pano.onUpdate = () => {
  if (!env.image) return;
  env.needsUpdate = true;
  pano.onUpdate = null;
};
env.mapping = T.EquirectangularReflectionMapping;
S.environment = env;
S.environmentIntensity = 0.72;
const sun = new V(0.29, 0.32, -1).normalize();
let sky = new T.Mesh(
  new T.SphereGeometry(1100, 48, 24),
  new T.ShaderMaterial({
    uniforms: {
      stormy: { value: 0 },
      pano: { value: pano },
      sun: { value: sun },
    },
    side: T.BackSide,
    depthWrite: false,
    vertexShader:
      "varying vec3 v;void main(){v=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
    fragmentShader: `varying vec3 v;uniform sampler2D pano;uniform sampler2D rainy;uniform float stormy;uniform vec3 sun;
void main(){vec3 d=normalize(v);float a=max(dot(d,sun),0.)*(1.-stormy);
vec2 uv=vec2(.439+atan(d.x,-d.z)*.63661977,.144+asin(d.y)*.667);
vec3 c=mix(texture2D(pano,uv).rgb,texture2D(rainy,uv).rgb,stormy);c=mix(c,vec3(.105,.256,.48),smoothstep(.83,1.1,uv.y));c=mix(c,vec3(.55,.52,.48),.13);
c=mix(mix(vec3(.77,.685,.58),vec3(.29,.36,.45),stormy),c,smoothstep(-.036,.067,d.y));gl_FragColor=vec4(c*(1.13-.34*stormy)+vec3(1.,.59,.23)*(pow(a,15.)*.17+pow(a,340.)*.82+pow(a,6800.)*7.),1.);
#include <colorspace_fragment>
}`,
  }),
);
S.add(sky);

let curve = new T.CatmullRomCurve3(
  [
    [0, 170],
    [0, 135],
    [0, -140],
    [0, -190],
    [60, -274],
    [208, -275],
    [290, -180],
    [200, -70],
    [225, 10],
    [415, -20],
    [510, 80],
    [450, 220],
    [316, 196],
    [235, 115],
    [162, 173],
    [125, 290],
    [32, 292],
  ].map(([x, z]) => new V(x, 0, z)),
  true,
);
curve.arcLengthDivisions = 4000;
let L = curve.getLength(),
  u = (s) => ((((s + 100) % L) + L) % L) / L,
  angle = (s) => {
    let t = curve.getTangentAt(u(s));
    return Math.atan2(-t.x, -t.z);
  },
  pt = (s, x = 0, y = 0) => {
    let a = angle(s);
    return curve
      .getPointAt(u(s))
      .add(new V(x * Math.cos(a), y, -x * Math.sin(a)));
  };
function material(color, opts = {}) {
  return new T.MeshStandardMaterial({ color, ...opts });
}
function mesh(g, m, parent = S) {
  let o = new T.Mesh(g, m);
  parent.add(o);
  o.receiveShadow = true;
  o.castShadow = parent !== S && !m.transparent;
  return o;
}
function texture(w, h, draw) {
  let c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  draw(c.getContext("2d"));
  let t = new T.CanvasTexture(c);
  t.colorSpace = T.SRGBColorSpace;
  t.wrapS = t.wrapT = T.RepeatWrapping;
  t.anisotropy = 8;
  return t;
}
