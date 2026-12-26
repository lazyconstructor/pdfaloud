import type { Clip, Engine, FromVoice, ToVoice } from "./messages.ts";

/** Size of the download for each engine, in bytes. Hugging Face does not always tell the browser. */
export const DOWNLOAD: Record<Engine, number> = { webgpu: 326e6, wasm: 93e6 };

export interface RuntimeFiles {
  loader: ArrayBuffer;
  wasm: ArrayBuffer;
}

/** The voice, running in a worker so that the page stays responsive. */
export class Voice {
  engine: Engine | undefined;
  #worker: Worker | undefined;
  #waiting = new Map<number, { resolve: (clip: Clip) => void; reject: (error: Error) => void }>();
  #nextId = 0;
  readonly #createWorker: () => Worker;
  readonly #runtime: () => Promise<RuntimeFiles>;

  constructor(createWorker: () => Worker, runtime: () => Promise<RuntimeFiles>) {
    this.#createWorker = createWorker;
    this.#runtime = runtime;
  }

  /** Uses the graphics chip if it can, and the processor if not. */
  async load(onProgress: (engine: Engine, loaded: number) => void): Promise<Engine> {
    const engines: Engine[] = (await hasWebGpu()) ? ["webgpu", "wasm"] : ["wasm"];
    let problem: unknown;
    for (const engine of engines) {
      try {
        await this.#start(engine, (loaded) => onProgress(engine, loaded));
        this.engine = engine;
        return engine;
      } catch (error) {
        problem = error;
        this.#worker?.terminate();
      }
    }
    throw problem;
  }

  async #start(engine: Engine, onProgress: (loaded: number) => void): Promise<void> {
    const { loader, wasm } = await this.#runtime();
    const worker = this.#createWorker();
    this.#worker = worker;
    await new Promise<void>((resolve, reject) => {
      worker.onerror = (event) => reject(new Error(event.message || "The voice could not start."));
      worker.onmessage = ({ data }: MessageEvent<FromVoice>) => {
        if (data.type === "progress") onProgress(data.loaded);
        else if (data.type === "ready") resolve();
        else if (data.type === "failed") reject(new Error(data.message));
      };
      const message: ToVoice = { type: "load", engine, loader, wasm };
      worker.postMessage(message, [loader, wasm]);
    });
    const failAll = (error: Error) => {
      for (const { reject } of this.#waiting.values()) reject(error);
      this.#waiting.clear();
    };
    worker.onerror = (event) => failAll(new Error(event.message || "The voice stopped."));
    worker.onmessage = ({ data }: MessageEvent<FromVoice>) => {
      if (data.type === "clip") this.#take(data.id)?.resolve(data.clip);
      else if (data.type === "failed" && data.id !== undefined) this.#take(data.id)?.reject(new Error(data.message));
      else if (data.type === "failed") failAll(new Error(data.message));
    };
  }

  #take(id: number) {
    const entry = this.#waiting.get(id);
    this.#waiting.delete(id);
    return entry;
  }

  speak(text: string, pause: number): Promise<Clip> {
    return new Promise((resolve, reject) => {
      const id = this.#nextId++;
      this.#waiting.set(id, { resolve, reject });
      const message: ToVoice = { type: "speak", id, text, pause };
      this.#worker!.postMessage(message);
    });
  }
}

async function hasWebGpu(): Promise<boolean> {
  // Not in the standard types yet, so describe only what is used.
  type Adapter = { isFallbackAdapter?: boolean; info?: { isFallbackAdapter?: boolean } };
  const gpu = (navigator as { gpu?: { requestAdapter(): Promise<Adapter | null> } }).gpu;
  try {
    const adapter = await gpu?.requestAdapter();
    // A "fallback" is the processor pretending to be a graphics chip, which is far slower than WASM.
    return Boolean(adapter && !adapter.isFallbackAdapter && !adapter.info?.isFallbackAdapter);
  } catch {
    return false;
  }
}
