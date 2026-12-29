// Optional owner-provided one-shots are decoded only after audio is enabled.
const clips = import.meta.glob("./audio/higgsfield/*.{mp3,wav,ogg}", {
  query: "?url",
  import: "default",
  eager: true,
});

export function driveAudio(context) {
  const master = context.createGain();
  master.gain.value = 0.43;
  master.connect(context.destination);
  const samples = new Map();
  for (const [path, url] of Object.entries(clips)) {
    fetch(url)
      .then((response) => response.arrayBuffer())
      .then((data) => context.decodeAudioData(data))
      .then((buffer) => samples.set(path.split("/").pop().split(".")[0], buffer))
      .catch(() => console.warn("Using synthesized effect for", path));
  }

  const noise = context.createBuffer(1, 2 * context.sampleRate, context.sampleRate);
  const wave = noise.getChannelData(0);
  for (let i = 0; i < wave.length; i++) wave[i] = 2 * Math.random() - 1;
  function channel(node, output = master) {
    const gain = context.createGain();
    gain.gain.value = 0;
    node.connect(gain).connect(output);
    return gain.gain;
  }
  function hiss(hz, q) {
    const source = context.createBufferSource();
    source.buffer = noise;
    source.loop = true;
    const filter = context.createBiquadFilter();
    filter.type = "bandpass";
    filter.frequency.value = hz;
    filter.Q.value = q;
    source.connect(filter);
    return { source, filter };
  }
  function layer(hz, q) {
    const { source, filter } = hiss(hz, q);
    const volume = channel(filter);
    source.start(0, Math.random());
    return { volume, frequency: filter.frequency };
  }
  const road = layer(680, 0.55);
  const skid = layer(1480, 6);
  const rush = layer(2100, 1.2);
  const motor = context.createOscillator();
  motor.setPeriodicWave(
    context.createPeriodicWave(
      new Float32Array(9),
      new Float32Array([0, 0.59, 0.39, 0.12, 0.29, 0.15, 0.09, 0.06, 0.08]),
    ),
  );
  const exhaust = channel(motor);
  motor.start();

  // Noise band, transient pitch, decay. The installation clack follows the mechanic's tool.
  const effects = {
    impact: [320, 120, 0.34],
    boost: [1650, 250, 0.42],
    garage: [560, 84, 0.48],
    install: [2750, 480, 0.23],
    unlock: [1280, 640, 0.31],
  };
  let lastImpact = -1;
  function play(name) {
    const now = context.currentTime;
    if (name === "impact") {
      if (now - lastImpact < 0.44) return;
      lastImpact = now;
    }
    const buffer = samples.get(name);
    if (buffer) {
      const clip = context.createBufferSource();
      clip.buffer = buffer;
      clip.connect(master);
      clip.start();
      return;
    }
    const [band, pitch, decay] = effects[name];
    const { source, filter } = hiss(band, 0.75);
    const tone = context.createOscillator();
    const rise = name === "boost" || name === "unlock";
    const level = channel(filter);
    const thump = channel(tone);
    tone.frequency.setValueAtTime(pitch, now);
    tone.frequency.exponentialRampToValueAtTime(pitch * (rise ? 1.8 : 0.29), now + decay);
    filter.frequency.exponentialRampToValueAtTime(band * (rise ? 2 : 0.38), now + decay);
    for (const [param, peak] of [
      [level, rise ? 0.18 : 0.45],
      [thump, rise ? 0.05 : 0.18],
    ]) {
      param.linearRampToValueAtTime(peak, now + 0.009);
      param.exponentialRampToValueAtTime(0.0001, now + decay);
    }
    for (const node of [tone, source]) {
      node.start(now);
      node.stop(now + decay);
    }
  }
  let boosted = false;
  function update(car, maxSpeed) {
    const now = context.currentTime;
    const speed = car ? Math.min(1.35, Math.abs(car.speed) / maxSpeed) : 0;
    const boost = !!car?.boosting;
    const slip = car ? Math.min(1, Math.abs(car.driftAngle) * 4 + (car.braking ? 0.5 : 0)) : 0;
    if (boost && !boosted) play("boost");
    boosted = boost;
    const ramp = (param, target) => param.setTargetAtTime(target, now, 0.055);
    ramp(motor.frequency, 56 + speed * 162 + (boost ? 44 : 0));
    ramp(exhaust, car ? 0.018 + speed * 0.082 : 0);
    ramp(road.frequency, car?.offRoad ? 330 : 570 + speed * 590);
    ramp(road.volume, speed * (car?.offRoad ? 0.19 : 0.068));
    ramp(skid.frequency, 990 + speed * 630);
    ramp(skid.volume, slip * speed * 0.32);
    ramp(rush.volume, boost ? 0.115 : 0);
  }
  return { play, update, close: () => context.close() };
}
