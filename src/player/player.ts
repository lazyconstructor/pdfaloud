import type { Clip } from "../speech/messages.ts";
import type { Sentence } from "../speech/sentences.ts";

/** Plays one clip at a time. The browser version is in audio-output.ts. */
export interface Output {
  /** Starts a clip, and calls back when it has ended by itself. */
  play(clip: Clip, onEnd: () => void): void;
  /** Gets the clip that will follow ready, so that it starts without a gap. */
  prepare(clip: Clip): void;
  pause(): void;
  resume(): void;
  stop(): void;
  setSpeed(speed: number): void;
}

export interface Speaker {
  speak(text: string, pause: number): Promise<Clip>;
}

export type State =
  | "stopped"
  /** Wants to play, but the speech is not ready yet. */
  | "waiting"
  | "playing"
  | "paused"
  /** The laptop is too slow to read without pauses. Waits until the student decides. */
  | "slow"
  | "ended"
  | "failed";

/** Speech is prepared until this much listening time is ready, in seconds. */
const AHEAD = 60;
/** Clips kept behind the current one, for going back without waiting. */
const BEHIND = 10;
/** Audio needed to judge the speed of the laptop, in seconds. */
const TEST_LENGTH = 4;
/** Below this, there is no room for a slow sentence. See PLAN.md. */
export const SLOW_LIMIT = 1.2;
/** After running dry on a slow laptop, wait for this many clips, so that it does not stop after every sentence. */
const REFILL = 3;

export class Player {
  state: State = "stopped";
  index = 0;
  speed = 1;
  error: string | undefined;

  #sentences: Sentence[] = [];
  #clips = new Map<number, Clip>();
  #isBusy = false;
  /** Goes up with every new document, so that late speech for the old one is dropped. */
  #version = 0;
  #tested = { took: 0, seconds: 0 };
  #acceptsSlow = false;
  #isRefilling = false;
  readonly #speaker: Speaker;
  readonly #output: Output;
  readonly #onChange: () => void;

  constructor(speaker: Speaker, output: Output, onChange: () => void) {
    this.#speaker = speaker;
    this.#output = output;
    this.#onChange = onChange;
  }

  open(sentences: Sentence[], index = 0): void {
    this.#output.stop();
    this.#version++;
    this.#sentences = sentences;
    this.#clips.clear();
    this.#isRefilling = false;
    this.error = undefined;
    this.index = Math.max(0, Math.min(index, sentences.length - 1));
    this.#set("stopped");
  }

  get sentence(): Sentence | undefined {
    return this.#sentences[this.index];
  }

  get length(): number {
    return this.#sentences.length;
  }

  /** How many times faster than speech this laptop creates it. Known after a few sentences. */
  get measuredSpeed(): number | undefined {
    const { took, seconds } = this.#tested;
    return seconds >= TEST_LENGTH ? seconds / Math.max(took, 1e-6) : undefined;
  }

  /** True if there will be pauses at the chosen speed. */
  get isSlow(): boolean {
    return this.measuredSpeed !== undefined && this.measuredSpeed < SLOW_LIMIT * this.speed;
  }

  /** True while it is reading or about to. */
  get isActive(): boolean {
    return this.state === "playing" || this.state === "waiting";
  }

  play(): void {
    if (this.#sentences.length === 0 || this.isActive) return;
    if (this.state === "paused") {
      this.#output.resume();
      this.#set("playing");
      this.#fill();
      return;
    }
    if (this.state === "slow") this.#acceptsSlow = true;
    if (this.state === "ended") this.index = 0;
    this.error = undefined;
    this.#set("waiting");
    this.#advance();
  }

  pause(): void {
    if (this.state === "playing") {
      this.#output.pause();
      this.#set("paused");
    } else if (this.state === "waiting" || this.state === "slow") {
      this.#set("stopped");
    }
  }

  toggle(): void {
    if (this.isActive) this.pause();
    else this.play();
  }

  /** Goes to a sentence, and keeps playing if it was. */
  goTo(index: number): void {
    if (this.#sentences.length === 0) return;
    const wasActive = this.isActive;
    this.#output.stop();
    this.#isRefilling = false;
    this.index = Math.max(0, Math.min(index, this.#sentences.length - 1));
    this.#set(wasActive ? "waiting" : "stopped");
    if (wasActive) this.#advance();
  }

  skip(step: number): void {
    this.goTo(this.index + step);
  }

  setSpeed(speed: number): void {
    this.speed = speed;
    this.#output.setSpeed(speed);
    this.#onChange();
    if (this.isActive) this.#fill();
  }

  #set(state: State): void {
    this.state = state;
    this.#onChange();
  }

  /** Starts the current sentence if its speech is ready. */
  #advance(): void {
    this.#fill();
    if (this.state !== "waiting") return;
    const clip = this.#clips.get(this.index);
    if (!clip || !this.#isTested()) return;
    if (this.isSlow && !this.#acceptsSlow) {
      this.#set("slow");
      return;
    }
    if (this.#isRefilling && this.#readyClips() < Math.min(REFILL, this.#sentences.length - this.index)) return;

    this.#isRefilling = false;
    this.#output.play(clip, () => this.#next());
    this.#prepareNext();
    this.#set("playing");
  }

  #next(): void {
    if (this.index >= this.#sentences.length - 1) {
      this.#set("ended");
      return;
    }
    this.index++;
    // Straight on if the speech is ready. A change of state in between would flicker.
    const isReady = this.#clips.has(this.index);
    if (!isReady) this.#isRefilling = this.isSlow;
    this.state = "waiting";
    if (!isReady) this.#onChange();
    this.#advance();
  }

  #prepareNext(): void {
    const next = this.#clips.get(this.index + 1);
    if (next) this.#output.prepare(next);
  }

  #readyClips(): number {
    let count = 0;
    while (this.#clips.has(this.index + count)) count++;
    return count;
  }

  /** The laptop is tested with the first sentences, so no time is spent on speech nobody hears. */
  #isTested(): boolean {
    return this.measuredSpeed !== undefined || this.index + this.#readyClips() >= this.#sentences.length;
  }

  /** Creates speech for the sentences ahead, one at a time, the closest first. */
  #fill(): void {
    if (this.#isBusy || this.state === "failed" || this.state === "slow") return;
    for (const index of this.#clips.keys()) {
      if (index < this.index - BEHIND || index > this.index + 200) this.#clips.delete(index);
    }

    let ready = 0;
    let index = this.index;
    while (index < this.#sentences.length && this.#clips.has(index)) ready += this.#clips.get(index++)!.seconds / this.speed;
    if (index >= this.#sentences.length || ready >= AHEAD) return;

    const version = this.#version;
    const { text, pause } = this.#sentences[index]!;
    this.#isBusy = true;
    this.#speaker.speak(text, pause).then(
      (clip) => {
        this.#isBusy = false;
        this.#tested.took += clip.took;
        this.#tested.seconds += clip.seconds;
        if (version === this.#version) {
          this.#clips.set(index, clip);
          if (index === this.index + 1 && this.state === "playing") this.#output.prepare(clip);
        }
        if (this.state === "waiting") this.#advance();
        else if (this.state === "playing") this.#fill();
      },
      (error: unknown) => {
        this.#isBusy = false;
        if (version !== this.#version) {
          if (this.isActive) this.#fill();
          return;
        }
        this.#output.stop();
        this.error = error instanceof Error ? error.message : String(error);
        this.#set("failed");
      },
    );
  }
}
