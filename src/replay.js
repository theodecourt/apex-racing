const columns = [
  "s",
  "x",
  "v",
  "tyreRoll",
  "yaw",
  "steerAngle",
  "ax",
  "ay",
  "slip",
  "curb",
  "draft",
  "impact",
  "off",
  "brake",
  "throttle",
  "yawRate",
  "serviceT",
  "pitDistance",
  "pitTime",
  "tyreRepair",
  "pitHold",
  "pitGoal",
];
const discrete = [
  "compound",
  "pending",
  "inPit",
  "pitPhase",
  "oldCompound",
  "nextCompound",
  "finished",
];
const snap = () => ({
  t: clock,
  grid: cars.map((o) => columns.concat(discrete).map((k) => o[k])),
});
function restore(a, b = a, f = 0) {
  for (let j = 0; j < cars.length; j++) {
    let k = 0;
    for (let key of columns) {
      let v = a.grid[j][k],
        w = b.grid[j][k];
      cars[j][key] = v + (w - v) * f;
      k++;
    }
    for (let key of discrete) cars[j][key] = (f < 0.5 ? a : b).grid[j][k++];
  }
  clock = a.t + (b.t - a.t) * f;
  moisture = waterAt(clock);
}
function toggleReplay(pit = false) {
  if (tv) return stopReplay();
  if (garage) return;
  if (snaps.length < 5) {
    if (mode === "race") {
      camHint = "REPLAY APÓS A LARGADA";
      flashAt = performance.now() + 1600;
    }
    return;
  }
  saved = { state: snap(), mode, view };
  tv = true;
  activeShot = -1;
  tvEye = null;
  tvCam = 0;
  rate = 1;
  crewView = 0;
  showBoxFilm = pit && boxFootage.length > 4;
  rawFilm = showBoxFilm ? boxFootage : snaps;
  playhead = rawFilm[0].t;
  cameraAt = playhead;
  camYaw = undefined;
  $("replayPit").hidden = boxFootage.length < 5;
  $("replayPit").innerText = showBoxFilm ? "Pista" : "Box";
  $("rate").innerText = "1×";
  $("replayBar").hidden = false;
  $("resume").hidden = $("hud").hidden = $("menu").hidden = true;
  clouds = [];
  sparks = [];
  keys = {};
  mode = "replay";
  ac?.resume();
}
$("replayPit").onclick = () => {
  let flag = !showBoxFilm;
  stopReplay();
  toggleReplay(flag);
  if (flag) $("rate").click();
};
function stopReplay() {
  if (!tv) return;
  restore(saved.state);
  mode = saved.mode;
  view = saved.view;
  tv = false;
  camYaw = undefined;
  crewView = 0;
  $("replayBar").hidden = true;
  $("resume").hidden = mode !== "pause";
  $("hud").hidden = mode === "finish";
  $("menu").hidden = mode !== "finish";
  clouds = [];
  sparks = [];
  keys = {};
}
function runReplay(dt) {
  playhead += dt * rate;
  let index = rawFilm.findIndex((o) => o.t >= playhead);
  if (index < 0) {
    stopReplay();
    return;
  }
  let a = rawFilm[Math.max(0, index - 1)],
    b = rawFilm[index];
  restore(a, b, cl((playhead - a.t) / Math.max(0.001, b.t - a.t), 0, 1));
  $("fill").style.transform =
    "scaleX(" +
    (clock - rawFilm[0].t) / Math.max(0.01, rawFilm.at(-1).t - rawFilm[0].t) +
    ")";
}
