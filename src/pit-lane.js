// The pit complex is a set of world-space instanced batches. The driver's box is at
// station 34. At any other garage, local z points back toward the pit entrance.
const updatePitWorld = (() => {
  const UP = new V(0, 1, 0),
    X = new V(1, 0, 0),
    Z = new V(0, 0, 1);
  const pale = 0xe8e8e2,
    aluminum = 0x9ba4ac,
    bone = 0xc6c5bd,
    white = 0xffffff,
    slate = 0x344150,
    glass = 0x172d3d,
    deep = 0x10151c,
    rubber = 0x17191e,
    graphite = 0x242932,
    steel = 0x596574,
    yellow = 0xffb122,
    red = 0xe4131c,
    asphalt = 0x434a52;
  const colors = [
    0xd00511, 0xff9200, 0x1865ff, 0x13cec1, 0xffffff, 0x8529ed, 0xbaff13,
    0xff4078,
  ];
  const teamOrder = [1, 2, 3, 4, 0, 5, 6, 7],
    nOf = (i) => 11 + 7 * i,
    hex = (n) => "#" + n.toString(16).padStart(6, "0");
  let seed = 129388;
  const rnd = () =>
    (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
  const finishers = [],
    world = new T.Group(),
    detail = new T.Group();
  S.add(world);
  world.add(detail);
  function batch(geo, mat, casts = false, close = false) {
    let src = [];
    const add = (color, p, w, h, d, q = 0) => {
      let rot =
        typeof q === "number" ? new T.Quaternion().setFromAxisAngle(UP, q) : q;
      src.push([new T.Matrix4().compose(p, rot, new V(w, h, d)), color]);
    };
    finishers.push(() => {
      if (!src.length) return;
      let m = new T.InstancedMesh(geo, mat, src.length);
      src.forEach(([mx, c], j) => {
        m.setMatrixAt(j, mx);
        m.setColorAt(j, new T.Color(c));
      });
      m.castShadow = casts;
      m.receiveShadow = true;
      m.computeBoundingSphere();
      (close ? detail : world).add(m);
      src = null;
    });
    return add;
  }
  const shell = material(white, { roughness: 0.48, metalness: 0.18 }),
    coat = material(white, { roughness: 0.3, metalness: 0.29 }),
    matte = material(white, { roughness: 0.76 });
  const block = batch(cube, shell, true),
    extra = batch(cube, shell, false, true),
    glazed = batch(cube, coat);
  const gloss = batch(
      cube,
      material(white, { roughness: 0.166, metalness: 0.65 }),
    ),
    tubeGeo = new T.CylinderGeometry(0.5, 0.5, 1, 10);
  const lightbar = batch(
    cube,
    new T.MeshBasicMaterial({ color: new T.Color(1.6, 1.76, 1.88) }),
  );
  const ball = batch(new T.SphereGeometry(0.5, 9, 7), matte, false, true);
  const cyl = batch(tubeGeo, matte, false, true),
    rubberWheel = batch(
      new T.CylinderGeometry(0.5, 0.5, 1, 28),
      matte,
      true,
      true,
    );
  const shadowStamp = batch(
    new T.PlaneGeometry().rotateX(-pi / 2),
    new T.MeshBasicMaterial({
      color: 0x050912,
      map: shadow,
      opacity: 0.62,
      transparent: true,
      depthWrite: false,
    }),
    false,
    true,
  );
  const angleY = (t) => new T.Quaternion().setFromAxisAngle(UP, t);
  function beam(c, a, b, w, d = w, fn = extra) {
    let delta = b.clone().sub(a);
    fn(
      c,
      a.clone().lerp(b, 0.5),
      w,
      delta.length(),
      d,
      new T.Quaternion().setFromUnitVectors(UP, delta.normalize()),
    );
  }
  function pipe(c, a, b, r) {
    beam(c, a, b, r, r, cyl);
  }
  function cable(c, r, ...p) {
    let curve = new T.CatmullRomCurve3(p),
      a = p[0];
    let n = 2 * p.length;
    for (let j = 1; j <= n; j++) {
      let b = curve.getPoint(j / n);
      pipe(c, a, b, r);
      a = b;
    }
  }
  function basis(s, x = 0) {
    let a = angle(s),
      p = pt(s, x);
    let P = (dx, y, z) => new V(dx, y, z).applyAxisAngle(UP, a).add(p);
    P.a = a;
    return P;
  }
  // Printed garage fascias, visual cues, wheel logos, small LCDs. Fixed UV slots
  // allow signs of every colour and size to render in two draw calls.
  const atlas = texture(2048, 2048, (c) => {
    let fill = (x, y, w, h, k) => {
      c.fillStyle = k;
      c.fillRect(x, y, w, h);
    };
    let txt = (
      str,
      x,
      y,
      size,
      color = "#fff",
      align = "left",
      style = "italic 900",
      font = "Arial",
    ) => {
      c.textAlign = align;
      c.font = style + " " + size + "px " + font;
      c.fillStyle = color;
      c.textBaseline = "middle";
      c.fillText(str, x, y);
    };
    fill(0, 0, 2048, 2048, "#0b111b");
    for (let i = 0; i < 8; i++) {
      let y = i * 128,
        col = hex(colors[i]),
        c2 = [1, 3, 4, 6].includes(i) ? "#0e1725" : "#fff";
      fill(0, y, 1280, 128, col);
      fill(2, y + 3, 1275, 117, "#121a25");
      c.beginPath();
      c.moveTo(0, y);
      c.lineTo(280, y);
      c.lineTo(230, y + 128);
      c.lineTo(0, y + 128);
      c.fillStyle = col;
      c.fill();
      for (let k = 0; k < 4; k++) {
        c.fillStyle = col;
        c.beginPath();
        let px = 1032 + k * 48;
        c.moveTo(px, y);
        c.lineTo(px + 23, y);
        c.lineTo(px - 31, y + 121);
        c.lineTo(px - 59, y + 121);
        c.fill();
      }
      txt(nOf(i), 126, y + 70, 113, c2, "center");
      txt(teams[i], 631, y + 58, 76, "#fff", "center");
      txt(
        "G R A N D   P R I X    /    R A C I N G",
        627,
        y + 103,
        16,
        "#afbdc9",
        "center",
        "700",
      );
      fill(1280, y, 128, 128, col);
      txt(nOf(i), 1342, y + 68, 87, c2, "center");
      fill(1408, y, 640, 128, "#101520");
      fill(1410, y, 637, 9, col);
      txt(teams[i], 1727, y + 68, 72, "#fff", "center");
    }
    // Four variations of the team data consoles, in rows of 512x288.
    for (let i = 0; i < 4; i++) {
      let x = 512 * i,
        y = 1024;
      fill(x, y, 512, 288, "#051021");
      fill(x, y, 512, 41, "#114362");
      txt(
        ["TEMPOS", "TELEMETRIA", "PNEUS", "TEMPERATURA"][i],
        x + 14,
        y + 21,
        22,
        "#e5f7ff",
        "left",
        "bold",
      );
      txt("SERRA AZUL", x + 496, y + 21, 16, "#bde4fc", "right", "bold");
      for (let j = 0; j < 8; j++) {
        fill(x + 10, y + 50 + j * 29, 490, 1, "#2a495a");
        if (!i) {
          txt(
            String(j + 1),
            x + 16,
            y + 66 + 29 * j,
            17,
            "#deeaff",
            "left",
            "bold",
            "monospace",
          );
          fill(x + 37, y + 56 + j * 29, 5, 17, hex(colors[j]));
          txt(
            teams[j].replaceAll(" ", "").slice(0, 3),
            x + 53,
            y + 66 + 29 * j,
            18,
            "#ffeeed",
            "left",
            "bold",
            "monospace",
          );
          txt(
            "0:" + String(41 + j * 0.221 + rnd() * 0.15).slice(0, 6),
            x + 136,
            y + 66 + 29 * j,
            18,
            "#9bfbda",
            "left",
            "bold",
            "monospace",
          );
          txt(
            "+" + (j * 0.271).toFixed(3),
            x + 248,
            y + 66 + 29 * j,
            18,
            "#ead8ac",
            "left",
            "bold",
            "monospace",
          );
          for (let q = 0; q < 3; q++)
            fill(
              x + 362 + q * 47,
              y + 60 + 29 * j,
              38,
              10,
              rnd() < 0.5 ? "#bc5de9" : "#75e590",
            );
        }
      }
      if (i === 1 || i === 3) {
        for (let j = 0; j < 9; j++)
          fill(x + 12 + 59 * j, y + 50, 1, 208, "#234352");
        for (let j = 0; j < 3; j++) {
          c.strokeStyle = ["#fa4941", "#2ad7ff", "#c8ec73"][j];
          c.lineWidth = 3;
          c.beginPath();
          for (let q = 0; q < 480; q++)
            c.lineTo(
              x + 13 + q,
              y +
                145 +
                48 * Math.sin(q * 0.036) +
                39 * Math.sin(q * 0.076 - 0.16 * j) +
                10 * j +
                rnd() * 6,
            );
          c.stroke();
        }
      }
      if (i === 2)
        for (let q = 0; q < 4; q++) {
          let xp = x + 65 + (q % 2) * 245,
            yp = y + 66 + (q >> 1) * 99;
          fill(xp, yp, 58, 88, "#188e81");
          for (let k = 0; k < 3; k++)
            fill(
              xp + 3 + 18 * k,
              yp + 4,
              15,
              80,
              rnd() < 0.6 ? "#e7bc43" : "#73bc7a",
            );
          txt(82 + q * 3 + "°", xp + 69, yp + 35, 34, "#def9ff");
          txt((20.8 + q * 0.3).toFixed(1), xp + 69, yp + 70, 23, "#9beec2");
        }
    }
    // Speed board and direction signs.
    fill(0, 1312, 256, 256, "#f7f6f0");
    c.strokeStyle = "#d80e13";
    c.lineWidth = 21;
    c.beginPath();
    c.arc(128, 1440, 110, 0, 2 * pi);
    c.stroke();
    txt("80", 128, 1453, 122, "#10131a", "center", "900");
    fill(256, 1312, 768, 256, "#111927");
    fill(256, 1539, 768, 19, "#f2cc33");
    txt("BOXES", 649, 1445, 153, "#f6f8fa", "center");
    fill(1024, 1312, 1024, 256, "#0c2a49");
    txt("SERRA AZUL", 1536, 1436, 135, "#f5f7fc", "center");
    fill(0, 1568, 1024, 224, "#101521");
    txt("VELOCIDADE", 511, 1652, 105, "#fff", "center");
    txt("M Á X I M A     8 0   k m / h", 512, 1742, 49, "#c5fa55", "center");
    fill(1024, 1568, 1024, 224, "#171b21");
    for (let k = -1; k < 8; k++) {
      c.fillStyle = "#ffc600";
      c.beginPath();
      let x = 1024 + k * 144;
      c.moveTo(x, 1568);
      c.lineTo(x + 72, 1568);
      c.lineTo(x + 162, 1792);
      c.lineTo(x + 90, 1792);
      c.fill();
    }
    fill(0, 1792, 2048, 256, "#10151c");
    txt(
      "///   A P E X       •       S E R R A   A Z U L",
      1024,
      1925,
      99,
      "#eaeef2",
      "center",
    );
  });
  let labels = [[], []];
  function sign(uv, p, w, h, a = 0, glow = false) {
    let [x, y, u, v] = uv,
      q = typeof a === "number" ? angleY(a) : a;
    labels[+glow].push([
      p,
      q,
      w,
      h,
      [
        (x + 2) / 2048,
        1 - (y + v - 2) / 2048,
        (x + u - 2) / 2048,
        1 - (y + 2) / 2048,
      ],
    ]);
  }
  function signs() {
    for (let [i, items] of labels.entries()) {
      let pos = [],
        uv = [],
        ind = [];
      for (let [p, q, w, h, [l, b, r, t]] of items) {
        let v = pos.length / 3;
        for (let [dx, dy] of [
          [-1, -1],
          [1, -1],
          [1, 1],
          [-1, 1],
        ])
          pos.push(
            ...new V((dx * w) / 2, (dy * h) / 2, 0)
              .applyQuaternion(q)
              .add(p)
              .toArray(),
          );
        uv.push(l, b, r, b, r, t, l, t);
        ind.push(v, v + 1, v + 2, v, v + 2, v + 3);
      }
      let g = new T.BufferGeometry();
      g.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
      g.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
      g.setIndex(ind);
      g.computeVertexNormals();
      let obj = new T.Mesh(
        g,
        i
          ? new T.MeshBasicMaterial({ map: atlas, color: 0xe7edff })
          : material(white, { map: atlas, roughness: 0.55 }),
      );
      obj.receiveShadow = !i;
      world.add(obj);
    }
    labels = null;
  }
  const panelTeam = (i) => [0, i * 128, 1280, 128],
    panelNum = (i) => [1280, i * 128, 128, 128],
    panelShort = (i) => [1408, i * 128, 640, 128],
    screen = (n) => [512 * (n % 4), 1024, 512, 288];
  const pitSign = [256, 1312, 768, 256],
    speedSign = [0, 1312, 256, 256],
    town = [1024, 1312, 1024, 256],
    hazard = [1024, 1568, 1024, 224],
    series = [0, 1792, 2048, 256];
  // Continuous pit entry and exit strips, tied to the driving line rather than a
  // planar approximation of the slightly curved approach to the main straight.
  function pavement(start, end, left, right, y, mat, parent = world) {
    let n = Math.ceil((end - start) / 1.1),
      pos = [],
      uv = [],
      ids = [];
    for (let j = 0; j <= n; j++) {
      let s = start + ((end - start) * j) / n;
      for (let f of [left, right]) {
        let x = typeof f === "number" ? f : f(s);
        pos.push(...pt(s, x, y).toArray());
        uv.push((x + 24) / 12, (s + 116) / 12);
      }
      let k = j * 2;
      if (j) ids.push(k - 2, k - 1, k, k, k - 1, k + 1);
    }
    let g = new T.BufferGeometry();
    g.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
    g.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
    g.setIndex(ids);
    g.computeVertexNormals();
    let obj = new T.Mesh(g, mat);
    obj.receiveShadow = true;
    parent.add(obj);
  }
  const mix = (a, b, q) =>
    a + (b - a) * cl(q, 0, 1) ** 2 * (3 - 2 * cl(q, 0, 1));
  const edge = (s) =>
    s < -115
      ? mix(-11.45, -23.5, (180 + s) / 65)
      : mix(-23.5, -11.45, (s - 120) / 65);
  const guide = (s) =>
    s < -115 ? mix(-4.6, -14, (s + 180) / 65) : mix(-14, -5.2, (s - 120) / 65);
  for (let [a, b, r] of [
    [-180, -115, -7],
    [-115, 120, -11.15],
    [120, 185, -7],
  ])
    pavement(a, b, edge, r, 0.016, tar, highway);
  let cement = texture(768, 768, (c) => {
    let img = c.createImageData(768, 768),
      d = img.data;
    for (let j = 0; j < d.length; j += 4) {
      let x = (j / 4) % 768,
        y = j / 3072,
        v = 146 + rnd() * 38 + Math.sin(x * 0.025 + y * 0.06) * 3;
      d[j] = v;
      d[j + 1] = v;
      d[j + 2] = v - 3;
      d[j + 3] = 255;
    }
    c.putImageData(img, 0, 0);
    for (let i = 0; i < 768; i += 192) {
      c.fillStyle = "#29201955";
      c.fillRect(0, i, 768, 2);
      c.fillRect(i, 0, 2, 768);
      c.fillStyle = "#fff3";
      c.fillRect(0, i + 2, 768, 1);
      c.fillRect(i + 2, 0, 1, 768);
    }
    for (let i = 0; i < 1900; i++) {
      c.fillStyle = "#23191415";
      c.fillRect(rnd() * 768, rnd() * 768, rnd() * 5, rnd() * 2);
    }
    for (let i = 0; i < 120; i++) {
      let x = rnd() * 768,
        y = rnd() * 768;
      let g = c.createRadialGradient(x, y, 0, x, y, 18);
      g.addColorStop(0, "#16181e1d");
      g.addColorStop(1, "#1110");
      c.fillStyle = g;
      c.fillRect(x - 18, y - 18, 36, 36);
    }
  });
  let floor = material(white, {
    map: cement,
    roughness: 0.63,
    bumpMap: cement,
    bumpScale: 0.003,
  });
  pavement(-101, 120, -23.59, -15.76, 0.019, floor);
  const paintW = material(0xf4f2e8),
    paintB = material(0x1863ab),
    paintY = material(0xffc322);
  pavement(-115, 120, -15.95, -15.55, 0.022, paintB);
  pavement(-115, 120, -16.05, -15.94, 0.024, paintW);
  pavement(-115, 120, -15.56, -15.46, 0.024, paintW);
  pavement(-115, 120, -12, -11.86, 0.023, paintW);
  function dash(s, x, w, d, c, dy = 0.027) {
    extra(c, pt(s, x, dy), w, 0.002, d, angle(s));
  }
  for (let [a, b] of [
    [-180, -115],
    [120, 185],
  ]) {
    pavement(
      a,
      b,
      (s) => edge(s) + 0.54,
      (s) => edge(s) + 0.7,
      0.022,
      paintW,
    );
    for (let j = a + 1.6; j < b - 1; j += 4) {
      let from = pt(j, guide(j), 0.026),
        to = pt(j + 1.8, guide(j + 1.8), 0.026);
      let delta = to.clone().sub(from);
      extra(
        yellow,
        from.clone().lerp(to, 0.5),
        0.136,
        0.004,
        delta.length(),
        Math.atan2(delta.x, delta.z),
      );
    }
  }
  for (let x of [-115, 120]) {
    dash(x, -15, 6, 0.25, white);
    for (let j = 0; j < 12; j++)
      dash(x + 0.34, -11.89 - j * 0.49, 0.24, 0.42, white);
    let p = basis(x + 0.55, -17.68);
    block(slate, p(0, 1.135, 0), 0.116, 2.28, 0.116, p.a);
    block(bone, p(0, 1.82, 0), 1.06, 1.06, 0.12, p.a);
    sign(speedSign, p(0, 1.82, 0.07), 1.04, 1.04, p.a, true);
    block(graphite, p(0, 2.657, 0), 1.66, 0.57, 0.13, p.a);
    sign(x < 0 ? pitSign : town, p(0, 2.657, 0.079), 1.65, 0.56, p.a);
  }
  for (let s = -114; s < 120; s += 2) {
    let p = basis(s, -11.3);
    block(
      s % 8 === 0 ? 0xa8a7a6 : 0xc1c1bb,
      p(0, 0.59, 0),
      0.51,
      1.18,
      2.21,
      p.a,
    );
    block(slate, p(0, 1.197, 0), 0.59, 0.071, 2.18, p.a);
    if (s % 4 === -2 || s % 4 === 2)
      extra(aluminum, p(0.18, 2.08, 0), 0.066, 1.78, 0.066, p.a);
    extra(0x76818d, p(0.18, 2.97, 0), 0.068, 0.068, 2.185, p.a);
  }
  for (let j = 0; j < 30; j++) {
    let s = -95 + j * 7.025,
      p = basis(s, -11.3);
    sign(
      j % 2 ? series : panelShort(teamOrder[Math.floor((j % 24) / 3)]),
      p(0.282, 0.646, 0),
      7.021,
      0.979,
      p.a + pi / 2,
    );
  }
  for (let s of [-115, 119.86]) {
    let p = basis(s, -11.3);
    block(0xffb10e, p(0, 0.64, 0), 0.805, 1.28, 2.22, p.a);
    for (let j = 0; j < 3; j++)
      extra(0x15191c, p(0, 0.2 + 0.42 * j, 0), 0.819, 0.137, 2.24, p.a);
  }
  for (let s = -180; s < 185; s += 2) {
    let a = pt(s, edge(s) - 0.24, 0.58),
      b = pt(s + 2, edge(s + 2) - 0.24, 0.58);
    if (s >= -70 && s < 114) continue;
    let v = b.clone().sub(a);
    block(
      bone,
      a.clone().lerp(b, 0.5),
      0.46,
      1.16,
      v.length() + 0.21,
      Math.atan2(v.x, v.z),
    );
  }
  // Position reference for tyre crews, bay chevrons and fast-lane separation.
  function floorMarks(s, i, P) {
    let m = colors[i];
    const l = (x, z, w, d, k, dy = 0.026) =>
      extra(k, P(x, dy, z), w, 0.002, d, P.a);
    for (let f of [-1, 1]) {
      l(f * 1.21, 0, 0.089, 6.64, white);
      for (let z of [-1.52, 1.62]) {
        l(f * 1.45, z, 0.974, 0.085, yellow, 0.03);
        l(f * 0.818, z, 0.423, 0.61, 0x555657, 0.025);
        for (let k = 0; k < 5; k++)
          l(f * 0.82 - 0.144 + k * 0.072, z, 0.021, 0.57, 0x414144, 0.028);
        l(f * 0.83, z + 0.34, 0.422, 0.062, yellow, 0.03);
      }
      l(0, 3.3 * f, 2.51, 0.12, white);
      l(-0.48, f * 6.21, 7.43, 0.165, m);
      l(-0.48, 6.03 * f, 7.43, 0.071, white);
      for (let j = 0; j < 6; j++)
        extra(
          yellow,
          P(2.8, 0.03, f * (6.8 + j * 0.54)),
          0.76,
          0.002,
          0.16,
          P.a + f * 0.65,
        );
    }
    l(0, 0, 0.063, 10.6, yellow);
    l(0, -2.82, 2.2, 0.081, yellow);
    l(0, 5, 0.67, 0.064, yellow);
    l(-3.91, 0, 0.24, 22.97, slate);
    for (let j = 0; j < 90; j++)
      l(-3.91, j * 0.25 - 11.25, 0.245, 0.045, aluminum, 0.028);
    sign(
      panelNum(i),
      P(-2.21, 0.033, 4.92),
      1.7,
      1.7,
      angleY(P.a).multiply(new T.Quaternion().setFromAxisAngle(X, -pi / 2)),
    );
  }
  // Shared basic mannequin for background technicians and seated race engineers.
  function tech(P, x, z, heading, col, seated = false) {
    let turn = P.a + heading,
      root = P(x, 0, z),
      r = (dx, y, dz) => new V(dx, y, dz).applyAxisAngle(UP, turn).add(root);
    let skin = [0x8c5d46, 0xbb8462, 0xb58258, 0xe1ae85, 0xb0764d][
      ~~(rnd() * 5)
    ];
    let y = seated ? 0.79 : 0.94,
      lean = 0.045 + rnd() * 0.051;
    for (let f of [-1, 1]) {
      let knee = seated ? 0.395 : 0.084,
        foot = seated ? 0.448 : 0.035;
      pipe(graphite, r(0.112 * f, y, 0), r(0.148 * f, 0.472, knee), 0.162);
      pipe(deep, r(0.148 * f, 0.472, knee), r(0.154 * f, 0.109, foot), 0.128);
      ball(rubber, r(0.156 * f, 0.078, foot + 0.08), 0.136, 0.14, 0.273, turn);
      let a = r(0.22 * f, y + 0.413, lean),
        b = r(0.301 * f, y + 0.162, 0.08 + lean),
        e = r(0.189 * f, y + 0.116, 0.38 + lean);
      pipe(col, a, b, 0.137);
      ball(col, a, 0.147, 0.139, 0.149, turn);
      pipe(skin, b, e, 0.105);
      ball(skin, e, 0.116, 0.083, 0.137, turn);
      ball(skin, b, 0.111, 0.125, 0.109, turn);
      pipe(
        white,
        r(0.264 * f, y + 0.268, 0.063 + lean),
        r(0.276 * f, y + 0.246, 0.07 + lean),
        0.136,
      );
      extra(
        deep,
        r(0.052 * f, y + 0.673, lean + 0.122),
        0.107,
        0.053,
        0.023,
        turn,
      );
    }
    ball(col, r(0, y + 0.236, lean / 2), 0.472, 0.59, 0.314, turn);
    extra(graphite, r(0, y + 0.02, 0), 0.391, 0.104, 0.283, turn);
    cyl(skin, r(0, y + 0.512, lean), 0.143, 0.19, 0.143);
    ball(skin, r(0, y + 0.664, lean + 0.023), 0.208, 0.254, 0.221, turn);
    ball(graphite, r(0, y + 0.737, lean + 0.012), 0.221, 0.151, 0.229, turn);
    ball(col, r(0, y + 0.785, lean + 0.018), 0.242, 0.108, 0.252, turn);
    extra(col, r(0, y + 0.769, lean + 0.143), 0.179, 0.025, 0.138, turn);
    for (let f of [-1, 1]) {
      ball(
        deep,
        r(0.116 * f, y + 0.684, lean + 0.023),
        0.081,
        0.143,
        0.113,
        turn,
      );
      beam(
        deep,
        r(0.132 * f, y + 0.704, lean + 0.014),
        r(0.066 * f, y + 0.836, lean + 0.011),
        0.028,
      );
    }
    pipe(
      deep,
      r(0.066, y + 0.836, lean + 0.011),
      r(-0.066, y + 0.836, lean + 0.011),
      0.025,
    );
    extra(white, r(0, y + 0.36, lean - 0.176), 0.195, 0.027, 0.012, turn);
    extra(white, r(0.113, y + 0.315, 0.182), 0.083, 0.028, 0.011, turn);
    extra(deep, r(0, y + 0.26, 0.189), 0.015, 0.409, 0.012, turn);
    extra(graphite, r(0, y + 0.599, lean + 0.122), 0.076, 0.025, 0.015, turn);
    beam(
      deep,
      r(-0.12, y + 0.627, lean + 0.033),
      r(-0.057, y + 0.59, lean + 0.144),
      0.013,
    );
    if (!seated) {
      let tilt = angleY(turn).multiply(
        new T.Quaternion().setFromAxisAngle(X, 1.18),
      );
      extra(deep, r(0, y + 0.137, 0.39 + lean), 0.362, 0.247, 0.03, tilt);
      sign(
        screen(~~(rnd() * 4)),
        r(0, y + 0.155, 0.38 + lean),
        0.323,
        0.211,
        tilt.clone().multiply(angleY(pi)),
        true,
      );
      shadowStamp(white, r(0, 0.037, 0.069), 0.91, 0.781, 1, turn);
      for (let f of [-1, 1])
        shadowStamp(white, r(0.154 * f, 0.037, 0.116), 0.29, 1, 0.446, turn);
    }
  }
  function commandPost(P, i) {
    let m = colors[i],
      a = P.a;
    block(deep, P(7.19, 2.72, 0), 1.77, 0.21, 7.17, a);
    block(m, P(7.22, 2.91, 0), 1.81, 0.26, 7.21, a);
    block(graphite, P(7.33, 1.243, 0), 0.85, 0.13, 6.84, a);
    sign(panelShort(i), P(6.298, 2.756, 0), 3.32, 0.532, a - pi / 2);
    sign(panelShort(i), P(8.147, 2.755, 0), 3.32, 0.532, a + pi / 2);
    for (let f of [-1, 1])
      block(aluminum, P(6.58, 1.34, f * 3.354), 0.104, 2.68, 0.107, a);
    for (let j = 0; j < 4; j++) {
      let z = (j - 1.5) * 1.53;
      extra(deep, P(6.952, 0.83, z), 0.532, 0.16, 0.49, a);
      cyl(aluminum, P(6.95, 0.407, z), 0.09, 0.813, 0.09);
      extra(steel, P(6.809, 0.205, z), 0.426, 0.065, 0.557, a);
      extra(graphite, P(6.694, 1.009, z), 0.097, 0.429, 0.468, a);
      tech(P, 6.964, z, pi / 2, m, true);
      for (let k of [-1, 1]) {
        extra(deep, P(7.603, 1.536, z + k * 0.298), 0.085, 0.382, 0.576, a);
        sign(
          screen(j + (k > 0)),
          P(7.552, 1.536, z + k * 0.298),
          0.544,
          0.343,
          a - pi / 2,
          true,
        );
      }
      extra(deep, P(7.38, 1.343, z), 0.186, 0.039, 0.5, a);
    }
    lightbar(0xddeaff, P(6.91, 2.598, 0), 0.13, 0.028, 6.78, a);
  }
  function rack(P, x, z, col) {
    let a = P.a;
    shadowStamp(white, P(x, 0.033, z), 1.733, 1, 3.34, a);
    extra(steel, P(x, 0.199, z), 0.934, 0.108, 2.25, a);
    for (let f of [-1, 1])
      for (let g of [-1, 1]) {
        cyl(deep, P(x + 0.364 * f, 0.108, z + 0.989 * g), 0.099, 0.16, 0.099);
        extra(
          aluminum,
          P(x + 0.318 * f, 0.94, z + 1.014 * g),
          0.052,
          1.53,
          0.052,
          a,
        );
      }
    for (let f of [-1, 1])
      for (let k = 0; k < 2; k++)
        extra(
          aluminum,
          P(x + 0.296 * f, 0.4 + 0.78 * k, z),
          0.058,
          0.063,
          2.15,
          a,
        );
    let tilt = angleY(a).multiply(
      new T.Quaternion().setFromAxisAngle(X, pi / 2),
    );
    for (let j = 0; j < 5; j++)
      for (let y of [0.648, 1.432]) {
        let p = P(x, y, z + (j - 2) * 0.38);
        rubberWheel(0x19191b, p, 0.732, 0.354, 0.732, tilt);
        rubberWheel(col, p, 0.735, 0.021, 0.735, tilt);
      }
  }
  function toolChest(P, x, z, col) {
    let a = P.a;
    shadowStamp(white, P(x, 0.033, z), 1.648, 1, 2.54, a);
    extra(col, P(x, 0.678, z), 0.725, 1.007, 1.52, a);
    extra(graphite, P(x, 1.207, z), 0.782, 0.089, 1.599, a);
    for (let j = 0; j < 6; j++) {
      extra(deep, P(x + 0.365, 0.285 + 0.152 * j, z), 0.042, 0.134, 1.288, a);
      extra(aluminum, P(x + 0.39, 0.326 + 0.152 * j, z), 0.039, 0.017, 1.23, a);
    }
    for (let f of [-1, 1])
      for (let g of [-1, 1])
        cyl(rubber, P(x + 0.25 * f, 0.09, z + 0.642 * g), 0.14, 0.172, 0.14);
    cyl(0x202328, P(x, 1.365, z + 0.31), 0.147, 0.267, 0.147);
    cyl(aluminum, P(x, 1.379, z - 0.25), 0.098, 0.301, 0.098);
  }
  function garage(P, i) {
    let a = P.a,
      m = colors[i],
      front = a + pi / 2;
    // Four main workshop portals, two service alcoves, reflected gallery above.
    block(0x3c424a, P(-15.14, 2.16, 0), 0.293, 4.37, 23.018, a);
    block(0x707b84, P(-9.82, 0.011, 0), 10.7, 0.029, 23.03, a);
    block(0x292d35, P(-9.3, 4.322, 0), 11.94, 0.47, 23.02, a);
    glazed(m, P(-3.951, 4.521, 0), 0.511, 0.958, 23.02, a);
    block(0x202934, P(-3.674, 4.485, 0), 0.084, 0.747, 23, a);
    sign(panelTeam(i), P(-3.622, 4.48, 0), 8.54, 0.829, front, true);
    block(graphite, P(-10, 6.852, 0), 10.4, 3.89, 23.02, a);
    gloss(0x35546a, P(-4.3, 6.889, 0), 1.237, 3.683, 23, a);
    block(0xd6d6d1, P(-8.72, 8.827, 0), 12.97, 0.335, 23.013, a);
    block(aluminum, P(-3.196, 5.143, 0), 1.61, 0.124, 23.018, a);
    for (let z = -11.5; z < 11.5; z += 2.3) {
      glazed(aluminum, P(-3.64, 6.965, z), 0.132, 3.628, 0.089, a);
      extra(aluminum, P(-2.413, 5.691, z), 0.058, 1.064, 0.059, a);
    }
    glazed(aluminum, P(-2.413, 6.232, 0), 0.061, 0.077, 23.02, a);
    for (let j = 0; j < 3; j++)
      extra(steel, P(-2.413, 5.44 + j * 0.211, 0), 0.051, 0.024, 23.02, a);
    for (let f of [-1, 1]) {
      extra(m, P(-9.711, 1.745, 11.237 * f), 10.657, 0.13, 0.046, a);
      extra(graphite, P(-9.711, 0.444, 11.237 * f), 10.657, 0.87, 0.046, a);
      extra(slate, P(-9.711, 3.518, 11.237 * f), 10.657, 0.714, 0.046, a);
      extra(steel, P(-9.711, 2.11, 11.237 * f), 10.657, 0.051, 0.052, a);
      for (let x of [-6.31, -9.66, -12.332])
        extra(steel, P(x, 1.519, 11.202 * f), 0.06, 3.08, 0.068, a);
      block(0x9a9ca1, P(-9.711, 2.003, 11.38 * f), 10.65, 4.136, 0.242, a);
      block(0x434b54, P(-4.789, 2.033, 6.671 * f), 0.624, 4.08, 0.512, a);
      block(m, P(-4.433, 1.912, 6.671 * f), 0.134, 3.842, 0.415, a);
      sign(panelNum(i), P(-4.349, 3.57, 6.67 * f), 0.498, 0.491, front, true);
      for (let x of [-5.123, -8.694, -13.67]) {
        lightbar(0xe3f1ff, P(x, 4.011, f * 5.4), 0.18, 0.083, 10.33, a);
        extra(aluminum, P(x, 4.06, f * 5.4), 0.337, 0.082, 10.38, a);
      }
      for (let j = 0; j < 5; j++) {
        let z = f * (0.863 + j * 2.114);
        extra(j % 2 ? slate : m, P(-14.11, 1.34, z), 1.46, 2.578, 2.101, a);
        extra(graphite, P(-13.37, 1.498, z), 0.092, 1.55, 1.962, a);
        sign(screen(j), P(-13.3, 1.498, z), 1.815, 1.096, front, true);
        extra(steel, P(-13.367, 0.463, z), 0.12, 0.13, 1.909, a);
      }
      rack(P, -5.19, 8.375 * f, i % 2 ? red : yellow);
      toolChest(P, -5.717, 5.695 * f, m);
      tech(P, -6.914, f * 3.476, pi / 2 - f * 0.48, m);
      tech(P, -4.881, f * 3.712, pi / 2 - f * 0.81, m);
      cyl(red, P(-4.303, 0.481, f * 7.314), 0.283, 0.9, 0.283);
      cyl(0x242126, P(-4.303, 0.973, f * 7.314), 0.091, 0.107, 0.091);
      extra(white, P(-4.164, 0.473, f * 7.314), 0.043, 0.316, 0.126, a);
    }
    sign(panelShort(i), P(-14.962, 3.18, 0), 5.866, 0.8, front, true);
    // Heavy roller shutter slats are stacked overhead.
    for (let k = 0; k < 6; k++)
      extra(
        k % 2 ? steel : aluminum,
        P(-4.56, 3.726 + k * 0.049, 0),
        0.065,
        0.047,
        13,
        a,
      );
    if (i === 0) {
      for (let f of [-1, 1]) {
        toolChest(P, -8.2, f * 1.56, m);
        rack(P, -10.515, 6.439 * f, pale);
        tech(P, -8.92, 1.633 * f, 0.935 * f, m);
        for (let j = 0; j < 3; j++)
          extra(
            steel,
            P(-7.84, 3.752, f * (3 + j * 2.606)),
            5.611,
            0.064,
            0.121,
            a,
          );
      }
    }
  }
  let channels = [];
  function gantry(P, i) {
    let a = P.a,
      col = colors[i];
    for (let z of [-1.6, 1.6]) {
      block(graphite, P(-1.2, 3.518, z), 6.772, 0.158, 0.218, a);
      glazed(col, P(-1.2, 3.564, z), 6.775, 0.076, 0.228, a);
      beam(steel, P(-4.468, 4.042, z), P(0.27, 3.579, z), 0.052);
      for (let x of [-1.85, 1.85]) {
        cyl(aluminum, P(x, 3.42, z), 0.144, 0.179, 0.144);
        cyl(yellow, P(x, 3.353, z), 0.108, 0.068, 0.108);
        if (i)
          cable(
            0x1b1d22,
            0.032,
            P(x, 3.35, z),
            P(x - 0.257, 2.78, z - 0.12),
            P(x - 0.841, 2.71, z - 0.176),
            P(x - 0.987, 3.428, z),
          );
      }
    }
    block(graphite, P(0, 3.54, -2.022), 0.223, 0.148, 7.47, a);
    extra(col, P(0, 3.576, -2.011), 0.233, 0.061, 7.48, a);
    block(0x11151a, P(0, 3.548, 1.756), 1.768, 0.58, 0.261, a);
    sign(panelTeam(i), P(0, 3.55, 1.903), 1.73, 0.312, a, true);
    for (let f of [-1, 1])
      beam(steel, P(f * 0.724, 3.488, -1.6), P(f * 0.31, 3.49, -5.57), 0.055);
    for (let x of [-0.315, 0.315])
      extra(steel, P(x, 3.135, -5.574), 0.046, 0.697, 0.034, a);
    extra(slate, P(0, 3.497, -5.574), 0.864, 0.073, 0.111, a);
    block(deep, P(0, 2.605, -5.59), 1.172, 0.527, 0.22, a);
    extra(col, P(0, 2.872, -5.59), 1.182, 0.045, 0.237, a);
    sign(panelNum(i), P(-0.334, 2.608, -5.47), 0.387, 0.393, a, true);
    for (let j = 0; j < 2; j++) {
      let p = P(0.061 + 0.339 * j, 2.61, -5.453);
      let q = angleY(a).multiply(
        new T.Quaternion().setFromAxisAngle(X, pi / 2),
      );
      rubberWheel(0x07090c, p, 0.318, 0.08, 0.318, q);
      if (i === 0) {
        let lens = new T.Mesh(
          new T.CircleGeometry(0.131, 28),
          new T.MeshBasicMaterial({ color: 0x22141a }),
        );
        lens.position.copy(P(0.061 + 0.339 * j, 2.61, -5.394));
        lens.rotation.y = a;
        world.add(lens);
        channels.push(lens);
      }
    }
  }
  teamOrder.forEach((i, k) => {
    let s = 34 + (k - 4) * 23,
      P = basis(s, -19);
    floorMarks(s, i, P);
    garage(P, i);
    commandPost(P, i);
    gantry(P, i);
  });
  for (let j of [-1, 1]) {
    let p = basis(22.5 + 92 * j, -19);
    block(slate, p(-9.75, 4.43, 0), 11.1, 8.86, 0.299, p.a);
    for (let k = 0; k < 12; k++)
      extra(
        steel,
        p(-15.12 + k * 0.949, 4.36, -j * 0.167),
        0.077,
        8.713,
        0.087,
        p.a,
      );
    for (let k = 0; k < 3; k++)
      extra(
        bone,
        p(-9.76, k * 4.32 + 0.084, -j * 0.217),
        11.176,
        0.139,
        0.076,
        p.a,
      );
    sign(town, p(-9.8, 5.68, -j * 0.241), 9.14, 2.31, p.a + (j > 0 ? pi : 0));
  }
  finishers.forEach((f) => f());
  signs();
  return function updatePitWorld(t, active) {
    let release = active && t >= 2.65 && me.pitPhase !== 3;
    channels[0].material.color.setRGB(
      active && !release ? 6 : 0.054,
      0.004,
      0.003,
    );
    channels[1].material.color.setRGB(
      0.002,
      release ? 5 : 0.044,
      release ? 0.29 : 0.016,
    );
    detail.visible =
      C.position.x < 98 && C.position.z > -166 && C.position.z < 287;
  };
})();
