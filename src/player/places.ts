/** Remembers where the student stopped, on this device only. Holds no names and no text of the PDF. */
export interface Place {
  index: number;
  page: number;
  /** Number of sentences. If a new version of the app counts differently, the page still fits. */
  length: number;
  time: number;
}

const KEY = "pdfaloud-places";
const SPEED_KEY = "pdfaloud-speed";
const LIMIT = 200;

export class Places {
  readonly #storage: Storage | undefined;

  constructor(storage: Storage | undefined) {
    this.#storage = storage;
  }

  #read(): Record<string, Place> {
    try {
      const value: unknown = JSON.parse(this.#storage?.getItem(KEY) ?? "{}");
      return value && typeof value === "object" ? (value as Record<string, Place>) : {};
    } catch {
      return {};
    }
  }

  #write(key: string, value: string): void {
    try {
      this.#storage?.setItem(key, value);
    } catch {
      // Storage can be full or switched off. Reading aloud still works.
    }
  }

  get(id: string): Place | undefined {
    const place = this.#read()[id];
    return place && Number.isInteger(place.index) && Number.isInteger(place.page) ? place : undefined;
  }

  set(id: string, place: Omit<Place, "time">, time = Date.now()): void {
    const all = { ...this.#read(), [id]: { ...place, time } };
    const newest = Object.entries(all).sort(([, a], [, b]) => b.time - a.time).slice(0, LIMIT);
    this.#write(KEY, JSON.stringify(Object.fromEntries(newest)));
  }

  get speed(): number {
    try {
      const speed = Number(this.#storage?.getItem(SPEED_KEY));
      return speed >= 0.5 && speed <= 3 ? speed : 1;
    } catch {
      return 1;
    }
  }

  set speed(speed: number) {
    this.#write(SPEED_KEY, String(speed));
  }
}

/** The sentence to go on with, or the start if the place no longer fits. */
export function findPlace(place: Place | undefined, sentences: { page: number }[]): number {
  if (!place) return 0;
  if (place.length === sentences.length && place.index < sentences.length) return place.index;
  return Math.max(0, sentences.findIndex((sentence) => sentence.page >= place.page));
}
