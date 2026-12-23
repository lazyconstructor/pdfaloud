import assert from "node:assert/strict";
import { test } from "node:test";
import { score } from "../scripts/score.ts";

const words = (prefix: string, count: number) => Array.from({ length: count }, (_, i) => `${prefix}${i}`).join(" ");
const LEFT = words("left", 20);
const RIGHT = words("right", 20);

test("identical text scores zero on everything", () => {
  const s = score(`${LEFT}. ${RIGHT}`, `${LEFT} ${RIGHT}`);
  assert.deepEqual(s, { idealWords: 40, extractedWords: 40, junk: 0, missing: 0, misplaced: 0, jumps: 0, splitWords: 0 });
});

test("case, punctuation and ligatures do not matter", () => {
  const s = score("The ﬁrst “Result”: it WORKS well", "the first result it works well");
  assert.equal(s.junk + s.missing, 0);
});

test("a page header is junk and nothing else", () => {
  const s = score(`Journal of Tests 42 ${LEFT} ${RIGHT}`, `${LEFT} ${RIGHT}`);
  assert.equal(s.junk, 4);
  assert.equal(s.missing, 0);
  assert.equal(s.jumps, 0);
});

test("junk in the middle of a sentence does not change the order", () => {
  const s = score(`${LEFT} see note 7 ${RIGHT}`, `${LEFT} ${RIGHT}`);
  assert.equal(s.junk, 3);
  assert.equal(s.jumps, 0);
});

test("a lost paragraph is missing text, not a jump", () => {
  const s = score(`${LEFT} ${words("end", 10)}`, `${LEFT} ${RIGHT} ${words("end", 10)}`);
  assert.equal(s.missing, 20);
  assert.equal(s.junk, 0);
  assert.equal(s.jumps, 0);
});

test("swapped columns are wrong order, not junk or missing", () => {
  const s = score(`${RIGHT} ${LEFT}`, `${LEFT} ${RIGHT}`);
  assert.equal(s.junk, 0);
  assert.equal(s.missing, 0);
  assert.equal(s.misplaced, 20);
  assert.equal(s.jumps, 2);
});

test("a moved caption counts only the words of the caption", () => {
  const caption = words("caption", 6);
  const s = score(`${caption} ${LEFT} ${RIGHT}`, `${LEFT} ${caption} ${RIGHT}`);
  assert.equal(s.misplaced, 6);
  assert.equal(s.junk, 0);
});

test("lines read straight across two columns score as badly wrong", () => {
  const left = LEFT.split(" ");
  const right = RIGHT.split(" ");
  const lines = [0, 5, 10, 15].map((i) => [...left.slice(i, i + 5), ...right.slice(i, i + 5)].join(" "));
  const s = score(lines.join("\n"), `${LEFT} ${RIGHT}`);
  assert.equal(s.junk, 0);
  assert.ok(s.misplaced >= 15 && s.jumps >= 6, JSON.stringify(s));
});

test("a word split across lines is counted once, as a split word", () => {
  const s = score(`${LEFT} ele-\nments ${RIGHT}`, `${LEFT} elements ${RIGHT}`);
  assert.equal(s.splitWords, 1);
  assert.equal(s.junk + s.missing, 0);
});

test("a real hyphen at a line end is not a split word", () => {
  const s = score(`${LEFT} rich-\nclub ${RIGHT}`, `${LEFT} rich-club ${RIGHT}`);
  assert.equal(s.splitWords, 0);
  assert.equal(s.junk + s.missing, 0);
});

test("no extracted text means everything is missing", () => {
  const s = score("", LEFT);
  assert.equal(s.missing, 20);
  assert.equal(s.junk, 0);
});

test("a footnote that quotes the title is not mistaken for the title", () => {
  const title = words("title", 8);
  // The footnote number sticks to the last word of the real title, so the quote matches better.
  const s = score(`${title}1 ${LEFT} ${RIGHT} note on ${title}`, `${title} ${LEFT} ${RIGHT}`);
  assert.equal(s.misplaced, 0);
  assert.equal(s.missing, 1);
});
