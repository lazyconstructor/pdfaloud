import { loader, wasm } from "virtual:onnx-runtime";
import type { Device, StartMessage, WorkerMessage } from "./messages.ts";
import { SENTENCES } from "./sentences.ts";
import SpeechWorker from "./worker.ts?worker&inline";

/** Approximate, because Hugging Face does not always tell the browser the size. */
const MODEL_MB: Record<Device, number> = { webgpu: 326, wasm: 92 };
const NAMES: Record<Device, string> = { webgpu: "WebGPU (graphics chip)", wasm: "WASM (processor)" };

const find = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const status = find("status");
const progress = find<HTMLProgressElement>("progress");
const report = find<HTMLTextAreaElement>("report");
const buttons: Record<Device, HTMLButtonElement> = {
  webgpu: find<HTMLButtonElement>("run-webgpu"),
  wasm: find<HTMLButtonElement>("run-wasm"),
};

async function unpack(base64: string): Promise<ArrayBuffer> {
  const bytes = Uint8Array.from(atob(base64), (c) => c.charCodeAt(0));
  return new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream("gzip"))).arrayBuffer();
}

const times = (value: number) => `${value.toFixed(2)}×`;
const seconds = (value: number) => `${value.toFixed(2)} s`;

function verdict(speed: number): string {
  if (speed >= 2) return "Comfortably faster than speech.";
  if (speed >= 1.2) return "Faster than speech, but with little room to spare.";
  if (speed >= 1) return "About as fast as speech. Expect some pauses.";
  return "Slower than speech. Playback would have to stop and wait.";
}

interface Table {
  headline: HTMLElement;
  note: HTMLElement;
  body: HTMLTableSectionElement;
}

function addTable(device: Device): Table {
  const section = document.createElement("section");
  section.innerHTML = `<h2></h2><p class="speed"></p><p class="note"></p>
    <div class="table"><table>
      <thead><tr><th>Sentence</th><th class="number">Time taken</th><th class="number">Audio length</th><th class="number">Speed</th><th>Listen</th></tr></thead>
      <tbody></tbody>
    </table></div>`;
  section.querySelector("h2")!.textContent = NAMES[device];
  find("results").append(section);
  return {
    headline: section.querySelector(".speed")!,
    note: section.querySelector(".note")!,
    body: section.querySelector("tbody")!,
  };
}

function addRow(body: HTMLTableSectionElement, m: Extract<WorkerMessage, { type: "sentence" }>) {
  const row = body.insertRow();
  row.insertCell().textContent = SENTENCES[m.index]!;
  for (const text of [seconds(m.ms / 1000), seconds(m.audioSeconds), times(m.audioSeconds / (m.ms / 1000))]) {
    const cell = row.insertCell();
    cell.className = "number";
    cell.textContent = text;
  }
  const play = document.createElement("button");
  play.textContent = "Play";
  play.setAttribute("aria-label", `Play sentence ${m.index + 1}`);
  const url = URL.createObjectURL(m.wav);
  play.onclick = () => void new Audio(url).play();
  row.insertCell().append(play);
}

async function run(device: Device) {
  for (const button of Object.values(buttons)) button.disabled = true;
  status.textContent = "Starting…";
  const worker = new SpeechWorker();
  let table: Table | undefined;
  let details = "";
  const taken: number[] = [];
  const audio: number[] = [];

  const finish = (message: string) => {
    worker.terminate();
    status.textContent = message;
    progress.hidden = true;
    for (const button of Object.values(buttons)) button.disabled = false;
  };

  worker.onerror = (event) => finish(`${NAMES[device]} failed: ${event.message || "the worker could not start"}`);
  worker.onmessage = ({ data }: MessageEvent<WorkerMessage>) => {
    switch (data.type) {
      case "download": {
        const mb = Math.round(data.loaded / 1e6);
        progress.hidden = false;
        progress.value = mb / MODEL_MB[device];
        status.textContent =
          mb < MODEL_MB[device] ? `Loading the voice model: ${mb} of about ${MODEL_MB[device]} MB` : "Preparing the voice model…";
        break;
      }
      case "ready":
        progress.hidden = true;
        table = addTable(device);
        details = `${device === "webgpu" ? `Graphics: ${data.gpu}` : `Processor threads: ${data.threads}`}. Model load, including any download: ${seconds(data.loadMs / 1000)}.`;
        table.note.textContent = details;
        status.textContent = `Creating sentence 1 of ${SENTENCES.length}…`;
        break;
      case "sentence":
        taken.push(data.ms / 1000);
        audio.push(data.audioSeconds);
        addRow(table!.body, data);
        status.textContent = `Creating sentence ${Math.min(data.index + 2, SENTENCES.length)} of ${SENTENCES.length}…`;
        break;
      case "done": {
        const sum = (values: number[]) => values.reduce((a, b) => a + b, 0);
        const overall = sum(audio) / sum(taken);
        // The first sentence also pays for one-time setup, so show the steady speed as well.
        const steady = sum(audio.slice(1)) / sum(taken.slice(1));
        table!.headline.textContent = `${times(overall)} real time. ${verdict(overall)}`;
        table!.note.textContent = `${details} First sentence ready after ${seconds(taken[0]!)}. Speed without the first sentence: ${times(steady)}.`;
        report.value += [
          `${NAMES[device]}: ${times(overall)} real time, ${times(steady)} without the first sentence`,
          `  First sentence: ${seconds(taken[0]!)}. Total: ${seconds(sum(taken))} for ${seconds(sum(audio))} of audio`,
          `  ${details}`,
          `  Browser: ${navigator.userAgent}`,
          "",
        ].join("\n");
        find("report-section").hidden = false;
        finish("Finished. You can run the other test now.");
        break;
      }
      case "error":
        finish(`${NAMES[device]} failed: ${data.message}`);
    }
  };

  const start: StartMessage = { device, sentences: SENTENCES, loader: await unpack(loader), wasm: await unpack(wasm) };
  worker.postMessage(start, [start.loader, start.wasm]);
}

for (const device of ["webgpu", "wasm"] as const) {
  buttons[device].onclick = () =>
    void run(device).catch((error: unknown) => (status.textContent = `Could not start: ${String(error)}`));
}

find("copy").onclick = async () => {
  report.select();
  await navigator.clipboard.writeText(report.value).catch(() => document.execCommand("copy"));
};
