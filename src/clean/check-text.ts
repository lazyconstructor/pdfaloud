import type { PageContent } from "./types.ts";

export type TextProblemReason =
  /** The pages are pictures, as in a scan. */
  | "no-text"
  /** There is text, but its letters are wrong or unknown. */
  | "garbled"
  /** Real text in another language or script. */
  | "not-english";

export interface TextProblem {
  reason: TextProblemReason;
  /** True if so much is affected that the document should not be read at all. */
  blocks: boolean;
  /** Pages with the problem. */
  pages: number[];
  /** Ready to show to the student. */
  message: string;
}

/** The most common words of English and of languages that look like it to a letter count. */
const COMMON = {
  english: "the of and to in a is that for it as was with be by on not he his but at are this have from or had an they which one you were all her she there would their we him been has when who will no more if out so what up its about than into them can only other time new some these two may first then do any like my now over such our",
  other:
    "der die das und ist nicht ein eine zu den mit von für auf dem des sich auch es im le la les des et est une un du que qui dans pour pas sur au par avec sont el los las y en por con una es se del para como más il di che non per della sono da al o os uma não com em do dos het een van niet zijn voor och att som är det av og på til",
};
const ENGLISH = new Set(COMMON.english.split(" "));
const OTHER = new Set(COMMON.other.split(" ").filter((word) => !ENGLISH.has(word)));

/** Letters without meaning: private use, "unknown character" and control codes. */
const BROKEN = /[\p{Co}\p{Cn}\ufffd\u0000-\u0008\u000e-\u001f]/gu;

type PageState = "good" | "empty" | "garbled" | "foreign" | "unsure";

/** Looks for text that cannot be read aloud. Returns nothing if the document is fine. */
export function checkText(pages: PageContent[]): TextProblem | undefined {
  if (pages.length === 0) return;
  const states = pages.map(stateOf);
  const numbers = (state: PageState) => pages.filter((_, i) => states[i] === state).map((page) => page.number);

  // Short pages cannot be judged alone, so look at the whole document as well.
  const whole = stateOf({ ...pages[0]!, items: pages.flatMap((page) => page.items) });
  const found = [
    { reason: "no-text", pages: numbers("empty") },
    { reason: "garbled", pages: numbers("garbled") },
    { reason: "not-english", pages: numbers("foreign") },
  ] as const;
  const worst = found.reduce((a, b) => (b.pages.length > a.pages.length ? b : a));

  if (whole === "empty") return problem("no-text", pages.map((page) => page.number), true, pages.length);
  if (whole === "garbled" || whole === "foreign") {
    const reason = whole === "garbled" ? "garbled" : "not-english";
    const own = found.find((entry) => entry.reason === reason)!.pages;
    return problem(reason, own.length ? own : pages.map((page) => page.number), true, pages.length);
  }
  // One empty page is a cover, a full-page picture or a blank page.
  if (worst.pages.length === 0 || (worst.reason === "no-text" && worst.pages.length < Math.max(2, 0.1 * pages.length))) return;
  // A single page in another language can be a translated summary.
  if (worst.reason === "not-english" && worst.pages.length < 0.3 * pages.length) return;
  return problem(worst.reason, worst.pages, worst.pages.length > 0.5 * pages.length, pages.length);
}

function stateOf(page: PageContent): PageState {
  const text = page.items.map((item) => item.text).join(" ");
  const visible = text.replace(/\s/g, "").length;
  if (visible < 25) return "empty";
  const broken = text.match(BROKEN)?.length ?? 0;
  if (broken > 0.15 * visible) return "garbled";
  const letters = text.match(/\p{L}/gu)?.length ?? 0;
  const latin = text.match(/\p{Script=Latin}/gu)?.length ?? 0;
  if (letters > 200 && latin < 0.5 * letters) return "foreign";

  const words = text.toLowerCase().match(/[\p{L}\p{M}]+/gu) ?? [];
  if (words.length < 120) return "unsure";
  const share = (set: Set<string>) => words.filter((word) => set.has(word)).length / words.length;
  const english = share(ENGLISH);
  if (english >= 0.1) return "good";
  if (share(OTHER) > Math.max(0.08, english)) return "foreign";
  // Tables, formulas and reference lists have few common words, but their words can be pronounced.
  if (english < 0.02 && !isPronounceable(words)) return "garbled";
  return "unsure";
}

/** Wrong letter tables give strings such as "Wklv lv d whvw", with few vowels and odd endings. */
function isPronounceable(words: string[]): boolean {
  const long = words.filter((word) => word.length >= 4);
  if (long.length < 30) return true;
  const odd = long.filter((word) => {
    const vowels = word.normalize("NFD").match(/[aeiouy]/g)?.length ?? 0;
    return vowels < 0.2 * word.length || vowels > 0.75 * word.length || /[^aeiouy]{5}/.test(word);
  });
  return odd.length < 0.5 * long.length;
}

function problem(reason: TextProblemReason, pages: number[], blocks: boolean, total: number): TextProblem {
  const where = blocks || pages.length === total ? "" : `${pages.length === 1 ? "Page" : "Pages"} ${ranges(pages)}: `;
  const messages: Record<TextProblemReason, [whole: string, part: string]> = {
    "no-text": [
      "This PDF has no text that can be read aloud. Its pages are probably scanned pictures. Try a version of the document where you can select the text.",
      "there is no text here to read aloud. These pages are probably scanned pictures and will be skipped.",
    ],
    garbled: [
      "The text in this PDF is damaged: it looks right on the page, but its letters are stored wrongly. Reading it aloud would make no sense. Try another copy of the document.",
      "the text here is stored wrongly and will not make sense when read aloud.",
    ],
    "not-english": [
      "This PDF does not seem to be in English. pdfaloud can only read English for now.",
      "these pages do not seem to be in English and will be read badly.",
    ],
  };
  return { reason, blocks, pages, message: where + messages[reason][where ? 1 : 0] };
}

/** [1, 2, 3, 7] becomes "1–3, 7". */
function ranges(pages: number[]): string {
  const parts: [number, number][] = [];
  for (const page of pages) {
    const last = parts.at(-1);
    if (last && page === last[1] + 1) last[1] = page;
    else parts.push([page, page]);
  }
  return parts.map(([from, to]) => (from === to ? `${from}` : `${from}–${to}`)).join(", ");
}
