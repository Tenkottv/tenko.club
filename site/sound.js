// Only a user gesture may initialise playback. No audio request is needed.
const speaker = document.querySelector("#sound");
const soundKey = "tenko.sound";
function remembers(key) {
  return localStorage.getItem(key + ".remember") === "yes";
}
let context, playing;
let clickPending;
const buffers = new Map();
const effectGain = 0.8;

function setSound(enabled) {
  speaker.setAttribute("aria-pressed", String(enabled));
  speaker.title = enabled ? "Mute sounds" : "Enable sounds";
  if (!enabled) playing?.stop();
}
try {
  setSound(!remembers(soundKey) || localStorage.getItem(soundKey) !== "off");
} catch {
  setSound(true);
}
window.addEventListener("storage", (event) => {
  if (event.key === null || (event.key === soundKey && remembers(soundKey)))
    setSound(event.newValue !== "off");
});

function audioFailed() {
  speaker.disabled = true;
  speaker.setAttribute("aria-pressed", "false");
  speaker.title = "Sounds unavailable";
  console.warn("sound_unavailable");
}

function unlock() {
  if (speaker.disabled || speaker.getAttribute("aria-pressed") !== "true")
    return;
  try {
    context ??= new AudioContext();
    if (context.state === "suspended") context.resume().catch(audioFailed);
  } catch {
    audioFailed();
  }
}

function playCue(name) {
  clickPending = false;
  if (
    !context ||
    speaker.disabled ||
    speaker.getAttribute("aria-pressed") !== "true"
  )
    return;
  try {
    if (!buffers.has(name)) {
      const bytes = Uint8Array.from(atob(samples[name]), (c) =>
        c.charCodeAt(0),
      );
      const pcm = new Int16Array(bytes.buffer);
      const buffer = context.createBuffer(1, pcm.length, 24000);
      buffer
        .getChannelData(0)
        .set(Float32Array.from(pcm, (value) => (value / 32768) * effectGain));
      buffers.set(name, buffer);
    }
    playing?.stop();
    playing = context.createBufferSource();
    playing.buffer = buffers.get(name);
    playing.connect(context.destination);
    playing.start();
  } catch {
    audioFailed();
  }
}

speaker.onclick = () => {
  const enabled = speaker.getAttribute("aria-pressed") !== "true";
  setSound(enabled);
  try {
    if (remembers(soundKey))
      localStorage.setItem(soundKey, enabled ? "on" : "off");
  } catch {
    // Private browsing can restrict storage. The toggle still works for this page.
  }
  unlock();
  playCue("click");
};

// A specific action replaces the default click before the event bubbles.
document.addEventListener(
  "click",
  (event) => {
    const button = event.target.closest("button,summary");
    if (button === speaker) return;
    const first = !context;
    unlock();
    clickPending = Boolean(button);
    if (first && document.querySelector("#cmd.error[open]")) playCue("error");
  },
  true,
);
document.addEventListener("click", () => {
  if (clickPending) playCue("click");
});
