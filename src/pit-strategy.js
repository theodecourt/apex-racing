const pitSlots = [34, -58, -35, -12, 11, 57, 80, 103];
function boxBlend(x) {
  x = cl(x, 0, 1);
  return x * x * (3 - 2 * x);
}
function waterAt(t) {
  if (weatherMode === "storm") return 0.91;
  if (weatherMode === "sun") return 0;
  let duration = (raceLaps - 0.15) * 66,
    q = t / duration;
  return 0.93 * boxBlend((q - 0.17) / 0.19) * (1 - boxBlend((q - 0.57) / 0.24));
}
function resetPits() {
  for (let o of cars)
    Object.assign(o, {
      inPit: false,
      pending: null,
      pitPhase: 0,
      serviceT: -100,
      oldCompound: o.compound,
      nextCompound: o.compound,
      pitGoal: 0,
      pitTime: 0,
      pitDistance: 0,
      pitVisit: 0,
      pitHold: 0,
      changed: false,
      pitLoss: 0,
    });
}
function requestStop(o, code) {
  if (o.inPit || o.finished) return false;
  let line = (Math.floor(Math.max(0, o.s) / L) + 1) * L;
  if (o.s > line - 180) line += L;
  if (line >= (raceLaps - 0.01) * L) return false;
  o.pending = code;
  o.pitGoal = line;
  return true;
}
function enterBox(o, line) {
  let target = pitSlots[o.i];
  Object.assign(o, {
    inPit: true,
    pitPhase: 1,
    pitGoal: line,
    pitFrom: o.x,
    pitAt: o.s - line,
    pitStart: clock,
    serviceT: -100,
    oldCompound: o.compound,
    nextCompound: o.pending || o.compound,
    pending: null,
    changed: false,
    pitHold: 0,
    boost: false,
    harvest: false,
    passTime: 0,
    off: 0,
    curb: 0,
    impact: 0,
    slip: 0,
    tyreRepair: o.damage > 0.34 ? 2.15 : 0,
  });
}
function pitStep(o, dt) {
  if (!o.inPit) {
    if (!o.pending || o.s < o.pitGoal - 180) return false;
    enterBox(o, o.pitGoal);
  }
  const box = pitSlots[o.i],
    s = o.s - o.pitGoal,
    was = o.v,
    prevX = o.x,
    oldYaw = o.yaw;
  let next = s,
    limit = 80 / 3.6,
    dist = box - s;
  let atBox = o.pitPhase === 3;
  if (atBox) {
    o.v = 0;
    o.serviceT += dt;
    if (!o.changed && o.serviceT >= 2.5) {
      fitTyres(o, o.nextCompound);
      o.changed = true;
    }
    if (o.serviceT >= 2.65 + o.tyreRepair) {
      let busy = cars.some(
        (b) =>
          b !== o &&
          b.inPit &&
          b.x > -17.5 &&
          b.x < -12 &&
          b.s - b.pitGoal - box > -17 &&
          b.s - b.pitGoal - box < 6,
      );
      if (busy && o.pitHold < 3.2) o.pitHold += dt;
      else {
        o.pitPhase = 4;
        o.pitTime = o.serviceT;
      }
    }
  } else {
    let entering = o.pitPhase < 3;
    let target = limit;
    if (s < -115) target = Math.sqrt(limit * limit + 2 * 17.5 * (-115 - s));
    else if (s > 120) target = 38;
    if (entering) target = Math.min(target, Math.sqrt(30 * Math.max(0, dist)));
    if (s > -120 && s < 120 && Math.abs(o.x + 14) < 2.9)
      for (let b of cars) {
        let gap = b.s - b.pitGoal - s;
        if (
          b !== o &&
          b.inPit &&
          gap > 0 &&
          gap < 22 &&
          Math.abs(b.x - o.x) < 2.47
        )
          target = Math.min(target, Math.max(0, b.v + 1.6 * (gap - 6.3)));
      }
    o.v = cl(
      was + cl(target - was, -dt * 24, dt * 10.4),
      0,
      s >= -115 && s <= 120 ? limit : 89.5,
    );
    next = s + (o.v + was) * dt * 0.5;
    if (entering) {
      if (next >= -115) o.pitPhase = 2;
      let left = Math.max(0, box - next);
      if (left < 16.47) o.serviceT = -Math.sqrt(left / 7.5);
      else o.serviceT = -1.482 - (left - 16.47) / limit;
      if (left < 0.002 || next >= box) {
        o.v = 0;
        next = box;
        o.serviceT = 0;
        o.pitPhase = 3;
      }
    } else o.serviceT += dt;
  }
  let pos = -14;
  if (next < -115)
    pos =
      o.pitFrom +
      (-14 - o.pitFrom) * boxBlend((next - o.pitAt) / (-115 - o.pitAt));
  else if (next > 120) pos = -14 + 8.8 * boxBlend((next - 120) / 65);
  if (next <= box)
    pos -=
      5 *
      boxBlend(
        (next - box + Math.min(33, box + 115)) /
          (Math.min(33, box + 115) - 7.5),
      );
  else
    pos -=
      5 * (1 - boxBlend((next - box - 5.2) / (Math.min(32, 120 - box) - 5.2)));
  o.s = o.pitGoal + next;
  o.x = pos;
  let moved = next - s;
  o.tyreRoll += Math.hypot(moved, pos - prevX) / 0.368;
  o.ax = (o.v - was) / dt;
  o.ay = 0;
  o.vx = (pos - prevX) / dt;
  o.heading =
    moved > 0.000001 ? cl(Math.atan2(pos - prevX, moved), -0.63, 0.63) : 0;
  o.yaw = -o.heading;
  o.yawRate = (oldYaw - o.yaw) / dt;
  o.beta = 0;
  o.steerAngle = cl((3.13 * o.yawRate) / Math.max(o.v, 8), -0.25, 0.25);
  o.throttle = cl(o.ax / 10.4, 0, 1);
  o.brake = cl(-o.ax / 18, 0, 1);
  o.warnBrake = false;
  o.tyreTemp += (32 - o.tyreTemp) * 0.006 * dt;
  o.brakeTemp += (85 - o.brakeTemp) * 0.044 * dt;
  o.pitDistance = box - next;
  if (next >= 185) {
    o.pitLoss = clock - o.pitStart;
    o.pitPhase = 0;
    o.inPit = false;
    o.serviceT = -100;
    o.vx = 0;
    o.heading = 0;
    o.yaw = 0;
    o.yawRate = 0;
    o.pitVisit++;
  }
  return true;
}
// The endurance driver uses representative dry and wet braking profiles.
const dryPlan = new Proxy({}, { get: (_, i) => paceTables[13][i] });
const rainPlan = new Proxy({}, { get: (_, i) => paceTables[7][i] });
