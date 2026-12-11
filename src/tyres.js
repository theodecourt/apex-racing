const pitBase = new T.Group();
pitBase.position.copy(pt(34, -19));
pitBase.rotation.y = angle(34);
S.add(pitBase);
const compounds = ["S", "M", "H", "I", "W"],
  tyreColors = {
    S: "#ff3a37",
    M: "#ffda26",
    H: "#f4f5fb",
    I: "#33dc82",
    W: "#55abff",
  },
  tyreNames = {
    S: "Macio",
    M: "Médio",
    H: "Duro",
    I: "Intermediário",
    W: "Chuva extrema",
  };
const rubbers = {};
for (let code of compounds) {
  let side = texture(512, 512, (c) => {
    let hue = tyreColors[code];
    c.fillStyle = "#17181a";
    c.fillRect(0, 0, 512, 512);
    c.translate(256, 256);
    for (let [r, w, col] of [
      [232, 2, "#424344"],
      [224, 6, hue],
      [181, 4, hue],
      [169, 2, "#27282b"],
    ]) {
      c.strokeStyle = col;
      c.lineWidth = w;
      c.beginPath();
      c.arc(0, 0, r, 0, Math.PI * 2);
      c.stroke();
    }
    for (let j of [0, 1]) {
      let words = j ? "A P E X   /   " + code : "V E L O C E";
      c.font = "italic 900 32px Arial";
      c.textAlign = "center";
      c.fillStyle = hue;
      for (let k = 0; k < words.length; k++) {
        c.save();
        c.rotate(0.084 * (k - words.length / 2));
        c.fillText(words[k], 0, -190);
        c.restore();
      }
      c.rotate(pi);
    }
  });
  let band = tread;
  if (code === "I" || code === "W") {
    let map = texture(1024, 256, (c) => {
      c.drawImage(rubberTex.image, 0, 0, 1024, 256);
      c.strokeStyle = "#050506";
      c.lineWidth = code === "W" ? 10 : 6;
      for (let i = -36; i < 1100; i += 32)
        for (let f of [-1, 1]) {
          c.beginPath();
          c.moveTo(i, 128);
          c.quadraticCurveTo(i + 32, 128 + f * 30, i + 65, 128 + f * 108);
          c.stroke();
        }
      for (let y of code === "W" ? [42, 92, 128, 164, 214] : [78, 178]) {
        c.beginPath();
        c.moveTo(0, y);
        c.lineTo(1024, y);
        c.stroke();
      }
    });
    band = material("white", {
      map,
      bumpMap: map,
      bumpScale: 0.026,
      roughness: 0.57,
    });
  }
  rubbers[code] = {
    side: material("white", { map: side, roughness: 0.63 }),
    band,
  };
}
function applyRubber(wheel, code) {
  let r = rubbers[code] || rubbers.M;
  for (let o of wheel.children) {
    if (o.geometry?.type === "RingGeometry") o.material = r.side;
    if (o.geometry?.type === "LatheGeometry") o.material = r.band;
  }
}
