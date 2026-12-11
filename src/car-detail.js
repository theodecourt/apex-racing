// Use a simplified mesh for distant cars.
const distantMaterial = material(0xffffff, {
  vertexColors: true,
  side: T.DoubleSide,
  roughness: 0.54,
  metalness: 0.15,
});
for (let o of cars.slice(1)) {
  const finish = [
    0xd00511, 0xff9200, 0x1865ff, 0x13cec1, 0xffffff, 0x8529ed, 0xbaff13,
    0xff4078,
  ][o.i];
  const pieces = [];
  function piece(g, x, y, z, c) {
    if (g.index) g = g.toNonIndexed();
    g.translate(x, y, z);
    let base = new T.Color(c),
      arr = new Float32Array(g.attributes.position.count * 3);
    for (let j = 0; j < arr.length; j += 3) base.toArray(arr, j);
    g.setAttribute("color", new T.BufferAttribute(arr, 3));
    pieces.push(g);
  }
  const dark = 0x14151a;
  piece(new T.BoxGeometry(1.68, 0.165, 3.64), 0, 0.154, 0.32, dark);
  piece(
    new T.SphereGeometry(1, 12, 8).scale(0.87, 0.32, 1.21),
    0,
    0.426,
    0.23,
    finish,
  );
  piece(
    new T.SphereGeometry(1, 10, 6).scale(0.252, 0.5, 1.05),
    0,
    0.685,
    0.911,
    finish,
  );
  piece(
    new T.SphereGeometry(1, 10, 6).scale(0.195, 0.192, 0.19),
    0,
    0.859,
    -0.17,
    0xf5de21,
  );
  piece(new T.BoxGeometry(0.36, 0.38, 2), 0, 0.38, -1.32, finish);
  piece(new T.BoxGeometry(1.99, 0.11, 0.56), 0, 0.183, -2.22, finish);
  piece(new T.BoxGeometry(1.36, 0.16, 0.4), 0, 0.27, 2.07, dark);
  piece(new T.BoxGeometry(1.12, 0.278, 0.25), 0, 0.982, 2.092, dark);
  piece(new T.BoxGeometry(1.12, 0.058, 0.38), 0, 1.149, 2.11, finish);
  piece(new T.BoxGeometry(0.15, 0.66, 0.09), 0, 0.667, 2.016, dark);
  piece(new T.BoxGeometry(0.09, 0.145, 0.075), 0, 0.436, 2.155, 0xff2613);
  for (let side of [-1, 1]) {
    piece(
      new T.BoxGeometry(0.035, 0.476, 0.54),
      side * 0.549,
      0.962,
      2.104,
      finish,
    );
    for (let z of [-1.52, 1.62])
      piece(
        new T.CylinderGeometry(0.37, 0.37, z > 0 ? 0.42 : 0.34, 14).rotateZ(
          pi / 2,
        ),
        side * 0.83,
        0.37,
        z,
        dark,
      );
  }
  o.full = o.root.children.filter((m) => !m.material?.transparent);
  o.proxy = mesh(mergeGeometries(pieces), distantMaterial, o.root);
  o.proxy.visible = false;
}
function setDetail(cam, threshold) {
  for (let o of cars) {
    if (!o.i || !o.root.visible) continue;
    let low =
      cam.position.distanceToSquared(o.root.position) > threshold * threshold;
    if (low === o.proxy.visible) continue;
    o.proxy.visible = low;
    for (let piece of o.full) piece.visible = !low;
  }
}
