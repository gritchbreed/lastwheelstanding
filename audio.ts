import { strain, type Race } from "./race";

// Placeholder sounds built from filtered noise and simple tones, so the
// prototype needs no recordings. Replace them in the native version.
const storageKey = "boxcart.sound.v1";
let muted = false;
try {
  muted = localStorage.getItem(storageKey) === "off";
} catch {}

let context: AudioContext | undefined;
let master: GainNode, noise: AudioBuffer;
let rolling: Layer, wind: Layer, squeal: Layer;
type Layer = { gain: GainNode; filter: BiquadFilterNode };

function layer(type: BiquadFilterType, frequency: number, q: number): Layer {
  const source = context!.createBufferSource();
  source.buffer = noise;
  source.loop = true;
  const filter = context!.createBiquadFilter();
  filter.type = type;
  filter.frequency.value = frequency;
  filter.Q.value = q;
  const gain = context!.createGain();
  gain.gain.value = 0;
  source.connect(filter).connect(gain).connect(master);
  source.start();
  return { gain, filter };
}
// Browsers allow sound only after a tap or key press, so start from START.
export function startSound() {
  try {
    if (!context) {
      context = new AudioContext();
      master = context.createGain();
      master.gain.value = muted ? 0 : 0.7;
      // Several impacts can overlap. Keep the sum below clipping.
      master
        .connect(context.createDynamicsCompressor())
        .connect(context.destination);
      noise = context.createBuffer(
        1,
        context.sampleRate * 2,
        context.sampleRate,
      );
      const data = noise.getChannelData(0);
      for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
      rolling = layer("lowpass", 120, 1);
      wind = layer("bandpass", 700, 0.6);
      squeal = layer("bandpass", 2300, 14);
    }
    resumeSound();
  } catch {
    // The game stays playable without sound.
    context = undefined;
  }
}
export function resumeSound() {
  context?.resume().catch(() => {});
}
export function pauseSound() {
  context?.suspend().catch(() => {});
}
export const isMuted = () => muted;
export function setMuted(value: boolean) {
  muted = value;
  if (context)
    master.gain.setTargetAtTime(muted ? 0 : 0.7, context.currentTime, 0.02);
  try {
    localStorage.setItem(storageKey, muted ? "off" : "on");
  } catch {}
}

function hiss(
  volume: number,
  duration: number,
  type: BiquadFilterType,
  from: number,
  to: number,
  attack = 0.004,
  q = 0.8,
) {
  if (!context) return;
  const t = context.currentTime;
  const source = context.createBufferSource();
  source.buffer = noise;
  source.loop = true;
  const filter = context.createBiquadFilter();
  filter.type = type;
  filter.Q.value = q;
  filter.frequency.setValueAtTime(from, t);
  filter.frequency.exponentialRampToValueAtTime(to, t + duration);
  const gain = context.createGain();
  gain.gain.setValueAtTime(0.0001, t);
  gain.gain.exponentialRampToValueAtTime(volume, t + attack);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + duration);
  source.connect(filter).connect(gain).connect(master);
  source.start(t, Math.random());
  source.stop(t + duration);
}
function tone(
  type: OscillatorType,
  volume: number,
  duration: number,
  from: number,
  to: number,
  delay = 0,
) {
  if (!context) return;
  const t = context.currentTime + delay;
  const source = context.createOscillator();
  source.type = type;
  source.frequency.setValueAtTime(from, t);
  source.frequency.exponentialRampToValueAtTime(to, t + duration);
  const gain = context.createGain();
  gain.gain.setValueAtTime(volume, t);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + duration);
  source.connect(gain).connect(master);
  source.start(t);
  source.stop(t + duration);
}
export function splashSound(power: number) {
  if (!power) return;
  hiss(0.65 * power, 0.55, "lowpass", 1900, 160);
  hiss(0.38 * power, 1.1, "bandpass", 5800, 1100, 0.075);
}
export function boxSound(power: number) {
  hiss(0.35 + power * 0.4, 0.16 + power * 0.14, "bandpass", 1100, 320);
  tone("triangle", 0.3 + power * 0.3, 0.14, 170, 70);
}
export function crashSound(power: number) {
  hiss(0.2 + power * 0.7, 0.18 + power * 0.4, "lowpass", 3600, 180);
  tone("sine", 0.35 + power * 0.6, 0.2 + power * 0.25, 120, 38);
}
export function wheelSound() {
  crashSound(1);
  // Bent metal ringing after the frame lets go.
  for (const [i, f] of [523, 787, 1240].entries())
    tone("square", 0.09, 0.55 - i * 0.1, f, f * 0.93, 0.03 * i);
}
// The lights before the start, then the gate falling onto the boards.
export function beepSound() {
  tone("square", 0.12, 0.16, 660, 655);
}
export function gateSound() {
  tone("square", 0.14, 0.42, 1320, 1310);
  hiss(0.6, 0.2, "bandpass", 1900, 420, 0.004, 1.4);
  tone("triangle", 0.6, 0.24, 190, 62, 0.05);
  tone("square", 0.07, 0.3, 940, 870, 0.05);
}
function cheerSound(big: boolean) {
  hiss(big ? 0.4 : 0.2, big ? 1.7 : 0.9, "bandpass", 750, 1250, 0.18, 0.7);
}

let lastCheer = -10,
  nextCreak = 0;
export function updateSound(race: Race, playing: boolean, braking: boolean) {
  if (!context) return;
  const t = context.currentTime;
  const moving = playing && !race.stopped && !race.gameOver;
  const speed = moving ? Math.min(1, race.v / 35) : 0;
  const contact = race.grounded ? 1 : 0.12;
  const rough = race.offRoad || race.body === 0 ? 1.5 : 1;
  const set = (p: AudioParam, value: number) =>
    p.setTargetAtTime(value, t, 0.05);
  set(rolling.gain.gain, speed * (race.inWater ? 0.85 : 0.5) * contact * rough);
  set(
    rolling.filter.frequency,
    race.inWater ? 1500 + speed * 1400 : 90 + speed * 420 * rough,
  );
  set(wind.gain.gain, speed ** 2 * 0.16 * (1 - 0.35 * race.draft));
  set(wind.filter.frequency, 500 + speed * (900 - 500 * race.draft));
  const rubbing =
    moving &&
    braking &&
    race.wheelCount > 0 &&
    race.brake > 0 &&
    race.grounded &&
    race.v > 1;
  // Worn brakes sound harsher, giving an audible warning.
  set(squeal.gain.gain, rubbing ? (race.brake < 40 ? 0.9 : 0.35) : 0);
  set(squeal.filter.frequency, (race.brake < 40 ? 3000 : 2100) + speed * 500);
  // The frame creaks on a climb, slower and deeper as the speed runs out.
  const effort = moving ? strain(race) : 0;
  if (effort > 0.1 && t >= nextCreak) {
    nextCreak = t + 0.22 + effort * 0.3;
    const pitch = 210 - effort * 90 + Math.random() * 30;
    tone("sawtooth", 0.05 + effort * 0.06, 0.2, pitch, pitch * 1.35);
    hiss(0.06 + effort * 0.08, 0.16, "bandpass", 700, 480, 0.03, 3);
  }
  if (race.cheerAt !== lastCheer) {
    lastCheer = race.cheerAt;
    if (playing && lastCheer >= 0)
      cheerSound(/WHEEL|ROLL/.test(race.cheerText));
  }
}
