import type { Clip } from "../speech/messages.ts";
import type { Output } from "./player.ts";

/**
 * Plays clips with two audio elements that take turns. While one plays, the other loads the
 * next clip. The browser keeps the pitch when the speed changes.
 */
export class AudioOutput implements Output {
  #elements = [new Audio(), new Audio()] as const;
  #clips: [Clip | undefined, Clip | undefined] = [undefined, undefined];
  #active: 0 | 1 = 0;
  #onEnd: (() => void) | undefined;
  #speed = 1;

  constructor() {
    for (const [i, element] of this.#elements.entries()) {
      element.preservesPitch = true;
      element.preload = "auto";
      element.onended = () => {
        if (i === this.#active) this.#onEnd?.();
      };
    }
  }

  /** Safari only allows sound that starts in a click. Call this in the click that starts reading. */
  unlock(): void {
    for (const element of this.#elements) {
      if (element.src) continue;
      element.muted = true;
      element.src = SILENCE;
      element.play().then(
        () => {
          if (element.src === SILENCE) element.pause();
          element.muted = false;
        },
        () => (element.muted = false),
      );
    }
  }

  play(clip: Clip, onEnd: () => void): void {
    const other = this.#active === 0 ? 1 : 0;
    this.#elements[this.#active].pause();
    if (this.#clips[other] !== clip) this.#load(other, clip);
    this.#active = other;
    this.#onEnd = onEnd;
    this.#start();
  }

  prepare(clip: Clip): void {
    const other = this.#active === 0 ? 1 : 0;
    if (this.#clips[other] !== clip) this.#load(other, clip);
  }

  pause(): void {
    this.#elements[this.#active].pause();
  }

  resume(): void {
    this.#start();
  }

  stop(): void {
    this.#onEnd = undefined;
    this.#elements[this.#active].pause();
  }

  setSpeed(speed: number): void {
    this.#speed = speed;
    for (const element of this.#elements) {
      element.defaultPlaybackRate = speed;
      element.playbackRate = speed;
    }
  }

  #start(): void {
    const element = this.#elements[this.#active];
    element.muted = false;
    element.playbackRate = this.#speed;
    // A new clip can interrupt the start. That is not an error.
    element.play().catch((error: unknown) => {
      if (!(error instanceof DOMException && error.name === "AbortError")) console.error(error);
    });
  }

  #load(slot: 0 | 1, clip: Clip): void {
    const element = this.#elements[slot];
    if (element.src.startsWith("blob:")) URL.revokeObjectURL(element.src);
    this.#clips[slot] = clip;
    element.src = URL.createObjectURL(clip.wav);
    element.playbackRate = this.#speed;
  }
}

/** A few samples of silence. */
const SILENCE = "data:audio/wav;base64,UklGRiwAAABXQVZFZm10IBAAAAABAAEAwF0AAIC7AAACABAAZGF0YQgAAAAAAAAAAAAAAA==";
