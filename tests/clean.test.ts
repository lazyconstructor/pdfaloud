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
  assert.equal(keepsHyphen("sequence or image-", "to-image tasks", words), true);
  assert.equal(keepsHyphen("the Inter-", "American bank", words), true);
});

const ENTRIES = Array.from({ length: 14 }, (_, i) => [
  `${i + 1}. Smith J, Brown K, Lee M. The effect of sleep on`,
  `memory in adults. J Sleep Res. 20${10 + i};12(3):4${i}–6${i}.`,
]).flat();
const list = (from: number, entries = ENTRIES) => entries.map((text, i) => item(text, LEFT, from + 11 * i, { size: 8.5, width: 230 }));
const prose = (name: string, y: number, count: number) =>
  Array.from({ length: count }, (_, i) => item(`${name} line ${i} says that we were able to show how this has`, LEFT, y + 12 * i, { width: 235 }));

test("skips a reference list that has no heading", () => {
  const document = clean([page(1, prose("first", 100, 40)), page(2, [...prose("last", 100, 10), ...list(240)])]);
  assert.equal(labelled(document, "citation").join(" ").match(/J Sleep Res/g)?.length, 14);
  assert.doesNotMatch(readingText(document), /Smith|Sleep Res/);
  assert.match(readingText(document), /last line 9/);
});

test("reads an appendix and end matter that follow the references", () => {
  const document = clean([
    page(1, prose("first", 100, 40)),
    page(2, [item("References", LEFT, 100, { font: "bold" }), ...list(115), item("A Extra Results", LEFT, 440, { font: "bold" }), ...prose("appendix", 455, 12)]),
    page(3, [...prose("more", 100, 12), item("We thank Karie Mantey, MD, Sarah Bauer, MD, and Ian Reineking, PharmD.", LEFT, 245, { size: 8.5 }), item("Author contributions", LEFT, 260, { font: "bold" }), item("JS, KB and ML conceived the study, and JS wrote the draft.", LEFT, 275, { size: 8.5 })]),
  ]);
  const text = readingText(document);
  assert.doesNotMatch(text, /References|Sleep Res/);
  assert.match(text, /A Extra Results\n\nappendix line 0 .*appendix line 11.*more line 11/s);
  assert.match(text, /We thank Karie Mantey.*JS, KB and ML conceived/s);
});

test("a paragraph with many sources is not a reference list", () => {
  const cited = Array.from({ length: 30 }, (_, i) => item(`This was shown by others (Smith et al., 20${10 + (i % 10)}), and we agree that it`, LEFT, 100 + 12 * i, { width: 235 }));
  const text = readingText(clean([page(1, [...cited, ...prose("end", 470, 10)])]));
  assert.equal(text.match(/This was shown by others/g)?.length, 30);
});

test("skips notes in the margin and reads captions there at their own height", () => {
  const small = { size: 7.5, font: "small", width: 110 };
  const wide = (from: number, count: number, name: string) => Array.from({ length: count }, (_, i) => item(`${name} line ${i} has many more ordinary words in it than the others do`, LEFT, from + 12 * i, { width: 330 }));
  const pages = [1, 2, 3].map((n) =>
    page(n, [
      ...wide(100, 14, `p${n}top`), item(`p${n}top ends here.`, LEFT, 268), ...wide(296, 14, `p${n}low`), item("It ends.", LEFT, 464),
      ...["Glossary", "Alpha: the first letter of the", "Greek alphabet, used here for"].map((text, i) => item(text, 400, 110 + 9 * i, small)),
      ...["Figure 1: A caption in the", "margin of the page"].map((text, i) => item(text, 400, 200 + 9 * i, small)),
    ]),
  );
  const text = readingText(clean(pages), { page: 2 });
  assert.doesNotMatch(text, /Glossary|Greek/);
  assert.match(text, /p2top ends here\.\n\nFigure 1: A caption in the margin of the page\n\np2low line 0/);
});

test("text squeezed beside a table is read in one piece", () => {
  const small = { size: 8, font: "small" };
  const rows = [0, 1, 2, 3, 4, 5].flatMap((row) => [item(`Group ${row}`, LEFT, 125 + 11 * row, small), item("12.5", 150, 125 + 11 * row, small), item("33", 230, 125 + 11 * row, small)]);
  const narrow = Array.from({ length: 9 }, (_, i) => item(`narrow line ${i} has a few more words in`, 330, 100 + 12 * i, { width: 210 }));
  const document = clean([page(1, [...narrow, item("Table 1. Results of all of the groups in this study", LEFT, 110, { ...small, width: 260 }), ...rows, ...column("left", LEFT, 215, 25), ...column("right", RIGHT, 215, 25)])]);
  assert.match(readingText(document), /narrow line 0 .*narrow line 8/s);
  assert.doesNotMatch(readingText(document), /Group|12\.5/);
});

test("brackets with sources and other words keep the other words", () => {
  assert.equal(skip("classes (POS, e.g. Lin et al., 2015) and"), "classes (POS) and");
  assert.equal(skip("trust above (from (Rousseau et al., 1998), inspired by (Mayer et al., 1995)) is"), "trust above (from Rousseau et al., inspired by Mayer et al.) is");
  assert.equal(skip("as shown (Lee, 2010; see Table 3) here"), "as shown (; see Table 3) here");
});

const problemOf = (pages: PageContent[]) => clean(pages).problem;
const SENTENCE = "the students of this school have already finished reading several chapters of the history books about different countries and they were happy with the results";
const filled = (number: number, text: string) => page(number, Array.from({ length: 12 }, (_, i) => item(text, LEFT, 100 + 12 * i)));
/** The damage found in real files: every code is 29 too low, so "Thought" is stored as "7KRXJKW". */
const shift = (text: string) => text.replace(/[ -z]/g, (char) => String.fromCharCode(char.charCodeAt(0) - 29));

test("finds nothing wrong with ordinary text", () => {
  assert.equal(problemOf([filled(1, SENTENCE), filled(2, SENTENCE)]), undefined);
  // A cover without text is normal.
  assert.equal(problemOf([page(1, []), filled(2, SENTENCE), filled(3, SENTENCE)]), undefined);
});

test("says why a document cannot be read", () => {
  const scan = problemOf([page(1, []), page(2, []), page(3, [item("12", 300, 770)])]);
  assert.deepEqual([scan?.reason, scan?.blocks], ["no-text", true]);
  assert.match(scan!.message, /scanned/);

  for (const broken of [shift(SENTENCE), SENTENCE.replace(/[a-z]/g, "\ue041")]) {
    const problem = problemOf([filled(1, broken), filled(2, broken)]);
    assert.deepEqual([problem?.reason, problem?.blocks], ["garbled", true]);
  }

  const german = "die Kinder in der Schule haben das Buch nicht gelesen und sie sind mit dem Lehrer auf den Hof gegangen";
  assert.equal(problemOf([filled(1, german), filled(2, german)])?.reason, "not-english");
});

test("names the pages if only some cannot be read", () => {
  const problem = problemOf([1, 2, 3, 4, 5, 6, 7].map((n) => (n === 3 || n === 4 || n === 7 ? page(n, []) : filled(n, SENTENCE))));
  assert.deepEqual([problem?.reason, problem?.blocks, problem?.pages], ["no-text", false, [3, 4, 7]]);
  assert.match(problem!.message, /^Pages 3–4, 7: /);
});

test("the cleaned document carries the problem", () => {
  assert.equal(clean([page(1, []), page(2, [])]).problem?.reason, "no-text");
  assert.equal(clean([filled(1, SENTENCE)]).problem, undefined);
});

test("skips references with full names, and keeps what stands above their heading", () => {
  const full = Array.from({ length: 10 }, (_, i) => [
    "Yossi Adler, Einat Kerman, Yonatan Belkin, and Ofer",
    `Lavon. 20${10 + i}. Fine-grained analysis of sentence`,
    `embeddings. In Proceedings of the Conference, pages 1${i}–2${i}.`,
  ]).flat();
  const document = clean([
    page(1, prose("first", 100, 40)),
    page(2, [item("The authors wish to thank Maria Rossi, John Lee and the families.", LEFT, 100), item("References", LEFT, 130, { font: "bold" }), ...list(145, full), item("A Appendix", LEFT, 490, { font: "bold" }), ...prose("appendix", 505, 12)]),
  ]);
  const text = readingText(document);
  assert.doesNotMatch(text, /Adler|Fine-grained|pages/);
  assert.match(text, /wish to thank Maria Rossi.*A Appendix.*appendix line 11/s);
});

test("text at the height of another page's header is still read", () => {
  // The header stands above the text on odd pages only. On even pages a column starts there.
  const pages = [1, 2, 3, 4, 5, 6, 7, 8].map((n) =>
    page(n, n % 2 ? [item("Journal of Tests", LEFT, 60), ...column(`odd${n}`, LEFT, 100, 20)] : column(`even${n}`, LEFT, 60, 20).map((line) => ({ ...line, font: "copy", text: `${line.text} ${"abcdefgh"[n]}` }))),
  );
  const text = readingText(clean(pages));
  assert.doesNotMatch(text, /Journal/);
  for (const n of [2, 4, 6, 8]) assert.match(text, new RegExp(`even${n} line 0`));
});

test("damaged words in a skipped picture do not raise a warning", () => {
  const damaged = Array.from({ length: 12 }, (_, i) => item(shift(SENTENCE), LEFT, 300 + 8 * i, { size: 6, font: "damaged" }));
  const pages = [filled(1, SENTENCE), page(2, [...column("text", LEFT, 80, 15), ...damaged, item("Figure 1: A picture with words in it", LEFT, 410, { size: 8, font: "small" }), ...column("more", LEFT, 440, 15)])];
  const document = clean(pages);
  assert.equal(document.problem, undefined);
  assert.doesNotMatch(readingText(document), /VFKRRO/);
});

test("a damaged piece between good text is labelled and skipped, not deleted", () => {
  const damaged = Array.from({ length: 8 }, (_, i) => item(shift(SENTENCE), LEFT, 300 + 12 * i, { font: "damaged" }));
  const document = clean([page(1, [...column("before", LEFT, 80, 17), ...damaged, ...column("after", LEFT, 420, 20)])]);
  assert.equal(document.problem, undefined);
  assert.match(labelled(document, "garbled").join(" "), /VFKRRO/);
  assert.match(readingText(document), /before line 16.*after line 0/s);
  assert.doesNotMatch(readingText(document), /VFKRRO/);
});
