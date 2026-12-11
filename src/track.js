let road = texture(1536, 1536, (c) => {
  let img = c.createImageData(1536, 1536),
    b = img.data;
  for (let i = 0; i < b.length; i += 4) {
    let x = (i / 4) % 1536,
      y = i / 6144,
      n =
        69 +
        Math.random() * 42 +
        Math.sin(x * 0.026) * 3 +
        Math.sin(y * 0.021 + x * 0.017) * 2 +
        (Math.random() > 0.98 ? 43 : 0);
    b[i] = n;
    b[i + 1] = n;
    b[i + 2] = n + 1;
    b[i + 3] = 255;
  }
  c.putImageData(img, 0, 0);
  for (let j = 0; j < 240; j++) {
    let x = 768 + (Math.random() - 0.5) * 630 + (j % 2 ? 1 : -1) * 118;
    c.fillStyle = "rgba(9,8,12," + Math.random() * 0.066 + ")";
    c.fillRect(x, 0, Math.random() * 18, 1536);
  }
  for (let j = 0; j < 690; j++) {
    c.fillStyle = "#18151a25";
    c.fillRect(
      Math.random() * 1536,
      Math.random() * 1536,
      Math.random() * 2,
      Math.random() * 250,
    );
  }
  for (let j = 0; j < 1500; j++) {
    c.fillStyle = "#26232a9e";
    c.fillRect(
      Math.random() ** 3 * 240 * (j % 2 ? 1 : -1) + (j % 2 ? 92 : 1444),
      Math.random() * 1536,
      Math.random() * 3,
      Math.random() * 5,
    );
  }
});

function strip(x, w, h, m, reps = 1) {
  let v = [],
    uv = [],
    idx = [];
  for (let i = 0; i <= 1600; i++) {
    for (let j of [0, 1]) {
      v.push(...pt((i * L) / 1600, x + w * j, h).toArray());
      uv.push(j, (i * reps) / 1600);
    }
    let k = i * 2;
    if (
      i &&
      !(x < -7 && (i * L) / 1600 > L - 181 && (i * L) / 1600 < L - 114) &&
      !(x < -7 && (i * L) / 1600 > 120 && (i * L) / 1600 < 185) &&
      !(
        x < -11 &&
        w < 0.15 &&
        ((i * L) / 1600 < 185 || (i * L) / 1600 > L - 180)
      )
    )
      idx.push(k - 2, k - 1, k, k, k - 1, k + 1);
  }
  let g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute(v, 3));
  g.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return mesh(g, m);
}
// The road is a plane. Reproject the scene seen below it into world-space puddles.
const storm = new T.TextureLoader().load("./assets/storm.png");
storm.colorSpace = T.SRGBColorSpace;
storm.wrapS = T.MirroredRepeatWrapping;
sky.material.uniforms.rainy = { value: storm };
const envWet = storm.clone();
envWet.mapping = T.EquirectangularReflectionMapping;
storm.onUpdate = () => {
  envWet.needsUpdate = true;
  storm.onUpdate = null;
};
const mirrorTarget = new T.WebGLRenderTarget(760, 420, {
  type: R.extensions.has("EXT_color_buffer_float")
    ? T.HalfFloatType
    : T.UnsignedByteType,
});
const mirrorCam = new T.PerspectiveCamera();
let rainU = { value: 0 },
  mirrorVP = { value: new T.Matrix4() },
  rainTime = { value: 0 };
const tar = material(0xffffff, {
  map: road,
  roughness: 0.63,
  bumpMap: road,
  bumpScale: 0.013,
});
tar.onBeforeCompile = (g) => {
  Object.assign(g.uniforms, {
    rainU,
    mirrorVP,
    rainTime,
    reflections: { value: mirrorTarget.texture },
  });
  g.vertexShader =
    "varying vec3 wPos;\n" +
    g.vertexShader.replace(
      "#include <begin_vertex>",
      "#include <begin_vertex>\nwPos=position;",
    );
  g.fragmentShader =
    `uniform sampler2D reflections;
uniform float rainU,rainTime;
uniform mat4 mirrorVP;
varying vec3 wPos;
float hash2(vec2 p){vec3 p3=fract(vec3(p.xyx)*.1031);p3+=dot(p3,p3.yzx+33.33);return fract((p3.x+p3.y)*p3.z);}
float terrain(vec2 p){
 vec2 k=floor(p),a=fract(p);a=a*a*(3.-2.*a);
 return mix(mix(hash2(k),hash2(k+vec2(1.,0.)),a.x),mix(hash2(k+vec2(0.,1.)),hash2(k+vec2(1.)),a.x),a.y);
}
` +
    g.fragmentShader.replace(
      "#include <opaque_fragment>",
      `
vec2 m=wPos.xz;
float worn=terrain(m*.51)*.53+terrain(m*.153)*.34+terrain(m*3.5)*.13;
float scuff=cos((vMapUv.x+.012*sin(vMapUv.y*2.1))*46.);
outgoingLight*=.7+.48*worn+.052*scuff;
if(rainU>.01){
 vec4 reflected=mirrorVP*vec4(wPos,1.);
 vec2 ruv=.5+.5*reflected.xy/reflected.w;
 float F=pow(1.-max(.0,normalize(cameraPosition-wPos).y),3.);
 float puddle=smoothstep(.31,.62,worn);
 float distort=.25+.75*(1.-puddle);
 vec2 wave=vec2(terrain(m*vec2(2.,5.)+rainTime*.25),terrain(m*vec2(9.,18.)-rainTime*.42))-.5;
 ruv+=distort*(wave*vec2(.004,.019)+vec2(0.,.048)*(texture2D(map,vMapUv).g-.08));
 vec2 spread=vec2(.001,.013)*distort;
 vec3 r=texture2D(reflections,ruv).rgb*.38;
 r+=.19*(texture2D(reflections,ruv-spread).rgb+texture2D(reflections,ruv+spread).rgb);
 r+=.12*(texture2D(reflections,ruv+spread*2.2).rgb+texture2D(reflections,ruv-spread*2.2).rgb);
 outgoingLight=mix(outgoingLight,mix(outgoingLight*.68,r*(.59+.24*puddle),(.14+.7*F)*(.5+.5*puddle)),rainU);
}
#include <opaque_fragment>`,
    );
};
const highway = strip(-8, 16, 0, tar, Math.round(L / 16));
function reflectionPass() {
  const d = C.getWorldDirection(new V()),
    up = new V(0, 1, 0).applyQuaternion(C.quaternion);
  mirrorCam.position.copy(C.position);
  mirrorCam.position.y *= -1;
  d.y *= -1;
  up.y *= -1;
  mirrorCam.up.copy(up);
  mirrorCam.lookAt(d.add(mirrorCam.position));
  mirrorCam.projectionMatrix.copy(C.projectionMatrix);
  mirrorCam.updateMatrixWorld();
  mirrorVP.value.multiplyMatrices(
    mirrorCam.projectionMatrix,
    mirrorCam.matrixWorldInverse,
  );
  grass.visible = highway.visible = false;
  sky.position.copy(mirrorCam.position);
  R.setRenderTarget(mirrorTarget);
  R.render(S, mirrorCam);
  grass.visible = highway.visible = true;
  sky.position.copy(C.position);
}

let curb = texture(16, 64, (c) => {
  c.fillStyle = "white";
  c.fillRect(0, 0, 16, 64);
  c.fillStyle = "#ea1732";
  c.fillRect(0, 0, 16, 32);
});
let grass = mesh(new T.PlaneGeometry(2800, 2800), material(0x658042));
grass.rotation.x = -pi / 2;
grass.position.y = -0.06;
let foliage = new T.IcosahedronGeometry(1, 1);
let batches = {},
  cube = new T.BoxGeometry(),
  cone = new T.ConeGeometry(1, 1, 7);
function add(color, p, w, h, d, a = 0, g = cube) {
  let k = color + "-" + g.id;
  let b = (batches[k] ??= { g, color, list: [] });
  b.list.push(
    new T.Matrix4()
      .makeRotationY(a)
      .scale(new V(w, h, d))
      .setPosition(p),
  );
}
for (let side of [-1, 1]) {
  strip(side * 7.25 - 0.08, 0.16, 0.015, material("white"));
  strip(
    side * 7.8 - 0.45,
    0.9,
    0.01,
    material("white", { map: curb }),
    Math.round(L / 5),
  );
  strip(side * 9.65 - 1.4, 2.8, 0, material(0x397675));
  for (let s = 0; s < L; s += 4) {
    if (side < 0 && (s < 187 || s > L - 182)) continue;
    let a = angle(s);
    add(
      s % 32 < 16 ? 0x192840 : 0xeeeeef,
      pt(s, side * 11.5, 0.55),
      0.6,
      1.14,
      4.45,
      a,
    );
    add(0x394051, pt(s, side * 11.6, 2), 0.09, 4, 0.09, a);
  }
  for (let y of [1.6, 2.4, 3.2, 4])
    strip(
      side * 11.6 - 0.06,
      0.12,
      y,
      material(0x384453, { side: T.DoubleSide }),
    );
}

for (let j = 0; j < 12; j++) {
  let z = 68 + j * 5,
    x = j % 2 ? 2 : -2;
  for (let d of [-1, 1])
    add(0xffffff, new V(x + d * 1.4, 0.016, z), 0.1, 0.01, 1.6);
  add(0xffffff, new V(x, 0.016, z - 0.8), 2.9, 0.01, 0.095);
}

const oak = texture(512, 512, (c) => {
  function limb(x, y, a, h, depth) {
    let dx = x + h * Math.sin(a),
      dy = y - h * Math.cos(a);
    c.lineWidth = Math.max(1, h * 0.14);
    c.strokeStyle = "#403a30";
    c.beginPath();
    c.moveTo(x, y);
    c.lineTo(dx, dy);
    c.stroke();
    if (depth > 0) {
      for (let k = -1; k <= 1; k++)
        limb(
          dx,
          dy,
          a + k * 0.66 + Math.random() * 0.55 - 0.27,
          h * (0.55 + 0.22 * Math.random()),
          depth - 1,
        );
    } else
      for (let k = 0; k < 110; k++) {
        let t = Math.random() * 6.28,
          r = Math.random() * 34;
        c.fillStyle =
          "hsl(" +
          (78 + Math.random() * 30) +
          " 31% " +
          (28 + Math.random() * 28 - r * Math.sin(t) * 0.44) +
          "%)";
        c.fillRect(
          dx + r * Math.cos(t),
          dy + r * Math.sin(t),
          Math.random() * 10,
          Math.random() * 7,
        );
      }
  }
  limb(256, 512, 0, 146, 5);
});
let forest = [],
  leaves = material(0x909a75, {
    map: oak,
    alphaTest: 0.42,
    side: T.DoubleSide,
  });
for (let side of [-1, 1])
  for (let s = 215; s < L - 202; s += 5) {
    let h = 6 + Math.random() * 12,
      p = pt(s, side * (17 + Math.random() * 18), h * 0.49);
    for (let a of [0, pi / 2])
      forest.push(
        new T.Matrix4()
          .makeRotationY(a + s)
          .scale(new V(h, h, 1))
          .setPosition(p),
      );
  }
let woods = new T.InstancedMesh(new T.PlaneGeometry(), leaves, forest.length);
forest.forEach((m, i) => woods.setMatrixAt(i, m));
woods.castShadow = true;
S.add(woods);
const audience = new T.TextureLoader().load("./assets/crowd.png");
audience.colorSpace = T.SRGBColorSpace;
audience.wrapS = T.RepeatWrapping;
audience.repeat.x = 6;
audience.anisotropy = 8;
let seats = mesh(
  new T.PlaneGeometry(234, 13),
  material(0xc1bed0, { map: audience, side: T.DoubleSide }),
);
seats.position.set(18.55, 5.25, 22);
seats.rotation.order = "YXZ";
seats.rotation.y = -pi / 2;
seats.rotation.x = -0.995;
let steel = 0x475562,
  white = 0xe2e4e2;
for (let i = 0; i < 13; i++) {
  let z = 130 - i * 18;
  for (let k = 0; k < 6; k++) {
    let d = z - 9 + 3 * k;
    add(steel, new V(18, 10.7, d), 14, 0.23, 0.081);
  }
  add(steel, new V(24.4, 5.55, z), 0.45, 11, 0.45);
  add(0x8c98a3, new V(18, 11, z), 14.6, 0.16, 18);
  for (let y of [10.35, 10.98]) add(steel, new V(10.89, y, z), 0.14, 0.13, 18);
  for (let j = 0; j < 9; j++)
    add(white, new V(10.9, 10.66, z + j * 2 - 8), 0.06, 0.69, 0.074);
  add(steel, new V(18.2, 10.3, z), 14.9, 0.13, 0.23);
  add(0x20252b, new V(13.15, 0.86, z), 0.55, 1.73, 18);
}
let fencing = texture(128, 128, (c) => {
  c.strokeStyle = "#1f2632";
  c.lineWidth = 2.7;
  c.beginPath();
  for (let j = -128; j < 256; j += 32) {
    c.moveTo(j, 0);
    c.lineTo(j + 128, 128);
    c.moveTo(j, 0);
    c.lineTo(j - 128, 128);
  }
  c.stroke();
});
fencing.repeat.set(310, 4);
for (let side of [1]) {
  let fence = mesh(
    new T.PlaneGeometry(234, 2.94),
    material("white", {
      map: fencing,
      transparent: true,
      depthWrite: false,
      side: T.DoubleSide,
      opacity: 0.63,
    }),
  );
  fence.position.set(side * 11.545, 2.57, 22);
  fence.rotation.y = (-side * pi) / 2;
  for (let j = 0; j < 4; j++) {
    let flagTex = makePanel(
      [
        "V E L O C E     / / /     MOTORSPORT",
        "     S E R R A     A Z U L      ",
        " / / /    A P E X   R A C I N G    ",
        " O R B I T     •     T I M I N G ",
      ][j],
      ["#a90914", "#172135", "#171b22", "#073439"][j],
      j === 2 ? "#caff29" : "#ffffff",
      73,
      1536,
    );
    flagTex.repeat.x = 4;
    let flag = mesh(
      new T.PlaneGeometry(58.4, 0.92),
      material("white", { map: flagTex }),
    );
    flag.rotation.y = (-side * pi) / 2;
    flag.position.set(11.07 * side, 0.59, 109.7 - j * 58.5);
  }
}
let board = makePanel(
  "S E R R A    A Z U L     / / /     G R A N D    P R I X",
  "#101824",
  "#fff",
  89,
  1408,
);
let bridge = mesh(
  new T.PlaneGeometry(21.97, 2.17),
  material("white", { map: board }),
);
bridge.position.copy(pt(0, 0, 7.19));
bridge.position.z += 0.27;
for (let y of [5.68, 8.37]) add(steel, pt(0, 0, y), 22, 0.19, 0.81);
for (let j = -15; j <= 15; j++)
  add(steel, pt(0, j * 0.71, 8.82), 0.048, 0.88, 0.048);
add(steel, pt(0, 0, 9.23), 22, 0.06, 0.06);
let lamps = [];
for (let j = -2; j <= 2; j++) {
  add(0x101113, pt(0, j * 0.81, 4.98), 0.76, 1.42, 0.65);
  let m = new T.MeshBasicMaterial({ color: 0x341016 });
  for (let y of [4.68, 5.28]) {
    let lens = mesh(new T.CircleGeometry(0.252, 28), m);
    lens.position.copy(pt(0, j * 0.81, y));
    lens.position.z += 0.34;
  }
  lamps.push(m);
}
for (let start of [228, 478, 700, 910, 1160, 1375, 1600, 1900]) {
  for (let dist of [100, 50]) {
    let marker = mesh(
      new T.BoxGeometry(1.55, 0.88, 0.1),
      material("white", {
        map: makePanel("" + dist, "white", "#10141e", 100, 220),
      }),
    );
    marker.position.copy(pt(start - dist, 9.38, 1.53));
    marker.rotation.y = angle(start - dist);
  }
}

let logo = texture(1024, 128, (c) => {
  c.fillStyle = "#101722";
  c.fillRect(0, 0, 1024, 128);
  c.fillStyle = "#c2ff37";
  c.font = "italic 900 99px Arial";
  c.textAlign = "center";
  c.fillText("///   A P E X   ///", 512, 101);
});
for (let s of [0, 600, 1250, 1750]) {
  for (let x of [-10, 10]) add(0x232731, pt(s, x, 3), 0.55, 6, 0.6, angle(s));
  let o = mesh(
    new T.BoxGeometry(22, 2.75, 0.5),
    material("white", { map: logo }),
  );
  o.position.copy(pt(s, 0, 7));
  o.rotation.y = angle(s);
}
for (let i = 0; i < 32; i++)
  for (let j = 0; j < 2; j++)
    add(
      (i + j) % 2 ? 0xffffff : 0x111111,
      pt(j * 0.5, i * 0.5 - 7.75, 0.02),
      0.5,
      0.02,
      0.5,
    );
