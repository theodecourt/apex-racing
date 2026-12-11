window.addEventListener("keydown", (e) => {
  let k = e.key.toLowerCase();
  if (k.startsWith("arrow") || k === " ") e.preventDefault();
  if (k === "enter" && e.target instanceof HTMLButtonElement) return;
  keys[k] = 1;
  if (e.repeat) return;
  if (garage) {
    if (k === "p" || k === " ") $("freeze").click();
    if (k === "escape") showMenu();
    if (k === "c") cycleCamera();
    if (k === "t") cycleTyre();
    if (k === "r") startGarage();
    return;
  }
  if (k === "b") callBox();
  if (k === "t") cycleTyre();
  if (k === "x" && mode === "race") plan();
  if (k === "p" || k === "escape") pause();
  if (k === "c") cycleCamera();
  if (k === "v") toggleReplay();
  if (k === "h" && !matchMedia("(pointer:coarse)").matches) {
    clean = !clean;
    $("hud").classList.toggle("clean", clean);
  }
  if (k === "m") $("mute").click();
  if (k === "f") $("full").click();
  if (k === "r" || (k === "enter" && (mode === "menu" || mode === "finish")))
    start();
  if (k === "enter" && mode === "pause") pause();
});
onkeyup = (e) => (keys[e.key.toLowerCase()] = 0);
onblur = () => {
  keys = {};
  if (garage && !garageHold) $("freeze").click();
  if (tv) stopReplay();
  if (mode === "race") pause();
};
document.addEventListener("visibilitychange", () => {
  if (document.hidden) onblur();
});
document.querySelectorAll("[data-k]").forEach((b) => {
  b.onpointerdown = (e) => {
    b.setPointerCapture(e.pointerId);
    keys[b.dataset.k] = 1;
  };
  b.onlostpointercapture = () => (keys[b.dataset.k] = 0);
});
document.addEventListener("click", (e) => {
  if (e.target.closest("button")) e.target.closest("button").blur();
});
function controller() {
  let p = navigator
    .getGamepads?.()
    ?.find((p) => p && p.connected && p.mapping === "standard");
  if (!p) {
    keys.analogSteer = keys.analogThrottle = keys.analogBrake = 0;
    return;
  }
  let t = p.axes[0] || 0;
  keys.analogSteer =
    Math.sign(t) * Math.max(0, (Math.abs(t) - 0.11) / 0.89) ** 1.34;
  keys.analogThrottle = p.buttons[7]?.value;
  keys.analogBrake = p.buttons[6]?.value;
  let hit = (j) => p.buttons[j]?.pressed && !priorPad[j];
  if (hit(0) && (mode === "menu" || mode === "finish")) start();
  if (hit(1)) callBox();
  if (hit(4)) cycleTyre();
  keys.padBoost = p.buttons[5]?.pressed;
  if (hit(9)) pause();
  if (hit(3)) cycleCamera();
  if (hit(2)) toggleReplay();
  priorPad = p.buttons.map((b) => b.pressed);
}
