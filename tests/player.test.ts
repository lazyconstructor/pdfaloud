import assert from "node:assert/strict";
import { test } from "node:test";
import { findPlace, Places } from "../src/player/places.ts";
import { Player, type Output, type State } from "../src/player/player.ts";
import type { Clip } from "../src/speech/messages.ts";
import type { Sentence } from "../src/speech/sentences.ts";
import { isSpeech, toWav, trimSilence } from "../src/speech/wav.ts";

const sentences = (count: number, name = "s"): Sentence[] => Array.from({ length: count }, (_, i) => ({ text: `${name}${i}`, page: 1 + Math.floor(i / 5), boxes: [], pause: 0 }));

/** A voice and loudspeaker under our control. Each clip holds 5 seconds. */
function setup(took = 0.5) {
  const requests: { text: string; done: (clip: Clip) => void; fail: (error: Error) => void }[] = [];
  const clips = new Map<Clip, string>();
  const log: string[] = [];
  let onEnd: (() => void) | undefined;
  const output: Output = {
    play: (clip, end) => {
      log.push(`play ${clips.get(clip)}`);
      onEnd = end;
    },
    prepare: (clip) => log.push(`prepare ${clips.get(clip)}`),
    pause: () => log.push("pause"),
    resume: () => log.push("resume"),
    stop: () => {
      onEnd = undefined;
    },
    setSpeed: (speed) => log.push(`speed ${speed}`),
  };
  const states: State[] = [];
  const player: Player = new Player(
    { speak: (text) => new Promise((done, fail) => requests.push({ text, done, fail })) },
    output,
    () => {
      if (states.at(-1) !== player.state) states.push(player.state);
    },
  );
  const settle = () => new Promise((resolve) => setImmediate(resolve));
  return {
    player,
    log,
    states,
    requests,
    /** Finishes the speech the player is waiting for, a number of times. */
    async create(count = 1) {
      for (let i = 0; i < count && requests.length > 0; i++) {
        const { text, done } = requests.shift()!;
        const clip: Clip = { wav: new Blob(), seconds: 5, took };
        clips.set(clip, text);
        done(clip);
        await settle();
      }
    },
    async fail() {
      requests.shift()!.fail(new Error("broken"));
      await settle();
    },
    endClip: () => onEnd?.(),
    played: () => log.filter((entry) => entry.startsWith("play ")).map((entry) => entry.slice(5)),
  };
}

test("plays sentences in order, with the next one ready before it is needed", async () => {
  const t = setup();
  t.player.open(sentences(4));
  t.player.play();
  assert.equal(t.player.state, "waiting");
  await t.create(4);
  assert.equal(t.player.state, "playing");
  assert.deepEqual(t.log, ["play s0", "prepare s1"]);
  for (let i = 0; i < 4; i++) t.endClip();
  assert.deepEqual(t.played(), ["s0", "s1", "s2", "s3"]);
  assert.equal(t.player.state, "ended");
  // No waiting between sentences.
  assert.deepEqual(t.states, ["stopped", "waiting", "playing", "ended"]);
});

test("prepares about a minute ahead, more at higher speed, and then rests", async () => {
  const t = setup();
  t.player.open(sentences(100));
  t.player.play();
  await t.create(100);
  assert.equal(t.requests.length, 0);
  const before = t.log.length;
  t.player.setSpeed(2);
  await t.create(100);
  assert.ok(t.log.length > before);
  // 60 seconds at double speed are 24 clips of 5 seconds. The first 12 were ready.
  for (let i = 0; i < 23; i++) t.endClip();
  assert.equal(t.player.state, "playing");
});

test("nothing is created before the student presses play", () => {
  const t = setup();
  t.player.open(sentences(3));
  assert.equal(t.requests.length, 0);
});

test("pause and play go on in the same place", async () => {
  const t = setup();
  t.player.open(sentences(5));
  t.player.play();
  await t.create(5);
  t.player.pause();
  assert.equal(t.player.state, "paused");
  t.player.play();
  assert.deepEqual(t.log.slice(-2), ["pause", "resume"]);
  assert.equal(t.player.state, "playing");
});

test("skips forward and back, and stays within the document", async () => {
  const t = setup();
  t.player.open(sentences(5));
  t.player.play();
  await t.create(5);
  t.player.skip(1);
  t.player.skip(1);
  t.player.skip(-1);
  assert.deepEqual(t.played(), ["s0", "s1", "s2", "s1"]);
  t.player.skip(-10);
  assert.equal(t.player.index, 0);
  t.player.skip(99);
  assert.equal(t.player.index, 4);
});

test("choosing a sentence while paused does not start playing", async () => {
  const t = setup();
  t.player.open(sentences(5));
  t.player.play();
  await t.create(5);
  t.player.pause();
  t.player.goTo(3);
  assert.equal(t.player.state, "stopped");
  assert.deepEqual(t.played(), ["s0"]);
  t.player.play();
  assert.deepEqual(t.played(), ["s0", "s3"]);
});

test("jumping far ahead creates that sentence next, not everything in between", async () => {
  const t = setup();
  t.player.open(sentences(300));
  t.player.play();
  await t.create(3);
  t.player.goTo(250);
  await t.create(1);
  assert.equal(t.requests[0]!.text, "s250");
  await t.create(1);
  assert.equal(t.played().at(-1), "s250");
});

test("warns before playing on a slow laptop, and plays if the student agrees", async () => {
  const t = setup(10);
  t.player.open(sentences(10));
  t.player.play();
  await t.create(1);
  assert.equal(t.player.state, "slow");
  assert.deepEqual(t.played(), []);
  assert.equal(t.player.measuredSpeed, 0.5);
  t.player.play();
  assert.equal(t.player.state, "playing");
  // Runs dry: waits for a few sentences and does not warn again.
  t.endClip();
  assert.equal(t.player.state, "waiting");
  await t.create(2);
  assert.equal(t.player.state, "waiting");
  await t.create(1);
  assert.equal(t.player.state, "playing");
  assert.ok(!t.states.slice(t.states.indexOf("playing")).includes("slow"));
});

test("a laptop that is fast enough at normal speed can be too slow at double speed", async () => {
  const t = setup(3);
  t.player.open(sentences(10));
  t.player.play();
  await t.create(1);
  assert.equal(t.player.isSlow, false);
  t.player.setSpeed(2);
  assert.equal(t.player.isSlow, true);
  assert.equal(t.player.state, "playing");
});

test("speech for a document that was closed is not played", async () => {
  const t = setup();
  t.player.open(sentences(5, "old"));
  t.player.play();
  t.player.open(sentences(5, "new"));
  t.player.play();
  await t.create(3);
  assert.deepEqual(t.played(), ["new0"]);
});

test("reports a failure, and can try again", async () => {
  const t = setup();
  t.player.open(sentences(3));
  t.player.play();
  await t.fail();
  assert.equal(t.player.state, "failed");
  assert.equal(t.player.error, "broken");
  t.player.play();
  await t.create(3);
  assert.equal(t.player.state, "playing");
});

test("a document with one short sentence plays without a speed test", async () => {
  const t = setup();
  t.player.open(sentences(1));
  t.player.play();
  await t.create(1);
  assert.equal(t.player.state, "playing");
});

const memory = (): Storage => {
  const data = new Map<string, string>();
  return { getItem: (key: string) => data.get(key) ?? null, setItem: (key: string, value: string) => void data.set(key, value) } as Storage;
};

test("remembers a place for each document", () => {
  const storage = memory();
  const places = new Places(storage);
  places.set("a", { index: 7, page: 2, length: 20 });
  places.set("b", { index: 1, page: 1, length: 9 });
  places.speed = 1.5;
  const again = new Places(storage);
  assert.equal(again.get("a")?.index, 7);
  assert.equal(again.get("b")?.index, 1);
  assert.equal(again.get("c"), undefined);
  assert.equal(again.speed, 1.5);
});

test("works without storage, with broken storage and with a full list", () => {
  assert.equal(new Places(undefined).get("a"), undefined);
  const storage = memory();
  storage.setItem("pdfaloud-places", "{broken");
  const places = new Places(storage);
  assert.equal(places.get("a"), undefined);
  for (let i = 0; i < 250; i++) places.set(`doc${i}`, { index: i, page: 1, length: 300 }, i);
  assert.equal(places.get("doc0"), undefined);
  assert.equal(places.get("doc249")?.index, 249);
});

test("finds the place by page if the sentences have changed", () => {
  const list = sentences(20);
  assert.equal(findPlace({ index: 12, page: 3, length: 20, time: 0 }, list), 12);
  assert.equal(findPlace({ index: 12, page: 3, length: 22, time: 0 }, list), 10);
  assert.equal(findPlace(undefined, list), 0);
});

test("trims the silence of the voice and adds the pause we want", () => {
  const rate = 1000;
  const samples = new Float32Array(1000);
  samples.fill(0.5, 300, 600);
  const trimmed = trimSilence(samples, rate, 0.2);
  assert.equal(trimmed.length, 300 + 2 * 40 + 200);
  assert.equal(trimmed.findIndex((sample) => sample > 0), 40);
});

test("recognises broken sound from a graphics chip", () => {
  assert.equal(isSpeech(new Float32Array([0, 0.3, -0.2])), true);
  assert.equal(isSpeech(new Float32Array(100)), false);
  assert.equal(isSpeech(new Float32Array([0.1, NaN])), false);
});

test("writes a valid WAV file", async () => {
  const data = new DataView(await toWav(new Float32Array([0, 1, -1, 5]), 24000).arrayBuffer());
  assert.equal(data.byteLength, 52);
  assert.equal(data.getUint32(24, true), 24000);
  assert.deepEqual([data.getInt16(46, true), data.getInt16(48, true), data.getInt16(50, true)], [32767, -32767, 32767]);
});
