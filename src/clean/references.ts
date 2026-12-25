import type { Line } from "./lines.ts";
import { isBodySize, isReferencesHeading, type Style } from "./style.ts";

/** "Smith J", "Smith, J. K.", "J. K. Smith" */
const NAME_FIRST = /\p{Lu}[\p{L}'’\-]+,?\s(?:\p{Lu}\.?[\s\-‐]?){1,3}(?=[,.;:&(]|\s(?:and|et|in)\b|$)/gu;
const NAME_LAST = /(?:\b\p{Lu}\.[\s\-‐]?){1,3}\s?(?:(?:van|von|de|der|di|la)\s)*\p{Lu}[\p{L}'’\-]+/gu;
/** "Jane Smith, John K. Lee, and": some fields write names in full. */
const FULL_NAME = /\p{Lu}\p{Ll}[\p{L}\-]*(?:\s\p{Lu}\.)*\s(?:(?:van|von|de|der|di|la)\s)*\p{Lu}[\p{L}'’\-]+(?=,|\sand\s\p{Lu}|\.\s(?:19|20)\d\d|$)/gu;

/** "12(3):45–67", "12, 45–67", "2019;12:e45" */
const VOLUME = /\b\d{1,4}\s*(?:\([^()]{1,12}\))?\s*[:,;]\s*(?:pp?\.\s*)?[A-Za-z]{0,2}\d+\s*[–\-‐−]\s*[A-Za-z]?\d+|\b(?:19|20)\d\d\s*;\s*\d+|\b\d{1,4}\s*(?:\(\d{1,3}\))?:\s?[A-Za-z]?\d{2,}/u;
const IDENTIFIER = /\bdoi\b|doi\.org|\bPMID\b|\bPMCID\b|\barXiv\b|\bISBN\b|\[(?:CrossRef|PubMed|Google Scholar)\]|\bCoRR\b/i;
const PUBLISHER = /\bIn:?\s(?:Proc|Advances|International Conf|\p{Lu}{3,})|\bProceedings of\b|\bpages\s\d+|\bpp\.\s?\d+|\b\p{Lu}\p{L}+\sPress\b|\bUniversity Press\b|\b(?:eds?|Eds?)\.[),]|\bAccessed\b|\bAvailable (?:from|at|online)\b|\bJ\.\s\p{Lu}\p{L}+\.|\bet al\.\s\p{Lu}/u;
const YEAR = /(?:\(|\b)(?:19|20)\d\d[a-z]?(?:\)|[.;:,]|$)/u;
const NUMBERED = /^\[?\d{1,3}(?:\]|\.|\s)\s*\p{Lu}/u;
/** Words of sentences. Titles have few of them. */
const SENTENCE = /\b(?:we|our|us|was|were|is|are|been|this|these|that|which|have|has|had|can|may|should|would|could|not|they|their|it|its|also|however|thus)\b/gi;

/** "CC, JB and RJ contributed": end matter is full of initials too. */
const END_MATTER = /\b(?:contribut|acknowledg|fund(?:ed|ing)\b|conceived|perform(?:ed|ing)|draft|support(?:ed)? by|grants?\b|disclaimer|publisher[’']s note|wrote\b|written by|author\(s\)|authors\b|competing|conflicts? of interest|declare|thank|approved|consent|manuscript|affiliation)/i;

/** "Jane Smith, MD": thanks and affiliations give degrees, reference lists do not. */
const DEGREES = /,\s(?:MD|PhD|MSc|MPH|RN|MSN|PharmD|DO|BSc|MBA|FRCP|PA-C)\b/;

function countNames(text: string): number {
  const full = text.match(FULL_NAME)?.length ?? 0;
  // One pair of capitals can be anything, such as "New York,". Two or a year make it a list of names.
  const isList = full >= 2 || (full === 1 && /\.\s(?:19|20)\d\d[a-z]?\./.test(text));
  return Math.max(text.match(NAME_FIRST)?.length ?? 0, text.match(NAME_LAST)?.length ?? 0, isList ? full : 0);
}

/** Above zero: looks like part of a reference list. Below zero: looks like ordinary text. */
export function referenceScore(line: Line, style: Style): number {
  // Sources in brackets belong to the sentence around them.
  const text = line.text.replace(/\([^()]*\b(?:19|20)\d\d[a-z]?(?:[,;][^()]*)?\)(?=\s\p{Ll}|[,.]\s\p{Lu}\p{Ll}+\s\p{Ll})/gu, " ");
  const names = countNames(text);
  let score = -0.7;
  score += Math.min(names, 3) * 1.1;
  if (VOLUME.test(text)) score += 2.2;
  if (IDENTIFIER.test(text)) score += 2.2;
  if (PUBLISHER.test(text)) score += 1.6;
  if (YEAR.test(text)) score += 0.8;
  if (NUMBERED.test(line.text)) score += 0.5;
  score -= Math.min(text.match(SENTENCE)?.length ?? 0, 3) * 0.8;
  if ((END_MATTER.test(text) || DEGREES.test(text)) && !VOLUME.test(text)) score -= 3;
  if (!isBodySize(line, style) && line.size < style.size) score += 0.3;
  return Math.max(-3, Math.min(4, score));
}

/** What it costs to go from text to references or back. Keeps single odd lines from switching. */
const SWITCH = 5;

/**
 * Finds reference lists by how their lines look, in the order they are read. A heading helps
 * but is not needed, and the list ends where ordinary text or an appendix starts.
 */
export function labelReferences(lines: Line[], style: Style, isHeading: (line: Line) => boolean): void {
  if (lines.length === 0) return;
  const headings = lines.map((line) => isReferencesHeading(line.text));
  const scores = lines.map((line, i) => {
    if (headings[i]) return 0;
    // "Appendix A" and "Funding" are never part of the list.
    if (isHeading(line) && referenceScore(line, style) < 1) return -6;
    return referenceScore(line, style);
  });

  // The best split into text and references: the highest total score, minus the switches.
  let text = 0;
  let list = -SWITCH;
  const fromText: boolean[] = [];
  const fromList: boolean[] = [];
  for (const [i, score] of scores.entries()) {
    const toList = headings[i] || headings[i - 1] ? 0 : SWITCH;
    const stay = list + score;
    const start = text - toList + score;
    const end = list - SWITCH * 0.6;
    fromText.push(start > stay);
    fromList.push(end > text);
    const nextText = Math.max(text, end);
    list = Math.max(stay, start);
    text = nextText;
  }
  const inList: boolean[] = new Array(lines.length).fill(false);
  let state = list > text;
  for (let i = lines.length - 1; i >= 0; i--) {
    inList[i] = state;
    state = state ? !fromText[i] : fromList[i]!;
  }

  for (let start = 0; start < lines.length; start++) {
    if (!inList[start]) continue;
    let end = start;
    while (end + 1 < lines.length && inList[end + 1]) end++;
    label(lines, scores, start, end, headings);
    start = end;
  }
}

function label(lines: Line[], scores: number[], start: number, end: number, headings: boolean[]): void {
  // Nothing above the heading belongs to the list, unless it is a list of its own.
  const heading = headings.indexOf(true, start);
  if (heading > start && heading <= end && !isProven(lines, scores, start, heading - 1)) start = heading;

  let first = start;
  let last = end;
  if (headings[first]) first++;
  // "Received: 3 May 2020" or an address just before the list.
  while (first < last && scores[first]! < 0.3) first++;
  // Ends of entries can look like text, and text next to the list like an entry. Go by the look of the lines.
  while (last > first && scores[last]! < 0 && !sameEntry(lines[last - 1]!, lines[last]!)) last--;
  while (last + 1 < lines.length && scores[last + 1]! > -3 && sameEntry(lines[last]!, lines[last + 1]!) && !endsEntry(lines[last]!)) last++;
  const strong = scores.slice(first, last + 1).filter((score) => score >= 1.1).length;
  const known = headings[start] || headings[start - 1];
  if (strong < 2 || strong < 0.3 * (last - first + 1)) return;
  if (!known && !isProven(lines, scores, first, last)) return;
  // A thank-you note can stand between two columns of entries. It has the size of ordinary text.
  const sizes = lines.slice(first, last + 1).map((line) => line.size).sort((a, b) => a - b);
  const usual = sizes[sizes.length >> 1]!;
  for (let i = first; i <= last; i++) {
    if (scores[i]! >= 0 || lines[i]!.size < usual + 0.8) lines[i]!.label = "citation";
  }
  if (headings[start]) lines[start]!.label = "citation";
  else if (headings[start - 1]) lines[start - 1]!.label = "citation";
}

/**
 * Without a heading, a list needs more proof. Lists of products or data sets look similar,
 * but have no authors and few years.
 */
function isProven(lines: Line[], scores: number[], first: number, last: number): boolean {
  const part = lines.slice(first, last + 1);
  if (scores.slice(first, last + 1).filter((score) => score >= 1.1).length < 8) return false;
  // Narrow columns need more lines for the same text, so compare with a line of 50 letters.
  const size = part.reduce((sum, line) => sum + line.text.length, 0) / 50;
  const share = (test: (line: Line) => boolean) => part.filter(test).length / size;
  return share((line) => YEAR.test(line.text)) >= 0.05 && share((line) => countNames(line.text) > 0) >= 0.12;
}

const endsEntry = (line: Line) => /[.\d)\]]$/.test(line.text);

/** The next line of the same entry: same size, right below, not further left than a new entry. */
function sameEntry(a: Line, b: Line): boolean {
  return a.page === b.page && Math.abs(a.size - b.size) < 0.3 && b.y > a.y && b.y - a.y < 1.6 * a.size;
}
