const instruments = [
  { id: "kick", name: "KICK", detail: "DEEP PUNCH", symbol: "K", color: "#d3f36b" },
  { id: "snare", name: "SNARE", detail: "CRISP SNAP", symbol: "S", color: "#ff9776" },
  { id: "hat", name: "HI-HAT", detail: "TIGHT TICK", symbol: "H", color: "#79c8f2" },
  { id: "clap", name: "CLAP", detail: "HAND CLAP", symbol: "C", color: "#c5a1f5" }
];
const stepCount = 16;
const patterns = {
  kick:  [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0],
  snare: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0],
  hat:   [1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0],
  clap:  [0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0]
};

const tracksNode = document.querySelector("#tracks");
const numberNode = document.querySelector("#step-numbers");
const playButton = document.querySelector("#play");
const tempoSlider = document.querySelector("#tempo");
const tempoValue = document.querySelector("#tempo-value");
const statusNode = document.querySelector("#transport-status");
const stepButtons = new Map();
let audioContext;
let isPlaying = false;
let nextStep = 0;
let nextStepTime = 0;
let scheduler;
let uiTimers = [];
let currentStep = -1;

for (let step = 0; step < stepCount; step += 1) {
  const number = document.createElement("span");
  number.textContent = String(step + 1).padStart(2, "0");
  if (step % 4 === 0) number.classList.add("beat");
  numberNode.append(number);
}

for (const instrument of instruments) {
  const row = document.createElement("div");
  row.className = "track";
  row.style.setProperty("--track-color", instrument.color);

  const info = document.createElement("div");
  info.className = "track-info";
  info.innerHTML = `<span class="instrument-icon" aria-hidden="true">${instrument.symbol}</span>
    <span class="track-label"><strong>${instrument.name}</strong><small>${instrument.detail}</small></span>`;
  row.append(info);

  const steps = document.createElement("div");
  steps.className = "steps";
  const buttons = [];
  for (let step = 0; step < stepCount; step += 1) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "step";
    button.setAttribute("aria-label", `${instrument.name}, step ${step + 1}`);
    button.setAttribute("aria-pressed", patterns[instrument.id][step] ? "true" : "false");
    if (patterns[instrument.id][step]) button.classList.add("is-on");
    button.addEventListener("click", () => {
      patterns[instrument.id][step] = patterns[instrument.id][step] ? 0 : 1;
      button.classList.toggle("is-on", Boolean(patterns[instrument.id][step]));
      button.setAttribute("aria-pressed", patterns[instrument.id][step] ? "true" : "false");
      playSound(instrument.id);
    });
    buttons.push(button);
    steps.append(button);
  }
  stepButtons.set(instrument.id, buttons);
  row.append(steps);
  tracksNode.append(row);
}

function getAudioContext() {
  if (!audioContext) {
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    if (!AudioContextClass) throw new Error("Web Audio is not supported in this browser.");
    audioContext = new AudioContextClass();
  }
  return audioContext;
}

function playSound(id, time = 0) {
  const context = getAudioContext();
  if (context.state === "suspended") context.resume();
  const at = Math.max(time, context.currentTime);
  const output = context.createGain();
  output.connect(context.destination);

  if (id === "kick") {
    const oscillator = context.createOscillator();
    const envelope = context.createGain();
    oscillator.type = "sine";
    oscillator.frequency.setValueAtTime(150, at);
    oscillator.frequency.exponentialRampToValueAtTime(42, at + 0.13);
    envelope.gain.setValueAtTime(0.9, at);
    envelope.gain.exponentialRampToValueAtTime(0.001, at + 0.42);
    oscillator.connect(envelope).connect(output);
    oscillator.start(at);
    oscillator.stop(at + 0.43);
  } else if (id === "snare" || id === "clap") {
    const duration = id === "snare" ? 0.2 : 0.12;
    const buffer = context.createBuffer(1, context.sampleRate * duration, context.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i += 1) data[i] = Math.random() * 2 - 1;
    const noise = context.createBufferSource();
    const filter = context.createBiquadFilter();
    const envelope = context.createGain();
    filter.type = "highpass";
    filter.frequency.value = id === "snare" ? 1200 : 900;
    envelope.gain.setValueAtTime(id === "snare" ? 0.34 : 0.42, at);
    envelope.gain.exponentialRampToValueAtTime(0.001, at + duration);
    noise.buffer = buffer;
    noise.connect(filter).connect(envelope).connect(output);
    noise.start(at);
    noise.stop(at + duration);
    if (id === "snare") {
      const tone = context.createOscillator();
      const toneGain = context.createGain();
      tone.type = "triangle";
      tone.frequency.setValueAtTime(185, at);
      toneGain.gain.setValueAtTime(0.25, at);
      toneGain.gain.exponentialRampToValueAtTime(0.001, at + 0.12);
      tone.connect(toneGain).connect(output);
      tone.start(at);
      tone.stop(at + 0.13);
    }
  } else {
    const duration = 0.055;
    const buffer = context.createBuffer(1, context.sampleRate * duration, context.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i += 1) data[i] = Math.random() * 2 - 1;
    const noise = context.createBufferSource();
    const filter = context.createBiquadFilter();
    const envelope = context.createGain();
    filter.type = "highpass";
    filter.frequency.value = 7000;
    envelope.gain.setValueAtTime(0.2, at);
    envelope.gain.exponentialRampToValueAtTime(0.001, at + duration);
    noise.buffer = buffer;
    noise.connect(filter).connect(envelope).connect(output);
    noise.start(at);
    noise.stop(at + duration);
  }
  output.gain.setValueAtTime(0.7, at);
  output.gain.setTargetAtTime(0.0001, at + 0.45, 0.08);
  setTimeout(() => output.disconnect(), 1000);
}

function showStep(step) {
  for (const buttons of stepButtons.values()) {
    buttons.forEach((button, index) => button.classList.toggle("is-current", index === step));
  }
  currentStep = step;
}

function scheduleStep(step, time) {
  for (const instrument of instruments) {
    if (patterns[instrument.id][step]) playSound(instrument.id, time);
  }
  const delay = Math.max(0, (time - getAudioContext().currentTime) * 1000);
  const timer = window.setTimeout(() => showStep(step), delay);
  uiTimers.push(timer);
}

function advanceStep() {
  nextStep = (nextStep + 1) % stepCount;
  nextStepTime += (60 / Number(tempoSlider.value)) / 4;
}

function runScheduler() {
  while (nextStepTime < getAudioContext().currentTime + 0.1) {
    scheduleStep(nextStep, nextStepTime);
    advanceStep();
  }
}

async function start() {
  if (isPlaying) return;
  const context = getAudioContext();
  if (context.state === "suspended") await context.resume();
  isPlaying = true;
  playButton.classList.add("is-playing");
  playButton.setAttribute("aria-label", "Pause pattern");
  statusNode.textContent = "PLAYING";
  nextStep = 0;
  nextStepTime = context.currentTime + 0.05;
  runScheduler();
  scheduler = window.setInterval(runScheduler, 25);
}

function stop() {
  isPlaying = false;
  window.clearInterval(scheduler);
  uiTimers.forEach(window.clearTimeout);
  uiTimers = [];
  playButton.classList.remove("is-playing");
  playButton.setAttribute("aria-label", "Play pattern");
  statusNode.textContent = "READY TO PLAY";
  if (currentStep !== -1) showStep(-1);
}

playButton.addEventListener("click", () => {
  if (isPlaying) stop();
  else start().catch((error) => {
    statusNode.textContent = "AUDIO UNAVAILABLE";
    console.error(error);
  });
});
document.querySelector("#stop").addEventListener("click", stop);

tempoSlider.addEventListener("input", () => {
  const value = Number(tempoSlider.value);
  tempoValue.value = String(value);
  tempoValue.textContent = String(value);
  const progress = ((value - Number(tempoSlider.min)) / (Number(tempoSlider.max) - Number(tempoSlider.min))) * 100;
  tempoSlider.style.setProperty("--range-progress", `${progress}%`);
});
tempoSlider.dispatchEvent(new Event("input"));

document.querySelector("#randomize").addEventListener("click", () => {
  for (const instrument of instruments) {
    for (let step = 0; step < stepCount; step += 1) {
      const active = instrument.id === "kick"
        ? step % 4 === 0 || Math.random() > 0.82
        : instrument.id === "snare"
          ? step % 8 === 4 || Math.random() > 0.9
          : Math.random() > (instrument.id === "hat" ? 0.58 : 0.87);
      patterns[instrument.id][step] = Number(active);
      const button = stepButtons.get(instrument.id)[step];
      button.classList.toggle("is-on", active);
      button.setAttribute("aria-pressed", active ? "true" : "false");
    }
  }
});
