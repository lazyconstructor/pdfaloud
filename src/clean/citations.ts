import type { Label } from "./types.ts";

export interface Span {
  start: number;
  end: number;
  label: Label;
}

const YEAR = String.raw`(?:1[6-9]|20)\d\d[a-z]?`;
const IS_YEAR = new RegExp(`^${YEAR}$`, "u");
/** "(May 2016)" is a date and "(Table 3, 2016)" points into the document. */
const NOT_NAME = /^(January|February|March|April|May|June|July|August|September|October|November|December|Spring|Summer|Autumn|Fall|Winter|Table|Figure|Fig|Section|Chapter|Version)$/;
const LINKING = /^(and|&|et|al|van|von|de|der|den|du|da|di|la|le|del|el|see|also|e\.g|i\.e|cf|for|example|a|review|reviewed|in|but|from|press|n\.d|forthcoming)$/;
const PAGE_WORD = /^(pp?|sect?|ch|chap|vol|[Nn]otes?)$/;

/** Numbers in square brackets: [12], [1, 2], [3–5]. Not [0, 1], which is a range of values. */
const SQUARE = /\s*[;,]?\s*\[[1-9]\d{0,3}(?:\s*[,;–\-−]\s*[1-9]\d{0,3})*\]/gu;
/** Any bracket, also [(like this), p. 4]. Its words decide whether it is a citation. */
const BRACKET = /\s*(?:\[\([^()[\]]*\)[^()[\]]*\]|\([^()[\]]*\)|\[[^()[\]]*\])/gu;
/** The year in "Smith (2010) shows". */
const YEAR_AFTER_NAME = new RegExp(String.raw`(?<=(\p{Lu}[\p{L}'’\-]{0,40}|et al\.))\s*[(\[]${YEAR}(?:\s*,\s*(?:${YEAR}|pp?\.\s*[\d–\-]+))*[)\]]`, "gu");

/**
 * True for "Smith, 2010; Jones et al., 2011, p. 4": only names, years, page numbers and
 * linking words, with a name before the first year. Checked word by word, because one
 * pattern for all of this can take minutes on a long list of names.
 */
function namesSources(text: string): boolean {
  let names = 0;
  let years = 0;
  let afterPage = false;
  for (const raw of text.split(/[\s,;:()[\]]+/)) {
    const word = raw.replace(/\.$/, "");
    if (word === "") continue;
    const [, prefix, number] = /^(pp?|sect?|ch)\.?((?:\d|[ivxlc]+$).*)$/.exec(word) ?? [];
    if (prefix && number) continue;
    if (IS_YEAR.test(word)) {
      if (names === 0) return false;
      years++;
    } else if (afterPage && /^[\w.–-]+$/.test(word)) {
      afterPage = false;
    } else if (PAGE_WORD.test(word)) {
      afterPage = true;
    } else if (/^\p{Lu}[\p{L}\p{M}'’.–-]*$/u.test(word)) {
      if (NOT_NAME.test(word)) return false;
      names++;
    } else if (!LINKING.test(word)) return false;
  }
  return names > 0 && (years > 0 || /\bin press\b/.test(text));
}

/** Where one source or remark in a bracket ends and the next starts: at ";" and before "e.g." or "see". */
const PART = /;|,?\s+(?=(?:e\.g\.|see|cf\.|but see|reviewed in)[\s,])/gu;

/**
 * The parts of a bracket that name sources. "(verbs, e.g. Lin et al., 2015)" keeps "verbs",
 * and "(from (Lee, 2010), adapted)" keeps "Lee", which the sentence needs.
 */
function sourcesIn(bracket: string, start: number, text: string): Span[] {
  const open = bracket.search(/[(\[]/);
  const before = text.slice(Math.max(0, start - 200), start);
  const depth = (before.match(/\(/g)?.length ?? 0) - (before.match(/\)/g)?.length ?? 0);
  const isNested = depth > 0 && bracket.startsWith(" (") && /\b(?:from|by|in|of|see|to|and)$/.test(before);
  if (isNested && namesSources(bracket)) {
    const year = bracket.search(new RegExp(String.raw`,?\s*${YEAR}`, "u"));
    return [
      { start: start + open, end: start + open + 1, label: "citation" },
      { start: start + year, end: start + bracket.length, label: "citation" },
    ];
  }

  const inside = bracket.slice(open + 1, -1);
  const cuts = [...inside.matchAll(PART)].filter((match) => match.index > 0);
  const edges = [0, ...cuts.map((match) => match.index), inside.length];
  const parts = edges.slice(1).map((end, i) => ({ from: edges[i]!, to: end, isSource: namesSources(inside.slice(edges[i]!, end)) }));
  if (parts.every((part) => part.isSource)) return [{ start, end: start + bracket.length, label: "citation" }];
  return parts.filter((part) => part.isSource).map((part) => ({ start: start + open + 1 + part.from, end: start + open + 1 + part.to, label: "citation" as const }));
}

const LINK = /\s*\((?:https?:\/\/|www\.)[^\s)]*\s?\)|\s*(?:https?:\/\/|www\.)[^\s)]*[^\s).,;]/gu;
const CREDIT = /\s*\((?:photo\s+)?credits?\b(?:[^()]|\([^()]*\))*\)/giu;

/** "(12, 15–17)" after a word. After a colon or comma, "(1)" starts an item of a list. */
const ROUND = /(?<=[\p{L}\d”"’)%])\s*\([1-9]\d{0,2}(?:\s*[,–\-−]\s*[1-9]\d{0,2})*\)/gu;

/**
 * Some journals cite with numbers in round brackets, which look just like "(3) three patients".
 * Only a document with many of them, and no citations of another kind, uses that style.
 */
export function usesRoundBrackets(text: string): boolean {
  const others = [...text.matchAll(SQUARE)].length + [...text.matchAll(BRACKET)].filter((match) => namesSources(match[0])).length;
  const found = [...text.matchAll(ROUND)].map((match) => match[0]);
  const numbers = new Set(found.flatMap((match) => match.match(/\d+/g) ?? []));
  return found.length >= 15 && numbers.size >= 12 && others < found.length / 5;
}

export function findSpans(text: string, roundBrackets = false): Span[] {
  const spans: Span[] = [];
  const add = (pattern: RegExp, label: Label, accept: (match: RegExpExecArray) => boolean = () => true) => {
    for (const match of text.matchAll(pattern)) if (accept(match)) spans.push({ start: match.index, end: match.index + match[0].length, label });
  };
  add(CREDIT, "citation");
  add(SQUARE, "citation");
  for (const match of text.matchAll(BRACKET)) spans.push(...sourcesIn(match[0], match.index, text));
  add(YEAR_AFTER_NAME, "citation", (match) => !NOT_NAME.test(match[1]!));
  if (roundBrackets) add(ROUND, "citation");
  add(LINK, "link");
  return spans;
}
