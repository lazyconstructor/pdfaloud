import assert from "node:assert/strict";
import { test } from "node:test";
import { findSpans, usesRoundBrackets } from "../src/clean/citations.ts";
import { clean } from "../src/clean/clean.ts";
import { readingOrder } from "../src/clean/order.ts";
import { keepsHyphen } from "../src/clean/paragraphs.ts";
import { readingText, SKIPPED } from "../src/clean/reading-text.ts";
import type { CleanDocument, PageContent, PageItem } from "../src/clean/types.ts";

const LEFT = 50;
const RIGHT = 310;

const item = (text: string, x: number, y: number, more: Partial<PageItem> = {}): PageItem => {
  const size = more.size ?? 10;
  return { text, x, y, spaceBefore: false, width: text.length * size * 0.45, size, font: "body", rotated: false, ...more };
};
const page = (number: number, items: PageItem[]): PageContent => ({ number, width: 600, height: 800, items });

/** A column of full lines that say where they are, such as "left line 3 has some ordinary words in". */
const column = (name: string, x: number, from: number, count: number) =>
  Array.from({ length: count }, (_, i) => item(`${name} line ${i} has some more ordinary words in`, x, from + 12 * i, { width: 235 }));

const labelled = (document: CleanDocument, label: string) =>
  document.blocks.flatMap((block) => block.pieces).filter((piece) => piece.label === label).map((piece) => piece.text.trim());

/** Everything on the pages, with or without a skipped label. */
const allText = (document: CleanDocument) => readingText(document, { skip: new Set() }).replace(/\s+/g, "");

test("reads the left column first, even if the file stores the right one first", () => {
  const text = readingText(clean([page(1, [...column("right", RIGHT, 100, 20), ...column("left", LEFT, 100, 20)])]));
  assert.ok(text.indexOf("left line 0") < text.indexOf("left line 19"));
  assert.ok(text.indexOf("left line 19") < text.indexOf("right line 0"));
});

test("reads columns correctly if the file stores them row by row", () => {
  const left = column("left", LEFT, 100, 20);
  const right = column("right", RIGHT, 100, 20);
  const text = readingText(clean([page(1, left.flatMap((line, i) => [line, right[i]!]))]));
  assert.ok(text.indexOf("left line 19") < text.indexOf("right line 0"));
});

test("a line across both columns separates what is above from what is below", () => {
  const line = (name: string, x0: number, x1: number, y: number) => ({ name, x0, x1, y });
  const rows = (name: string, y: number) => [0, 1, 2].flatMap((i) => [line(`${name}R${i}`, 310, 550, y + 12 * i), line(`${name}L${i}`, 50, 290, y + 12 * i)]);
  const order = readingOrder([...rows("low", 300), line("title", 50, 550, 200), ...rows("top", 100)]).map((entry) => entry.name);
  assert.deepEqual(order, ["topL0", "topL1", "topL2", "topR0", "topR1", "topR2", "title", "lowL0", "lowL1", "lowL2", "lowR0", "lowR1", "lowR2"]);
});

test("labels repeated headers and page numbers, also when the header alternates", () => {
  const pages = [1, 2, 3, 4, 5, 6].map((n) =>
    page(n, [item(n % 2 ? "Journal of Tests" : "Smith and others", LEFT, 40, { size: 8 }), ...column(`page${n}`, LEFT, 100, 20), item(String(n + 40), 300, 770)]),
  );
  const document = clean(pages);
  assert.equal(labelled(document, "header").length, 6);
  assert.deepEqual(labelled(document, "pageNumber"), ["41", "42", "43", "44", "45", "46"]);
  assert.doesNotMatch(readingText(document), /Journal|Smith|4[1-6]/);
});

test("a page break does not end a sentence", () => {
  const document = clean([page(1, column("one", LEFT, 100, 20)), page(2, column("two", LEFT, 100, 20))]);
  assert.equal(readingText(document).split("\n\n").length, 1);
});

test("labels a table and keeps the paragraph around it together", () => {
  const small = { size: 8, font: "small" };
  const table = [0, 1, 2].flatMap((row) => ["Alberta", "12", "34"].map((cell, i) => item(cell, LEFT + 80 * i, 130 + 10 * row, small)));
  const document = clean([
    page(1, [...column("left", LEFT, 200, 20), item("Table 1 Childcare centres by province", LEFT, 115, small), ...table, ...column("right", RIGHT, 100, 28)]),
  ]);
  assert.equal(labelled(document, "table").join(" "), "Alberta 12 34 Alberta 12 34 Alberta 12 34");
  assert.deepEqual(labelled(document, "caption"), ["Table 1 Childcare centres by province"]);
  assert.doesNotMatch(readingText(document), /Alberta/);
});

test("text in both columns below a wide table is still read", () => {
  const small = { size: 8, font: "small" };
  const table = [0, 1, 2].flatMap((row) => [0, 1, 2, 3, 4].map((i) => item("12.5", LEFT + 110 * i, 120 + 10 * row, small)));
  const document = clean([page(1, [item("Table 2 Results of all groups in the study, by age and sex and by region of birth", LEFT, 105, small), ...table, ...column("left", LEFT, 170, 20), ...column("right", RIGHT, 170, 20)])]);
  assert.match(readingText(document), /left line 0 .*left line 19.*right line 0 .*right line 19/s);
});

test("labels footnotes and their numbers", () => {
  const note = { size: 7.5, font: "body" };
  const document = clean([
    page(1, [
      ...column("body", LEFT, 100, 40),
      item("ends with a marked word", LEFT, 580),
      item("1", LEFT + 104, 576, { size: 6 }),
      item("1", LEFT, 700, { size: 5 }),
      item("This note explains something that few people need", LEFT + 4, 703, note),
    ]),
  ]);
  assert.match(labelled(document, "footnote").join(" "), /This note explains/);
  assert.match(readingText(document), /a marked word$/);
  assert.match(readingText(document, { skip: new Set([...SKIPPED].filter((label) => label !== "footnote")) }), /This note explains/);
});

test("powers and subscripts are not footnote numbers", () => {
  const raised = (x: number) => item("2", x, 96, { size: 6 });
  const text = readingText(clean([page(1, [item("an area of 5 cm", LEFT, 100, { width: 70 }), raised(LEFT + 70), item("was used for it", LEFT + 80, 100), ...column("body", LEFT, 112, 20)])]));
  assert.match(text, /5 cm2 was used/);
});

test("nothing is lost: every letter is in the document, whatever its label", () => {
  const pages = [1, 2, 3].map((n) =>
    page(n, [item("Header", LEFT, 40), ...column("right", RIGHT, 100, 30), ...column("left", LEFT, 100, 30), item("Fig. 1. A figure", LEFT, 480, { size: 8, font: "small" }), item("axis", 80, 465, { size: 6, font: "small" }), item(String(n), 300, 770)]),
  );
  const expected = pages.flatMap((p) => p.items.map((i) => i.text.replace(/\s/g, "")));
  const sorted = (text: string) => [...text].sort().join("");
  assert.equal(sorted(allText(clean(pages))), sorted(expected.join("")));
});

test("pieces know where they are on the page", () => {
  const document = clean([page(1, column("body", LEFT, 100, 20))]);
  const [piece] = document.blocks[0]!.pieces;
  assert.equal(piece!.boxes.length, 20);
  assert.ok(Math.abs(piece!.boxes[0]!.x - LEFT) < 0.1 && Math.abs(piece!.boxes[0]!.width - 235) < 0.1);
});

const skip = (text: string, roundBrackets = false) => {
  const spans = findSpans(text, roundBrackets);
  return [...text].filter((_, i) => !spans.some((span) => i >= span.start && i < span.end)).join("");
};

test("finds citations", () => {
  assert.equal(skip("as shown before [12, 14–16]."), "as shown before.");
  assert.equal(skip("effort” (George et al., 2016, p. 1880). Scholars"), "effort”. Scholars");
  assert.equal(skip("games (von Neumann and Morgenstern, 1953; Leyton-Brown and Shoham, 2008) lead"), "games lead");
  assert.equal(skip("goals [(Russell and Norvig, 2010), p.4]. A"), "goals. A");
  assert.equal(skip("try to be [(Shafer-Landau, 2013), p.xi]. Then"), "try to be. Then");
  assert.equal(skip("as Haraway (2015) calls it"), "as Haraway calls it");
});

test("leaves brackets that are not citations", () => {
  for (const text of ["provinces [NL] and", "in the range [0, 1] only", "the survey (May 2016) was", "a majority (n = 27; 15%) of", "(see Table 3) for", "There were (1) nodes and (2) edges"]) assert.equal(skip(text), text);
});

test("long runs of names do not slow the search down", () => {
  const start = performance.now();
  findSpans(`(${"Smith Jones, Lee and Brown ".repeat(400)}`);
  assert.ok(performance.now() - start < 1000);
});

test("numbers in round brackets are citations only in documents that cite that way", () => {
  assert.equal(usesRoundBrackets("There were two kinds (1) and three more (2)."), false);
  const cited = Array.from({ length: 20 }, (_, i) => `Something was shown before (${i + 1}).`).join(" ");
  assert.equal(usesRoundBrackets(cited), true);
  assert.equal(skip("was shown (3, 4). Then", true), "was shown. Then");
});

test("rejoins split words and keeps real hyphens", () => {
  const words = new Map([["elements", 2], ["time", 5], ["rich-club", 3], ["consider", 1]]);
  assert.equal(keepsHyphen("the ele-", "ments of", words), false);
  assert.equal(keepsHyphen("the rich-", "club is", words), true);
  assert.equal(keepsHyphen("a time-", "varying signal", words), true);
  assert.equal(keepsHyphen("a consider-", "able part", words), false);
  assert.equal(keepsHyphen("the Inter-", "American bank", words), true);
});
