export type Engine = "webgpu" | "wasm";

/** Speech for one sentence, ready to play. */
export interface Clip {
  wav: Blob;
  /** Length of the audio at normal speed, in seconds. */
  seconds: number;
  /** Time it took to create, in seconds. */
  took: number;
}

export type ToVoice =
  | { type: "load"; engine: Engine; loader: ArrayBuffer; wasm: ArrayBuffer }
  | { type: "speak"; id: number; text: string; pause: number };

export type FromVoice =
  | { type: "progress"; loaded: number }
  | { type: "ready" }
  | { type: "clip"; id: number; clip: Clip }
  /** Without an id, the engine itself does not work. */
  | { type: "failed"; id?: number; message: string };
