let keys = {},
  mode = "menu",
  clock = 0,
  lapStart = 0,
  lap = 1,
  steer = 0,
  view = 3,
  best = 0,
  ac,
  osc,
  gain;
let wet = false,
  assist = true,
  tv = false,
  muted = false,
  clean = false;
let raceLaps = 8,
  weatherMode = "sun",
  selectedTyre = "M",
  moisture = 0,
  garage = false,
  garageHold = false,
  crewView = 0,
  labSpeed = 0.5,
  labPick = "S",
  pitChoice = "S",
  boxPanel = false,
  garageEnd = false;
let trackText = "",
  lastMsgUntil = 0,
  prevT = -99,
  radioUntil = 0,
  radioText = "",
  airWater = -10;
let snaps = [],
  saved,
  playhead = 0,
  rate = 1,
  tvCam = 0,
  cameraAt = 0,
  camYaw,
  flashAt = 0,
  camHint = "",
  fxClock = 0,
  priorPad = [],
  uiTime = 0,
  fastLap = 0;
let splitTimes = [],
  passedSector = 0,
  boxFootage = [],
  showBoxFilm = false,
  rawFilm;
const logoSVG = $("title").innerHTML;
const names = ["VOCÊ", "STR", "AUR", "ORB", "PUL", "NOV", "VEC", "RAD"],
  teamColors = [
    "#ff3b30",
    "#ff9722",
    "#427cff",
    "#1cedd5",
    "#eee",
    "#a37cff",
    "#c2ff37",
    "#ff4f94",
  ];
const est = { S: "4–5", M: "6–8", H: "9–12", I: "6–9", W: "8–11" };
function badge(code) {
  return (
    '<i class=rubber style="--t:' + tyreColors[code] + '">' + code + "</i>"
  );
}
function time(t) {
  let n = Math.round(t * 100);
  return (
    Math.floor(n / 6000) +
    ":" +
    ((Math.floor(n / 100) % 60) + "").padStart(2, "0") +
    "." +
    ((n % 100) + "").padStart(2, "0")
  );
}
function bestKey() {
  return "sa4_" + weatherMode + (assist ? "A" : "M");
}
function record() {
  try {
    best = +localStorage.getItem(bestKey()) || 0;
  } catch {}
  $("best").innerText = best ? "Melhor volta   " + time(best) : "";
}
function envUpdate(force = false) {
  let w = moisture > 0.1;
  if (!force && Math.abs(moisture - airWater) < 0.005 && wet === w) return;
  airWater = moisture;
  wet = w;
  rainU.value = moisture;
  let r = cl(moisture / 0.9, 0, 1);
  sky.material.uniforms.stormy.value = r;
  S.environment = r > 0.55 ? envWet : env;
  S.environmentIntensity = 0.72 + 0.32 * r;
  S.fog.color.setHex(0xeac9ab).lerp(new T.Color(0x9aa9bb), r);
  S.fog.density = 0.00315 + 0.00245 * r;
  light.intensity = 3.68 - 2.53 * r;
  light.color.setHex(0xffdba7).lerp(new T.Color(0xd3e0fb), r);
  hemi.intensity = 0.68 + 0.21 * r;
  hemi.color.setHex(0xfffaff).lerp(new T.Color(0xcde0ff), r);
  tar.roughness = 0.65 - 0.14 * r;
  tar.bumpScale = 0.012 + 0.009 * r;
}
function config() {
  $("dry").setAttribute("aria-pressed", weatherMode === "sun");
  $("rain").setAttribute("aria-pressed", weatherMode === "storm");
  $("variable").setAttribute("aria-pressed", weatherMode === "dynamic");
  $("assist").innerText = assist ? "Direção assistida" : "Direção manual";
  $("starter").innerHTML =
    badge(selectedTyre) + tyreNames[selectedTyre] + "  ↻";
  $("distance").innerText = raceLaps + " voltas  ↻";
  $("info").innerText =
    (L / 1000).toFixed(2).replace(".", ",") +
    " km   •   " +
    raceLaps +
    " voltas   •   8 pilotos";
  $("brief").innerText =
    (weatherMode === "dynamic" ? "Sol → chuva → sol. " : "") +
    (raceLaps === 3
      ? "Sprint com parada opcional."
      : weatherMode === "storm"
        ? "Pista molhada. Troque se perder aderência."
        : "Use dois compostos diferentes no seco ou receba +25 s.");
  selectedTyre = selectedTyre || "M";
  moisture = waterAt(0);
  me.compound = selectedTyre;
  envUpdate(true);
  record();
}
function chooseWeather(w) {
  weatherMode = w;
  selectedTyre = w === "storm" ? "W" : raceLaps === 3 ? "S" : "M";
  grid();
  config();
}
function grid() {
  cars.forEach((o, i) =>
    Object.assign(o, { s: -34 + i * 4, x: i % 2 ? 2 : -2, v: 0 }),
  );
  lap = 1;
  clock = -3;
  lapStart = steer = flashAt = 0;
  fastLap = 0;
  camYaw = undefined;
  snaps = [];
  clouds = [];
  sparks = [];
  lastGear = 0;
  resetDynamics();
  resetPits();
  moisture = waterAt(0);
  envUpdate(true);
  splitTimes = [];
  passedSector = 0;
  boxFootage = [];
  radioUntil = 0;
  prevT = -99;
  pitChoice = suggestedTyre(me);
  if (pitChoice === me.compound && isSlick(pitChoice))
    pitChoice = me.compound === "S" ? "M" : "S";
  hidePlan();
}
function showMenu() {
  garage = false;
  garageHold = false;
  clean = false;
  $("hud").classList.remove("clean", "service");
  mode = "menu";
  $("again").hidden = true;
  grid();
  keys = {};
  $("menu").hidden = false;
  for (let k of ["hud", "resume", "filmButton", "board", "labbar", "scope"])
    $(k).hidden = true;
  for (let k of ["lab", "settings", "config", "brief"]) $(k).hidden = false;
  $("title").innerHTML = logoSVG;
  $("title").setAttribute("aria-label", "APEX");
  $("tag").innerText = "GRANDE PRÊMIO";
  $("track").innerText = "Serra Azul";
  $("go").innerText = "Iniciar corrida";
  config();
}
function start() {
  if (tv) stopReplay();
  garage = false;
  garageHold = false;
  $("labbar").hidden = true;
  motor();
  ac?.resume();
  grid();
  mode = "race";
  $("menu").hidden = $("resume").hidden = true;
  $("hud").hidden = false;
  uiTime = 0;
  flashAt = 0;
}
function pause() {
  if (tv) {
    stopReplay();
    return;
  }
  if (garage) {
    $("freeze").click();
    return;
  }
  if (mode === "race") {
    mode = "pause";
    $("resume").hidden = false;
    $("instant").disabled = snaps.length < 5;
    keys = {};
    if (gain) gain.gain.setTargetAtTime(0, ac.currentTime, 0.03);
    $("scope").hidden = true;
    $("pitPause").disabled = me.inPit;
    let rows = me.tyreTemps
      .map(
        (v, j) =>
          "<div>" +
          [
            "Dianteiro esq.",
            "Dianteiro dir.",
            "Traseiro esq.",
            "Traseiro dir.",
          ][j] +
          "<span>" +
          Math.round(v) +
          " °C · " +
          Math.round(me.tyreWear[j] * 100) +
          "%</span></div>",
      )
      .join("");
    $("lapPanel").innerHTML =
      "<b>Pneus · temperatura e desgaste</b>" +
      rows +
      "<hr><div>Freios<span>" +
      Math.round(me.brakeTemp) +
      " °C</span></div><div>Combustível<span>" +
      me.fuel.toFixed(2) +
      " kg</span></div><div>Danos<span>" +
      Math.round(me.damage * 100) +
      "%</span></div><hr><b>Tempo por volta</b>" +
      me.lapTimes
        .slice(-4)
        .map(
          (n, j) =>
            "<div>Volta " +
            (Math.max(0, me.lapTimes.length - 4) + j + 1) +
            "<span>" +
            time(n) +
            "</span></div>",
        )
        .join("") +
      "<div>Paradas<span>" +
      me.pitCount +
      "</span></div>";
  } else if (mode === "pause") {
    mode = "race";
    $("resume").hidden = true;
    ac?.resume();
  }
}
const viewNames = ["PERSEGUIÇÃO", "CÂMERA A BORDO", "EXTERNA", "PILOTO"];
function cycleCamera() {
  if (garage || (me.inPit && me.serviceT >= -2 && me.serviceT <= 4.9)) {
    crewView = (crewView + 1) % 4;
    return;
  }
  if (tv) {
    tvCam = (tvCam + 1) % 4;
    activeShot = -1;
    tvEye = null;
    cameraAt = clock;
    return;
  }
  view = [2, 3, 1, 0][view];
  camYaw = undefined;
  flashAt = performance.now() + 1100;
  camHint = viewNames[view];
}
function radio(message, duration = 3.5) {
  radioText = message;
  radioUntil = clock + duration;
}
function callBox() {
  if (garage || tv || mode !== "race" || me.inPit) return;
  if (me.pending) {
    me.pending = null;
    radio("BOX CANCELADO");
  } else if (requestStop(me, pitChoice))
    radio("BOX CONFIRMADO   •   " + tyreNames[pitChoice].toUpperCase());
  else radio("SEM OUTRA JANELA DE PARADA");
  hidePlan();
}
function hidePlan() {
  boxPanel = false;
  $("pitHud").hidden = true;
  $("strategy").hidden = false;
}
function plan() {
  if (garage || tv || me.inPit) return;
  if (boxPanel) {
    hidePlan();
    return;
  }
  boxPanel = true;
  $("strategy").hidden = true;
  $("pitHud").hidden = false;
  updateChoice();
}
function updateChoice() {
  $("tyres").innerHTML = compounds
    .map(
      (c, j) =>
        '<button data-tyre="' +
        c +
        '" class="opt ' +
        (pitChoice === c ? "selected" : "") +
        '">' +
        badge(c) +
        "<span>" +
        tyreNames[c] +
        "</span><small>" +
        est[c] +
        " V</small></button>",
    )
    .join("");
  $("guidance").textContent =
    "Equipe recomenda " +
    tyreNames[suggestedTyre(me)].toLowerCase() +
    ". Duração estimada em voltas.";
  $("toggleStop").innerText = me.pending
    ? "Cancelar parada"
    : "Confirmar parada";
}
function chooseNext(c) {
  if (me.inPit || tv || (mode !== "race" && mode !== "pause")) return;
  pitChoice = c;
  if (me.pending) me.pending = c;
  if (boxPanel) updateChoice();
  else radio("PRÓXIMO JOGO   •   " + tyreNames[c].toUpperCase(), 1.6);
}
function cycleTyre() {
  if (garage) {
    $("labTyre").click();
    return;
  }
  chooseNext(compounds[(compounds.indexOf(pitChoice) + 1) % 5]);
}
$("tyres").onclick = (e) => {
  let c = e.target.closest("[data-tyre]")?.dataset.tyre;
  if (c) chooseNext(c);
};
$("closeBox").onclick = hidePlan;
$("toggleStop").onclick = callBox;
$("boxCall").onclick = plan;
$("pitPause").onclick = () => {
  pause();
  hidePlan();
  plan();
};
$("go").onclick = start;
$("cam").onclick = cycleCamera;
$("rain").onclick = () => chooseWeather("storm");
$("dry").onclick = () => chooseWeather("sun");
$("variable").onclick = () => chooseWeather("dynamic");
$("assist").onclick = () => {
  assist = !assist;
  config();
};
$("distance").onclick = () => {
  raceLaps = raceLaps === 3 ? 8 : raceLaps === 8 ? 16 : 3;
  config();
};
$("starter").onclick = () => {
  selectedTyre = compounds[(compounds.indexOf(selectedTyre) + 1) % 5];
  config();
};
$("pause").onclick = $("unpause").onclick = pause;
$("home").onclick = $("again").onclick = showMenu;
$("retry").onclick = start;
$("mute").onclick = () => {
  muted = !muted;
  $("mute").innerText = muted ? "Som desligado" : "Som ligado";
};
$("full").onclick = () => {
  if (document.fullscreenElement) document.exitFullscreen();
  else document.documentElement.requestFullscreen?.().catch(() => {});
};
document.onfullscreenchange = () =>
  ($("full").innerText = document.fullscreenElement
    ? "Sair da tela cheia"
    : "Tela cheia  ⛶");
if (!document.fullscreenEnabled) $("full").hidden = true;
$("instant").onclick = $("filmButton").onclick = () => toggleReplay(false);
$("cut").onclick = cycleCamera;
$("exit").onclick = stopReplay;
$("rate").onclick = () => {
  rate = rate === 1 ? 0.5 : rate === 0.5 ? 0.25 : 1;
  $("rate").innerText = ("" + rate).replace(".", ",") + "×";
};
function onLap(o, n, t) {
  if (o !== me) return;
  if (!best || t < best) {
    best = t;
    try {
      localStorage.setItem(bestKey(), t);
    } catch {}
    record();
  }
  if (t > 0) radio("VOLTA " + n + "   •   " + time(t), 3);
  passedSector = 0;
}
function onRaceFinish(t) {
  $("hud").hidden = true;
  $("menu").hidden = false;
  $("settings").hidden =
    $("config").hidden =
    $("brief").hidden =
    $("lab").hidden =
      true;
  $("title").innerText = rank() + "º";
  $("title").setAttribute("aria-label", rank() + "º lugar");
  $("tag").innerText = "BANDEIRADA FINAL";
  $("track").innerText = "Serra Azul  •  " + time(me.totalTime);
  $("info").innerText =
    "Melhor volta  " +
    time(me.bestLap) +
    "   •   " +
    me.pitCount +
    " parada(s)" +
    (me.penalty ? "   •   +" + me.penalty + " s" : "");
  $("go").innerText = "Correr novamente";
  $("filmButton").hidden = $("again").hidden = $("board").hidden = false;
  let order = standings();
  $("board").innerHTML =
    "<h2>Classificação</h2><table><tr><th>POS.</th><th>EQUIPE</th><th>BOX</th><th>TEMPO</th></tr>" +
    order
      .map(
        (o, j) =>
          '<tr class="' +
          (o === me ? "you" : "") +
          '"><td>' +
          (j + 1) +
          "</td><td>" +
          (o === me ? "VOCÊ" : teams[o.i].replaceAll(" ", "")) +
          "</td><td>" +
          o.pitCount +
          "</td><td>" +
          (o.dnf
            ? "NC"
            : j
              ? "+" + (o.totalTime - order[0].totalTime).toFixed(2)
              : time(o.totalTime)) +
          "</td></tr>",
      )
      .join("") +
    "</table>" +
    (me.tyrePenalty
      ? "<p>+25 s por usar apenas um composto de pista seca.</p>"
      : "");
}
