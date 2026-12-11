// Serra Azul — four architectural districts, trackside lighting, cable bridge and park.
{
  let seed = 897651;
  const rand = () =>
    (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
  const concrete = 0xc4bfb4,
    alloy = 0x81919b,
    slate = 0x334457,
    ivory = 0xe6e5df;
  const batch = (geo, mat, cast = false) => {
    const list = [];
    function push(c, p, w, h, d, a = 0) {
      const q =
        typeof a === "number"
          ? new T.Quaternion().setFromAxisAngle(new V(0, 1, 0), a)
          : a;
      list.push([new T.Matrix4().compose(p, q, new V(w, h, d)), c]);
    }
    push.finish = () => {
      let o = new T.InstancedMesh(geo, mat, list.length);
      list.forEach(([m, c], j) => {
        o.setMatrixAt(j, m);
        o.setColorAt(j, new T.Color(c));
      });
      o.castShadow = cast;
      o.receiveShadow = true;
      S.add(o);
    };
    return push;
  };
  const blocks = batch(
    cube,
    material(0xffffff, { roughness: 0.66, metalness: 0.12 }),
  );
  const trackside = batch(
    cube,
    material(0xffffff, { roughness: 0.57, metalness: 0.22 }),
    true,
  );
  const luminous = batch(cube, new T.MeshBasicMaterial());
  const up = new V(0, 1, 0);
  function beam(c, start, end, w, d = w, fn = blocks) {
    const span = end.clone().sub(start);
    fn(
      c,
      start.clone().lerp(end, 0.5),
      w,
      span.length(),
      d,
      new T.Quaternion().setFromUnitVectors(up, span.normalize()),
    );
  }
  // Each facade receives its own number of bays and floors. Emissive rooms and the diffuse
  // curtain wall share a UV atlas across all high-rises.
  const litWindows = [];
  const facade = texture(2048, 1024, (c) => {
    let rect = (fill, ...xy) => {
      c.fillStyle = fill;
      c.fillRect(...xy);
    };
    const tones = [
      "#273c50",
      "#3b556c",
      "#587187",
      "#314e69",
      "#61798b",
      "#9e9c98",
      "#7c8583",
    ];
    for (let k = 0; k < 4; k++) {
      let start = k * 512;
      rect(
        ["#2b3843", "#d0cbbe", "#7b7773", "#bca590"][k],
        start,
        0,
        512,
        1024,
      );
      for (let y = 0; y < 1024; y += 64) {
        rect("#1c2632", start, y, 512, 3);
        for (let x = start; x < start + 512; x += 32) {
          let w = k === 0 ? 31 : k === 1 ? 21 : k === 2 ? 28 : 23,
            h = [58, 34, 44, 42][k],
            a = x + (32 - w) / 2,
            b = y + [3, 14, 13, 10][k];
          let hot = rand() < 0.087;
          let color = hot
            ? "#ffd795"
            : tones[Math.floor(rand() * (k === 0 ? 5 : 7))];
          rect("#142334", a - 1, b - 3, w + 2, h + 5);
          rect(color, a, b, w, h);
          if (hot) litWindows.push([a + 1, b + 2, w - 2, h - 5]);
          if (rand() < 0.44 && !hot)
            rect("#999c9c88", a, b, w, 5 + rand() * 24);
          rect("#0a172243", a, b, w, 5 + rand() * 5);
          rect("#1120344f", a, b, 1.5, h);
          if (k !== 0) rect("#36414c", a + w * 0.5, b, 1, h);
          rect("#ebdac333", a + 1, b + h - 2, w - 1, 1.6);
        }
        if (k === 1 || k === 3) {
          rect("#101d29a3", start, y + 51, 512, 6);
          rect("#e3e3d9", start, y + 56, 512, 6);
          rect("#333e49", start, y + 37, 512, 2);
          for (let x = start; x < start + 512; x += 32)
            rect("#484e57", x, y + 37, 1.5, 18);
        }
        if (k === 2) rect("#4a4743", start, y + 2, 512, 6);
      }
    }
  });
  const rooms = texture(2048, 1024, (c) => {
    c.fillStyle = "#000";
    c.fillRect(0, 0, 2048, 1024);
    for (let a of litWindows) {
      c.fillStyle = rand() < 0.5 ? "#ffe3b9" : "#ffd299";
      c.fillRect(...a);
    }
  });
  facade.anisotropy = rooms.anisotropy = 2;
  let xyz = [],
    tex = [],
    idx = [],
    tint = [];
  function rectWall(p, q, h, k, color) {
    let i = xyz.length / 3,
      j = ~~(rand() * 5);
    let wt = Math.min(15, Math.round(p.distanceTo(q) / 1.85)) / 64;
    let ht = Math.round(h / 3.48) / 16;
    xyz.push(p.x, 0, p.z, q.x, 0, q.z, q.x, h, q.z, p.x, h, p.z);
    tex.push(
      k * 0.25 + 0.001,
      j,
      k * 0.25 + wt,
      j,
      k * 0.25 + wt,
      j + ht,
      k * 0.25 + 0.001,
      j + ht,
    );
    for (let a = 0; a < 4; a++) tint.push(...color.toArray());
    idx.push(i, i + 1, i + 2, i + 2, i + 3, i);
  }
  function tower(x, z, w, d, h, k, a) {
    let P = (dx, y, dz) =>
      new V(
        x + dx * Math.cos(a) + dz * Math.sin(a),
        y,
        z - dx * Math.sin(a) + dz * Math.cos(a),
      );
    let color = new T.Color(
      [0xc1cfee, 0xe0ceb9, 0xf2e5ce, 0xbabcd2, 0xe7e8ea][~~(rand() * 5)],
    );
    let corners = [
      P(-w / 2, 0, d / 2),
      P(w / 2, 0, d / 2),
      P(w / 2, 0, -d / 2),
      P(-w / 2, 0, -d / 2),
    ];
    for (let j = 0; j < 4; j++)
      rectWall(corners[j], corners[(j + 1) % 4], h, k, color);
    let edge = [slate, ivory, alloy, concrete][k];
    blocks(edge, P(0, h, 0), w + 0.6, 1.05, d + 0.6, a);
    let crown = 1.8 + rand() * 4;
    blocks(
      k === 0 ? slate : concrete,
      P(0, h + crown / 2, 0),
      w * 0.58,
      crown,
      d * 0.65,
      a,
    );
    blocks(alloy, P(w * 0.24, h + crown, 0), 3, 1.25, 3, a);
    if (h > 59 && rand() < 0.62) {
      let n = 3 + rand() * 16;
      blocks(alloy, P(0, h + crown + n * 0.5, 0), 0.27, n, 0.27);
      luminous(0xff5a3c, P(0, h + crown + n, 0), 0.57, 0.63, 0.57);
    }
    if (rand() < 0.63)
      for (let p of corners)
        blocks(edge, p.add(new V(0, h * 0.5, 0)), 1, h, 0.93, a);
    if (k === 0 || k === 2)
      for (let j = 22; j < h - 4; j += 25)
        blocks(edge, P(0, j, 0), w + 0.39, 1.18, d + 0.39, a);
  }
  const pathSamples = [];
  for (let s = 0; s < L; s += 4) pathSamples.push(pt(s));
  const distTrack = (x, z) =>
    Math.sqrt(
      pathSamples.reduce(
        (m, p) => Math.min(m, (p.x - x) ** 2 + (p.z - z) ** 2),
        Infinity,
      ),
    );
  for (let row = 0; row < 21; row++)
    for (let col = 0; col < 24; col++) {
      let x = col * 41 - 180 + rand() * 7,
        z = row * 40 - 434 + rand() * 6;
      let urban = Math.max(
        ...[
          [400, -260, 190],
          [621, -77, 165],
          [473, 360, 169],
          [-152, 223, 101],
          [-140, -165, 140],
        ].map(([X, Z, r]) => 1 - Math.hypot(x - X, z - Z) / r),
      );
      if (urban < 0 || rand() > 0.46 + urban * 0.62 || distTrack(x, z) < 61)
        continue;
      let k = rand() < urban * 0.64 ? 0 : 1 + ~~(rand() * 3);
      let h = (22 + 115 * urban) * (0.42 + rand() * 0.83);
      tower(
        x,
        z,
        15 + rand() * 12,
        14 + rand() * 12,
        h,
        k,
        rand() * 0.28 - 0.13,
      );
    }
  let g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute(xyz, 3));
  g.setAttribute("uv", new T.Float32BufferAttribute(tex, 2));
  g.setAttribute("color", new T.Float32BufferAttribute(tint, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  mesh(
    g,
    material(0xffffff, {
      map: facade,
      vertexColors: true,
      emissive: 0xffffff,
      emissiveMap: rooms,
      emissiveIntensity: 0.54,
      metalness: 0.36,
      roughness: 0.28,
    }),
  );
  // A cable-stayed pedestrian crossing links the upper paddock to the southeast terrace.
  const section = 986,
    A = angle(section);
  function B(x, y, z = 0) {
    return new V(x, y, z).applyAxisAngle(up, A).add(pt(section));
  }
  trackside(0x3b4753, B(0, 8.8), 176, 1.08, 8, A);
  trackside(concrete, B(0, 9.42), 176, 0.56, 8.6, A);
  for (let side of [-1, 1]) {
    blocks(0x43576a, B(0, 10.13, side * 4), 176, 0.84, 0.17, A);
    blocks(ivory, B(0, 10.58, side * 4), 176, 0.076, 0.21, A);
    for (let i = -86; i <= 86; i += 3.5)
      blocks(alloy, B(i, 10.2, side * 4.13), 0.068, 0.83, 0.092, A);
    for (let f of [-1, 1]) {
      let center = side * 36;
      beam(concrete, B(center, 0, 9 * f), B(center, 45, -4.8 * f), 2.03, 1.69);
      beam(0x697583, B(center, 0, 9.9 * f), B(center, 45, -3.9 * f), 0.58, 0.7);
      for (let k = 0; k < 9; k++) {
        let y = 43 - k * 1.7;
        for (let t of [-1, 1])
          beam(
            0xe9ded3,
            B(center, y, (9 - (13.8 * y) / 45) * f),
            B(center + t * (33 - 3 * k), 9.83, 3.9 * f),
            0.098,
          );
      }
      luminous(0xff7644, B(center, 45.16, -4.8 * f), 0.39, 0.42, 0.39);
    }
    for (let a of [70, 87])
      blocks(concrete, B(side * a, 4.11), 3.2, 8.39, 6, A);
    blocks(0x697583, B(side * 87, 5.78), 9.25, 11.6, 11, A);
    blocks(ivory, B(side * 87, 11.52), 11.3, 0.54, 13, A);
  }
  let panel = mesh(
    new T.PlaneGeometry(26.5, 1.54),
    material(0xffffff, {
      map: makePanel(
        "S Ã O   P A U L O      / /      S E R R A   A Z U L",
        "#0b3144",
        "#f4f4f2",
        85,
        2048,
      ),
    }),
  );
  panel.position.copy(B(0, 9.04, 4.36));
  panel.rotation.y = A;
  // A Ferris wheel in the infield with twin steel rims, spokes, tubular supports and cabins.
  const wheelAngle = 0.94,
    WP = (x, y, z = 0) =>
      new V(x, y, z).applyAxisAngle(up, wheelAngle).add(new V(180, 32, 67));
  for (let f of [-1, 1]) {
    for (let t of [-1, 1])
      beam(ivory, WP(f * 14, -32, 9 * t), WP(0, 0, t * 4), 1.37);
    for (let i = 0; i < 64; i++) {
      let q = (j, r, d) =>
        WP(Math.cos((j * pi) / 32) * r, Math.sin((j * pi) / 32) * r, d);
      for (let r of [24.5, 26])
        beam(ivory, q(i, r, 2 * f), q(i + 1, r, 2 * f), 0.245);
      beam(slate, q(i, 24.5, 2 * f), q(i + 1, 26, 2 * f), 0.135);
      if (!(i % 2)) {
        beam(ivory, WP(0, 0, 2 * f), q(i, 24.5, 2 * f), 0.086);
        if (f > 0) {
          beam(alloy, q(i, 26, -2), q(i, 26, 2), 0.24);
          blocks(
            0x26445b,
            q(i, 26, 0).add(new V(0, -1.05, 0)),
            2.45,
            1.94,
            3.32,
            wheelAngle,
          );
          blocks(
            i % 4 ? 0xb12d22 : ivory,
            q(i, 26, 0).add(new V(0, -1.81, 0)),
            2.52,
            0.69,
            3.42,
            wheelAngle,
          );
          blocks(
            ivory,
            q(i, 26, 0).add(new V(0, -0.12, 0)),
            2.73,
            0.23,
            3.49,
            wheelAngle,
          );
        }
      }
    }
  }
  blocks(alloy, WP(0, 0), 3, 3, 9, wheelAngle);

  // Race circuit mast lights flank the fast sections and illustrate speed through visual parallax.
  for (let j = 0; j < 61; j++) {
    let s = (j * L) / 61,
      f = j % 2 ? 1 : -1,
      a = angle(s),
      p = (x, y) => pt(s, f * x, y);
    if (Math.abs(s - 986) < 13 || ((s < 205 || s > L - 205) && f < 0)) continue;
    let h = s < 205 || s > L - 205 ? 16 : 11.6;
    trackside(alloy, p(12.46, h / 2), 0.166, h, 0.166, a);
    beam(alloy, p(12.46, h - 0.83), p(10.85, h), 0.137, 0.14, trackside);
    trackside(slate, p(10.78, h), 0.87, 0.18, 2.21, a);
    luminous(0xfff6d7, p(10.78, h - 0.095), 0.72, 0.027, 2.067, a);
  }

  // Closed grandstand ends, roof braces and stacked service access.
  for (let f of [-1, 1]) {
    let z = 22 + 116.97 * f;
    for (let j = 0; j <= 8; j++) {
      let h = 1.94 + j * 0.84;
      blocks(
        0x424f5b,
        new V(13.6 + 1.27 * j, h * 0.5 - 0.24, z),
        1.28,
        h,
        0.36,
      );
      blocks(alloy, new V(13 + 1.27 * j, h - 0.19, z), 0.19, 1.12, 0.149);
    }
    beam(alloy, new V(13, 2.14, z), new V(24, 9.5, z), 0.076);
    beam(slate, new V(23.82, 7.72, z), new V(15.13, 10.49, z), 0.27);
  }
  // Bushes and uneven ground color prevent the circuit park from looking like a flat sheet.
  const grassMap = texture(512, 512, (c) => {
    c.fillStyle = "#acb8a0";
    c.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 24000; i++) {
      c.fillStyle = rand() > 0.5 ? "#2d3b2944" : "#e7ecb257";
      c.fillRect(rand() * 512, rand() * 512, rand() * 7, rand() * 2.2);
    }
    for (let j = 0; j < 32; j++) {
      c.fillStyle = "#12341224";
      c.fillRect(j * 16, 0, 8, 512);
    }
  });
  grassMap.repeat.set(62, 62);
  grass.material.map = grassMap;
  const hedge = texture(512, 128, (c) => {
    c.fillStyle = "#2b321e";
    c.fillRect(0, 70, 512, 58);
    for (let i = 0; i < 1600; i++) {
      let x = rand() * 512,
        y =
          rand() * 101 +
          21 +
          12 * Math.cos(x * 0.071) +
          5 * Math.sin(x * 0.125);
      c.fillStyle =
        "hsl(" +
        (76 + rand() * 41) +
        " 30% " +
        (23 + rand() * 28 - y * 0.11) +
        "%)";
      c.beginPath();
      c.arc(x, y, 1 + rand() * 8, 0, pi * 2);
      c.fill();
    }
  });
  const shrubs = batch(
    new T.PlaneGeometry(),
    material(0x9c9f80, { map: hedge, side: T.DoubleSide, alphaTest: 0.51 }),
  );
  for (let side of [-1, 1])
    for (let s = 210; s < L - 205; s += 10) {
      let z = 19 + rand() * 12,
        p = pt(s, side * z);
      let h = 2.4 + rand() * 3.5;
      if (distTrack(p.x, p.z) > 18)
        shrubs(
          0xffffff,
          p.add(new V(0, 0.48 * h, 0)),
          11 + rand() * 8,
          h,
          1,
          angle(s) + pi * 0.5 + (rand() - 0.5) * 0.75,
        );
    }
  shrubs.finish();
  // Vinyl barrier wraps fit the varying corner radius. A chamfered shadow line and
  // sparse sign panels keep turn direction legible at racing speed.
  const vinyl = texture(2048, 256, (c) => {
    c.fillStyle = "#093549";
    c.fillRect(0, 0, 2048, 256);
    c.fillStyle = "#15785b";
    c.beginPath();
    c.moveTo(0, 200);
    c.bezierCurveTo(920, 230, 1510, -210, 2048, 118);
    c.lineTo(2048, 256);
    c.lineTo(0, 256);
    c.fill();
    c.lineWidth = 26;
    c.strokeStyle = "#ffe062";
    c.beginPath();
    c.moveTo(-30, 198);
    c.bezierCurveTo(930, 228, 1490, -212, 2050, 116);
    c.stroke();
    c.fillStyle = "#fff";
    c.font = "900 italic 144px Arial";
    c.textAlign = "center";
    c.fillText("B R A S I L", 782, 171);
    for (let i = 0; i < 2048; i += 512) {
      c.fillStyle = "#0004";
      c.fillRect(i, 0, 3, 256);
      c.fillStyle = "#fff2";
      c.fillRect(i + 3, 0, 2, 256);
    }
    c.fillStyle = "#10151c77";
    c.fillRect(0, 235, 2048, 21);
  });
  let bc = [],
    uvs = [],
    indices = [];
  for (let [a, b, f] of [
    [194, 278, 1],
    [322, 438, -1],
    [494, 582, 1],
    [619, 679, -1],
    [704, 824, 1],
    [868, 964, -1],
    [1014, 1110, 1],
    [1154, 1242, -1],
    [1322, 1394, 1],
    [1522, 1654, -1],
    [1672, 1720, 1],
    [1822, 1942, -1],
    [1956, 2016, 1],
  ]) {
    for (let s = a; s <= b; s += 2) {
      let i = bc.length / 3;
      for (let y of [0, 1]) {
        let v = pt(s, 10.91 * f, 0.03 + y * 1.03);
        bc.push(...v.toArray());
        uvs.push(((a - s) * f) / 12, y);
      }
      if (s > a) indices.push(i - 2, i, i + 1, i - 2, i + 1, i - 1);
    }
  }
  let hoardings = new T.BufferGeometry();
  hoardings.setAttribute("position", new T.Float32BufferAttribute(bc, 3));
  hoardings.setAttribute("uv", new T.Float32BufferAttribute(uvs, 2));
  hoardings.setIndex(indices);
  hoardings.computeVertexNormals();
  mesh(
    hoardings,
    material(0xffffff, { map: vinyl, roughness: 0.55, side: T.DoubleSide }),
  );

  for (let b of [blocks, trackside, luminous]) b.finish();
}

for (let { g, color, list } of Object.values(batches)) {
  let o = new T.InstancedMesh(g, material(color), list.length);
  list.forEach((m, i) => o.setMatrixAt(i, m));
  o.castShadow = true;
  o.receiveShadow = true;
  S.add(o);
}
