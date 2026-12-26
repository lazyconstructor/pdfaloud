import type { PDFDocumentProxy } from "pdfjs-dist";
import runtime from "virtual:onnx-runtime";
import type { PageContent } from "../src/clean/types.ts";
import { openPdf } from "../src/pdf/open-pdf.ts";
import { readPages } from "../src/pdf/read-pages.ts";
import { AudioOutput } from "../src/player/audio-output.ts";
import { findPlace, Places } from "../src/player/places.ts";
import { Player } from "../src/player/player.ts";
import type { Engine } from "../src/speech/messages.ts";
import type { Sentence } from "../src/speech/sentences.ts";
import { DOWNLOAD, Voice } from "../src/speech/voice.ts";
import VoiceWorker from "../src/speech/voice-worker.ts?worker&inline";
import { unpack } from "../src/unpack.ts";
import { PdfView, sentenceAt } from "../src/view/pdf-view.ts";
import type { Reading } from "./reader-worker.ts";
import ReaderWorker from "./reader-worker.ts?worker&inline";

const find = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
const controls = find("controls");
const playButton = find<HTMLButtonElement>("play");
const backButton = find<HTMLButtonElement>("back");
const forwardButton = find<HTMLButtonElement>("forward");
const speedSelect = find<HTMLSelectElement>("speed");
const pageInput = find<HTMLInputElement>("page");
const fileInput = find<HTMLInputElement>("file");
const pagesElement = find("pages");
const followButton = find<HTMLButtonElement>("follow");

/** Storage can be switched off in the browser. */
function deviceStorage(): Storage | undefined {
  try {
    return localStorage;
  } catch {
    return undefined;
  }
}

const places = new Places(deviceStorage());
const output = new AudioOutput();
const voice = new Voice(
  () => new VoiceWorker(),
  async () => ({ loader: await unpack(runtime.loader), wasm: await unpack(runtime.wasm) }),
);

let sentences: Sentence[] = [];
let documentId = "";
let pageCount = 0;

// --- The voice is only downloaded when the student first presses play. ---

interface VoiceLoad {
  promise: Promise<Engine>;
  engine: Engine | undefined;
  loaded: number;
}

let voiceLoad: VoiceLoad | undefined;

function loadVoice(): Promise<Engine> {
  if (!voiceLoad) {
    const promise = voice.load((engine, loaded) => {
      if (voiceLoad) Object.assign(voiceLoad, { engine, loaded });
      update();
    });
    voiceLoad = { promise, engine: undefined, loaded: 0 };
    // After a failure, the next try starts again.
    promise.then(update, () => (voiceLoad = undefined));
  }
  return voiceLoad.promise;
}

const player: Player = new Player(
  {
    speak: async (text, pause) => {
      await loadVoice();
      return voice.speak(text, pause);
    },
  },
  output,
  () => update(),
);

const view = new PdfView(
  pagesElement,
  (page, x, y) => {
    const index = sentenceAt(sentences, page, x, y);
    if (index >= 0) startAt(index);
  },
  (page, x, y) => sentenceAt(sentences, page, x, y) >= 0,
);

// --- Messages ---

interface Action {
  label: string;
  run: () => void;
}

/** Shows a message until it is closed or replaced. */
function showNotice(text: string, actions: Action[] = [], kind = "info"): void {
  const notice = find("notice");
  notice.dataset.kind = kind;
  notice.setAttribute("role", kind === "info" ? "status" : "alert");
  find("notice-text").textContent = text;
  find("notice-actions").replaceChildren(
    ...actions.map(({ label, run }) => {
      const button = document.createElement("button");
      button.type = "button";
      button.textContent = label;
      button.onclick = run;
      return button;
    }),
  );
  notice.hidden = false;
}

function hideNotice(kind?: string): void {
  const notice = find("notice");
  if (!kind || notice.dataset.kind === kind) notice.hidden = true;
}

const close: Action = { label: "Close", run: () => hideNotice() };
const megabytes = (bytes: number) => Math.round(bytes / 1e6);

function statusText(): string {
  const page = player.sentence?.page;
  switch (player.state) {
    case "waiting": {
      if (voice.engine) return "Preparing speech…";
      const { engine, loaded = 0 } = voiceLoad ?? {};
      if (!engine) return "Loading the voice…";
      const total = DOWNLOAD[engine];
      return loaded < 0.99 * total ? `Loading the voice: ${megabytes(loaded)} of about ${megabytes(total)} MB. This is needed only once.` : "Preparing the voice…";
    }
    case "playing":
      return `Reading page ${page}${player.isSlow ? ". This device may need pauses at this speed." : ""}`;
    case "paused":
      return `Paused on page ${page}`;
    case "slow":
      return "Waiting for your choice";
    case "ended":
      return "The end";
    case "failed":
      return "Stopped";
    default:
      return player.length > 0 ? `Ready to read from page ${page}` : "";
  }
}

const shown = { index: -1, state: "" as string, document: "" };

/** Brings the page in line with the player. */
function update(): void {
  const { state, sentence } = player;
  controls.hidden = player.length === 0;
  playButton.classList.toggle("active", player.isActive);
  playButton.setAttribute("aria-label", player.isActive ? "Pause" : "Play");
  backButton.disabled = player.index === 0;
  forwardButton.disabled = player.index >= player.length - 1;

  const status = statusText();
  if (find("status").textContent !== status) find("status").textContent = status;
  const isLoading = state === "waiting" && !voice.engine && voiceLoad?.engine !== undefined;
  find("loading").hidden = !isLoading;
  if (isLoading) find<HTMLProgressElement>("progress").value = Math.min(1, voiceLoad!.loaded / DOWNLOAD[voiceLoad!.engine!]);

  if (sentence && (shown.index !== player.index || shown.document !== documentId)) {
    view.highlight(sentence.boxes, true);
    if (document.activeElement !== pageInput) pageInput.value = String(sentence.page);
    places.set(documentId, { index: player.index, page: sentence.page, length: player.length });
  }

  if (state !== shown.state) {
    if (state === "slow") showSlowWarning();
    else hideNotice("slow");
    if (state === "failed") {
      const reason = voice.engine ? "The voice stopped working." : "The voice could not be loaded. Check your internet connection. It is needed only the first time.";
      showNotice(reason, [{ label: "Try again", run: () => (hideNotice(), play()) }], "failed");
      console.error(player.error);
    } else hideNotice("failed");
    if ("mediaSession" in navigator) navigator.mediaSession.playbackState = player.isActive ? "playing" : "paused";
  }
  Object.assign(shown, { index: player.index, state, document: documentId });
  updateFollow();
}

function showSlowWarning(): void {
  const speed = player.measuredSpeed ?? 0;
  const seconds = Math.round(60 / speed);
  const length = seconds < 90 ? `${seconds} seconds` : `${(seconds / 60).toFixed(1).replace(".0", "")} minutes`;
  const advice = voice.engine === "wasm" ? " A current version of Chrome or Edge on a computer with a graphics chip is usually much faster." : "";
  showNotice(
    `This device needs about ${length} to prepare one minute of speech, so there will be pauses.${advice}`,
    [
      { label: "Read anyway", run: play },
      { label: "Stop", run: () => player.pause() },
    ],
    "slow",
  );
}

// --- Opening a PDF ---

let openCount = 0;

async function open(file: File): Promise<void> {
  const count = ++openCount;
  const isCurrent = () => count === openCount;
  // Stop the old document first, so that two do not mix.
  sentences = [];
  documentId = "";
  player.open([]);
  view.clear();
  find("start").hidden = true;
  pagesElement.hidden = true;
  find("name").textContent = file.name;
  showNotice("Opening the PDF…");

  let pdf: PDFDocumentProxy;
  let pages: PageContent[];
  try {
    pdf = await openPdf(await file.arrayBuffer());
    pages = await readPages(pdf, (page) => {
      if (isCurrent() && pdf.numPages > 30) showNotice(`Reading page ${page} of ${pdf.numPages}…`);
    });
  } catch (error) {
    if (isCurrent()) showOpenError(error);
    return;
  }
  if (!isCurrent()) return void pdf.loadingTask.destroy();

  pageCount = pdf.numPages;
  pagesElement.hidden = false;
  view.show(pdf, pages);
  if (pageCount > 100) showNotice("Finding out what to read…");
  let reading: Reading;
  try {
    reading = await read(pages);
  } catch (error) {
    console.error(error);
    if (isCurrent()) showNotice("Something went wrong while reading this PDF. It cannot be read aloud.", [close], "problem");
    return;
  }
  if (!isCurrent()) return;
  hideNotice();

  const { problem } = reading;
  const begin = () => start(reading.sentences, pdf.fingerprints[0] ?? file.name);
  if (problem?.blocks) {
    const canTry = problem.reason === "not-english" && reading.sentences.length > 0;
    showNotice(problem.message, canTry ? [{ label: "Read anyway", run: () => (hideNotice(), begin()) }] : [], "problem");
    return;
  }
  if (reading.sentences.length === 0) {
    showNotice("There is no running text to read in this PDF.", [], "problem");
    return;
  }
  begin();
  if (problem) showNotice(problem.message, [close], "problem");
}

function read(pages: PageContent[]): Promise<Reading> {
  const worker = new ReaderWorker();
  return new Promise<Reading>((resolve, reject) => {
    worker.onmessage = ({ data }: MessageEvent<Reading>) => resolve(data);
    worker.onerror = (event) => reject(new Error(event.message));
    worker.postMessage(pages);
  }).finally(() => worker.terminate());
}

function start(list: Sentence[], id: string): void {
  const index = findPlace(places.get(id), list);
  sentences = list;
  documentId = id;
  pageInput.max = String(pageCount);
  find("page-count").textContent = `of ${pageCount}`;
  player.open(list, index);
  if (index > 0) {
    showNotice(`Welcome back. You stopped on page ${list[index]!.page}.`, [{ label: "Start from the beginning", run: () => (hideNotice(), goTo(0)) }, close]);
  }
  pagesElement.focus({ preventScroll: true });
}

function showOpenError(error: unknown): void {
  console.error(error);
  const name = (error as Error).name;
  const text =
    name === "PasswordException"
      ? "This PDF is locked with a password. pdfaloud cannot open locked files yet."
      : name === "InvalidPDFException"
        ? "This file is damaged or is not a PDF."
        : "This file could not be opened.";
  find("start").hidden = false;
  find("name").textContent = "";
  showNotice(text, [close], "problem");
}

// --- Controls ---

function play(): void {
  output.unlock();
  view.isFollowing = true;
  player.play();
  view.scrollToMark();
  updateFollow();
}

function toggle(): void {
  if (player.isActive) player.pause();
  else play();
}

function goTo(index: number): void {
  view.isFollowing = true;
  player.goTo(index);
  view.scrollToMark();
}

function startAt(index: number): void {
  goTo(index);
  if (!player.isActive) play();
}

function setSpeed(speed: number): void {
  player.setSpeed(speed);
  places.speed = speed;
  speedSelect.value = String(speed);
}

function changeSpeed(step: number): void {
  const index = speedSelect.selectedIndex + step;
  const option = speedSelect.options[index];
  if (option) setSpeed(Number(option.value));
}

function updateFollow(): void {
  followButton.hidden = player.length === 0 || view.isFollowing || view.isMarkVisible;
}

playButton.onclick = toggle;
backButton.onclick = () => goTo(player.index - 1);
forwardButton.onclick = () => goTo(player.index + 1);
speedSelect.onchange = () => setSpeed(Number(speedSelect.value));
followButton.onclick = () => {
  view.isFollowing = true;
  view.scrollToMark();
  updateFollow();
};

pageInput.onchange = () => {
  const page = Math.max(1, Math.min(pageCount, Math.round(Number(pageInput.value)) || 1));
  pageInput.value = String(page);
  // A page of pictures or references has nothing to read, so go on with the next text.
  const index = sentences.findIndex((sentence) => sentence.page >= page);
  if (index >= 0) goTo(index);
  if (sentences[index]?.page !== page) {
    view.isFollowing = false;
    view.scrollToPage(page);
  }
};

// Scrolling by hand means looking around. Do not pull the student back.
for (const type of ["wheel", "touchmove"] as const) pagesElement.addEventListener(type, () => (view.isFollowing = false), { passive: true });
pagesElement.addEventListener("scroll", updateFollow, { passive: true });

document.addEventListener("keydown", (event) => {
  if (event.ctrlKey || event.metaKey || event.altKey) return;
  const target = event.target as HTMLElement;
  const isTyping = target.matches("input, select, textarea");
  if (event.key.toLowerCase() === "o" && !isTyping) {
    event.preventDefault();
    fileInput.click();
    return;
  }
  if (player.length === 0 || isTyping) return;
  if (["PageUp", "PageDown", "Home", "End", "ArrowUp", "ArrowDown"].includes(event.key)) {
    view.isFollowing = false;
    return;
  }
  // Space already presses a button that has the focus.
  if (event.key === " " && target.matches("button, summary")) return;
  const actions: Record<string, () => void> = {
    " ": toggle,
    ArrowLeft: () => goTo(player.index - 1),
    ArrowRight: () => goTo(player.index + 1),
    "+": () => changeSpeed(1),
    "=": () => changeSpeed(1),
    "-": () => changeSpeed(-1),
  };
  const action = actions[event.key];
  if (!action) return;
  event.preventDefault();
  action();
});

if ("mediaSession" in navigator) {
  navigator.mediaSession.setActionHandler("play", play);
  navigator.mediaSession.setActionHandler("pause", () => player.pause());
  navigator.mediaSession.setActionHandler("previoustrack", () => goTo(player.index - 1));
  navigator.mediaSession.setActionHandler("nexttrack", () => goTo(player.index + 1));
}

for (const id of ["open", "open-start"]) find(id).onclick = () => fileInput.click();
fileInput.onchange = () => {
  const file = fileInput.files?.[0];
  // The same file can be chosen again.
  fileInput.value = "";
  if (file) void open(file);
};

let dragDepth = 0;
const showDrop = (depth: number) => {
  dragDepth = Math.max(0, depth);
  find("drop").hidden = dragDepth === 0;
};
document.addEventListener("dragenter", (event) => {
  event.preventDefault();
  showDrop(dragDepth + 1);
});
document.addEventListener("dragleave", () => showDrop(dragDepth - 1));
document.addEventListener("dragover", (event) => event.preventDefault());
document.addEventListener("drop", (event) => {
  event.preventDefault();
  showDrop(0);
  const files = [...(event.dataTransfer?.files ?? [])];
  const file = files.find((entry) => entry.type === "application/pdf" || /\.pdf$/i.test(entry.name));
  if (file) void open(file);
  else if (files.length > 0) showNotice("That is not a PDF.", [close], "problem");
});

setSpeed([...speedSelect.options].some((option) => Number(option.value) === places.speed) ? places.speed : 1);
