let shadow = texture(128, 128, (c) => {
  let g = c.createRadialGradient(64, 64, 10, 64, 64, 64);
  g.addColorStop(0, "black");
  g.addColorStop(0.65, "#000b");
  g.addColorStop(1, "#0000");
  c.fillStyle = g;
  c.fillRect(0, 0, 128, 128);
});
const carbonTex = texture(256, 256, (c) => {
  for (let a = 0; a < 16; a++)
    for (let b = 0; b < 16; b++) {
      let x = a * 16,
        y = b * 16;
      c.save();
      c.translate(x + 8, y + 8);
      if ((a + b) % 4 < 2) c.rotate(pi / 2);
      for (let j = -8; j < 8; j++) {
        c.fillStyle = ["#181a1f", "#282a2e", "#34363b", "#222327"][
          Math.abs(j) % 4
        ];
        c.fillRect(j, -8, 1, 16);
      }
      c.restore();
    }
});
carbonTex.repeat.set(8, 8);
const cf = material(0xffffff, {
    map: carbonTex,
    metalness: 0.47,
    roughness: 0.31,
    side: T.DoubleSide,
  }),
  metal = material(0x636471, { roughness: 0.29, metalness: 0.85 }),
  rubber = material(0x141315, { roughness: 0.85 }),
  blackMat = material(0x06070a),
  ice = material(0xefefef, { roughness: 0.28 });
const rubberTex = texture(512, 512, (c) => {
  c.fillStyle = "#212124";
  c.fillRect(0, 0, 512, 512);
  for (let j = 0; j < 5800; j++) {
    c.fillStyle = Math.random() < 0.5 ? "#01010420" : "#eeeeff0c";
    c.fillRect(
      Math.random() * 512,
      Math.random() * 512,
      Math.random() * 90 + 3,
      Math.random() * 2,
    );
  }
  for (let j = 0; j < 35; j++) {
    c.fillStyle = "#00000029";
    c.fillRect(0, Math.random() * 512, 512, Math.random() * 2);
  }
});
let tread = material("white", {
  map: rubberTex,
  roughness: 0.7,
  bumpMap: rubberTex,
  bumpScale: 0.018,
});
let tireSide = texture(512, 512, (c) => {
  c.fillStyle = "#18191c";
  c.fillRect(0, 0, 512, 512);
  c.translate(256, 256);
  for (let [r, w, color] of [
    [232, 3, "#35373b"],
    [220, 5, "#ffc430"],
    [182, 3, "#ffc430"],
    [170, 3, "#333438"],
  ]) {
    c.lineWidth = w;
    c.strokeStyle = color;
    c.beginPath();
    c.arc(0, 0, r, 0, 2 * pi);
    c.stroke();
  }
  for (let j = 0; j < 2; j++) {
    let txt = j ? "S L I C K   /   M" : "V E L O C E";
    c.save();
    c.fillStyle = "#ffcd28";
    c.font = "italic 900 30px Arial";
    c.textAlign = "center";
    for (let a = 0; a < txt.length; a++) {
      c.save();
      c.rotate((a - txt.length / 2) * 0.083);
      c.fillText(txt[a], 0, -190);
      c.restore();
    }
    c.restore();
    c.rotate(pi);
  }
});
let sidewall = material("white", { map: tireSide, roughness: 0.64 });
const rearRT = new T.WebGLRenderTarget(640, 160),
  rearCam = new T.PerspectiveCamera(36, 4, 0.1, 1500);
let rims = [];
function paint(c) {
  return new T.MeshPhysicalMaterial({
    color: c,
    metalness: 0.35,
    roughness: 0.22,
    clearcoat: 1,
    clearcoatRoughness: 0.13,
    side: T.DoubleSide,
  });
}
const signal = new T.MeshBasicMaterial({ color: new T.Color(2, 0.018, 0.004) });
function makePanel(text, bg, fg, font = 78, w = 768, h = 128) {
  return texture(w, h, (c) => {
    c.fillStyle = bg;
    c.fillRect(0, 0, w, h);
    c.font = "italic 1000 " + font + "px Arial";
    c.fillStyle = fg;
    c.textAlign = "center";
    c.textBaseline = "middle";
    c.fillText(text, w / 2, h * 0.54, w * 0.94);
  });
}
const teams = [
  "V E L O C E",
  "STRATOS",
  "A U R O R A",
  "O R B I T",
  "P U L S E",
  "N O V A",
  "V E C T O R",
  "R A D I A N",
];
let tires = [];
for (let rear of [0, 1]) {
  let w = rear ? 0.207 : 0.163;
  let section = [
    [-w, 0.23],
    [-w, 0.34],
    [-w + 0.004, 0.351],
    [-w + 0.013, 0.36],
    [-w + 0.028, 0.366],
    [0, 0.368],
    [w - 0.028, 0.366],
    [w - 0.013, 0.36],
    [w - 0.004, 0.351],
    [w, 0.34],
    [w, 0.23],
  ];
  let g = new T.LatheGeometry(
    section.map(([a, b]) => new T.Vector2(b, a)),
    56,
  );
  g.rotateZ(pi / 2);
  tires.push(g);
}
function car(color, i) {
  let root = new T.Group();
  S.add(root);
  let body = paint(color),
    gold = paint(i ? 0xeceef5 : 0xffb327),
    groups = new Map(),
    wheels = [];
  function addPart(g, m, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) {
    if (g.index) g = g.toNonIndexed();
    g.rotateX(rx);
    g.rotateY(ry);
    g.rotateZ(rz);
    g.translate(x, y, z);
    if (!groups.has(m)) groups.set(m, []);
    groups.get(m).push(g);
  }
  function box(m, x, y, z, w, h, d, rx = 0, ry = 0, rz = 0) {
    addPart(new T.BoxGeometry(w, h, d), m, x, y, z, rx, ry, rz);
  }
  function ball(m, x, y, z, w, h, d) {
    addPart(new T.SphereGeometry(1, 28, 16).scale(w, h, d), m, x, y, z);
  }
  function line(m, r, ...points) {
    addPart(
      new T.TubeGeometry(
        new T.CatmullRomCurve3(points.map((p) => new V(...p))),
        points.length * 4,
        r,
        8,
        false,
      ),
      m,
    );
  }
  function hull(m, rows, n = 0.65) {
    let v = [],
      uv = [],
      idx = [],
      N = 40,
      F = (x) => Math.sign(x) * Math.abs(x) ** n;
    rows.forEach(([z, y, w, h, x = 0], j) => {
      for (let k = 0; k <= N; k++) {
        let t = (k * pi * 2) / N;
        v.push(x + F(Math.sin(t)) * w, y + F(Math.cos(t)) * h, z);
        uv.push(k / N, j / (rows.length - 1));
        let a = j * (N + 1) + k;
        if (j && k) idx.push(a - N - 2, a - N - 1, a, a - N - 2, a, a - 1);
      }
    });
    let g = new T.BufferGeometry();
    g.setAttribute("position", new T.Float32BufferAttribute(v, 3));
    g.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
    g.setIndex(idx);
    g.computeVertexNormals();
    addPart(g, m);
  }
  hull(body, [
    [-2.55, 0.225, 0.005, 0.01],
    [-2.5, 0.235, 0.095, 0.053],
    [-2.32, 0.265, 0.113, 0.071],
    [-2, 0.33, 0.13, 0.11],
    [-1.44, 0.433, 0.167, 0.17],
    [-1.12, 0.458, 0.215, 0.2],
    [-0.77, 0.46, 0.298, 0.24],
    [-0.55, 0.456, 0.34, 0.238],
    [0.18, 0.46, 0.37, 0.273],
    [0.5, 0.45, 0.38, 0.265],
    [1.55, 0.355, 0.19, 0.18],
    [2, 0.354, 0.12, 0.12],
  ]);
  hull(
    body,
    [
      [0.18, 0.64, 0.23, 0.124],
      [0.33, 0.84, 0.185, 0.355],
      [0.48, 0.84, 0.2, 0.39],
      [0.72, 0.79, 0.19, 0.367],
      [1.25, 0.65, 0.126, 0.31],
      [1.76, 0.51, 0.078, 0.226],
      [1.97, 0.435, 0.06, 0.128],
    ],
    0.91,
  );
  ball(blackMat, 0, 1.071, 0.337, 0.138, 0.106, 0.067);
  box(cf, 0, 0.119, 0.31, 1.62, 0.056, 3.31);
  ball(rubber, 0, 0.69, -0.148, 0.31, 0.069, 0.535);
  let helmetTex = texture(512, 256, (c) => {
    c.fillStyle = i ? "#d3f035" : "#f3f6fa";
    c.fillRect(0, 0, 512, 256);
    for (let j of [0, 1, 2, 3, 4, 5, 6, 7]) {
      c.beginPath();
      c.moveTo(j * 64, 0);
      c.lineTo(j * 64 + 55, 82);
      c.lineTo(j * 64 + 45, 126);
      c.lineTo(j * 64 + 3, 49);
      c.closePath();
      c.fillStyle = j % 2 ? "#ec2026" : "#09142a";
      c.fill();
    }
    for (let [y, h, b] of [
      [75, 4, "#ffcc17"],
      [82, 12, "#e11923"],
      [99, 21, "#0d1737"],
      [143, 40, "#090b17"],
    ]) {
      c.fillStyle = b;
      c.fillRect(0, y, 512, h);
    }
  });
  ball(
    new T.MeshPhysicalMaterial({
      map: helmetTex,
      clearcoat: 1,
      roughness: 0.23,
    }),
    0,
    0.854,
    -0.105,
    0.171,
    0.193,
    0.19,
  );
  ball(blackMat, 0, 0.874, -0.177, 0.173, 0.079, 0.175);
  line(
    cf,
    0.032,
    [-0.32, 0.765, 0.18],
    [-0.365, 0.974, 0.01],
    [-0.326, 1.013, -0.47],
    [-0.2, 1.009, -0.701],
    [0, 1.003, -0.76],
    [0.2, 1.009, -0.701],
    [0.326, 1.013, -0.47],
    [0.365, 0.974, 0.01],
    [0.32, 0.765, 0.18],
  );
  line(cf, 0.024, [0, 0.635, -0.89], [0, 0.93, -0.795], [0, 1, -0.76]);
  if (!i) {
    let label = material("white", {
      map: makePanel("V E L O C E", "#0c0d10", "#f3f5ff", 86),
    });
    box(label, 0, 1.007, -0.722, 0.153, 0.027, 0.004, 0.28);
    for (let f of [-1, 1]) {
      line(
        gold,
        0.0035,
        [0.09 * f, 1.027, -0.712],
        [0.2 * f, 1.032, -0.684],
        [0.31 * f, 1.04, -0.456],
        [0.344 * f, 1.01, -0.076],
      );
      for (let j = 0; j < 4; j++)
        line(
          ice,
          0.004,
          [f * (0.29 + j * 0.008), 1.043, -0.49 + j * 0.028],
          [f * (0.272 + j * 0.008), 1.024, -0.46 + j * 0.028],
        );
    }
  }
  for (let f of [-1, 1]) {
    let x = 0.54 * f;
    hull(body, [
      [-0.574, 0.49, 0.25, 0.084, x],
      [-0.48, 0.477, 0.298, 0.144, x],
      [-0.18, 0.437, 0.333, 0.209, x],
      [0.23, 0.405, 0.324, 0.194, x],
      [0.55, 0.374, 0.272, 0.167, x * 0.94],
      [0.9, 0.325, 0.235, 0.116, x * 0.83],
      [1.34, 0.271, 0.147, 0.091, x * 0.61],
      [1.69, 0.232, 0.044, 0.055, x * 0.57],
    ]);
    ball(blackMat, x, 0.491, -0.572, 0.22, 0.062, 0.026);
    let sponsor = material("white", {
      map: makePanel(teams[i], "#10131a", "#ffffff", 85),
    });
    addPart(
      new T.PlaneGeometry(0.74, 0.13),
      sponsor,
      f * 0.881,
      0.437,
      -0.055,
      0,
      (f * pi) / 2,
    );
    line(
      gold,
      0.009,
      [f * 0.808, 0.551, -0.421],
      [f * 0.873, 0.537, -0.176],
      [f * 0.862, 0.501, 0.218],
      [f * 0.786, 0.445, 0.534],
      [f * 0.626, 0.36, 0.89],
    );
    line(
      cf,
      0.021,
      [f * 0.802, 0.155, -0.985],
      [f * 0.88, 0.158, -0.562],
      [f * 0.887, 0.162, 0.645],
      [f * 0.778, 0.184, 1.18],
    );
    box(cf, f * 0.823, 0.128, 0.057, 0.157, 0.043, 2.15);
    for (let j = 0; j < 9; j++)
      box(
        cf,
        f * 0.52,
        0.644 - j * 0.009,
        0.025 + j * 0.052,
        0.194,
        0.012,
        0.023,
        0.19,
        0.25 * f,
      );
    line(
      cf,
      0.014,
      [f * 0.262, 0.644, -0.59],
      [f * 0.5, 0.736, -0.682],
      [f * 0.737, 0.818, -0.705],
    );
    line(
      body,
      0.016,
      [f * 0.71, 0.55, -0.5],
      [f * 0.735, 0.695, -0.615],
      [f * 0.735, 0.814, -0.702],
    );
    box(body, f * 0.744, 0.849, -0.701, 0.293, 0.128, 0.117, -0.26, -f * 0.33);
    if (!i)
      box(cf, 0.731 * f, 0.866, -0.641, 0.252, 0.094, 0.014, -0.26, -f * 0.33);
    if (!i) {
      let g = new T.PlaneGeometry(0.226, 0.071),
        uv = g.attributes.uv;
      for (let a = 0; a < 4; a++)
        uv.setX(a, (f < 0 ? 1 : 0.5) - uv.getX(a) * 0.5);
      addPart(
        g,
        new T.MeshBasicMaterial({ map: rearRT.texture }),
        f * 0.727,
        0.87,
        -0.63,
        -0.26,
        -f * 0.33,
      );
    }
    line(
      ice,
      0.005,
      [f * 0.791, 0.527, -0.461],
      [f * 0.859, 0.584, -0.198],
      [f * 0.844, 0.566, 0.153],
      [f * 0.659, 0.43, 0.78],
    );
    for (let j = 0; j < 3; j++)
      box(
        cf,
        0.938 * f,
        0.164 + j * 0.041,
        -2.31 + j * 0.115,
        0.072,
        0.018,
        0.136,
        -0.15,
      );
    for (let j = 0; j < 4; j++)
      box(
        cf,
        f * 0.497,
        0.121 + j * 0.051,
        -2.445 + j * 0.108,
        0.984,
        0.023,
        0.143,
        -0.17 - j * 0.075,
        f * 0.08,
      );
    box(body, 0.983 * f, 0.199, -2.277, 0.029, 0.252, 0.514, -0.13);
    let plateText = material("white", {
      map: makePanel(String(11 + i * 7), "#101218", "#ffffff", 112, 150),
    });
    addPart(
      new T.PlaneGeometry(0.293, 0.231),
      plateText,
      0.565 * f,
      1.001,
      2.042,
      0,
      (f * pi) / 2,
    );
    box(body, 0.547 * f, 0.958, 2.057, 0.031, 0.46, 0.57, -0.09);
    line(
      cf,
      0.031,
      [f * 0.145, 0.393, 1.91],
      [f * 0.145, 0.81, 1.934],
      [f * 0.145, 0.927, 2.077],
    );
    for (let z of [-1.52, 1.62]) {
      for (let y of [0.26, 0.51])
        for (let b of [-1, 1])
          line(
            cf,
            0.019,
            [0.043 * f, y + 0.027, z + b * 0.332],
            [0.809 * f, y - 0.03, z],
          );
      line(
        metal,
        0.012,
        [0.11 * f, 0.388, z + 0.15],
        [0.82 * f, 0.405, z + 0.116],
      );
      let wheel = new T.Group();
      root.add(wheel);
      wheel.position.set(f * 0.831, 0.37, z);
      wheels.push(wheel);
      let rear = +(z > 0),
        w = rear ? 0.207 : 0.163;
      mesh(tires[rear], tread, wheel);
      for (let side of [-1, 1]) {
        let face = mesh(new T.RingGeometry(0.227, 0.343, 56), sidewall, wheel);
        face.position.x = side * (w + 0.001);
        face.rotation.y = (side * pi) / 2;
        let plate = mesh(new T.CircleGeometry(0.233, 48), cf, wheel);
        plate.rotation.y = (side * pi) / 2;
        plate.position.x = side * w;
      }
      let ring = mesh(new T.TorusGeometry(0.199, 0.005, 6, 44), metal, wheel);
      ring.rotation.y = pi / 2;
      ring.position.x = f * (w + 0.006);
      let nut = mesh(
        new T.CylinderGeometry(0.058, 0.061, 2 * w + 0.043, 12),
        metal,
        wheel,
      );
      nut.rotation.z = pi / 2;
    }
  }
  for (let j = -5; j <= 5; j++)
    box(cf, j * 0.124, 0.184, 2.04, 0.012, 0.208, 0.404, -0.12);
  box(cf, 0, 0.3, 2, 1.32, 0.085, 0.46, -0.09);
  box(cf, 0, 0.422, 2.05, 0.218, 0.28, 0.25);
  box(signal, 0, 0.407, 2.185, 0.069, 0.132, 0.024);
  for (let j = 0; j < 6; j++)
    box(blackMat, 0, 0.36 + j * 0.02, 2.201, 0.07, 0.006, 0.007);
  addPart(
    new T.CylinderGeometry(0.084, 0.09, 0.4, 32),
    metal,
    0,
    0.635,
    2.021,
    pi / 2,
  );
  addPart(
    new T.CylinderGeometry(0.074, 0.074, 0.01, 32),
    blackMat,
    0,
    0.635,
    2.224,
    pi / 2,
  );
  box(cf, 0, 0.818, 2.068, 1.118, 0.052, 0.32, -0.22);
  box(body, 0, 1.145, 2.121, 1.118, 0.048, 0.28, -0.32);
  box(cf, 0, 0.981, 2.135, 1.084, 0.295, 0.109, -0.32);
  let panel = material("white", {
    map: makePanel(teams[i], "#0c0e15", "#ffffff", 86),
  });
  addPart(new T.PlaneGeometry(1.06, 0.175), panel, 0, 0.999, 2.19, -0.32);
  for (let [m, geos] of groups) mesh(mergeGeometries(geos), m, root);
  let sh = mesh(
    new T.PlaneGeometry(3.45, 7),
    new T.MeshBasicMaterial({
      map: shadow,
      transparent: true,
      depthWrite: false,
    }),
    root,
  );
  sh.rotation.x = -pi / 2;
  sh.position.set(0, 0.045, 0.1);
  return { root, wheels, s: -34 + 4 * i, x: i % 2 ? 2 : -2, v: 0, i };
}

let cars = [
    0xd00511, 0xff9200, 0x1865ff, 0x13cec1, 0xffffff, 0x8529ed, 0xbaff13,
    0xff4078,
  ].map(car),
  me = cars[0];
