export type Device = "webgpu" | "wasm";

export interface StartMessage {
  device: Device;
  sentences: string[];
  loader: ArrayBuffer;
  wasm: ArrayBuffer;
}

export type WorkerMessage =
  | { type: "download"; loaded: number }
  | { type: "ready"; loadMs: number; threads: number; gpu: string }
  | { type: "sentence"; index: number; ms: number; audioSeconds: number; wav: Blob }
  | { type: "done" }
  | { type: "error"; message: string };
