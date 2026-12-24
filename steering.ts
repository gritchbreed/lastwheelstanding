// Compare three touch steering methods. Every method returns a value from
// -1 to 1, which is all Race.step needs. Keyboard steering stays separate.
const modes = { buttons: "Buttons", slide: "Slide", tilt: "Tilt" };
type Mode = keyof typeof modes;
const storageKey = "boxcart.steering.v1";
const fullLock = 22;
const deadZone = 0.06;

function shape(value: number) {
  const size = Math.min(1, Math.abs(value));
  return size < deadZone
    ? 0
    : (Math.sign(value) * (size - deadZone)) / (1 - deadZone);
}
// Sideways share of gravity on the screen. Unlike beta or gamma alone, this
// works at any backward lean and in both landscape directions.
export function tiltSteer(beta: number, gamma: number, angle: number) {
  const rad = Math.PI / 180;
  const upX = -Math.cos(beta * rad) * Math.sin(gamma * rad),
    upY = Math.sin(beta * rad);
  const upRight = upX * Math.cos(angle * rad) - upY * Math.sin(angle * rad);
  return shape(-upRight / Math.sin(fullLock * rad));
}

export function setupSteering(active: () => boolean) {
  const pad = document.querySelector<HTMLElement>("#slide")!;
  const choices = document.querySelector<HTMLElement>("#steering")!;
  const note = document.querySelector<HTMLElement>("#steerNote")!;
  let mode: Mode = "buttons",
    steer = 0,
    pointer = -1,
    listening = false,
    received = false;
  try {
    const saved = localStorage.getItem(storageKey);
    if (saved && Object.hasOwn(modes, saved)) mode = saved as Mode;
  } catch {}

  function paint() {
    pad.style.setProperty("--steer", steer.toFixed(3));
  }
  function reset() {
    pointer = -1;
    if (mode !== "tilt") steer = 0;
    paint();
  }
  function select(next: Mode, message = "") {
    mode = next;
    steer = 0;
    reset();
    document.body.dataset.steer = mode;
    note.textContent = message;
    for (const button of Array.from(choices.children))
      button.setAttribute(
        "aria-pressed",
        String((button as HTMLElement).dataset.mode === mode),
      );
    try {
      localStorage.setItem(storageKey, mode);
    } catch {}
  }
  function onTilt(e: DeviceOrientationEvent) {
    if (e.beta === null || e.gamma === null) return;
    received = true;
    if (mode !== "tilt") return;
    steer = tiltSteer(e.beta, e.gamma, screen.orientation?.angle ?? 90);
    paint();
  }
  // Must run inside a tap. iOS asks for permission again in a new session.
  async function enableTilt() {
    if (received) return;
    const fail = (message: string) => {
      if (mode === "tilt") select("buttons", message);
    };
    if (!isSecureContext || typeof DeviceOrientationEvent === "undefined")
      return fail("Tilt needs HTTPS and a motion sensor. Using buttons.");
    const api = DeviceOrientationEvent as typeof DeviceOrientationEvent & {
      requestPermission?: () => Promise<string>;
    };
    try {
      if (
        api.requestPermission &&
        (await api.requestPermission()) !== "granted"
      )
        return fail("Motion access was denied. Using buttons.");
    } catch {
      return fail("Motion access was not available. Using buttons.");
    }
    if (!listening) {
      listening = true;
      addEventListener("deviceorientation", onTilt);
    }
    setTimeout(() => {
      if (!received) fail("No motion sensor found. Using buttons.");
    }, 1500);
  }

  for (const [key, label] of Object.entries(modes)) {
    const button = document.createElement("button");
    button.textContent = label;
    button.dataset.mode = key;
    button.onclick = () => {
      select(key as Mode);
      if (key === "tilt") void enableTilt();
      button.blur();
    };
    choices.append(button);
  }
  select(mode);

  function slide(e: PointerEvent) {
    const r = pad.getBoundingClientRect();
    // Reach full lock a little before the thumb leaves the pad.
    steer = shape((e.clientX - r.left - r.width / 2) / (r.width * 0.4));
    paint();
  }
  pad.oncontextmenu = (e) => e.preventDefault();
  pad.onpointerdown = (e) => {
    if (mode !== "slide" || pointer !== -1 || !active()) return;
    e.preventDefault();
    pad.setPointerCapture(e.pointerId);
    pointer = e.pointerId;
    slide(e);
  };
  pad.onpointermove = (e) => {
    if (e.pointerId === pointer) slide(e);
  };
  pad.onpointerup =
    pad.onpointercancel =
    pad.onlostpointercapture =
      (e) => {
        if (e.pointerId === pointer) reset();
      };
  return {
    value: () => steer,
    reset,
    // A saved tilt choice still needs permission from the START tap.
    begin() {
      if (mode === "tilt") void enableTilt();
    },
  };
}
