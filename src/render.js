let ctx = $("map").getContext("2d"),
  path = new Path2D();
for (let s = 0; s <= L; s += 3) {
  let p = pt(s);
  path.lineTo(32 + p.x * 0.21, 72 + p.z * 0.21);
}
const rt = new T.WebGLRenderTarget(1, 1, {
  type: R.extensions.has("EXT_color_buffer_float")
    ? T.HalfFloatType
    : T.UnsignedByteType,
  samples: 2,
});
const monitor = new T.Scene(),
  screenCam = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1);
let inputs = {
  droplets: { value: 0 },
  scene: { value: rt.texture },
  speed: { value: 0 },
  aspect: { value: 1 },
  phase: { value: 0 },
};
monitor.add(
  new T.Mesh(
    new T.PlaneGeometry(2, 2),
    new T.ShaderMaterial({
      uniforms: inputs,
      vertexShader: `varying vec2 p;
void main(){p=uv;gl_Position=vec4(position.xy,0.,1.);}`,
      fragmentShader: `
varying vec2 p;uniform sampler2D scene;uniform float speed,phase,aspect,droplets;
float hash21(vec2 c) {vec3 p=fract(c.xyx*vec3(.1031,.103,.0973));p+=dot(p,p.yzx+33.33);return fract((p.x+p.y)*p.z);}
vec3 drop(vec2 pos,float t,float n){
 vec2 g=pos*n;
 vec2 k=floor(g);
 float rnd=hash21(k);
 float a=fract(rnd*22.74+t*(.7+rnd*.61));
 vec2 dst=fract(g)-.22-.48*vec2(hash21(k+23.),hash21(k+1.7));
 dst.y+=.09*a*a;
 float r=.044+.116*hash21(k+15.);
 float activeD=smoothstep(.54,.95,rnd)*smoothstep(.01,.09,a)*(1.-smoothstep(.49,.98,a));
 float mask=(1.-smoothstep(.48,1.,length(dst)/r))*activeD;
 return vec3(dst/r,1.)*mask;
}

void main(){
vec2 q=p-.5;
float r=dot(q,q);
vec2 uv=.5+q*(.98+.04*r);
vec3 rainDrop=vec3(0.);
if(droplets>.5){
 vec2 xy=p*vec2(aspect,1.);
 float t=phase*(.032+speed*.115);
 rainDrop=(drop(xy,t,11.)+drop(xy+3.6,t*1.25,26.))*smoothstep(.11,.42,length(q*vec2(aspect,1.)));
 uv+=rainDrop.xy*.033;}
vec2 drift=uv-vec2(.5,.6);
vec2 delta=drift*speed*.031*smoothstep(.10,.48,length(drift))*smoothstep(.33,.47,uv.y);
vec3 c=texture2D(scene,uv).rgb;
if(speed>.05){
for(int i=1;i<=4;i++) c+=texture2D(scene,uv-delta*(float(i)/4.)).rgb;
c/=5.;}
vec3 glow=vec3(0.);
for(int i=0;i<10;i++){float t=float(i)*2.4;vec2 off=vec2(cos(t)/aspect,sin(t))*(.004+.0028*float(i));vec3 b=texture2D(scene,uv+off).rgb;glow+=max(b-.85,vec3(0.));}
c+=glow*.011;
c+=vec3(.63,.71,.83)*max(0.,rainDrop.y-.13)*.51;
c*=1.-rainDrop.z*.085;
c*=1.09-.83*r;
c=c*vec3(1.05,1.01,.965)+vec3(.0015,.0025,.004);
c=clamp((c*(2.51*c+.03))/(c*(2.43*c+.59)+.14),0.,1.);
c=mix(c,vec3(dot(c,vec3(.2126,.7152,.0722))),.105);
gl_FragColor=vec4(c,1.);
#include <colorspace_fragment>
gl_FragColor.rgb+=.018*(fract(52.982*fract(dot(gl_FragCoord.xy+phase,vec2(.06711,.005837))))-.5);
}`,
    }),
  ),
);
let frames = 0;
function render(menu, v, now, local) {
  let w = R.domElement.width,
    h = R.domElement.height;
  if (w !== rt.width || h !== rt.height) rt.setSize(w, h);
  R.shadowMap.autoUpdate = false;
  if (!light.shadow.map) R.shadowMap.needsUpdate = true;
  rainTime.value = now * 0.001;
  rainU.value = 0;
  if (
    !menu &&
    !tv &&
    !me.inPit &&
    (view === 1 || view === 3) &&
    frames++ % 3 === 0
  ) {
    me.root.visible = false;
    rearCam.position.copy(local(0, 1.2, 0.7));
    rearCam.lookAt(local(0, 0.75, 19));
    sky.position.copy(rearCam.position);
    setDetail(rearCam, 12);
    R.setRenderTarget(rearRT);
    R.render(S, rearCam);
    me.root.visible = true;
    sky.position.copy(C.position);
  }
  if (wet) {
    setDetail(C, 22);
    reflectionPass();
    rainU.value = cl(moisture * 1.3, 0, 1);
  }
  setDetail(C, tv ? 140 : 44);
  R.shadowMap.needsUpdate = true;
  R.setRenderTarget(rt);
  R.render(S, C);
  R.setRenderTarget(null);
  inputs.droplets.value = +(
    !menu &&
    !tv &&
    !me.inPit &&
    wet &&
    (view === 3 || view === 1)
  );
  inputs.speed.value = menu || tv ? 0 : v / 88;
  inputs.phase.value = now * 0.01;
  inputs.aspect.value = w / h;
  R.render(monitor, screenCam);
}
