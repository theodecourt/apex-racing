// Sample the same wheel-changing sequence in training, in the race and on replay.
function startGarage() {
  if (tv) stopReplay();
  motor();
  ac?.resume();
  grid();
  garage = true;
  garageEnd = false;
  garageHold = false;
  mode = "lab";
  clock = 0;
  $("labbar").hidden = false;
  $("hud").hidden = $("menu").hidden = $("resume").hidden = true;
  me.x = -14;
  me.s = -11;
  me.v = 80 / 3.6;
  me.pending = labPick;
  enterBox(me, 0);
  me.serviceT = -2.78;
  $("labTyre").innerHTML = badge(labPick) + " " + tyreNames[labPick];
  $("labRate").textContent = String(labSpeed).replace(".", ",") + "×";
  $("freeze").textContent = "Pausar";
}
function runLab(dt) {
  if (garageEnd || garageHold) return;
  let t = me.serviceT;
  let n = Math.max(1, Math.ceil(dt * 120)),
    part = (dt / n) * (t < -0.8 ? 1 : labSpeed);
  for (let j = 0; j < n; j++) {
    clock += part;
    pitStep(me, part);
    if (me.serviceT > 4.63) {
      garageEnd = true;
      break;
    }
  }
}
$("lab").onclick = () => {
  crewView = 0;
  labPick = selectedTyre === "S" ? "M" : "S";
  startGarage();
};
$("labAgain").onclick = startGarage;
$("labExit").onclick = showMenu;
$("labTyre").onclick = () => {
  labPick = compounds[(compounds.indexOf(labPick) + 1) % 5];
  startGarage();
};
$("labRate").onclick = () => {
  labSpeed = labSpeed === 0.5 ? 0.25 : labSpeed === 0.25 ? 1 : 0.5;
  $("labRate").textContent = ("" + labSpeed).replace(".", ",") + "×";
};
$("freeze").onclick = () => {
  if (garageEnd) return startGarage();
  garageHold = !garageHold;
  $("freeze").textContent = garageHold ? "Continuar" : "Pausar";
};
$("angleBtn").onclick = cycleCamera;
function pitCamActive() {
  return (
    garage ||
    (me.inPit &&
      me.serviceT > -2.65 &&
      me.serviceT < 4.48 + me.tyreRepair + me.pitHold)
  );
}
function pitCamera() {
  let t = me.serviceT,
    eye,
    target,
    fov;
  const from = (x, y, z) =>
    new V(x, y, z).applyQuaternion(pitBase.quaternion).add(pitBase.position);
  let choice = crewView;
  if (!choice) {
    if (t < -0.84) choice = 4;
    else if (t >= 0.47 && t < 2.25) choice = 2;
    else if (t > 2.38) choice = 5;
    else choice = 1;
  }
  let delta = me.s - me.pitGoal - 34;
  if (choice === 4 || delta < -12 || delta > 13) {
    eye = from(5.66, 2.37, 6.3);
    target = local(0, 0.71, -0.28);
    fov = cl(410 / eye.distanceTo(target), 19, 64);
  } else if (choice === 1) {
    eye = from(5.18, 3.15, -5.73);
    target = from(0, 0.55, -0.11 - delta * 0.56);
    fov = 53;
  } else if (choice === 2) {
    eye = from(-3.93, 1.95, -3.75);
    target = from(-0.68, 0.69, -1.73 - delta * 0.79);
    fov = 41;
  } else if (choice === 3) {
    eye = from(4.86, 2.4, 4.45);
    target = from(0.25, 0.65, 0.38 - delta * 0.57);
    fov = 54;
  } else {
    eye = from(5.38, 2.16, 4.56);
    target = local(0, 0.67, 0);
    fov = cl(390 / eye.distanceTo(target), 17, 58);
  }
  C.position.copy(eye);
  C.lookAt(target);
  C.fov = C.aspect < 1 ? Math.min(93, fov * 1.7) : fov;
  C.updateProjectionMatrix();
  sky.position.copy(eye);
  light.target.position.copy(pitBase.position);
  light.position.copy(pitBase.position).addScaledVector(sun, 72);
}
function toolAudio(t) {
  if (!ac || muted || garageHold || mode === "pause" || garageEnd) return;
  function burst(p, hz, length, level, shape = "square") {
    let a = ac.createOscillator(),
      b = ac.createGain(),
      at = ac.currentTime + p;
    a.type = shape;
    a.frequency.setValueAtTime(hz, at);
    a.frequency.exponentialRampToValueAtTime(hz * 0.51, at + length);
    b.gain.setValueAtTime(0.001, at);
    b.gain.exponentialRampToValueAtTime(level, at + 0.009);
    b.gain.exponentialRampToValueAtTime(0.0001, at + length);
    a.connect(b).connect(ac.destination);
    a.start(at);
    a.stop(at + length + 0.004);
  }
  if ((prevT < 0 && t >= 0) || (prevT < 2.47 && t >= 2.47))
    burst(0, 129, 0.27, 0.12, "triangle");
  for (let start of [0.08, 1.965])
    if (prevT < start && t >= start) {
      for (let j = 0; j < 11; j++)
        burst(j * 0.019, 455 + j * 22, 0.061, 0.021, "sawtooth");
      burst(0, 89, 0.3, 0.07, "triangle");
    }
  if (prevT < me.pitTime && t >= me.pitTime && me.pitPhase === 4)
    burst(0, 1560, 0.19, 0.042, "sine");
  prevT = t;
}
function showService() {
  let t = me.serviceT,
    show = pitCamActive();
  if (!show || mode === "pause" || mode === "menu") $("scope").hidden = true;
  $("hud").classList.toggle("service", show);
  if (show && mode !== "pause") {
    let release = me.pitPhase === 4,
      done = garage && garageEnd;
    let phase =
      t < 0
        ? "ENTRADA"
        : t < 0.38
          ? "ELEVAÇÃO"
          : t < 0.92
            ? "RETIRADA"
            : t < 1.92
              ? "MONTAGEM"
              : t < 2.32
                ? "APERTO"
                : t < 2.58
                  ? "DESCIDA"
                  : release
                    ? "LIBERADO"
                    : me.tyreRepair > 0
                      ? "REPARO"
                      : "AGUARDE";
    if (done) phase = "TREINO CONCLUÍDO";
    let sec =
      t < 0
        ? Math.max(0, Math.round(me.pitDistance)) + " m"
        : (release ? me.pitTime : t).toFixed(2).replace(".", ",") + " s";
    $("scope").hidden = false;
    $("scope").style.bottom = tv ? "15%" : "5%";
    $("scope").innerHTML =
      '<div class=line><span class="' +
      (release ? "ok" : "pending") +
      '">' +
      phase +
      "</span><strong>" +
      sec +
      "</strong></div><div class=change>" +
      badge(me.oldCompound) +
      tyreNames[me.oldCompound] +
      " &nbsp; → " +
      badge(me.nextCompound) +
      tyreNames[me.nextCompound] +
      "</div>";
    if (done) {
      $("freeze").hidden = true;
    } else $("freeze").hidden = false;
    toolAudio(t);
  } else if (!show) prevT = -99;
}
function raceHud(now) {
  if (me.inPit && boxPanel) hidePlan();
  $("boxCall").textContent = me.inPit ? "BOX 80" : me.pending ? "BOX ✓" : "BOX";
  $("boxCall").classList.toggle("on", !!me.pending);
  $("boxCall").disabled = me.inPit;
  let o = me,
    kph = Math.round(me.v * 3.6);
  const bar = (f, c) =>
    '<div class=bar><i style="width:' +
    Math.round(f * 100) +
    "%;background:" +
    c +
    '"></i></div>';
  const stat = (x, y) => "<div class=stat>" + x + "<b>" + y + "</b></div>";
  $("strategy").innerHTML =
    "<div class=ty>" +
    badge(o.compound) +
    "<strong>" +
    tyreNames[o.compound] +
    "</strong>" +
    Math.round(o.tyreTemp) +
    "°C</div>" +
    bar(1 - o.wear, o.wear > 0.7 ? "#ff433a" : tyreColors[o.compound]) +
    stat("Desgaste", Math.round(o.wear * 100) + "%") +
    stat(
      o.boost ? "⚡ ATAQUE" : o.harvest ? "⚡ RECARGA" : "Energia",
      Math.round(o.energy * 100) + "%",
    ) +
    bar(o.energy, "#61debc") +
    stat("Combustível", o.fuel.toFixed(1) + " kg") +
    stat("Danos", Math.round(o.damage * 100) + "%") +
    "<div class=strip>" +
    (o.pending
      ? "Parada confirmada · "
      : o.inPit
        ? "Limite 80 km/h · "
        : "Próximo pneu · ") +
    badge(o.inPit ? o.nextCompound : pitChoice) +
    "</div>";
  let order = standings();
  $("ranking").innerHTML = order
    .map(
      (o, i) =>
        '<div class="' +
        (o === me ? "you" : "") +
        '"><strong>' +
        (i + 1) +
        '</strong><i style="background:' +
        teamColors[o.i] +
        '"></i>' +
        names[o.i] +
        '<span style="color:' +
        tyreColors[o.compound] +
        '">' +
        o.compound +
        "</span><span>" +
        (o.finished
          ? "FIM"
          : o.inPit
            ? "BOX"
            : o === me
              ? "—"
              : (o.s > me.s ? "+" : "−") +
                Math.round(Math.abs(o.s - me.s)) +
                " m") +
        "</span></div>",
    )
    .join("");
  let msg = "";
  if (o.inPit)
    msg =
      (o.pitPhase === 1
        ? "ENTRADA AUTOMÁTICA"
        : o.pitPhase === 4
          ? "SAÍDA DOS BOXES"
          : "LIMITADOR 80") +
      "  ·  " +
      kph +
      " KM/H";
  else if (clock < radioUntil) msg = radioText;
  else if (o.pending)
    msg =
      "BOX EM " +
      Math.max(0, Math.round(o.pitGoal - 180 - o.s)) +
      " M  ·  " +
      tyreNames[o.pending].toUpperCase();
  else if (o.damage > 0.34) msg = "DANOS  ·  B PARA REPARAR";
  else if (o.wear > 0.81) msg = "PNEUS GASTOS  ·  B PARA TROCAR";
  else if (
    clock > 1 &&
    weatherMode === "dynamic" &&
    Math.abs(waterAt(clock + 22) - moisture) > 0.11
  )
    msg = waterAt(clock + 22) > moisture ? "CHUVA A CAMINHO" : "PISTA SECANDO";
  else if (clock > 1 && o.lapsCompleted === raceLaps - 2 && !tyreRulesMet(o))
    msg = "ÚLTIMA JANELA  ·  TROQUE DE COMPOSTO";
  else if (o.boost) msg = "⚡ ENERGIA EM USO";
  $("caution").hidden = !msg;
  $("caution").innerText = msg;
}
