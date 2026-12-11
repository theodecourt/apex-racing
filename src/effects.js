const mistCount = 650,
  mistGeo = new T.BufferGeometry(),
  cloudPos = new Float32Array(mistCount * 3),
  cloudStyle = new Float32Array(mistCount * 3);
mistGeo.setAttribute(
  "position",
  new T.BufferAttribute(cloudPos, 3).setUsage(T.DynamicDrawUsage),
);
mistGeo.setAttribute(
  "style3",
  new T.BufferAttribute(cloudStyle, 3).setUsage(T.DynamicDrawUsage),
);
const vapor = new T.Points(
  mistGeo,
  new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: { px: { value: 600 } },
    vertexShader: `
 attribute vec3 style3;varying vec3 data;uniform float px;
 void main(){vec4 p=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*p;
 gl_PointSize=clamp(style3.x*px/max(-p.z,.1),1.,230.);data=style3;}`,
    fragmentShader: `varying vec3 data;
 void main(){vec2 p=gl_PointCoord-.5;float a=1.-smoothstep(.025,.5,length(p));
 vec3 col=mix(vec3(.32,.36,.41),vec3(1.,.85,.65),data.z);
 gl_FragColor=vec4(col,a*a*data.y);}`,
  }),
);
vapor.frustumCulled = false;
S.add(vapor);
let clouds = [],
  sparks = [];
const sparkLine = new T.BufferGeometry(),
  glints = new Float32Array(6 * 300);
sparkLine.setAttribute(
  "position",
  new T.BufferAttribute(glints, 3).setUsage(T.DynamicDrawUsage),
);
let hot = new T.LineSegments(
  sparkLine,
  new T.LineBasicMaterial({
    color: new T.Color(4, 1.02, 0.16),
    blending: T.AdditiveBlending,
    transparent: true,
    depthWrite: false,
  }),
);
hot.frustumCulled = false;
S.add(hot);
let rainfall = new T.BufferGeometry(),
  streak = new Float32Array(6 * 1500);
rainfall.setAttribute(
  "position",
  new T.BufferAttribute(streak, 3).setUsage(T.DynamicDrawUsage),
);
let rainLines = new T.LineSegments(
  rainfall,
  new T.LineBasicMaterial({
    color: 0xd6e8ff,
    transparent: true,
    opacity: 0.19,
    depthWrite: false,
  }),
);
rainLines.frustumCulled = false;
S.add(rainLines);
function fxStep(dt, now, menu, v) {
  let rnd = Math.random;
  rainLines.visible = wet;
  if (wet) {
    let k = now * 0.001,
      dir = C.getWorldDirection(new V()),
      wind = menu || tv ? 0 : v * 0.007;
    for (let j = 0; j < 1500; j++) {
      let x = C.position.x + ((j * 17.479 + k * 2.1) % 36) - 18,
        y = C.position.y + 10 - ((j * 7.345 + k * 16) % 12),
        z = C.position.z + ((j * 11.275 + k * 0.7) % 36) - 18;
      let i = j * 6;
      streak[i] = x;
      streak[i + 1] = y;
      streak[i + 2] = z;
      streak[i + 3] = x + 0.017 - dir.x * wind;
      streak[i + 4] = y - 0.125;
      streak[i + 5] = z - dir.z * wind;
    }
    rainfall.attributes.position.needsUpdate = true;
  }
  if (dt > 0 && !menu)
    for (let o of cars) {
      if (!o.root.visible || o.inPit || o.v < 4) continue;
      let yaw = o.root.rotation.y,
        smoke = wet ? 0.84 : o.off ? 0.51 : Math.max(0, (o.slip || 0) - 0.54);
      if (smoke > 0.06 && !(o === me && !tv && (view === 1 || view === 3))) {
        let count = dt * cl(o.v, 15, 55) * 1.9 * smoke;
        for (let j = 0, n = Math.floor(count + rnd()); j < n; j++) {
          let f = rnd() < 0.5 ? -1 : 1,
            p = new V(0.81 * f, 0.16, 1.92)
              .applyAxisAngle(new V(0, 1, 0), yaw)
              .add(o.root.position);
          clouds.push({
            p,
            t: 0,
            life: 0.5 + rnd() * 0.6,
            x: Math.cos(yaw) * f * 1.6 - Math.sin(yaw) * o.v * 0.52,
            z: -Math.sin(yaw) * f * 1.6 - Math.cos(yaw) * o.v * 0.52,
            h: rnd() * 1.75 + 0.6,
            a: smoke * Math.min(1, o.v / 32) * 0.22,
            warm: wet ? 0 : 0.66,
          });
        }
      }
      let crash = (o.impact || 0) > 0.18;
      if (crash || (!wet && o.v > 55 && rnd() < dt * (o.curb ? 15 : 1.3))) {
        let p = new V(crash ? 0.87 * Math.sign(o.x) : 0, 0.14, crash ? 0 : 1.55)
          .applyAxisAngle(new V(0, 1, 0), yaw)
          .add(o.root.position);
        for (let j = 0; j < (crash ? 14 : 7); j++)
          sparks.push({
            p: p.clone(),
            v: new V(
              rnd() * 5 - 2.5,
              rnd() * 3.3 + 0.4,
              -o.v * rnd() * 0.74,
            ).applyAxisAngle(new V(0, 1, 0), yaw),
            life: rnd() * 0.22 + 0.06,
          });
      }
    }
  clouds = clouds.filter((a) => (a.t += dt) < a.life).slice(-mistCount);
  clouds.forEach((a, j) => {
    let f = a.t / a.life;
    a.p.x += dt * a.x * (1 - f);
    a.p.z += dt * a.z * (1 - f);
    a.p.y += dt * a.h;
    a.p.toArray(cloudPos, j * 3);
    cloudStyle[j * 3] = 0.79 + f * 3.61;
    cloudStyle[j * 3 + 1] = (1 - f) * a.a;
    cloudStyle[j * 3 + 2] = a.warm;
  });
  mistGeo.setDrawRange(0, clouds.length);
  mistGeo.attributes.position.needsUpdate =
    mistGeo.attributes.style3.needsUpdate = true;
  vapor.material.uniforms.px.value = R.domElement.height;
  sparks = sparks.filter((a) => (a.life -= dt) > 0).slice(-300);
  sparks.forEach(({ p, v }, j) => {
    p.addScaledVector(v, dt);
    v.y -= dt * 15;
    if (p.y < 0.04) {
      p.y = 0.04;
      v.y = Math.abs(v.y) * 0.55;
    }
    p.toArray(glints, j * 6);
    p.clone()
      .addScaledVector(v, -0.012)
      .toArray(glints, j * 6 + 3);
  });
  sparkLine.setDrawRange(0, sparks.length * 2);
  sparkLine.attributes.position.needsUpdate = true;
}

// Curved tyre marks at braking points and small strips of rubber on the racing line.
{
  let pathVerts = [],
    pathUV = [],
    pathIndices = [],
    fades = [];
  let seed = 423,
    random = () =>
      (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
  for (let pos = 15; pos < L; pos += 5) {
    let k = roadSample(sweep, pos);
    if (Math.abs(k) < 0.0055 || random() > 0.23) continue;
    let start = pos - 7 - random() * 29,
      d = 12 + random() * 26;
    let x = (random() - 0.5) * 5;
    for (let side of [-1, 1]) {
      let base = pathVerts.length / 3,
        w = 0.185 + random() * 0.04;
      for (let j = 0; j <= 20; j++) {
        let f = j / 20,
          t = start + f * d;
        let off =
          x + side * 0.82 + Math.sin(pi * f * 0.63) * Math.sign(k) * 1.81;
        for (let i = 0; i < 2; i++) {
          pathVerts.push(...pt(t, off + (i - 0.5) * 2 * w, 0.012).toArray());
          pathUV.push(i, f);
          fades.push(Math.sin(pi * f) * (0.75 + random() * 0.25));
        }
        let n = base + j * 2;
        if (j) pathIndices.push(n - 2, n - 1, n, n, n - 1, n + 1);
      }
    }
  }
  let g = new T.BufferGeometry();
  g.setIndex(pathIndices);
  g.setAttribute("position", new T.Float32BufferAttribute(pathVerts, 3));
  g.setAttribute("uv", new T.Float32BufferAttribute(pathUV, 2));
  g.setAttribute("fade", new T.Float32BufferAttribute(fades, 1));
  mesh(
    g,
    new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: { damp: rainU },
      vertexShader: `
attribute float fade;varying vec3 st;
void main(){vec4 p=modelViewMatrix*vec4(position,1.);st=vec3(uv,fade*(1.-smoothstep(45.,150.,-p.z)));gl_Position=projectionMatrix*p;}`,
      fragmentShader: `varying vec3 st;uniform float damp;
void main(){float mask=smoothstep(.0,.16,min(st.x,1.-st.x))*(.69+.08*cos(st.x*83.)+.095*sin(st.x*164.));
gl_FragColor=vec4(.005,.004,.007,mask*st.z*(.26-.19*damp));}`,
    }),
  );
}
