// Single-track model in a curvilinear road frame. s is distance along the
// spline, x points right, speeds are m/s. Three.js Y rotation is left-positive.
let bend = (s) => Math.sin(angle(s + 8) - angle(s - 8)) / 16;
const circuitSteps = Math.ceil(L),
  metres = L / circuitSteps;
const yawTable = new Float64Array(circuitSteps),
  sweep = new Float64Array(circuitSteps);
const cycle = (d) => d - Math.floor(d / L) * L;
const gapTo = (a, b) => cycle(b.s - a.s + L * 0.5) - L * 0.5;
const smoothDyn = (x, t, rate, dt) => x + (t - x) * (1 - Math.exp(-rate * dt));
const unitRace = (x) => cl(x, 0, 1);
function roadSample(table, s) {
  let u = cycle(s) / metres,
    j = Math.floor(u),
    next = (j + 1) % circuitSteps;
  return table[j] + (table[next] - table[j]) * (u - j);
}
for (let j = 0; j < circuitSteps; j++) {
  const s = j * metres;
  yawTable[j] = Math.sin(angle(s - 0.5) - angle(s + 0.5));
  sweep[j] = Math.sin(angle(s - 9) - angle(s + 9)) / 18;
}
// Brake envelopes for different levels of grip. Interpolation lets each car
// follow changing road conditions, temperature and wear independently.
const paceTables = Array.from({ length: 17 }, (_, index) => {
  const plan = new Float32Array(circuitSteps),
    mu = 0.3 + 0.05 * index;
  for (let j = 0; j < circuitSteps; j++) {
    const side = mu * 0.91;
    plan[j] = Math.min(
      89,
      Math.sqrt(
        (17.4 * side) / Math.max(0.00001, Math.abs(sweep[j]) - 0.00322 * side),
      ),
    );
  }
  for (let j = 2 * circuitSteps - 1; j >= 0; j--) {
    let a = j % circuitSteps,
      v = plan[(a + 1) % circuitSteps];
    let available = (17.4 + 0.00322 * v * v) * mu;
    let lateral = (Math.abs(sweep[a]) * v * v) / available;
    let braking =
      0.79 * available * Math.sqrt(Math.max(0.14, 1 - lateral * lateral)) +
      0.0011 * v * v;
    plan[a] = Math.min(plan[a], Math.sqrt(v * v + 2 * metres * braking));
  }
  return plan;
});
function paceAt(s, mu) {
  const p = cl((mu - 0.3) * 20, 0, 15.9999),
    j = p | 0;
  return (
    roadSample(paceTables[j], s) * (j + 1 - p) +
    roadSample(paceTables[j + 1], s) * (p - j)
  );
}
// Stint life is compressed for this circuit and race distance. Temperature,
// axle loads, slip, rain and driving style change the useful life of a set.
const compoundData = {
  S: { optimum: 100, blanket: 75, life: 4.8, peak: 1.043 },
  M: { optimum: 105, blanket: 73, life: 7.9, peak: 1 },
  H: { optimum: 110, blanket: 72, life: 11.9, peak: 0.968 },
  I: { optimum: 79, blanket: 62, life: 8.2, peak: 0.929 },
  W: { optimum: 63, blanket: 54, life: 10.6, peak: 0.786 },
};
const isSlick = (code) => code === "S" || code === "M" || code === "H";
const dampCompound = (m) => (m >= 0.68 ? "W" : m >= 0.25 ? "I" : "");
const ruleSeconds = 25;
let resolvingRace = false;
function tyreRulesMet(o = me) {
  return raceLaps < 8 || o.usedWet || o.dryUsed.length >= 2;
}
function countCompound(o) {
  const c = o.compound;
  if (!o.compounds.includes(c)) o.compounds.push(c);
  if (isSlick(c)) {
    if (!o.dryUsed.includes(c)) o.dryUsed.push(c);
  } else o.usedWet = true;
  o.setCounted = true;
}
function installSet(o, code) {
  code = compoundData[code] ? code : "M";
  const b = compoundData[code].blanket;
  Object.assign(o, {
    compound: code,
    tyreAge: 0,
    wear: 0,
    tyreTemp: b,
    tyreTemps: [b, b, b, b],
    tyreWear: [0, 0, 0, 0],
    setCounted: false,
    gripFactor: 1,
  });
}
function fitTyres(o, code) {
  installSet(o, code);
  o.pitCount++;
  o.damage = o.slip = o.impact = o.damageDelay = 0;
  o.brakeTemp = Math.max(80, o.brakeTemp * 0.69);
  o.boost = o.harvest = false;
  o.setHistory.push(code);
}
function initialSet(o) {
  if (o === me && compoundData[selectedTyre]) return selectedTyre;
  const damp = dampCompound(moisture);
  if (damp) return damp;
  const choices =
    raceLaps >= 16 ? "MMHSHMHM" : raceLaps >= 8 ? "MSMHSMSM" : "SSSMSMSS";
  return choices[o.i] || "M";
}
function resetDynamics() {
  moisture = unitRace(waterAt(0));
  for (const o of cars) {
    Object.assign(o, {
      yaw: 0,
      heading: 0,
      beta: 0,
      yawRate: 0,
      steerAngle: 0,
      vx: 0,
      ax: 0,
      ay: 0,
      impact: 0,
      slip: 0,
      curb: 0,
      off: 0,
      throttle: 0,
      brake: 0,
      draft: 0,
      targetSpeed: 89,
      warnBrake: false,
      passX: 0,
      passTime: 0,
      style: [1, 0.88, 0.85, 0.9, 0.84, 0.89, 0.865, 0.909][o.i] || 0.91,
      tyreRoll: 0,
      energy: 0.82,
      boost: false,
      harvest: false,
      fuel: 0.73 * raceLaps + 0.84,
      fuelSaving: false,
      damage: 0,
      damageDelay: 0,
      brakeTemp: 310,
      penalty: 0,
      tyrePenalty: 0,
      pitCount: 0,
      compounds: [],
      dryUsed: [],
      usedWet: false,
      decisionLap: -1,
      lapsCompleted: 0,
      startedLine: false,
      lapStart: 0,
      lastLap: 0,
      bestLap: 0,
      lapTimes: [],
      finishTime: null,
      totalTime: null,
      finished: false,
      dnf: false,
    });
    installSet(o, initialSet(o));
    o.setHistory = [o.compound];
    countCompound(o);
    o.gripFactor = roadGrip(o, moisture);
  }
}
function compareRace(a, b) {
  if (a.finished && b.finished)
    return (
      a.totalTime - b.totalTime || a.finishTime - b.finishTime || a.i - b.i
    );
  if (a.finished !== b.finished) return a.finished ? -1 : 1;
  return b.s - a.s || b.i - a.i;
}
function standings() {
  return cars.slice().sort(compareRace);
}
function rank(o = me) {
  let place = 1;
  for (const other of cars)
    if (other !== o && compareRace(other, o) < 0) place++;
  return place;
}
// Account for tread water clearance and for the wet tyre overheating on
// drying asphalt. The driver sees the same grip crossover as the AI.
function roadGrip(o, m) {
  let c = o.compound,
    compound = compoundData[c],
    delta = o.tyreTemp - compound.optimum;
  let surface;
  if (c === "I") {
    let d = m - 0.28;
    surface = compound.peak - 0.2 * Math.abs(d) - 0.43 * d * d;
  } else if (c === "W") {
    let d = m - 0.72;
    surface = compound.peak - (d < 0 ? 0.27 * d * d : 0.174 * d);
  } else {
    let film =
      0.28 * m + 0.31 * m * m + 0.071 * unitRace((o.v * o.v) / 3600) * m;
    surface = compound.peak * Math.max(0.424, 1 - film);
  }
  let outside = Math.max(0, Math.abs(delta) - 11);
  let thermal =
    1 - Math.min(0.235, (delta > 0 ? 0.000218 : 0.000135) * outside * outside);
  let w = o.wear,
    cliff = unitRace((w - 0.73) / 0.27);
  let rubber = 1 - 0.023 * w - 0.062 * w * w - 0.232 * cliff * cliff;
  return cl(surface * thermal * rubber, 0.275, 1.07);
}
function heatAndWear(o, dt, travel, grip, engine, braking, recovered) {
  const c = o.compound,
    tyre = compoundData[c],
    m = moisture;
  const v = o.v,
    rolling = cl(v / 33, 0, 1.11),
    speedHeat = unitRace(v / 18);
  const lat = unitRace(Math.abs(o.ay) / grip),
    long = unitRace((engine + braking) / grip);
  const brakeShare = unitRace(braking / grip),
    driveShare = unitRace(engine / grip);
  // Disc energy balance. The motor-generator removes a portion of the
  // requested braking power before it turns into heat at the discs.
  const cooling = 0.017 + 0.00154 * v + 0.026 * m;
  const discPower = Math.max(
    0,
    braking * v - (recovered * 1000) / (796 + o.fuel),
  );
  o.brakeTemp = cl(
    o.brakeTemp + dt * (discPower * 0.316 - (o.brakeTemp - 27) * cooling),
    27,
    1220,
  );
  const brakeHeat = Math.max(0, o.brakeTemp - 120) * 0.026;
  const slick = isSlick(c);
  const dryHeat = slick
    ? 0
    : (c === "I" ? 23 : 44) * unitRace(1 - m / (c === "I" ? 0.34 : 0.67));
  const heat =
    (rolling * 38 +
      lat * lat * 30 +
      long * 12 +
      brakeHeat +
      o.slip * 33 +
      o.curb * 8) *
    speedHeat;
  const target =
    24 -
    6 * m +
    dryHeat * rolling +
    (heat + 5 * speedHeat) * (1 - m * (slick ? 0.57 : 0.393));
  const thermalRate = 1 - Math.exp(-dt * (0.038 + 0.00081 * v + 0.025 * m));
  // Outside tyres carry more vertical load. Positive ay indicates a right
  // turn and loads the left pair. Tyre arrays are FL, FR, RL, RR.
  const lateralLoad = cl(o.ay / grip, -1, 1);
  const axialLoad = brakeShare - driveShare * 0.84;
  const mismatch = slick
    ? 0
    : (c === "I" ? 1.2 : 1.96) * unitRace(1 - m / (c === "I" ? 0.3 : 0.64));
  const strain =
    0.54 +
    0.39 * lat * lat +
    0.27 * long +
    0.49 * o.slip +
    0.21 * o.curb +
    0.44 * o.off;
  const ds = travel / L;
  const abrasion = (ds / tyre.life) * strain * (1 + mismatch);
  let t = 0,
    sum = 0,
    highest = 0;
  for (let j = 0; j < 4; j++) {
    let load =
      (j % 2 === 0 ? 1 : -1) * lateralLoad * 0.23 +
      (j < 2 ? 1 : -1) * axialLoad * 0.21;
    const temp = (o.tyreTemps[j] +=
      thermalRate * (target + load * 38 - o.tyreTemps[j]));
    const overheat = unitRace((temp - tyre.optimum - 9) / 27);
    let wear = (o.tyreWear[j] = unitRace(
      o.tyreWear[j] + abrasion * (1 + load) * (1 + 1.12 * overheat),
    ));
    t += temp;
    sum += wear;
    highest = Math.max(highest, wear);
  }
  o.tyreAge += ds;
  o.tyreTemp = t * 0.25;
  o.wear = sum * 0.2 + highest * 0.2;
}
function impactDamage(o, speed) {
  if (speed <= 2.5 || o.damageDelay > 0) return;
  const severity = (speed - 2.5) ** 1.18;
  o.damage = unitRace(o.damage + severity * 0.0059 * (1 - o.damage * 0.39));
  o.damageDelay = 0.27;
}
function energyAndFuel(o, dt, travel, engine, braking, mass, powerLimit) {
  let v = o.v;
  // Approximate 3 MJ usable store. All cars share the same engine map,
  // brake harvesting limit and requested boost power.
  const lift = Math.max(0, 1 - o.throttle - o.brake);
  const recovered =
    Math.min(154, braking * mass * v * 0.000155) + lift * Math.min(16, v * 0.4);
  const output = engine * mass * v * 0.001;
  const demanded = o.boost ? 150 : 0;
  const electric = Math.min(
    demanded,
    output * 0.34,
    Math.max(0, output - powerLimit * 0.56),
  );
  const incoming = Math.min(recovered * 0.75, ((1 - o.energy) * 3000) / dt);
  o.energy = unitRace(o.energy + ((incoming - electric / 0.945) * dt) / 3000);
  o.harvest = incoming > 5;
  if (electric < 1) o.boost = false;
  let burn = (0.0001 + Math.max(0, output - electric) * 0.00000074) * travel;
  if (o.fuelSaving) burn *= 0.81;
  o.fuel = Math.max(0, o.fuel - burn);
  return o.brake > 0 ? (incoming * o.brake) / (o.brake + lift * 0.4) : 0;
}
// Choose the next set using a forecast for the middle of the next lap.
// Use the same recommendation in the pit menu and in AI decisions.
function forecastRoad(o) {
  let left = o.s < 0 ? L - 180 : L - cycle(o.s) - 180;
  if (left < 0 && !o.inPit) left += L;
  let sec = Math.max(0, left) / (37 - 6 * moisture);
  let t = Math.max(0, clock) + sec + 13;
  return unitRace(
    waterAt(t + 8) * 0.3 + waterAt(t + 31) * 0.5 + waterAt(t + 53) * 0.2,
  );
}
function suggestedTyre(o = me) {
  const upcoming = dampCompound(forecastRoad(o));
  if (upcoming) return upcoming;
  const remaining = Math.max(1, raceLaps - o.lapsCompleted - 1);
  let code = remaining <= 4 ? "S" : remaining <= 7 ? "M" : "H";
  if (!tyreRulesMet(o) && o.dryUsed.includes(code)) {
    code = code === "S" ? "M" : code === "H" ? "M" : remaining <= 5 ? "S" : "H";
  }
  return code;
}
function planStop(o) {
  if (
    !o.i ||
    o.pending ||
    o.inPit ||
    o.s <= 0 ||
    o.lapsCompleted >= raceLaps - 1
  )
    return;
  let left = L - cycle(o.s),
    lapNo = o.lapsCompleted + 1;
  if (left > 488 || left < 220 || o.decisionLap === lapNo) return;
  o.decisionLap = lapNo;
  let next = suggestedTyre(o),
    newWeather = dampCompound(forecastRoad(o));
  let nowTyre = o.compound,
    wetSet = !isSlick(nowTyre);
  let remaining = raceLaps - lapNo;
  let projected = o.wear + (o.wear / Math.max(0.8, o.tyreAge)) * (left / L);
  let age = o.tyreAge + left / L;
  let spent = projected >= 0.79 || age >= compoundData[nowTyre].life * 0.88;
  let must = !tyreRulesMet(o) && remaining === 1;
  let mismatch = newWeather ? newWeather !== nowTyre : wetSet;
  let strategy = false;
  if (!tyreRulesMet(o)) {
    // A few cars undercut with softs, others protect track position longer.
    const sequence =
      raceLaps === 8 ? [4, 3, 5, 5, 3, 4, 3, 4] : [8, 6, 9, 4, 10, 7, 9, 6];
    let due = sequence[o.i];
    const nearbyThreat = cars.some(
      (b) =>
        b !== o &&
        !b.finished &&
        !b.inPit &&
        gapTo(o, b) < 0 &&
        gapTo(o, b) > -19,
    );
    if (nearbyThreat && lapNo === due - 1 && projected > 0.59 && remaining <= 9)
      due--;
    strategy = lapNo >= due;
  }
  if (mismatch || must || strategy || spent || o.damage > 0.43) {
    requestStop(o, next);
  }
}
function dynamicsTick(dt) {
  moisture = unitRace(waterAt(clock));
  let rain = moisture > 0.45,
    assisted = assist;
  let keyTurn = +!!(keys.d || keys.arrowright) - +!!(keys.a || keys.arrowleft);
  let axis = cl(keyTurn || keys.analogSteer || 0, -1, 1);
  steer = smoothDyn(steer, axis, !axis ? 13 : 8.3, dt);
  for (let o of cars) {
    if (o.finished) continue;
    if (pitStep(o, dt)) {
      o.boost = o.harvest = false;
      const correction =
        o.tyreTemp -
        (o.tyreTemps[0] + o.tyreTemps[1] + o.tyreTemps[2] + o.tyreTemps[3]) *
          0.25;
      for (let j = 0; j < 4; j++) o.tyreTemps[j] += correction;
      continue;
    }
    if (!o.setCounted) countCompound(o);
    planStop(o);
    let { s, x, v, i } = o;
    let mass = 796 + o.fuel,
      inertia = 796 / mass;
    o.damageDelay = Math.max(0, o.damageDelay - dt);
    let mu = (o.gripFactor = roadGrip(o, moisture));
    let aero = inertia * (1 - 0.52 * o.damage);
    let envelope = mu * (0.68 + 0.32 * aero);

    let q = roadSample(sweep, s + 0.19 * v);
    const k = q / (1 - q * x),
      g = (17.4 + 0.00322 * v * v * aero) * mu,
      limit = paceAt(s, envelope);
    o.targetSpeed = limit;
    o.warnBrake = v > 17 && v > paceAt(s + v * 0.47, envelope) + 1;
    let wake = 0,
      ahead = null,
      distance = 140;
    for (let other of cars)
      if (other !== o && !other.finished && !other.inPit) {
        const ds = gapTo(o, other),
          across = Math.abs(x - other.x);
        if (ds > 0 && ds < 115) {
          wake = Math.max(
            wake,
            (1 - ds / 115) * Math.max(0, 1 - across / 2.45),
          );
          if (ds < distance && across < 2.65) {
            distance = ds;
            ahead = other;
          }
        }
      }
    o.draft = smoothDyn(o.draft, wake * cl(v / 55, 0, 1), 4, dt);
    let throttle = 0,
      brake = 0,
      demand = 0;
    if (i) {
      let pre = roadSample(sweep, s + v * 0.72 + 10);
      let line =
        cl(q * 111 - pre * 82, -2.8, 2.8) +
        0.5 * Math.sin(i * 4.12 + s * 0.017);
      // Hold the paired grid lanes for the launch, then blend into a racing line.
      let grid = cl((s - 43) / 90, 0, 1);
      let targetX = (i % 2 ? 2 : -2) * (1 - grid) + grid * line;
      let target = Math.min((rain ? 71 : 83) * o.style, limit * o.style);
      o.passTime = Math.max(0, o.passTime - dt);
      if (
        ahead &&
        distance < Math.max(18, v * 0.55 + (v - ahead.v) * 1.1) &&
        o.passTime <= 0
      ) {
        let left = ahead.x - 3.03,
          right = ahead.x + 3.03;
        const cost = (z) => {
          let c =
            Math.abs(z) > 6.12 ? 100 : Math.abs(z - x) + Math.abs(z) * 0.43;
          for (let b of cars)
            if (b !== o && b !== ahead && !b.inPit && !b.finished) {
              let ds = gapTo(o, b);
              if (ds > -7 && ds < distance + 4 && Math.abs(z - b.x) < 2.16)
                c += 25;
            }
          return c;
        };
        let side = cost(left) < cost(right) ? left : right;
        if (cost(side) < 24) {
          o.passX = side;
          o.passTime = 0.95 + Math.max(0, 18 - distance) * 0.045;
        }
      }
      if (o.passTime > 0) targetX = o.passX;
      // Do not drift back across a rival while wheel to wheel.
      for (let b of cars)
        if (
          b !== o &&
          !b.inPit &&
          !b.finished &&
          Math.abs(gapTo(o, b)) < 6.5 &&
          Math.abs(b.x - x) < 3.8
        )
          targetX =
            b.x > x
              ? Math.min(targetX, b.x - 2.48)
              : Math.max(targetX, b.x + 2.48);
      targetX = cl(targetX, -6.38, 6.38);
      if (o.pending && s > 0 && L - cycle(s) < 440) {
        const approach = unitRace((440 - (L - cycle(s))) / 154);
        targetX += (-4.6 - targetX) * approach;
        target = Math.min(target, 43 + Math.max(0, L - cycle(s) - 230) * 0.2);
      }
      if (ahead) {
        let margin = distance - 5.42 - v * 0.066;
        target = Math.min(target, Math.max(0, ahead.v + margin * 1.31));
      }
      let error = target - v;
      throttle =
        clock < 0.08 + 0.036 * (i % 4)
          ? 0
          : cl(0.26 + error * 0.43, 0, 1) * (0.59 + 0.31 * o.style);
      brake = cl((-error - 0.22) * 0.32, 0, 0.96);
      let vxTarget = cl((targetX - x) * 1.76, -6.8, 6.8);
      demand = k * v * v + (vxTarget - o.vx) * 4.25;
    } else {
      throttle =
        keys.w || keys.arrowup ? 1 : cl(keys.analogThrottle || 0, 0, 1);
      brake = keys.s || keys.arrowdown ? 1 : cl(keys.analogBrake || 0, 0, 1);
      if (assisted) {
        // Keyboard assistance damps heading drift and partially anticipates a
        // bend. Direction and pace are still needed to hold the chosen line.
        let corner = k * v * v,
          intensity = cl(Math.abs(k) * 108, 0, 1);
        let same = Math.sign(steer) === Math.sign(k);
        let turnGain = same ? 1 - 0.71 * intensity : 1;
        let stick = steer * turnGain * Math.min(g * 1.24, v * v * 0.089);
        demand =
          corner * (0.62 + 0.25 * Math.max(0, steer * Math.sign(k))) +
          stick -
          o.vx * 3.6;
      } else demand = steer * Math.min(g * 1.35, v * v * 0.115);
    }
    let absX = Math.abs(x);
    o.off = cl((absX - 7.3) / 1.38, 0, 1);
    o.curb =
      Math.max(0, 1 - Math.abs(Math.abs(absX - 7.81) - 0.83) / 0.61) *
      cl(v / 14, 0, 1);
    const grip =
      g * (1 - (rain ? 0.51 : 0.42) * o.off - 0.09 * o.curb - 0.072 * o.draft);
    // Speed-sensitive rack, 3.14 m wheelbase. Front/rear slip produces
    // yaw torque independently of the road curvature and the control input.
    const lf = 1.61,
      lr = 1.53,
      wb = lf + lr;
    const req = cl(demand / grip, -1.14, 1.14);
    const steerAim = cl(
      (wb * req * grip) / Math.max(v * v, 26) + 0.021 * req,
      -0.389,
      0.389,
    );
    o.steerAngle = smoothDyn(o.steerAngle, steerAim, i ? 21 : 17, dt);
    o.brake = smoothDyn(o.brake, brake, brake > o.brake ? 24 : 17, dt);
    o.throttle = smoothDyn(o.throttle, throttle * (1 - brake), 13, dt);
    let frontLoad = cl(lr / wb - o.ax * 0.0028, 0.39, 0.62);
    const vf = Math.max(11, v);
    let slipF = o.steerAngle - Math.atan(o.beta + (lf * o.yawRate) / vf);
    let slipR = -Math.atan(o.beta - (lr * o.yawRate) / vf);
    let latF = Math.tanh(12.3 * slipF),
      latR = Math.tanh(15.6 * slipR);
    // Combined tyre envelope. Braking and rear-wheel drive use grip that
    // is no longer available to generate a lateral force.
    o.fuelSaving = o.fuel < 0.62 * Math.max(0, raceLaps - s / L);
    let request = i
      ? o.energy > 0.31 &&
        Math.abs(q) < 0.008 &&
        (o.draft > 0.1 || o.energy > 0.58 || s / L > raceLaps - 1)
      : !!(keys.shift || keys.padBoost);
    o.boost =
      request &&
      o.energy > (o.boost ? 0.002 : 0.046) &&
      o.throttle > 0.52 &&
      v > 22 &&
      o.brake < 0.05;
    let powerLimit =
      650 *
      (1 - 0.23 * o.damage) *
      (o.fuelSaving ? 0.89 : 1) *
      (o.fuel > 0 ? 1 : 0.47);
    let accPower =
      Math.min(
        (12.7 + 0.003 * v * v) * inertia,
        ((powerLimit + (o.boost ? 150 : 0)) * 1000) / mass / Math.max(1, v),
      ) * o.throttle;
    const rearCapacity = grip * (1 - frontLoad);
    let engine = Math.min(
      accPower,
      rearCapacity * 1.18 * Math.sqrt(Math.max(0.04, 1 - 0.9 * latR * latR)),
    );
    let frictionBrake =
      o.brake *
      Math.sqrt(Math.max(0.21, 1 - 0.71 * (latF * latF + latR * latR) * 0.5));
    let front =
      grip *
      frontLoad *
      latF *
      Math.sqrt(1 - 0.77 * frictionBrake * frictionBrake);
    let rear =
      rearCapacity *
      latR *
      Math.sqrt(
        Math.max(
          0.08,
          1 -
            0.73 * frictionBrake * frictionBrake -
            0.16 * (engine / rearCapacity) ** 2,
        ),
      );
    frictionBrake *= 1 - 0.29 * unitRace((o.brakeTemp - 935) / 210);
    let drag =
      0.00118 * v * v * inertia * (1 - 0.2 * o.draft + 0.36 * o.damage) +
      0.32 +
      (1 - o.throttle) * Math.min(2.03, 0.17 * v) +
      o.off * (2 + 0.17 * v);
    let ax =
      engine - frictionBrake * grip - drag - 0.036 * Math.abs(front + rear);
    o.ax = smoothDyn(o.ax, Math.max(-v / dt, ax), 17, dt);
    o.ay = smoothDyn(o.ay, (front + rear) * cl(v / 9, 0, 1), 18, dt);
    let blend = cl((v - 8) / 8, 0, 1);
    let kinematic = (v * Math.tan(o.steerAngle)) / wb;
    let turn =
      o.yawRate +
      dt *
        ((lf * front - lr * rear) / 1.99 -
          2.0 * o.yawRate +
          3 * ((req * grip) / vf - o.yawRate));
    o.yawRate = cl(kinematic * (1 - blend) + blend * turn, -1.79, 1.79);
    let beta = o.beta + dt * ((front + rear) / vf - o.yawRate);
    o.beta = cl(
      beta * blend +
        (1 - blend) * Math.atan((lr * Math.tan(o.steerAngle)) / wb),
      -0.176,
      0.176,
    );
    o.v = cl(v + dt * ax, 0, 89.5);
    let speed = (v + o.v) * 0.5,
      travel = speed * dt;
    let dir = o.heading + o.beta + o.yawRate * dt * 0.5;
    let ds =
      (travel * Math.cos(dir)) /
      Math.max(0.49, 1 - roadSample(yawTable, s) * x);
    o.s += ds;
    o.tyreRoll += travel / 0.368;
    o.x += travel * Math.sin(dir);
    o.heading = cl(
      o.heading + dt * o.yawRate - ds * roadSample(yawTable, s + ds * 0.5),
      -1.19,
      1.19,
    );
    o.impact *= Math.exp(-dt * 5.9);
    let braking = frictionBrake * grip;
    let recovered = energyAndFuel(
      o,
      dt,
      travel,
      engine,
      braking,
      mass,
      powerLimit,
    );
    heatAndWear(o, dt, travel, grip, engine, braking, recovered);
    o.slip = smoothDyn(
      o.slip,
      cl((Math.max(Math.abs(slipR), Math.abs(slipF)) - 0.067) * 8, 0, 1) *
        cl(v / 15, 0, 1),
      15,
      dt,
    );
  }
  // Resolve overlapping chassis in the road frame. Each pair receives
  // equal and opposite corrections, including cars a lap apart.
  for (let j = 0; j < cars.length; j++)
    for (let l = j + 1; l < cars.length; l++) {
      let a = cars[j],
        b = cars[l],
        ds = gapTo(a, b),
        dx = b.x - a.x;
      if (a.finished || b.finished || a.inPit || b.inPit) continue;
      if (Math.abs(ds) > 5.15 || Math.abs(dx) > 3.7) continue;
      let ang = (a.heading + b.heading) * 0.5,
        co = Math.cos(ang),
        si = Math.sin(ang);
      let along = ds * co + dx * si,
        across = dx * co - ds * si;
      let end = 4.83 - Math.abs(along),
        side = 2.03 - Math.abs(across);
      if (end <= 0 || side <= 0) continue;
      let sideHit = side < end;
      let depth = (sideHit ? side : end) * 0.506;
      let nx = sideHit
        ? Math.sign(across || 1) * co
        : Math.sign(along || 1) * si;
      let ns = sideHit
        ? -Math.sign(across || 1) * si
        : Math.sign(along || 1) * co;
      a.x -= nx * depth;
      b.x += nx * depth;
      a.s -= ns * depth;
      b.s += ns * depth;
      let impulse = Math.max(0, (a.v - b.v) * ns + (a.vx - b.vx) * nx) * 0.57;
      for (let o of [a, b]) {
        let sign = o === a ? -1 : 1;
        o.v = cl(o.v + ns * impulse * sign - 0.028 * impulse, 0, 89.5);
        o.beta = cl(
          o.beta + (nx * impulse * sign) / Math.max(11, o.v),
          -0.164,
          0.164,
        );
        impactDamage(o, impulse * 1.19);
        o.impact = Math.max(o.impact, cl(impulse * 0.145, 0, 1));
      }
    }
  for (let o of cars) {
    if (o.inPit || o.finished) continue;
    const edge = 10.07 - 1.64 * Math.abs(Math.sin(o.heading));
    if (Math.abs(o.x) > edge) {
      let side = Math.sign(o.x),
        normal = Math.max(0, side * Math.sin(o.heading + o.beta));
      impactDamage(o, normal * o.v);
      o.impact = Math.max(o.impact, cl((normal * o.v) / 18, 0, 1));
      o.x = side * (edge - 0.041);
      o.v *= 0.966 - 0.55 * normal;
      o.heading = -side * (0.038 + 0.094 * normal);
      o.beta = 0;
      o.yawRate = 0;
    }
    o.yaw = -o.heading;
    o.vx = o.v * Math.sin(o.heading + o.beta);
  }
}
function advanceRace(dt) {
  const activeDt = Math.min(clock, dt);
  for (const o of cars) o.beforeS = o.s;
  dynamicsTick(activeDt);
  for (const o of cars) {
    if (o.finished) continue;
    const old = o.beforeS;
    if (!o.startedLine) {
      if (o.s < 0) {
        if (o === me) lapStart = clock;
        continue;
      }
      o.startedLine = true;
      o.lapStart =
        old < 0
          ? clock - activeDt * unitRace(o.s / Math.max(0.00001, o.s - old))
          : 0;
      if (o === me) lapStart = o.lapStart;
    }
    const goal = (o.lapsCompleted + 1) * L;
    if (o.s < goal) continue;
    const at =
      clock - activeDt * unitRace((o.s - goal) / Math.max(0.00001, o.s - old));
    let t = at - o.lapStart;
    o.lapsCompleted++;
    o.lastLap = t;
    o.lapTimes.push(t);
    o.lapStart = at;
    if (!o.bestLap || t < o.bestLap) o.bestLap = t;
    if (o === me) {
      lapStart = at;
      lap = Math.min(raceLaps, o.lapsCompleted + 1);
    }
    if (o.lapsCompleted >= raceLaps) {
      o.tyrePenalty = tyreRulesMet(o) ? 0 : ruleSeconds;
      o.penalty += o.tyrePenalty;
      o.s = goal;
      o.finished = true;
      o.finishTime = at;
      o.totalTime = at + o.penalty;
    }
    onLap(o, o.lapsCompleted, t);
  }
}
function finishField() {
  resolvingRace = true;
  const end = me.finishTime;
  // Freeze the player's car at the line. Cars behind run the same physics
  // to the flag, so a time penalty can still change the classification.
  const stopAt =
    clock +
    Math.max(
      ...cars.map((o) =>
        o.finished ? 0 : (raceLaps - o.lapsCompleted) * 185 + 90,
      ),
    );
  while (cars.some((o) => !o.finished) && clock < stopAt) {
    clock += 1 / 120;
    advanceRace(1 / 120);
  }
  for (const o of cars) if (!o.finished) o.dnf = true;
  clock = end;
  moisture = unitRace(waterAt(clock));
  resolvingRace = false;
  mode = "finish";
  onRaceFinish(me.lastLap);
}
function step(dt) {
  if (mode !== "race" || dt <= 0) return;
  const count = Math.ceil(dt * 120),
    h = dt / count;
  for (let it = 0; it < count; it++) {
    clock += h;
    if (clock <= 0) continue;
    advanceRace(h);
    if (me.finished) {
      finishField();
      return;
    }
  }
}
