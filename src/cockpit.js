// Driver's-eye geometry lives in the car's local metre scale.
const driverEye = new V(0, 0.851, 0.063),
  driverLook = new V(0, -0.45, -15),
  driverFOV = 65;
const updateDriver = (() => {
  const cab = new T.Group(),
    shaft = new T.Group(),
    wheel = new T.Group();
  me.root.add(cab);
  cab.visible = false;
  cab.add(shaft);
  shaft.position.set(0, 0.634, -0.46);
  shaft.rotation.x = -0.408;
  shaft.add(wheel);
  // Isolate the enclosed cockpit without changing the exterior or rear-view camera.
  const hide = [],
    swaps = [];
  for (let o of me.root.children) {
    if (!o.isMesh) continue;
    let m = o.material;
    if (m === rubber || m === blackMat || (m.isMeshPhysicalMaterial && m.map)) {
      hide.push(o);
      continue;
    }
    if (m !== cf && !m.isMeshPhysicalMaterial) continue;
    let g = o.geometry,
      p = g.attributes.position,
      keep = [];
    for (let k = 0; k < p.count; k += 3) {
      let x = 0,
        y = 0,
        z = 0;
      for (let i = k; i < k + 3; i++) {
        x += p.getX(i) / 3;
        y += p.getY(i) / 3;
        z += p.getZ(i) / 3;
      }
      let interior =
        m === cf
          ? Math.abs(x) < 0.03 &&
            z < -0.724 &&
            z > -0.98 &&
            y > 0.6 &&
            y < 0.998
          : Math.abs(x) < 0.309 && y > 0.41 && z > -0.81 && z < 0.14;
      if (!interior) keep.push(k, k + 1, k + 2);
    }
    if (keep.length !== p.count) {
      let inside = g.clone();
      inside.setIndex(keep);
      swaps.push([o, g, inside]);
    }
  }
  const chunks = new Map();
  let parent = cab;
  const add = (mat, g, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => {
    if (g.index) g = g.toNonIndexed();
    g.rotateZ(rz);
    g.rotateY(ry);
    g.rotateX(rx);
    g.translate(x, y, z);
    if (!chunks.has(mat)) chunks.set(mat, []);
    chunks.get(mat).push(g);
  };
  function flush() {
    for (let [m, geo] of chunks) {
      let o = mesh(mergeGeometries(geo), m, parent);
      o.castShadow = false;
      o.receiveShadow = false;
    }
    chunks.clear();
  }
  const tube = (mat, r, ...pts) =>
    add(
      mat,
      new T.TubeGeometry(
        new T.CatmullRomCurve3(pts.map((p) => new V(...p))),
        Math.max(9, pts.length * 4),
        r,
        9,
        false,
      ),
    );
  const disc = (mat, x, y, z, r, d, n = 24) =>
    add(mat, new T.CylinderGeometry(r, r, d, n), x, y, z, pi / 2);
  const oval = (mat, x, y, z, w, h, d, a = 0, b = 0, c = 0) =>
    add(mat, new T.SphereGeometry(1, 20, 12).scale(w, h, d), x, y, z, a, b, c);
  const tile = (mat, x, y, z, w, h, d, a = 0, b = 0, c = 0) =>
    add(mat, new T.BoxGeometry(w, h, d), x, y, z, a, b, c);
  function slab(mat, x, y, z, w, h, d, r) {
    let path = new T.Shape(),
      l = -w / 2,
      R = w / 2,
      b = -h / 2,
      t = h / 2;
    path.moveTo(l + r, t);
    path.lineTo(R - r, t);
    path.quadraticCurveTo(R, t, R, t - r);
    path.lineTo(R, b + r);
    path.quadraticCurveTo(R, b, R - r, b);
    path.lineTo(l + r, b);
    path.quadraticCurveTo(l, b, l, b + r);
    path.lineTo(l, t - r);
    path.quadraticCurveTo(l, t, l + r, t);
    let g = new T.ExtrudeGeometry(path, {
      depth: d,
      bevelThickness: 0.0015,
      bevelSize: 0.0015,
      bevelSegments: 3,
      curveSegments: 5,
    });
    let uv = g.attributes.uv;
    for (let i = 0; i < uv.count; i++)
      uv.setXY(i, uv.getX(i) * 7, uv.getY(i) * 7);
    add(mat, g, x, y, z - d / 2);
  }
  const deep = material(0x06070a, { roughness: 0.75, side: T.DoubleSide }),
    trim = material(0x272932, { metalness: 0.58, roughness: 0.36 });
  const bright = material(0xa2a6ae, { roughness: 0.28, metalness: 0.72 });
  const red = paint(0xba0614),
    ochre = paint(0xffb411),
    white = material(0xe7e8eb, { roughness: 0.75 });
  let center = new T.MeshBasicMaterial({
    color: 0x151721,
    transparent: true,
    opacity: 0.34,
    depthWrite: false,
  });
  oval(cf, 0, 0.992, -0.763, 0.062, 0.024, 0.029);
  tube(
    center,
    0.014,
    [0, 0.712, -0.866],
    [0, 0.928, -0.795],
    [0, 0.995, -0.76],
  );
  tube(cf, 0.021, [0, 0.676, -0.872], [0, 0.695, -0.864], [0, 0.727, -0.851]);
  tile(deep, 0, 0.51, -0.8, 0.555, 0.36, 0.076);
  tile(deep, 0, 0.382, -0.344, 0.58, 0.048, 0.99);
  for (let f of [-1, 1]) {
    slab(deep, f * 0.181, 0.53, -0.605, 0.175, 0.242, 0.097, 0.031);
    tube(
      cf,
      0.008,
      [f * 0.1, 0.529, -0.517],
      [f * 0.145, 0.549, -0.548],
      [f * 0.169, 0.571, -0.555],
      [f * 0.21, 0.556, -0.534],
    );
    oval(rubber, 0.137 * f, 0.357, -0.269, 0.109, 0.071, 0.231);
    for (let j = 0; j < 3; j++) {
      disc(trim, f * (0.144 + j * 0.03), 0.584, -0.548, 0.009, 0.011, 12);
      disc(deep, f * (0.144 + j * 0.03), 0.584, -0.541, 0.005, 0.004, 6);
    }
  }
  tile(cf, 0, 0.52, -0.666, 0.53, 0.245, 0.09);
  tile(deep, 0, 0.489, -0.622, 0.33, 0.25, 0.068);
  tile(trim, 0, 0.522, -0.584, 0.24, 0.19, 0.05);
  tube(
    cf,
    0.029,
    [-0.281, 0.673, -0.618],
    [-0.235, 0.683, -0.729],
    [0, 0.689, -0.802],
    [0.235, 0.683, -0.729],
    [0.281, 0.673, -0.618],
  );
  disc(trim, 0, 0.639, -0.66, 0.042, 0.35);
  for (let f of [-1, 1]) {
    tile(deep, f * 0.302, 0.501, -0.375, 0.057, 0.374, 0.77);
    tube(
      cf,
      0.035,
      [f * 0.296, 0.668, -0.052],
      [f * 0.299, 0.666, -0.381],
      [f * 0.281, 0.673, -0.618],
      [f * 0.237, 0.684, -0.721],
    );
    tube(
      red,
      0.022,
      [f * 0.334, 0.695, -0.056],
      [f * 0.337, 0.692, -0.379],
      [f * 0.302, 0.693, -0.605],
      [f * 0.227, 0.704, -0.738],
      [f * 0.024, 0.693, -0.822],
    );
    tube(
      ochre,
      0.003,
      [f * 0.309, 0.705, -0.057],
      [f * 0.311, 0.705, -0.381],
      [f * 0.285, 0.701, -0.595],
      [f * 0.227, 0.71, -0.709],
    );
    tube(
      deep,
      0.024,
      [f * 0.275, 0.629, -0.038],
      [f * 0.277, 0.645, -0.377],
      [f * 0.264, 0.641, -0.619],
    );
    for (let i = 0; i < 6; i++)
      oval(bright, f * 0.289, 0.698, -0.25 - i * 0.064, 0.004, 0.002, 0.004);
  }
  flush();
  parent = wheel;
  slab(cf, 0, 0.001, 0, 0.225, 0.174, 0.025, 0.021);
  slab(deep, 0, 0.021, 0.015, 0.154, 0.1, 0.009, 0.009);
  slab(trim, 0, 0.023, 0.022, 0.138, 0.081, 0.004, 0.004);
  slab(deep, 0, 0.08, 0.014, 0.153, 0.015, 0.006, 0.005);
  const fabricTex = texture(256, 256, (c) => {
    for (let y = 0; y < 256; y += 2)
      for (let x = 0; x < 256; x += 2) {
        let v = 165 + Math.random() * 90;
        c.fillStyle = "rgb(" + v + "," + v + "," + v + ")";
        c.fillRect(x, y, 2, 2);
      }
  });
  fabricTex.repeat.set(3, 2);
  const suit = material(0xd31419, { map: fabricTex, roughness: 0.88 }),
    suede = material(0x101117, { map: fabricTex, roughness: 0.97 });

  const colors = [
    0x14daed, 0xff2838, 0xffb500, 0x65f439, 0x3381ff, 0xf4f4f0,
  ].map((h) => material(h, { roughness: 0.34 }));
  const dialTexture = texture(256, 256, (c) => {
    c.translate(128, 128);
    c.fillStyle = "#141519";
    c.fillRect(-128, -128, 256, 256);
    for (let i = 0; i < 12; i++) {
      c.fillStyle = ["#32bbfa", "#fffffc", "#ffb820", "#f14220"][(i / 3) | 0];
      c.fillRect(-20, -125, 40, 11);
      c.font = "bold 32px monospace";
      c.textAlign = "center";
      c.fillText(i + 1, 0, -79);
      c.rotate(pi / 6);
    }
  });
  const dial = material("white", { map: dialTexture });
  for (let i = -1; i <= 1; i++) {
    let x = i * 0.055,
      y = -0.052;
    disc(dial, x, y, 0.016, 0.024, 0.003);
    disc(trim, x, y, 0.021, 0.014, 0.01, 14);
    disc(deep, x, y, 0.027, 0.011, 0.003, 12);
    tile(colors[2 - i], x, y, 0.03, 0.005, 0.022, 0.004, 0, 0, i * 1.05 - 0.47);
  }
  for (let f of [-1, 1]) {
    let X = (n) => n * f;
    tube(
      cf,
      0.014,
      [X(0.095), 0.065, 0],
      [X(0.127), 0.074, 0],
      [X(0.152), 0.063, 0],
      [X(0.156), -0.04, 0],
      [X(0.13), -0.071, 0],
      [X(0.1), -0.063, 0],
    );
    tube(
      suede,
      0.021,
      [X(0.146), 0.065, 0.001],
      [X(0.151), 0.035, 0.001],
      [X(0.147), -0.045, 0.002],
      [X(0.129), -0.065, 0],
    );
    slab(trim, X(0.118), 0.012, -0.034, 0.049, 0.108, 0.004, 0.012);
    for (let i = 0; i < 5; i++) {
      let y = 0.064 - i * 0.031,
        x = X(0.093);
      disc(trim, x, y, 0.016, 0.012, 0.006);
      disc(rubber, x, y, 0.02, 0.01, 0.005);
      disc(colors[(i + (f < 0 ? 0 : 3)) % 6], x, y, 0.024, 0.0082, 0.006);
      if (i % 2) tile(white, x, y, 0.0275, 0.008, 0.0013, 0.001);
      if (i == 1) tile(white, x, y, 0.0275, 0.0013, 0.008, 0.001);
    }
    for (let i = 0; i < 3; i++) {
      let y = 0.065 - i * 0.07;
      disc(bright, X(0.076), y, 0.021, 0.0027, 0.003);
      disc(deep, X(0.076), y, 0.023, 0.0015, 0.001, 6);
    }
    // Four wrapped fingers with individually sewn panels, wrist reinforcement and a bent thumb.
    for (let j = 0; j < 4; j++) {
      let y = 0.041 - j * 0.022,
        x = 0.161 - Math.pow(j - 1.5, 2) * 0.002;
      tube(
        suede,
        0.0115,
        [X(x - 0.034), y, -0.021],
        [X(x), y, -0.028],
        [X(x + 0.013), y, -0.011],
        [X(x + 0.011), y, 0.009],
      );
      tube(
        suit,
        0.011,
        [X(x + 0.012), y, -0.009],
        [X(x + 0.014), y + 0.001, 0.008],
        [X(x + 0.002), y, 0.023],
        [X(x - 0.016), y - 0.003, 0.029],
      );
      tube(
        white,
        0.0011,
        [X(x + 0.024), y, -0.008],
        [X(x + 0.024), y, 0.009],
        [X(x + 0.011), y, 0.028],
      );
    }
    oval(
      suede,
      X(0.157),
      0.003,
      0.028,
      0.038,
      0.055,
      0.024,
      0.22,
      f * 0.12,
      f * 0.12,
    );
    oval(
      suit,
      X(0.162),
      0.001,
      0.043,
      0.035,
      0.051,
      0.021,
      0.18,
      f * 0.1,
      f * 0.15,
    );
    oval(suit, X(0.16), -0.036, 0.067, 0.038, 0.044, 0.056, 0.52, f * 0.11);
    oval(suede, X(0.132), 0.012, 0.038, 0.016, 0.034, 0.018, -0.6, 0, f * 0.45);
    tube(
      suit,
      0.013,
      [X(0.149), -0.006, 0.048],
      [X(0.135), 0.013, 0.05],
      [X(0.122), 0.03, 0.034],
      [X(0.125), 0.043, 0.02],
    );
    oval(suit, X(0.125), 0.043, 0.02, 0.013, 0.013, 0.014);
    tube(
      white,
      0.0016,
      [X(0.13), 0.048, 0.031],
      [X(0.131), 0.034, 0.044],
      [X(0.14), 0.016, 0.061],
      [X(0.153), -0.009, 0.064],
    );
    tube(
      deep,
      0.004,
      [X(0.187), 0.026, 0.051],
      [X(0.177), 0.015, 0.062],
      [X(0.176), -0.013, 0.062],
      [X(0.185), -0.044, 0.085],
    );
    tube(
      white,
      0.0023,
      [X(0.179), 0.037, 0.051],
      [X(0.166), 0.018, 0.064],
      [X(0.164), -0.009, 0.067],
      [X(0.178), -0.041, 0.093],
    );
    tube(
      suit,
      0.041,
      [X(0.159), -0.033, 0.073],
      [X(0.164), -0.058, 0.103],
      [X(0.17), -0.099, 0.132],
    );
    tube(
      suede,
      0.044,
      [X(0.166), -0.073, 0.109],
      [X(0.17), -0.092, 0.13],
      [X(0.174), -0.112, 0.147],
    );

    for (let k = 0; k < 3; k++) {
      let x = 0.156 + k * 0.01;
      tube(
        white,
        0.0021,
        [X(x), -0.063, 0.154],
        [X(x + 0.006), -0.068, 0.164],
        [X(x + 0.008), -0.074, 0.171],
      );
    }
    oval(suede, X(0.16), -0.012, 0.077, 0.026, 0.019, 0.014, -0.91);
    for (let k = -1; k <= 1; k++) {
      tube(
        white,
        0.0018,
        [X(0.146), -0.023 + k * 0.004, 0.091 - k * 0.007],
        [X(0.16), -0.017 + k * 0.004, 0.093 - k * 0.007],
        [X(0.173), -0.023 + k * 0.004, 0.091 - k * 0.007],
      );
    }
  }
  flush();
  // Forearms join the wrists to elbows below the rim, independently of wheel angle.
  let arms = [];
  for (let f of [-1, 1]) {
    let arm = new T.Group();
    cab.add(arm);
    const b = mesh(new T.CylinderGeometry(0.064, 0.042, 1, 32), suit, arm);
    b.position.y = 0.5;
    for (let [y, r, clr, h] of [
      [0.07, 0.046, suede, 0.11],
      [0.117, 0.047, white, 0.018],
      [0.13, 0.048, suede, 0.016],
      [0.185, 0.048, deep, 0.033],
      [0.27, 0.05, suede, 0.013],
    ]) {
      let band = mesh(new T.CylinderGeometry(r, r, h, 32), clr, arm);
      band.position.y = y;
    }
    let pos = new V(),
      wrist = new V(f * 0.174, -0.105, 0.142),
      elbow = new V(f * 0.23, 0.344, -0.002);
    arms.push(() => {
      pos
        .copy(wrist)
        .applyQuaternion(wheel.quaternion)
        .applyQuaternion(shaft.quaternion)
        .add(shaft.position);
      arm.position.copy(pos);
      pos.subVectors(elbow, pos);
      arm.scale.y = pos.length();
      arm.quaternion.setFromUnitVectors(arm.up, pos.normalize());
    });
  }
  const leds = texture(512, 32, () => {}),
    lcd = texture(512, 256, () => {});
  const screen = (map, w, h, y, z) => {
    map.generateMipmaps = false;
    map.minFilter = T.LinearFilter;
    map.anisotropy = 1;
    const o = mesh(
      new T.PlaneGeometry(w, h),
      new T.MeshBasicMaterial({ map, transparent: true }),
      wheel,
    );
    o.position.set(0, y, z);
  };
  screen(lcd, 0.133, 0.074, 0.023, 0.0275);
  screen(leds, 0.15, 0.011, 0.08, 0.02);
  const d = lcd.image.getContext("2d"),
    lights = leds.image.getContext("2d");
  function label(t, x, y, size, col = "#f8ffff", font = "Arial") {
    d.fillStyle = col;
    d.font = "bold " + size + "px " + font;
    d.textAlign = "center";
    d.textBaseline = "middle";
    d.fillText(t, x, y);
  }
  let nextUpdate = 0;
  return (visible, now, gear, rpm) => {
    if (visible !== cab.visible) {
      cab.visible = visible;
      for (let o of hide) o.visible = !visible;
      for (let [o, g, inside] of swaps) o.geometry = visible ? inside : g;
      nextUpdate = 0;
    }
    if (!visible) return;
    wheel.rotation.z = -cl(
      (me.steerAngle ?? steer * 0.115) * 10.5,
      -1.61,
      1.61,
    );
    for (let a of arms) a();
    if (now < nextUpdate) return;
    nextUpdate = now + 39;
    let fraction = cl(rpm, 0, 1),
      rpmValue = Math.round(
        (gear === 1 ? 0.23 + 0.77 * fraction : 0.69 + 0.31 * fraction) * 12100,
      );
    lights.clearRect(0, 0, 512, 32);
    for (let j = 0; j < 15; j++) {
      let lit = j === 0 || fraction * 15 > j;
      lights.fillStyle = lit
        ? j < 5
          ? "#5aff48"
          : j < 10
            ? "#ff110a"
            : "#468dff"
        : "#383f48";
      lights.shadowColor = lights.fillStyle;
      lights.shadowBlur = lit ? 8 : 0;
      lights.beginPath();
      lights.arc(18 + j * 34, 16, 10, 0, pi * 2);
      lights.fill();
    }
    leds.needsUpdate = true;
    let speed = Math.round(me.v * 3.6);
    d.fillStyle = "#090d13";
    d.fillRect(0, 0, 512, 256);
    d.fillStyle = "#243748";
    d.fillRect(0, 0, 512, 49);
    d.fillStyle = "#172732";
    d.fillRect(177, 53, 158, 151);
    d.fillStyle = "#192631";
    d.fillRect(0, 208, 512, 48);
    label("P" + rank(), 41, 25, 38, "#c8ff3b");
    label(
      time(Math.max(0, clock - lapStart)),
      255,
      25,
      40,
      "#ecffff",
      "monospace",
    );
    label("L" + Math.min(raceLaps, lap), 470, 25, 38, "#c8ff3b");
    label(gear, 255, 139, 169, fraction > 0.9 ? "#ff574e" : "#ffffff");
    label("KM/H", 89, 86, 29, "#5ee3f0");
    label(speed, 89, 150, 81);
    label("RPM", 425, 86, 29, "#5ee3f0");
    label(rpmValue, 425, 147, 54);
    let brakeTravel = 152 * cl(me.brake ?? me.brake, 0, 1);
    d.fillStyle = "#ff493a";
    d.fillRect(166 - brakeTravel, 220, brakeTravel, 22);
    d.fillStyle = "#55fa6b";
    d.fillRect(346, 220, 152 * cl(me.throttle ?? me.throttle, 0, 1), 22);
    label("A P E X", 256, 234, 30);
    lcd.needsUpdate = true;
  };
})();
