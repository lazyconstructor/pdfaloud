import assert from "node:assert/strict";
import { existsSync, readdirSync } from "node:fs";
import { test } from "node:test";
import { extractClean } from "../scripts/extract.ts";
import { toSentences } from "../src/speech/sentences.ts";
import { toSpoken } from "../src/speech/spoken.ts";
import { cutPoint, speakWhole, TooLong } from "../src/speech/whole.ts";
import { soundsInApp, soundsOf } from "./sounds.ts";

/** Each written text, and the words the voice gets. */
function says(name: string, examples: Record<string, string>) {
  test(name, () => {
    for (const [written, spoken] of Object.entries(examples)) assert.equal(toSpoken(written), spoken);
  });
}

says("comparisons are spoken", {
  "(P < 0.001)": "(P less than 0.001)",
  "p<0.05 and n>30": "p less than 0.05 and n greater than 30",
  "<18 years": "less than 18 years",
  "≥12 functions and ≤ 5": "greater than or equal to 12 functions and less than or equal to 5",
  "x ⩽ 3": "x less than or equal to 3",
  "x >= 3": "x greater than or equal to 3",
  "when n > n′ then": "when n greater than n prime then",
  "***P < 0.001": "three stars: P less than 0.001",
});

says("< and > in code, HTML and prompts are not comparisons", {
  "a <b>bold</b> word": "a <b>bold</b> word",
  '<a href="x.html">link</a>': '<a href="x.html">link</a>',
  "a List<String> and a vector<int>": "a List<String> and a vector<int>",
  "OK. > go to cabinet 2": "OK. > go to cabinet 2",
  "write to <me@example.org>": "write to <me@example.org>",
});

says("ranges are spoken", {
  "in 1998–2021.": "in 1998 to 2021.",
  "pp. 1761–73": "pages 1761 to 73",
  "10-20 mg": "10 to 20 milligrams",
  "10−20 mg": "10 to 20 milligrams",
  "50%–100% of the 5th–95th": "50% to 100% of the 5th to 95th",
  "18 months–2.4 years": "18 months to 2.4 years",
  "$5–$10": "$5 to $10",
  "January–March": "January to March",
  "AUC0–last": "AUC0 to last",
});

says("other lines between numbers and names are not ranges", {
  "COVID-19 and IL-6": "COVID-19 and IL-6",
  "Study 250-901 and Study 250-201": "Study 250 901 and Study 250 201",
  "IITP-2020-2016-0-00464": "IITP 2020 2016 0 00464",
  "submitted 2024-04-11": "submitted April 11, 2024",
  "Evasin-1, -3, and -4 bind": "Evasin-1, 3, and 4 bind",
  "r = –0.77": "r = minus 0.77",
  "from –5 to -3": "from minus 5 to minus 3",
  "Between -5 and 3": "Between minus 5 and 3",
  "x1, -3 and 4": "x1, minus 3 and 4",
  "2 × 10−4 m": "2 times 10 to the power of minus 4 meters",
  "n – 1 and k−1": "n minus 1 and k minus 1",
  "10 – 3 = 7": "10 minus 3 = 7",
  "5 +/-3": "5 plus or minus 3",
  "n-3 fatty acids": "n-3 fatty acids",
  "a C–H bond": "a C–H bond",
  "knowledge–a critical one": "knowledge — a critical one",
});

says("abbreviations are said in full", {
  "cats vs. dogs, cats vs dogs": "cats versus dogs, cats versus dogs",
  "(e.g., cats; i.e., pets)": "(for example, cats; that is, pets)",
  "E.g. by adding": "For example by adding",
  "cf. Smith et al. for this": "compare Smith et al for this",
  "approx. 5 people": "approximately 5 people",
  "the loss w.r.t. x": "the loss with respect to x",
  "Fig. 1, Figs. 1 and 2": "Figure 1, Figures 1 and 2",
  "Eq. (4), Eqs. 4 and 5": "Equation (4), Equations 4 and 5",
  "Sec. 3.3, Secs. 3 and 4": "Section 3.3, Sections 3 and 4",
  "ref. 35, Refs. 3, 4": "reference 35, References 3, 4",
  "Tab. 2, Tabs. 2 and 3": "Table 2, Tables 2 and 3",
  "Ch. 5, Chs. 5 and 6": "Chapter 5, Chapters 5 and 6",
  "Vol. XII, vols. 3 and 4": "Volume XII, volumes 3 and 4",
  "p. 25, pp. 25 and 26": "page 25, pages 25 and 26",
  "Vol. 45, No. 2": "Volume 45, Number 2",
  "Grant No. 2107048, Nos. 3 and 4": "Grant Number 2107048, Numbers 3 and 4",
});

says("the same letters can be something else", {
  "The answer is no.": "The answer is no.",
  "She said no. 5 people left.": "She said no. 5 people left.",
  "Did it work? No. 5 failed.": "Did it work? No. 5 failed.",
  "the protein pp28": "the protein pp28",
  "a fig. It fell": "a fig. It fell",
  "press the tab 3 times": "press the tab 3 times",
  "rich in vitamin C. The body": "rich in vitamin C. The body",
  "wait 5 sec. 3 more": "wait 5 seconds. 3 more",
});

says("units after numbers are said in full", {
  "1 mg and 300 mg": "1 milligram and 300 milligrams",
  "2 mg/mL/h": "2 milligrams per milliliter per hour",
  "1.8 L/m2": "1.8 liters per square meter",
  "at 37 °C": "at 37 degrees Celsius",
  "10 mM and 10 mm": "10 millimolar and 10 millimeters",
  "5 min. later": "5 minutes later",
  "7,000 ft (550 to 2,100 m)": "7,000 feet (550 to 2,100 meters)",
  "Fig. 2 h": "Figure 2 h",
  "a 2D plot, 5G and 410M": "a 2D plot, 5G and 410M",
});

says("other signs", {
  "~21% of 10^6": "about 21% of 10 to the power of 6",
  "the 5′ end": "the 5 prime end",
  "diluted 1:100 at 10:30": "diluted 1 to 100 at 10:30",
  "J ⊆ E and y ∈ Y": "J is a subset of E and y in Y",
  "p(y|x)": "p(y given x)",
  "€5 million": "5 million euros",
  "Sch¨utze": "Schütze",
  "Anna · Ben | Cem": "Anna, Ben, Cem",
  "groups A and B": "groups eigh and B",
  "if a < b": "if eigh less than b",
  "mask a given word, a less than ideal way": "mask a given word, a less than ideal way",
  "That is all. Nothing changes here.": "That is all. Nothing changes here.",
});

test("the voice makes the right sounds", async () => {
  // Written, and the same as a person would say it.
  const pairs: [string, string][] = [
    ["p < 0.05", "p is less than 0.05"],
    ["n ≥ 3", "n greater than or equal to 3"],
    ["1998–2021", "1998 to 2021"],
    ["cats vs. dogs", "cats versus dogs"],
    ["see Figs. 1 and 2", "see figures 1 and 2"],
    ["Vol. 45, No. 2", "volume 45, number 2"],
    ["i.e. cats", "that is cats"],
    ["approx. 5 mg/mL", "approximately 5 milligrams per milliliter"],
    ["20–30 °C", "20 to 30 degrees Celsius"],
    ["r = –0.77", "r equals minus 0.77"],
  ];
  for (const [written, person] of pairs) {
    const sounds = (await soundsInApp(written)).join(" ");
    assert.equal(sounds.replace("lˈɛs", "ɪz lˈɛs"), await soundsOf(person), written);
    assert.notEqual(await soundsOf(written), sounds, `${written} was already right`);
  }
  // The name of the letter, not the "a" of "a book".
  assert.match((await soundsInApp("(A–D)")).join(), /ˈeɪ tə dˈiː/);
});

test("a sentence that grows too long is spoken in parts, and nothing is lost", async () => {
  const written = Array.from({ length: 32 }, (_, i) => `${i + 20} µg/mL`).join(", ");
  const parts = await soundsInApp(written);
  assert.ok(parts.length > 1);
  for (const part of parts) assert.ok(part.length <= 500);
  const letters = (sounds: string) => sounds.replace(/[\s,]/g, "");
  assert.equal(letters(parts.join("")), letters(await soundsOf(toSpoken(written))));
});

test("the parts become one clip with a short breath", async () => {
  const rate = 1000;
  const heard: string[] = [];
  const { audio } = await speakWhole("one two three, four five six", async (text) => {
    if (text.length > 15) throw new TooLong();
    heard.push(text);
    return { audio: new Float32Array(500).fill(0.5), rate };
  });
  assert.deepEqual(heard, ["one two three,", "four five six"]);
  assert.equal(audio.length, 1120);
  assert.ok(audio.at(-1)! > 0);
});

test("other errors of the voice are not hidden", async () => {
  await assert.rejects(speakWhole("one two", async () => Promise.reject(new Error("broken"))), /broken/);
  assert.equal(cutPoint("abcdefgh"), 4);
});

test("no comparison or range stays unspoken in the test PDFs, and it is fast", async () => {
  for (const set of ["fixtures", "holdout"]) {
    for (const name of readdirSync(new URL(set, import.meta.url))) {
      const file = new URL(`${set}/${name}/source.pdf`, import.meta.url).pathname;
      if (!existsSync(file)) continue;
      const sentences = toSentences(await extractClean(file));
      const start = performance.now();
      for (const { text } of sentences) {
        const spoken = toSpoken(text);
        assert.doesNotMatch(spoken, /[≤≥]|[<>]\s?[\d.]|\d\s?[–−]\s?\d/, text);
        assert.match(spoken, /[\p{L}\d]/u, text);
      }
      assert.ok(performance.now() - start < 1500, `${name} is slow`);
    }
  }
});

test("strange text does not make it hang", () => {
  for (const piece of ["1–", "<a ", "((((", "a.", "1,000,", "- 1", "|x", "mg/", "_*", "e. "]) {
    const start = performance.now();
    toSpoken(piece.repeat(400));
    assert.ok(performance.now() - start < 500, piece);
  }
});
