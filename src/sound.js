let channels = [],
  noiseGain,
  air,
  lastGear = 0,
  shiftAt = 0,
  skid,
  kerb,
  engineGain,
  echoGain,
  thump,
  lastThump = 0,
  neighbours = [],
  wind;
function motor() {
  if (ac || !window.AudioContext) return;
  ac = new AudioContext();
  let master = ac.createGain(),
    safety = ac.createDynamicsCompressor();
  master.gain.value = 0;
  master.connect(safety);
  safety.threshold.value = -15;
  safety.ratio.value = 5;
  safety.connect(ac.destination);
  gain = master;
  engineGain = ac.createGain();
  engineGain.connect(master);
  const harmonic = (ratio, vol, wave) => {
    let o = ac.createOscillator(),
      g = ac.createGain();
    o.type = wave;
    g.gain.value = vol;
    o.connect(g);
    g.connect(engineGain);
    o.start();
    channels.push([o, ratio]);
  };
  for (let a of [
    [0.25, 0.13, "triangle"],
    [0.5, 0.21, "triangle"],
    [1, 0.125, "sawtooth"],
    [1.004, 0.09, "triangle"],
    [2, 0.095, "sine"],
    [3, 0.037, "triangle"],
    [4, 0.017, "sine"],
    [1.52, 0.034, "sawtooth"],
  ])
    harmonic(...a);
  let wall = ac.createDelay(0.2),
    filter = ac.createBiquadFilter();
  wall.delayTime.value = 0.076;
  filter.frequency.value = 1700;
  echoGain = ac.createGain();
  engineGain.connect(wall).connect(filter).connect(echoGain).connect(master);
  let buf = ac.createBuffer(1, 3 * ac.sampleRate, ac.sampleRate),
    a = buf.getChannelData(0);
  for (let j = 0; j < a.length; j++) a[j] = Math.random() * 2 - 1;
  function voice(kind, hz, q) {
    let node = ac.createBiquadFilter(),
      mix = ac.createGain(),
      n = ac.createBufferSource();
    node.type = kind;
    node.frequency.value = hz;
    node.Q.value = q;
    mix.gain.value = 0;
    n.buffer = buf;
    n.loop = true;
    n.connect(node).connect(mix).connect(master);
    n.start(0, Math.random());
    return { node, mix: mix.gain };
  }
  wind = voice("lowpass", 650, 1);
  skid = voice("bandpass", 1520, 4);
  kerb = voice("lowpass", 175, 3);
  thump = voice("lowpass", 320, 2);
  for (let i = 1; i < cars.length; i++) {
    let o = ac.createOscillator(),
      g = ac.createGain(),
      st = ac.createStereoPanner();
    o.type = "triangle";
    g.gain.value = 0;
    o.connect(g).connect(st).connect(master);
    o.start();
    neighbours.push({ o, g, st });
  }
}
const gears = [0, 20, 29, 39, 50, 61, 71, 81, 90];
function sound(v, gear, now) {
  let frac = (v - gears[gear - 1]) / (gears[gear] - gears[gear - 1]),
    rev = gear === 1 ? 0.23 + 0.77 * frac : 0.69 + 0.31 * frac;
  let throttle =
    clock < 0
      ? keys.w || keys.arrowup || keys.analogThrottle || 0
      : me.throttle;
  if (clock < 0) rev += throttle * (0.34 + Math.sin(now * 0.031) * 0.019);
  if (gear !== lastGear) {
    shiftAt = now;
    lastGear = gear;
  }
  if (ac) {
    let t = ac.currentTime,
      active =
        (mode === "race" || tv || (garage && !garageHold && !garageEnd)) &&
        !muted,
      pitch = tv ? Math.sqrt(rate) : 1;
    const mix = (param, val, s = 0.048) => param.setTargetAtTime(val, t, s);
    mix(gain.gain, active ? (garage ? 0.13 : 0.38) : 0, 0.021);
    if (active) {
      mix(
        engineGain.gain,
        now - shiftAt < 74 ? 0.29 : 0.51 + throttle * 0.56,
        0.018,
      );
      for (let [o, r] of channels)
        mix(
          o.frequency,
          (rev * 565 + Math.sin(now * 0.074) * 2.3 + throttle * 12) * r * pitch,
          0.029,
        );
      mix(wind.mix, 0.04 + v * 0.0046 + (wet ? 0.09 : 0));
      mix(wind.node.frequency, 420 + v * 16 + (wet ? 1450 : 0));
      mix(skid.mix, me.slip * 0.48 * (wet ? 0.4 : 1));
      mix(
        skid.node.frequency,
        1200 + me.slip * 600 + Math.sin(now * 0.029) * 89,
      );
      mix(
        kerb.mix,
        me.off * 0.82 + me.curb * (0.4 + 0.3 * Math.sin(now * 0.2)),
      );
      mix(kerb.node.frequency, 150 + v * 2);
      mix(echoGain.gain, cycle(me.s + 64) < 230 ? 0.29 : 0.09);
      if (me.impact > 0.12 && now - lastThump > 260) {
        lastThump = now;
        thump.mix.cancelScheduledValues(t);
        thump.mix.setValueAtTime(0.75 + me.impact * 1.8, t);
        thump.mix.exponentialRampToValueAtTime(0.0001, t + 0.3);
      }
      neighbours.forEach(({ o, g, st }, j) => {
        let b = cars[j + 1],
          ds = gapTo(me, b),
          dx = b.x - me.x,
          dist = Math.hypot(ds, dx);
        mix(g.gain, 0.145 / (1 + (dist / 8) ** 1.7));
        mix(st.pan, cl(dx / Math.max(3, dist), -1, 1));
        let shift = cl(1 - ((b.v - v) * Math.sign(ds)) / 342, 0.77, 1.3);
        mix(
          o.frequency,
          (110 + Math.min(1, b.v / 24) * 249 + (b.v % 11) * 12 + j * 4) *
            shift *
            pitch,
        );
      });
    }
  }
  return frac;
}
