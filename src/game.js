const vertical = new V(0, 1, 0);
const local = (x, y, z) =>
  new V(x, y, z)
    .applyAxisAngle(vertical, me.root.rotation.y)
    .add(me.root.position);
function setCamera(dt, now, menu) {
  let { s, x, v, ay, ax, yawRate, impact, curb } = me;
  let shake = (0.0035 * v) / 87 + curb * 0.009 + impact * 0.027;
  let bob = Math.sin(fxClock * 101) * shake,
    sway = Math.sin(fxClock * 77) * shake;
  let side = cl(ay * 0.0015, -0.055, 0.055),
    pitch = cl(ax * 0.0015, -0.04, 0.033);
  let target,
    eye,
    fov,
    roll = 0,
    a = me.root.rotation.y;
  let portrait = C.aspect < 0.95;
  if (pitCamActive()) {
    pitCamera();
    return;
  }
  if (me.inPit) {
    eye = local(0, 2.62, 6.43);
    target = local(0, 0.48, -5);
    fov = 57;
  } else if (menu) {
    let d = Math.sin(now * 0.00027),
      amp = Math.cos(now * 0.00027);
    eye = portrait
      ? local(-3.78, 1.55, 5.18)
      : local(-3.54 - 0.86 * d, 0.95 + 0.23 * amp, 4.44 + 0.55 * d);
    target = portrait ? local(0, -0.17, 0.17) : local(-1.37, 0.82, 1.09);
    fov = portrait ? 73 : 41;
  } else if (tv && tvCam === 0) {
    let token = Math.floor((clock - cameraAt) / 2.45);
    if (activeShot !== token || !tvEye) {
      let ahead = cl(v * 1.53, 14, 96),
        side = Math.sign(bend(s + ahead)) || 1;
      tvEye = pt(s + ahead, side * 10.2, token % 3 === 1 ? 4.3 : 1.28);
      activeShot = token;
    }
    eye = tvEye;
    target = local(0, 0.71, -0.7);
    fov = cl(
      (2 * Math.atan(3.7 / Math.max(3, eye.distanceTo(target))) * 180) / pi,
      8,
      62,
    );
  } else if (tv && tvCam === 1) {
    eye = pt(s - 10, cl(x + 5, -8, 8), 7.1);
    target = pt(s + 6, x, 0.2);
    fov = 44;
  } else if (tv && tvCam === 2) {
    eye = local(-2.45, 1.02, 3.41);
    target = local(0, 0.69, -0.23);
    fov = 57;
  } else if (view === 3 && !tv) {
    eye = local(
      driverEye.x + cl(-side * 0.28 + sway, -0.021, 0.021),
      driverEye.y + cl(bob, -0.006, 0.006),
      driverEye.z + pitch * 0.42,
    );
    target = local(
      driverLook.x + cl(yawRate * 1.2, -1.1, 1.1),
      driverLook.y - pitch * 3,
      driverLook.z,
    );
    fov = driverFOV;
    roll = cl(side * 0.33, -0.017, 0.017);
  } else if (view === 1 || tv) {
    eye = local(sway * 0.5, 1.32 + bob, 0.38);
    target = local(cl(yawRate * 0.4, -0.4, 0.4), -0.88 - pitch * 4, -15);
    roll = side * 0.26 + sway;
    fov = 67 + v * 0.047;
  } else {
    let high = view === 2;
    let aim = a + (tv ? 0 : (me.beta || 0) * -0.35);
    camYaw = camYaw ?? aim;
    camYaw +=
      Math.atan2(Math.sin(aim - camYaw), Math.cos(aim - camYaw)) *
      (1 - Math.exp(-dt * (high ? 7.5 : 10)));
    let dist = (high ? 8.8 : 5.88) + v * 0.008 + pitch * 4;
    eye = new V(-side * 2 + sway, (high ? 3.62 : 1.7) + bob - pitch * 3, dist)
      .applyAxisAngle(vertical, camYaw)
      .add(me.root.position);
    let shoe = pt(s - dist),
      rad = eye.clone().sub(shoe),
      right = new V(1, 0, 0).applyAxisAngle(vertical, angle(s - dist)),
      offset = rad.dot(right);
    eye.addScaledVector(right, cl(offset, -10.57, 10.57) - offset);
    target = local(0, high ? 0.3 : 0.72, high ? -6 : -4.2);
    target.lerp(pt(s + 10, x, 0.58), high ? 0.27 : 0.16);
    fov = (high ? 54 : 55) + v * 0.137;
    roll = side * 0.41 + sway * 0.42;
  }
  C.position.copy(eye);
  C.lookAt(target);
  C.rotateZ(roll);
  C.fov = portrait && !menu ? Math.max(82, fov) : fov;
  C.updateProjectionMatrix();
  sky.position.copy(eye);
  let focus = local(0, 0, -8);
  light.target.position.copy(focus);
  light.position.copy(focus).addScaledVector(sun, 72);
}
let tvEye = null,
  activeShot = -1;
for (let j = 0; j < 15; j++) $("rev").append(document.createElement("i"));
const rev = [...$("rev").children];
function display(gear, rpm, now) {
  if (now < uiTime) return;
  uiTime = now + 34;
  const put = (id, t) => {
    if ($(id).textContent !== t) $(id).textContent = t;
  };
  put("place", rank() + "º");
  put("count", lap + " / " + raceLaps);
  raceHud(now);
  put("timer", time(Math.max(0, clock - lapStart)));
  put("split", "S" + (me.s < 0 ? 1 : 1 + Math.floor((cycle(me.s) * 3) / L)));
  put("gear", String(gear));
  put("km", String(Math.round(me.v * 3.6)));
  $("speed").hidden = view === 3;
  $("power").style.transform = "scaleX(" + me.throttle + ")";
  $("braking").style.transform = "scaleX(" + me.brake + ")";
  rev.forEach(
    (el, j) =>
      (el.style.background =
        rpm * 15 >= j
          ? j < 6
            ? "#66eda3"
            : j < 11
              ? "#ff3427"
              : "#739cff"
          : "#454958"),
  );
  put(
    "msg",
    clock < 0
      ? ""
      : clock < 0.7
        ? "VAI!"
        : me.warnBrake
          ? "FREIE"
          : flashAt > now
            ? camHint
            : "",
  );
  ctx.clearRect(0, 0, 180, 145);
  ctx.lineJoin = "round";
  ctx.strokeStyle = "#141722bb";
  ctx.lineWidth = 8;
  ctx.stroke(path);
  ctx.strokeStyle = "#f5f6ff";
  ctx.lineWidth = 2.6;
  ctx.stroke(path);
  for (let o of [...cars].reverse()) {
    let p = o.root.position;
    ctx.fillStyle = o.i ? "#d7dbe4" : "#ff3726";
    ctx.beginPath();
    ctx.arc(32 + p.x * 0.21, 72 + p.z * 0.21, o.i ? 3 : 5, 0, 7);
    ctx.fill();
    ctx.lineWidth = 1;
    ctx.strokeStyle = o.i ? "#141722" : "white";
    ctx.stroke();
  }
}
let last = performance.now(),
  slow = 0,
  nextDraw = 0,
  loadFrames = 0;
function frame(now) {
  requestAnimationFrame(frame);
  if (
    document.hidden ||
    (mode !== "race" && !tv && !garage && now < nextDraw)
  ) {
    last = now;
    return;
  }
  nextDraw = now + (mode === "pause" ? 95 : 32);
  let dt = Math.min(0.12, (now - last) / 1000);
  last = now;
  controller();
  if (mode === "race" && clock > 0) {
    slow = dt > 0.032 ? slow + 1 : Math.max(0, slow - 1);
    if (slow >= 36 && R.getPixelRatio() > 0.82) {
      R.setPixelRatio(Math.max(0.8, R.getPixelRatio() * 0.84));
      R.setSize(innerWidth, innerHeight);
      slow = 0;
    }
  }
  if (garage) runLab(dt);
  else if (tv) runReplay(dt);
  else if (mode === "race") {
    step(dt);
    if (clock >= 0 && (!snaps.length || clock - snaps.at(-1).t >= 0.033)) {
      snaps.push(snap());
      while (snaps.length > 2 && clock - snaps[0].t > 17) snaps.shift();
    }
    if (me.inPit && me.serviceT >= -2.55 && me.serviceT < 4.5) {
      if (!boxFootage.length || clock - boxFootage.at(-1).t > 0.55)
        boxFootage = [];
      if (!boxFootage.length || clock - boxFootage.at(-1).t >= 0.023)
        boxFootage.push(snap());
    }
    if (mode === "finish") {
      $("title").setAttribute("aria-label", rank() + "º lugar");
      $("settings").hidden = true;
      $("filmButton").hidden = false;
      $("go").innerText = "Correr novamente";
    }
  }
  let menu = mode === "menu" || mode === "finish";
  envUpdate();
  let animDt =
    mode === "pause" || (garage && garageHold) ? 0 : tv ? dt * rate : dt;
  fxClock += animDt;
  for (let o of cars) {
    o.root.visible =
      o === me || (!garage && !o.finished && Math.abs(gapTo(me, o)) < 245);
    if (!o.root.visible) continue;
    for (let wheel of o.wheels) {
      if (wheel.userData.tire !== o.compound) {
        applyRubber(wheel, o.compound);
        wheel.userData.tire = o.compound;
      }
      wheel.rotation.order = "YXZ";
      wheel.rotation.x = -o.tyreRoll;
      wheel.rotation.y = wheel.position.z < 0 ? -o.steerAngle : 0;
    }
    o.root.position.copy(
      pt(o.s, o.x, Math.max(0, o.curb * 0.009 * Math.sin(fxClock * 93))),
    );
    o.root.rotation.order = "YXZ";
    o.root.rotation.y = angle(o.s) + o.yaw;
  }
  let stand = me.inPit && me.serviceT < 5 + me.tyreRepair + me.pitHold;
  drawCrew(stand, me.serviceT, me, me.oldCompound, me.nextCompound);
  setCamera(dt, now, menu);
  updatePitWorld(me.serviceT, stand);
  showService();
  for (let j = 0; j < 5; j++)
    lamps[j].color.setRGB(
      !menu && clock < 0 && clock >= -3 + j * 0.5 ? 4 : 0.042,
      0.009,
      0.004,
    );
  let gear = cl(
      gears.findIndex((n) => me.v < n),
      1,
      8,
    ),
    rpm = sound(me.v, gear, now);
  updateDriver(!menu && !tv && !me.inPit && view === 3, now, gear, rpm);
  fxStep(animDt, fxClock * 1000, menu, me.v);
  if (!menu && !tv && !garage) display(gear, rpm, now);
  render(menu, me.v, fxClock * 1000, local);
  if (loadFrames++ === 1) {
    $("loading").style.opacity = "0";
    setTimeout(() => ($("loading").hidden = true), 450);
  }
}
showMenu();
requestAnimationFrame(frame);
