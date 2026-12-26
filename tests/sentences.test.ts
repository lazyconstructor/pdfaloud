import assert from "node:assert/strict";
import { test } from "node:test";
import { tidy } from "../src/clean/tidy.ts";
import type { Block, CleanDocument, Label, Piece } from "../src/clean/types.ts";
import { toSentences } from "../src/speech/sentences.ts";
import { splitSentences, weightOf } from "../src/speech/split.ts";

const split = (text: string) => splitSentences(text).map(({ start, end }) => text.slice(start, end));

test("splits ordinary sentences", () => {
  assert.deepEqual(split("Water boils. Does it freeze? Yes! “It does.” Then it melts."), ["Water boils.", "Does it freeze?", "Yes!", "“It does.”", "Then it melts."]);
});

test("does not split at abbreviations", () => {
  for (const text of [
    "Work by Smith et al. BERT models show this.",
    "Some animals, e.g. Dutch cows, eat grass.",
    "As shown in Fig. 1 and Figs. 2 and 3, it grows.",
    "This holds (see Eq. 4 and Sec. 2.1) for all.",
    "The value rose vs. 2019 by 3.5 percent.",
    "Dr. Lee and J. K. Rowling met Prof. Brown.",
    "It was held in the U.S. Senate that year.",
    "The dose of 0.5 mg i.v. Heparin was given.",
    "1. Introduction",
    "A.1. Data sets",
  ]) assert.deepEqual(split(text), [text]);
});

test("still splits after an abbreviation if a new sentence clearly starts", () => {
  assert.deepEqual(split("This was shown by Smith et al. The result was clear."), ["This was shown by Smith et al.", "The result was clear."]);
  assert.deepEqual(split("They live in the U.S. However, they travel."), ["They live in the U.S.", "However, they travel."]);
});

test("keeps the number of a caption with its text", () => {
  assert.deepEqual(split("Fig. 1. Growth by year. All values are means."), ["Fig. 1. Growth by year.", "All values are means."]);
});

test("cuts long sentences at a comma, and loses nothing", () => {
  const long = `${Array.from({ length: 30 }, (_, i) => `the group with number ${i} went to the house on the hill`).join(", ")}.`;
  const parts = split(long);
  assert.ok(parts.length > 3);
  for (const part of parts) assert.ok(weightOf(part) <= 330);
  assert.ok(parts.slice(0, -1).every((part) => part.endsWith(",")));
  assert.equal(parts.join(" "), long);
  assert.equal(split("ACGT".repeat(400)).join(""), "ACGT".repeat(400));
});

test("tidy text knows where each letter came from", () => {
  const original = "effort , was  shown ( ; ) here.";
  const { text, places } = tidy(original);
  assert.equal(text, "effort, was shown here.");
  assert.equal(places.length, text.length);
  for (const [i, place] of places.entries()) assert.equal(original[place], text[i]);
});

const piece = (text: string, y: number, label: Label = "body", page = 1): Piece => ({ text, label, page, boxes: [{ x: 100, y, width: 200, height: 12, from: 0, to: text.length }] });
const documentOf = (...blocks: Block[]): CleanDocument => ({ problem: undefined, blocks });

test("each sentence knows its place on the page", () => {
  const sentences = toSentences(documentOf({ label: "body", pieces: [piece("One two three. Four five six", 50), piece(" seven eight. Nine.", 64)] }));
  assert.deepEqual(sentences.map((sentence) => sentence.text), ["One two three.", "Four five six seven eight.", "Nine."]);
  const [first, second, third] = sentences;
  assert.equal(first!.boxes[0]!.x, 100);
  assert.ok(first!.boxes[0]!.width > 80 && first!.boxes[0]!.width < 115);
  assert.deepEqual(second!.boxes.map((box) => box.y), [50, 64]);
  assert.ok(third!.boxes[0]!.x > 220 && third!.boxes[0]!.x + third!.boxes[0]!.width < 301);
});

test("skipped labels are not spoken, and leave no gap in the sentence", () => {
  const sentences = toSentences(documentOf({ label: "body", pieces: [piece("It was shown", 50), piece(" [12]", 50, "citation"), piece(" that it works.", 64)] }, { label: "table", pieces: [piece("12 34", 90, "table")] }));
  assert.deepEqual(sentences.map((sentence) => sentence.text), ["It was shown that it works."]);
});

test("a sentence can go on to the next page", () => {
  const [sentence] = toSentences(documentOf({ label: "body", pieces: [piece("It starts here", 700), piece(" and ends there.", 60, "body", 2)] }));
  assert.equal(sentence!.page, 1);
  assert.deepEqual(sentence!.boxes.map((box) => box.page), [1, 2]);
});

test("pauses longer after headings and paragraphs", () => {
  const pauses = toSentences(documentOf({ label: "heading", pieces: [piece("Title", 10)] }, { label: "body", pieces: [piece("One is here. Two is there.", 40)] })).map((sentence) => sentence.pause);
  assert.ok(pauses[0]! > pauses[2]! && pauses[2]! > pauses[1]!);
});
