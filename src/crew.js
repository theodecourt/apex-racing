// The stop is sampled by service time. Matrices are in pitBase local coordinates.
// All landmarks are metres and use -Z for forward travel. No tween history is
// needed, so scrubbing or pausing the sequence leaves the tools on their marks.
const drawCrew = (() => {
  const crew = new T.Group();
  crew.name = "VELOCE | Equipe de parada";
  pitBase.add(crew);
  crew.visible = false;
  const P = (x = 0, y = 0, z = 0) => new V(x, y, z),
    Q = () => new T.Quaternion();
  const X = P(1),
    Y = P(0, 1),
    Z = P(0, 0, 1),
    unit = P(1, 1, 1),
    id = Q();
  const turn = (angle, axis = Y) => Q().setFromAxisAngle(axis, angle);
  const mix = (a, b, t) => a + (b - a) * t;
  function ramp(lo, hi, t) {
    let a = cl((t - lo) / (hi - lo), 0, 1);
    return a * a * (3 - 2 * a);
  }
  const lerp = (a, b, w) => a.clone().lerp(b, w);
  const shift = (p, v, k) => p.clone().addScaledVector(v, k);
  const relative = (p, r, x, y, z) => P(x, y, z).applyQuaternion(r).add(p);
  const between = (p, b) => b.clone().sub(p);
  const orient = (p, b) => Q().setFromUnitVectors(Y, between(p, b).normalize());
  const yawTo = (p, b) => Math.atan2(b.x - p.x, b.z - p.z);
  const delta = (a, b) => Math.atan2(Math.sin(b - a), Math.cos(b - a));
  const batches = [],
    mat4 = new T.Matrix4();
  const soft = material(0xffffff, {
    vertexColors: true,
    roughness: 0.79,
    metalness: 0.025,
    side: T.DoubleSide,
  });
  const steel = material(0xffffff, {
    vertexColors: true,
    roughness: 0.31,
    metalness: 0.64,
    side: T.DoubleSide,
  });
  const enamel = material(0xffffff, {
    vertexColors: true,
    roughness: 0.26,
    metalness: 0.31,
    side: T.DoubleSide,
  });
  const smoked = material(0x1a2738, {
    roughness: 0.115,
    metalness: 0.86,
    envMapIntensity: 1.85,
    side: T.DoubleSide,
  });
  const red = 0xd50617,
    scarlet = 0xf21426,
    ruby = 0x910311,
    night = 0x0d1016,
    charcoal = 0x222633,
    graphite = 0x333743,
    black = 0x07080b,
    cream = 0xf2f1e9,
    gold = 0xffb12a,
    nickel = 0xb7bfd0,
    iron = 0x545b65;
  // Instance each articulated component as a unit. The crew shares helmets,
  // tools, body parts, labels and boots rather than individual draw calls.
  function batch(name, geometry, mat = soft, max = 16, cast = true) {
    const obj = new T.InstancedMesh(geometry, mat, max);
    obj.name = name;
    obj.count = 0;
    obj.frustumCulled = false;
    obj.castShadow = cast;
    obj.receiveShadow = cast;
    obj.instanceMatrix.setUsage(T.DynamicDrawUsage);
    crew.add(obj);
    batches.push(obj);
    return (p, r = id, s = unit) => {
      obj.setMatrixAt(obj.count++, mat4.compose(p, r, s));
    };
  }
  let bits = [];
  function add(g, c, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) {
    if (g.index) g = g.toNonIndexed();
    if (rx) g.rotateX(rx);
    if (ry) g.rotateY(ry);
    if (rz) g.rotateZ(rz);
    g.translate(x, y, z);
    if (c != null) {
      let col = new T.Color(c),
        a = new Float32Array(g.attributes.position.count * 3);
      for (let i = 0; i < a.length; i += 3) col.toArray(a, i);
      g.setAttribute("color", new T.BufferAttribute(a, 3));
    }
    bits.push(g);
  }
  const box = (c, x, y, z, w, h, d, ...rot) =>
    add(new T.BoxGeometry(w, h, d), c, x, y, z, ...rot);
  const ell = (c, x, y, z, w, h, d, ...rot) =>
    add(new T.SphereGeometry(1, 16, 10).scale(w, h, d), c, x, y, z, ...rot);
  const cyl = (c, x, y, z, r, h, axis = "y", n = 16) =>
    add(
      new T.CylinderGeometry(r, r, h, n),
      c,
      x,
      y,
      z,
      axis === "z" ? pi * 0.5 : 0,
      0,
      axis === "x" ? pi * 0.5 : 0,
    );
  const pipe = (c, r, ...pts) =>
    add(
      new T.TubeGeometry(
        new T.CatmullRomCurve3(pts.map((v) => P(...v))),
        Math.max(4, pts.length * 2),
        r,
        6,
        false,
      ),
      c,
    );
  function bake(...args) {
    let g = mergeGeometries(bits);
    bits = [];
    return batch(args[0], g, ...args.slice(1));
  }
  // Tailored cross sections, shoulder pads, elastic cuffs and slight ridges
  // in high-flex regions keep the overalls from reading as rigid cylinders.
  function tailor(rows, color, n = 18, wrinkles = 0, vertical = 1) {
    const v = [],
      u = [],
      col = [],
      idx = [],
      tint = new T.Color();
    for (let j = 0; j < rows.length; j++) {
      const [h, w, d = w, z = 0, fold = 0] = rows[j];
      for (let i = 0; i <= n; i++) {
        let a = (i * pi * 2) / n,
          X = Math.cos(a),
          Z = Math.sin(a);
        let rip = fold * (0.72 + 0.28 * Math.sin(4 * a + j));
        let y =
          vertical *
          (h + wrinkles * Math.sin(2 * a + 1.7 * j) * Math.abs(fold));
        v.push(X * (w + rip), y, z + Z * (d + rip));
        u.push(i / n, j / (rows.length - 1));
        tint.set(typeof color === "function" ? color(h, X, Z, j, i) : color);
        tint.multiplyScalar(1 + fold * 16 + 0.035 * Math.sin(6 * a + j * 0.47));
        col.push(tint.r, tint.g, tint.b);
        if (i && j) {
          let k = j * (n + 1) + i;
          idx.push(k - n - 2, k - 1, k - n - 1, k - n - 1, k - 1, k);
        }
      }
    }
    const g = new T.BufferGeometry();
    g.setAttribute("position", new T.Float32BufferAttribute(v, 3));
    g.setAttribute("color", new T.Float32BufferAttribute(col, 3));
    g.setAttribute("uv", new T.Float32BufferAttribute(u, 2));
    g.setIndex(idx);
    g.computeVertexNormals();
    add(g);
  }
  const two = [-1, 1];
  const flatLabel = (text, w, h, bg = "#12141a", fg = "#ffffff", size = 90) => {
    let tex = makePanel(text, bg, fg, size, Math.round((128 * w) / h), 128);
    return material("white", { map: tex, roughness: 0.53, side: T.DoubleSide });
  };
  const teamLabel = flatLabel("V E L O C E", 0.304, 0.065),
    sponsorTag = flatLabel("///  APEX", 0.146, 0.045, "#d30819", "#ffffff", 94);
  const curvedTag = new T.PlaneGeometry(0.273, 0.057, 12, 1);
  const posTag = curvedTag.attributes.position;
  for (let k = 0; k < posTag.count; k++) {
    const x = posTag.getX(k);
    posTag.setZ(k, -0.041 * (x / 0.1365) ** 2);
  }
  curvedTag.computeVertexNormals();
  const labelBack = batch("Nome da equipe", curvedTag, teamLabel, 16, false);
  const labelChest = batch(
    "Patrocínio",
    new T.PlaneGeometry(0.146, 0.045),
    sponsorTag,
    32,
    false,
  );
  const brow = batch(
    "Faixa da viseira",
    new T.PlaneGeometry(0.127, 0.024),
    teamLabel,
    16,
    false,
  );
  const numeral = batch(
    "Identificação do carro",
    new T.PlaneGeometry(0.072, 0.062),
    flatLabel("11", 0.072, 0.062, "#161820", "#ffffff", 112),
    16,
    false,
  );
  // Torso starts at hip midpoint. Front of the uniform points along local +Z.
  tailor(
    [
      [-0.064, 0.113, 0.078],
      [-0.029, 0.154, 0.103],
      [0.026, 0.169, 0.122],
      [0.078, 0.152, 0.112],
      [0.105, 0.147, 0.112],
      [0.118, 0.155, 0.113, 0, 0.004],
      [0.148, 0.159, 0.115, 0, -0.004],
      [0.167, 0.156, 0.12, 0, 0.004],
      [0.2, 0.159, 0.124, 0, -0.002],
      [0.243, 0.165, 0.121],
      [0.295, 0.174, 0.125, -0.003],
      [0.363, 0.188, 0.132, -0.003],
      [0.414, 0.201, 0.127, -0.003],
      [0.45, 0.201, 0.115, -0.002],
      [0.472, 0.179, 0.1],
      [0.5, 0.128, 0.094],
      [0.514, 0.075, 0.067],
    ],
    (y, x, z) =>
      y < 0.1
        ? night
        : y < 0.13
          ? charcoal
          : Math.abs(x) > 0.86
            ? night
            : y > 0.374 && y < 0.465
              ? scarlet
              : y > 0.265 && y < 0.37
                ? night
                : red,
    26,
    0.72,
  );
  ell(night, 0, 0.006, 0, 0.17, 0.097, 0.126);
  cyl(charcoal, 0, 0.498, 0, 0.093, 0.041);
  cyl(night, 0, 0.55, 0.006, 0.071, 0.099);
  pipe(
    night,
    0.005,
    [0, 0.123, 0.111],
    [0, 0.283, 0.123],
    [0, 0.405, 0.127],
    [0, 0.489, 0.09],
  );
  for (let f of two) {
    pipe(
      gold,
      0.0031,
      [0.118 * f, 0.146, 0.081],
      [0.141 * f, 0.266, 0.079],
      [0.156 * f, 0.378, 0.079],
      [0.179 * f, 0.449, 0.064],
    );
    pipe(
      cream,
      0.005,
      [0.112 * f, 0.148, -0.085],
      [0.135 * f, 0.261, -0.085],
      [0.146 * f, 0.372, -0.093],
      [0.177 * f, 0.446, -0.065],
    );
    ell(red, 0.191 * f, 0.421, 0, 0.083, 0.091, 0.094);
    box(night, f * 0.141, 0.097, 0.017, 0.046, 0.079, 0.09);
    box(nickel, f * 0.146, 0.108, 0.062, 0.034, 0.011, 0.006);
  }
  pipe(
    gold,
    0.004,
    [-0.159, 0.365, -0.079],
    [0, 0.36, -0.139],
    [0.159, 0.365, -0.079],
  );
  box(iron, 0, 0.107, 0.119, 0.049, 0.029, 0.008);
  const torso = bake("Macacão");
  // Full-face helmets. A separate glossy visor receives the same environment
  // highlights as the car. Side pivots, vents and a chin bar remain opaque.
  tailor(
    [
      [-0.136, 0.06, 0.082, 0.026],
      [-0.118, 0.109, 0.128, 0.038],
      [-0.079, 0.131, 0.159, 0.022],
      [-0.029, 0.142, 0.163, 0.012],
      [0.024, 0.141, 0.158, 0.002],
      [0.078, 0.129, 0.138, -0.004],
      [0.114, 0.102, 0.115, -0.009],
      [0.141, 0.059, 0.066, -0.009],
      [0.152, 0, 0, -0.009],
    ],
    (y, x, z) =>
      y < -0.112
        ? black
        : y < -0.076
          ? ruby
          : Math.abs(x) < 0.42 && y > 0.025
            ? night
            : Math.abs(x) < 0.56 && y > 0.025
              ? cream
              : y > 0.113
                ? red
                : scarlet,
    28,
  );
  ell(night, 0, -0.056, 0.166, 0.097, 0.021, 0.022);
  for (let f of two) {
    cyl(charcoal, 0.136 * f, 0.006, 0.023, 0.047, 0.015, "x");
    cyl(iron, 0.144 * f, 0.005, 0.024, 0.026, 0.012, "x");
    cyl(gold, 0.152 * f, 0.005, 0.024, 0.016, 0.005, "x", 8);
    pipe(
      black,
      0.008,
      [0.115 * f, -0.044, 0.08],
      [0.092 * f, -0.077, 0.126],
      [0.028 * f, -0.095, 0.167],
    );
    pipe(
      cream,
      0.004,
      [0.129 * f, -0.039, 0.068],
      [0.084 * f, -0.063, 0.15],
      [0.034 * f, -0.069, 0.178],
    );
    pipe(
      night,
      0.008,
      [0.082 * f, 0.114, 0.067],
      [0.066 * f, 0.128, 0.022],
      [0.054 * f, 0.128, -0.072],
    );
  }
  box(night, 0, -0.095, 0.168, 0.064, 0.019, 0.014);
  box(gold, 0, -0.095, 0.178, 0.042, 0.004, 0.005);
  ell(black, 0, 0.001, 0.025, 0.142, 0.083, 0.158);
  ell(graphite, 0, 0.027, -0.146, 0.082, 0.04, 0.019);
  const helmet = bake("Capacete", enamel);
  const visor = batch(
    "Viseira",
    new T.SphereGeometry(1, 28, 12)
      .scale(0.144, 0.063, 0.151)
      .translate(0, 0.003, 0.042),
    smoked,
  );
  // Limb pieces run along positive Y, length normalised to one. Distances
  // are scaled only along the long axis by the two-bone solver.
  function sleeve(upper) {
    let rad = upper ? 0.079 : 0.066;
    tailor(
      [
        [0, rad * 0.84],
        [0.1, rad],
        [0.22, rad * 1.045],
        [0.3, rad, rad, 0, 0.004],
        [0.44, rad * 0.96, rad, 0, -0.004],
        [0.54, rad * 0.97, rad * 0.97, 0, 0.004],
        [0.65, rad * 0.92, rad * 0.98, 0, -0.003],
        [0.73, rad * 0.9, rad * 0.88, 0, 0.005],
        [0.79, rad * 0.88, rad * 0.91, 0, -0.003],
        [0.88, rad * 0.88],
        [0.96, rad * 0.81],
        [1, rad * 0.8],
      ],
      (h, x, z) =>
        upper
          ? h < 0.28
            ? red
            : h < 0.44
              ? cream
              : h < 0.55
                ? night
                : h < 0.74
                  ? red
                  : charcoal
          : h < 0.25
            ? charcoal
            : h < 0.54
              ? red
              : h < 0.66
                ? gold
                : night,
      14,
      2.25,
    );
    ell(upper ? red : charcoal, 0, 0.025, 0, rad * 0.97, 0.235, rad * 0.97);
    ell(upper ? charcoal : night, 0, 0.985, 0, rad * 0.81, 0.17, rad * 0.81);
    return bake(upper ? "Braço" : "Antebraço", soft, 32);
  }
  const bicep = sleeve(true),
    forearm = sleeve(false);
  function trouser(thigh) {
    let r = thigh ? 0.102 : 0.083;
    tailor(
      [
        [0, r * 0.83],
        [0.07, r],
        [0.17, r * 1.05],
        [0.24, r],
        [0.42, r, r * 0.97, 0, 0.003],
        [0.54, r * 0.94, r * 0.97, 0, -0.004],
        [0.62, r * 0.94, r * 0.9, 0, 0.004],
        [0.74, r * 0.89, r * 0.98, 0, -0.003],
        [0.83, r * 0.83, r * 0.91, 0, 0.005],
        [0.91, r * 0.81],
        [1, r * 0.78],
      ],
      (h, x, z) =>
        thigh
          ? Math.abs(x) > 0.93 && h < 0.75
            ? ruby
            : h > 0.76
              ? black
              : charcoal
          : h > 0.62 && h < 0.75
            ? red
            : h < 0.22
              ? black
              : night,
      14,
      2.31,
    );
    ell(thigh ? charcoal : night, 0, 0.041, 0, r, 0.21, r);
    ell(black, 0, 0.99, 0, r * 0.8, 0.17, r * 0.8);
    return bake(thigh ? "Coxa" : "Perna", soft, 32);
  }
  const thigh = trouser(true),
    shin = trouser(false);
  ell(black, 0, 0, 0.023, 0.092, 0.092, 0.083);
  ell(graphite, 0, 0, 0.078, 0.068, 0.071, 0.032);
  for (let h of [-0.026, 0, 0.026])
    box(night, 0, h, 0.109, 0.088, 0.005, 0.004);
  const pad = bake("Joelheiras", soft, 32);
  // Glove local +Y points towards the fingers. The palm curls towards +Z.
  ell(night, 0, -0.025, 0, 0.045, 0.065, 0.036);
  ell(charcoal, 0, 0.006, -0.021, 0.047, 0.043, 0.019);
  box(red, 0, -0.045, -0.024, 0.069, 0.016, 0.014);
  for (let i = 0; i < 4; i++) {
    let x = (i - 1.5) * 0.021,
      h = 0.039 + 0.007 * Math.sin(i * 0.98);
    ell(black, x, h, 0.006, 0.012, 0.037, 0.018, 0.39);
    ell(night, x, h + 0.021, 0.023, 0.011, 0.021, 0.013, 0.89);
    box(iron, x, h, -0.009, 0.014, 0.01, 0.005);
  }
  ell(night, 0.038, -0.001, 0.029, 0.017, 0.039, 0.021, 0.59, 0, 0.35);
  const glove = bake("Luvas", soft, 32);
  ell(black, 0, -0.018, 0.05, 0.066, 0.059, 0.146);
  ell(charcoal, 0, 0.005, 0.014, 0.063, 0.078, 0.094);
  ell(black, 0, -0.062, 0.045, 0.068, 0.021, 0.15);
  ell(red, 0, -0.047, 0.047, 0.066, 0.013, 0.148);
  for (let f of two) {
    pipe(
      cream,
      0.004,
      [f * 0.06, 0.015, -0.013],
      [f * 0.062, -0.014, 0.005],
      [f * 0.056, -0.032, 0.115],
    );
    pipe(
      red,
      0.007,
      [f * 0.054, 0.037, -0.036],
      [f * 0.06, 0.018, 0.014],
      [f * 0.054, -0.003, 0.079],
    );
  }
  const boot = bake("Botas", soft, 32);
  // Contact shadows remain visible under the garage roof and in rain.
  let aoMaterial = new T.MeshBasicMaterial({
    map: shadow,
    transparent: true,
    opacity: 0.5,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -1,
  });
  const shade = batch(
    "Contato",
    new T.PlaneGeometry(1, 1).rotateX(-pi / 2),
    aoMaterial,
    112,
    false,
  );
  function ao(p, w, d, y = 0.025) {
    shade(P(p.x, y, p.z), id, P(w, 1, d));
  }
  // Analytic chain solver. A pole fixes the side of the bend, while the
  // measured end point stays attached to the tyre, tool or floor.
  function chain(A, B, pole, h, k, upper, lower) {
    let axis = between(A, B),
      len = axis.length();
    axis.normalize();
    pole.addScaledVector(axis, -pole.dot(axis)).normalize();
    let mid = cl(
      (len * len + h * h - k * k) / (2 * Math.max(0.001, len)),
      len * 0.26,
      len * 0.65,
    );
    let bend = Math.sqrt(Math.max(0.00015, h * h - mid * mid));
    let joint = shift(A, axis, mid).addScaledVector(pole, bend);
    upper(A, orient(A, joint), P(1, A.distanceTo(joint), 1));
    lower(joint, orient(joint, B), P(1, joint.distanceTo(B), 1));
    return joint;
  }
  function human(hip, angle, lean, aim, hands, feet, kneel = false) {
    const yaw = turn(angle),
      r = yaw.clone().multiply(turn(lean, X)),
      right = X.clone().applyQuaternion(yaw),
      front = Z.clone().applyQuaternion(yaw);
    torso(hip, r);
    labelBack(relative(hip, r, 0, 0.314, -0.14), r.clone().multiply(turn(pi)));
    labelChest(relative(hip, r, 0.078, 0.307, 0.13), r);
    labelChest(
      relative(hip, r, 0, 0.203, -0.132),
      r.clone().multiply(turn(pi)),
    );
    numeral(relative(hip, r, -0.074, 0.305, 0.13), r);
    let head = relative(hip, r, 0, 0.66, 0.046),
      to = between(head, aim).normalize();
    let gaze = turn(
      angle + cl(delta(angle, yawTo(head, aim)), -0.79, 0.79),
    ).multiply(turn(cl(Math.asin(-to.y), lean - 0.66, lean + 0.62), X));
    helmet(head, gaze);
    visor(head, gaze);
    brow(
      relative(head, gaze, 0, 0.066, 0.157),
      gaze.clone().multiply(turn(-0.32, X)),
    );
    ao(hip, 0.86, 0.85);
    if (between(hands[0], hands[1]).dot(right) < 0) hands.reverse();
    if (between(feet[0], feet[1]).dot(right) < 0) feet.reverse();
    for (let i = 0; i < 2; i++) {
      let f = two[i],
        shoulder = relative(hip, r, 0.192 * f, 0.422, 0);
      let elbow = chain(
        shoulder,
        hands[i],
        shift(P(0, -0.73, 0), right, f * 0.64).addScaledVector(front, -0.36),
        0.31,
        0.354,
        bicep,
        forearm,
      );
      glove(hands[i], orient(elbow, hands[i]));
      const leg = relative(hip, yaw, 0.102 * f, -0.004, 0),
        foot = feet[i];
      let down = kneel && foot.y < 0.081;
      let knee = chain(
        leg,
        foot,
        shift(front, right, f * (down ? 0.13 : 0.38)).addScaledVector(
          Y,
          down ? -1.4 : 0,
        ),
        0.43,
        0.431,
        thigh,
        shin,
      );
      pad(knee, yaw.clone().multiply(turn(down ? 1.18 : 0.29, X)));
      boot(
        foot,
        yaw
          .clone()
          .multiply(turn(f * 0.17))
          .multiply(turn(down ? 0.01 : 0, X)),
      );
      ao(foot, 0.35, 0.44);
      if (down) ao(knee, 0.39, 0.4);
    }
  }
  // Air tools, quick-release sockets and the fixed brake bells.
  cyl(iron, 0.215, 0, 0, 0.079, 0.221, "x");
  cyl(night, 0.314, 0, 0, 0.075, 0.052, "x");
  cyl(iron, 0.078, 0, 0, 0.042, 0.08, "x");
  cyl(black, 0.146, 0, 0, 0.069, 0.058, "x");
  cyl(red, 0.206, 0, 0, 0.081, 0.095, "x");
  cyl(cream, 0.257, 0, 0, 0.082, 0.012, "x");
  for (let d of [0.101, 0.145, 0.279, 0.299])
    cyl(graphite, d, 0, 0, 0.08, 0.008, "x");
  box(night, 0.288, -0.094, 0, 0.053, 0.181, 0.05, 0, 0, 0.12);
  box(gold, 0.255, -0.083, 0, 0.024, 0.036, 0.021);
  cyl(night, 0.142, 0, 0, 0.021, 0.247, "z");
  const tool = bake("Chave pneumática", steel, 4);
  cyl(nickel, 0.034, 0, 0, 0.057, 0.074, "x", 10);
  box(gold, 0.036, 0.057, 0, 0.047, 0.003, 0.014);
  const socket = bake("Soquete", steel, 4);
  cyl(iron, 0, 0, 0, 0.145, 0.077, "x", 32);
  cyl(charcoal, 0.031, 0, 0, 0.128, 0.062, "x", 32);
  cyl(nickel, 0.074, 0, 0, 0.079, 0.054, "x", 28);
  cyl(iron, 0.129, 0, 0, 0.043, 0.124, "x");
  for (let i = 0; i < 12; i++) {
    let a = (i * pi) / 6;
    cyl(
      black,
      0.065,
      0.102 * Math.sin(a),
      0.102 * Math.cos(a),
      0.008,
      0.006,
      "x",
      8,
    );
    if (i % 2 === 0)
      cyl(
        nickel,
        0.113,
        0.063 * Math.sin(a),
        0.063 * Math.cos(a),
        0.008,
        0.035,
        "x",
        8,
      );
  }
  box(ruby, 0, 0.041, 0.123, 0.12, 0.137, 0.05);
  const rotor = bake("Disco de freio", steel, 4);
  cyl(iron, 0, 0, 0, 0.064, 0.031, "x", 10);
  cyl(nickel, 0.0165, 0, 0, 0.045, 0.014, "x", 8);
  cyl(black, 0.0236, 0, 0, 0.035, 0.006, "x", 10);
  box(gold, 0.027, 0.023, 0, 0.004, 0.039, 0.008);
  const nut = bake("Porca cativa", steel, 8);
  const hose = batch(
    "Mangueira",
    new T.CylinderGeometry(0.011, 0.011, 1, 7),
    blackMat,
    128,
    false,
  );
  const indicator = batch(
    "Confirmação",
    new T.SphereGeometry(0.021, 10, 6),
    new T.MeshBasicMaterial({ color: new T.Color(0.08, 3, 0.17) }),
    4,
    false,
  );
  const endFitting = batch(
    "Conexões",
    new T.CylinderGeometry(0.021, 0.021, 0.073, 9),
    material(gold, { metalness: 0.5 }),
    8,
  );
  function cable(side, z, nipple) {
    let cord = new T.CatmullRomCurve3([
      nipple,
      P(nipple.x + 0.08 * side, nipple.y - 0.049, z + 0.16),
      P(2.12 * side, 0.27, z + 0.435),
      P(2.75 * side, 0.8, z + 0.397),
      P(2.51 * side, 2.3, z + 0.22),
      P(1.85 * side, 3.35, 1.6 * Math.sign(z)),
    ]);
    let a = nipple;
    for (let i = 1; i <= 23; i++) {
      let b = cord.getPoint(i / 23);
      hose(lerp(a, b, 0.5), orient(a, b), P(1, a.distanceTo(b) + 0.006, 1));
      if (i === 1 || i === 23)
        endFitting(lerp(a, b, i === 1 ? 0.29 : 0.86), orient(a, b));
      a = b;
    }
  }
  const corners = me.wheels.map((wheel, j) => {
    let side = Math.sign(wheel.position.x),
      z = wheel.position.z;
    let old = wheel.clone(),
      fresh = wheel.clone();
    crew.add(old, fresh);
    return {
      wheel,
      side,
      z,
      old,
      fresh,
      delay: [-0.013, 0.024, 0.002, 0.035][j],
      rear: z > 0,
    };
  });
  function guide(p, q, k, step = 0.07) {
    let r = lerp(p, q, k);
    r.y += Math.sin(k * pi) * step;
    return r;
  }
  function handover(u, t, c, d, loose, high) {
    // d points to the mechanic's side of the wheel along the length of the car.
    const { side, z } = c,
      inner = z * d < 0;
    const W = (x, y, k) => P(side * x, y, z + d * k);
    let slide = ramp(0, 0.48, u),
      travel = ramp(0.28, 1, u);
    let x = 0.831 + 0.508 * slide + 0.143 * travel;
    let l = (inner ? 0.788 : 0.975) * travel;
    let y = 0.37 + high + 0.051 * travel + 0.051 * Math.sin(u * pi);
    let center = W(x, y, l);
    loose.position.copy(center);
    loose.rotation.order = "YXZ";
    loose.rotation.y = d * side * 0.13 * travel;
    loose.rotation.x =
      d * travel * 0.21 -
      (me.tyreRoll || 0) +
      (me.pitPhase === 4 ? Math.max(0, me.s - me.pitGoal - 34) / 0.368 : 0);
    if (loose.visible) ao(center, 0.71, 1.03);
    let back = d < 0 ? 1 - ramp(-0.19, 0.134, t) : ramp(1.925, 2.352, t);
    let bodyReach = ramp(0, 0.94, u);
    let hx =
      1.561 + (inner ? 0.725 : 0.256) * bodyReach + 0.41 * back + 0.058 * slide;
    let hz = 0.84 + (inner ? 0.011 : 0.91) * travel + 0.066 * back;
    let ready = 0.012 * back * Math.sin(t * 3.65 + side + z);
    let hy = 0.64 + 0.079 * bodyReach + 0.116 * back + ready;
    let hip = W(hx, hy, hz);
    let facing = yawTo(hip, center);
    let gripA = W(x + 0.052, y + 0.366, l + 0.058);
    let gripB = W(x + 0.091, y + 0.083, l + 0.355);
    gripA.lerp(W(1.378, 0.851, 0.352), back);
    gripB.lerp(W(1.503, 0.625, 0.542), back);
    // The fitting mechanic withdraws, checks the gunner, then signals clear.
    let confirmed =
      d > 0 ? ramp(2.187, 2.554, t) * (1 - ramp(2.904, 3.574, t)) : 0;
    gripA.lerp(W(1.944, 1.621, 0.472), confirmed);
    let feet = [];
    for (let k of two) {
      let shiftAmt = ramp(k > 0 ? 0.34 : 0.04, k > 0 ? 0.994 : 0.64, u);
      let start = W(k > 0 ? 1.849 : 1.439, 0.087, k > 0 ? 0.763 : 1.15);
      let end = inner
        ? W(k > 0 ? 2.565 : 2.28, 0.087, k > 0 ? 0.741 : 1.171)
        : W(k > 0 ? 2.04 : 1.488, 0.087, k > 0 ? 1.695 : 1.881);
      let prep = W(k > 0 ? 2.12 : 1.69, 0.087, k > 0 ? 0.74 : 1.188);
      feet.push(
        guide(
          guide(start, end, shiftAmt),
          prep,
          ramp(k > 0 ? 0.35 : 0, k > 0 ? 1 : 0.65, back),
        ),
      );
    }
    let follow = cl(-t - 0.127, 0, 1) * 1.49 - 1.62 * ramp(2.63, 3.501, t);
    let aim = shift(center, Z, follow);
    aim.y += 0.26 * back;
    human(
      hip,
      facing,
      1.147 - 0.253 * bodyReach - 0.452 * back - 0.174 * confirmed,
      aim,
      [gripA, gripB],
      feet,
    );
  }
  function corner(c, t, lift, oldCode, newCode) {
    const { z, side, rear, old, fresh, wheel } = c;
    const world = (x, y, d = 0) => P(side * x, y, z + d);
    if (oldCode !== c.outCode) {
      applyRubber(old, oldCode);
      c.outCode = oldCode;
    }
    if (newCode !== c.inCode) {
      applyRubber(fresh, newCode);
      c.inCode = newCode;
    }
    const time = t - c.delay;
    wheel.visible = t < 0.038 || t >= 2.5;
    old.visible = t >= 0.038;
    fresh.visible = t < 2.5;
    const out = cl((time - 0.494) / 0.795, 0, 1),
      into = cl((1.91 - time) / 0.852, 0, 1);
    handover(out, time, c, -1, old, t < 0.49 ? lift : 0.101);
    handover(into, time, c, 1, fresh, t < 1.91 ? 0.101 : lift);
    const r = turn(side === 1 ? 0 : pi);
    if (t >= 0.038 && t < 2.5) rotor(world(0.792, 0.37 + lift), r);
    let engage = ramp(-0.233, 0.064, time),
      release = ramp(2.26, 2.54, time);
    let swap = ramp(0.492, 0.853, time) * (1 - ramp(1.49, 1.944, time));
    let retract = 1 - engage + release;
    let torque =
      ramp(0.044, 0.115, time) * (1 - ramp(0.413, 0.486, time)) +
      ramp(1.917, 1.96, time) * (1 - ramp(2.227, 2.26, time));
    let coupled = cl((time - 0.491) / 0.795, 0, 1);
    let tipX =
      0.831 + (rear ? 0.207 : 0.163) + 0.013 + swap * 0.75 + 0.419 * retract;
    if (time > 0.491 && time < 0.92)
      tipX = Math.max(
        tipX,
        0.831 +
          (rear ? 0.207 : 0.163) +
          0.012 +
          0.508 * ramp(0, 0.48, coupled) +
          0.143 * ramp(0.28, 1, coupled),
      );
    let buzz = 0.003 * torque * Math.sin(391 * time);
    let tip = world(
      tipX,
      0.37 + lift + 0.072 * swap + 0.195 * retract + buzz,
      0.093 * retract,
    );
    let spin = 23 * (ramp(0.054, 0.448, time) - ramp(1.934, 2.266, time));
    for (let current of [old, fresh])
      if (current.visible) {
        let off = current === old,
          rise =
            0.01 *
            (off ? ramp(0.054, 0.448, time) : 1 - ramp(1.934, 2.266, time));
        let q = current.quaternion.clone().multiply(r);
        nut(
          relative(
            current.position,
            q,
            (rear ? 0.207 : 0.163) + 0.018 + rise,
            0,
            0,
          ),
          q.multiply(turn(spin, X)),
        );
      }
    let wobble = turn(0.049 * torque * Math.sin(187 * time) + 0.14 * swap, X);
    tool(tip, r.clone().multiply(wobble));
    socket(tip, r.clone().multiply(turn(spin, X)));
    if (time > 2.259) indicator(relative(tip, r, 0.346, 0, 0));
    let input = relative(tip, r, 0.298, -0.11, 0),
      hold = relative(tip, r, 0.142, 0, 0.087);
    let hip = world(
      1.989 + swap * 0.38 + retract * 0.159,
      0.502 + 0.047 * swap + 0.037 * retract,
    );
    let gaze = world(
      0.89,
      0.406 + lift,
      cl(-time * 0.54, 0, 1.28) - 1.49 * ramp(2.67, 3.57, time),
    );
    human(
      hip,
      (-side * pi) / 2,
      0.758 - 0.405 * swap - 0.337 * retract,
      gaze,
      [input, hold],
      [
        world(2.267 + swap * 0.17, 0.076, -0.211),
        world(1.975 + swap * 0.118, 0.086, 0.268),
      ],
      true,
    );
    cable(side, z, relative(tip, r, 0.3, -0.176, 0));
  }
  for (let f of two) {
    cyl(black, f * 0.194, 0, 0, 0.092, 0.066, "x", 24);
    cyl(nickel, f * 0.228, 0, 0, 0.062, 0.009, "x", 16);
    cyl(ruby, f * 0.234, 0, 0, 0.023, 0.008, "x", 8);
    box(iron, f * 0.136, 0.012, 0, 0.042, 0.091, 0.194);
  }
  cyl(iron, 0, 0, 0, 0.048, 0.423, "x");
  cyl(night, 0, 0.074, 0, 0.096, 0.066);
  cyl(red, 0, 0.112, 0, 0.091, 0.036);
  const pivot = bake("Macaco hidráulico", steel, 2);
  for (let f of two) {
    box(iron, f * 0.074, 0, 0.227, 0.038, 0.041, 0.495);
    box(night, f * 0.073, 0.019, 0.437, 0.086, 0.011, 0.084);
  }
  box(charcoal, 0, -0.009, 0.23, 0.104, 0.031, 0.412);
  const saddle = bake("Berço", steel, 2);
  cyl(graphite, 0, 0.5, 0, 0.041, 1);
  cyl(red, 0, 0.573, 0, 0.044, 0.55);
  cyl(cream, 0, 0.844, 0, 0.046, 0.028);
  cyl(nickel, 0, 0.207, 0, 0.049, 0.069);
  const pole = bake("Alavanca", steel, 2);
  cyl(nickel, 0, 0, 0, 0.023, 0.558, "x");
  box(charcoal, 0, 0, 0, 0.081, 0.088, 0.073);
  for (let f of two) {
    cyl(black, f * 0.191, 0, 0, 0.027, 0.173, "x");
    cyl(gold, f * 0.092, 0, 0, 0.027, 0.026, "x");
  }
  const grips = bake("Empunhaduras", steel, 2);
  const jackRod = batch(
    "Cilindro de elevação",
    new T.CylinderGeometry(0.031, 0.029, 1, 12),
    metal,
    4,
  );
  function brace(a, b) {
    jackRod(lerp(a, b, 0.5), orient(a, b), P(1, a.distanceTo(b), 1));
  }
  function jack(front, t, h) {
    let approach = front ? 0 : 1 - ramp(-0.56, 0.1, t),
      side = front ? 1 : -1;
    let swivel = front ? ramp(0.542, 1.792, t) : 0;
    let clear = front ? ramp(2.53, 2.98, t) : ramp(2.59, 3.37, t);
    let retreat = front ? ramp(2.48, 2.77, t) : ramp(2.59, 3.09, t);
    let x = front
      ? 1.745 * clear
      : -1.673 * (ramp(0.204, 0.947, approach) + clear);
    let z = front
      ? -2.944 - 0.906 * retreat
      : 2.541 + 1.484 * ramp(0, 0.818, approach) + 1.24 * retreat;
    let base = P(x, 0.094, z);
    let rot = turn(front ? 0 : pi);
    pivot(base, rot);
    ao(base, 0.706, 0.587);
    let fork = P(x, (front ? 0.079 : 0.232) + h, z);
    saddle(fork, rot);
    for (let f of two)
      brace(
        P(x + f * 0.073, 0.103, z),
        P(x + f * 0.073, fork.y, z - 0.044 * side),
      );
    let pump = ramp(0.022, 0.355, t) * (1 - ramp(2.513, 2.95, t));
    let swivelAngle = front
      ? -0.795 * swivel + 0.419 * clear
      : pi - 0.176 * approach;
    let lever = turn(swivelAngle);
    let root = P(x, 0.196, z);
    let grip = relative(
      root,
      lever,
      0,
      0.926 - 0.312 * pump,
      -(0.748 + 0.269 * pump),
    );
    let stem = between(root, grip);
    pole(root, orient(root, grip), P(1, stem.length(), 1));
    grips(grip, lever);
    let hip = relative(grip, lever, 0, 0, -0.6);
    hip.y = 0.904 - 0.094 * pump;
    if (front) {
      hip.x += 0.074 * swivel;
      hip.z -= 0.161 * swivel;
    }
    let feet = [];
    for (let f of two) {
      let pos = relative(hip, lever, 0.249 * f, 0, 0.096 * f);
      let steps =
        (front ? 2 * ramp(0.54, 1.8, t) : 3 * ramp(-0.527, 0.092, t)) +
        2 * ramp(front ? 2.51 : 2.586, front ? 3.003 : 3.38, t);
      // Alternate planted feet. The leading shoe lifts only on the swing phase.
      let phase = steps + (f === 1 ? 0.5 : 0);
      let moving = Math.sin(pi * phase) ** 2;
      let dir = front ? 1 : t < 0.35 ? 1 : -1;
      let gait =
        steps === 0 || steps % 1 === 0 ? 0 : Math.sin(2 * pi * phase) * 0.108;
      pos.y =
        0.087 +
        0.091 * moving * Math.min(1, Math.abs(Math.sin(pi * steps)) * 4);
      pos.x += dir * gait;
      pos.z -= dir * gait * 0.7;
      feet.push(pos);
    }
    let aim = base
      .clone()
      .lerp(P(0, 0.77, 0.44), front ? 1 - ramp(-0.75, 0, t) : 0);
    human(
      hip,
      yawTo(hip, grip),
      0.277 + 0.363 * pump,
      aim,
      [relative(grip, lever, -0.174, 0, 0), relative(grip, lever, 0.174, 0, 0)],
      feet,
    );
  }
  function steady(side, t, h) {
    let hold = ramp(-0.235, 0.153, t) * (1 - ramp(2.337, 2.63, t));
    let hip = P(
      side * (1.473 - 0.272 * hold),
      0.921 - 0.083 * hold + 0.37 * h,
      0.04,
    );
    let reach = lerp(
      P(side * 1.163, 1.12, 0.293),
      P(side * 0.198, 1.089 + h, 0.477),
      hold,
    );
    let support = lerp(
      P(side * 1.188, 0.967, -0.194),
      P(side * 0.54, 0.669 + h, -0.119),
      hold,
    );
    human(
      hip,
      (-side * pi) / 2 - 0.091,
      0.29 + 0.858 * hold,
      P(0, 0.971, 0.147 + cl(-t * 1.7, 0, 3) - 3 * ramp(2.5, 3.56, t)),
      [reach, support],
      [P(side * 1.254, 0.087, 0.207), P(side * 1.553, 0.087, -0.137)],
    );
  }
  return function drawCrew(show, t, o, oldTyre, newTyre) {
    if (!show) {
      if (crew.visible) {
        crew.visible = false;
        for (let c of corners) {
          c.wheel.visible = true;
          c.wheel.position.y = 0.37;
        }
      }
      return;
    }
    crew.visible = true;
    // Wheel load returns after a 101 mm drop. Gravity drives the descent,
    // then a damped sprung mass dissipates the impact. Evaluate using service time
    // so replay, slow motion and race mode all sample the same displacement.
    const elapsed = Math.max(0, t - 2.385),
      height = 0.101,
      gravity = 9.81;
    const fallTime = Math.sqrt((2 * height) / gravity),
      after = Math.max(0, elapsed - fallTime);
    const mass = 796 + (o.fuel || 0),
      k = 4600000,
      c = 72000;
    const alpha = c / (2 * mass),
      freq = Math.sqrt(k / mass - alpha * alpha);
    const settle =
      (-gravity *
        fallTime *
        Math.exp(-alpha * after) *
        Math.sin(freq * after)) /
      freq;
    const clearance =
      elapsed < fallTime ? height - 0.5 * gravity * elapsed * elapsed : 0;
    const lift = clearance * ramp(0.1, 0.36, t);
    // Wheel contact stays fixed while the chassis compresses on the springs.
    o.root.position.y += settle;
    for (let part of corners) part.wheel.position.y = 0.37 - settle;
    o.root.position.y += lift;
    for (let b of batches) b.count = 0;
    for (let c of corners) corner(c, t, lift, oldTyre, newTyre);
    for (let side of two) steady(side, t, lift);
    jack(true, t, lift);
    jack(false, t, lift);
    for (let b of batches) b.instanceMatrix.needsUpdate = true;
  };
})();
