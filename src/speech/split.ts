export interface Part {
  start: number;
  end: number;
}

/** Never the end of a sentence, whatever comes next. */
const NEVER_ENDS = /(?:^|[\s(\[“"‘'–—])(?:e\.g|i\.e|cf|vs|viz|figs?|eqs?|eqns?|secs?|sects?|tabs?|refs?|nos?|vols?|pp?|chs?|chaps?|apps?|suppl|dr|mr|mrs|ms|prof|st|jr|sr|approx|ca|resp|dept|univ|gen|gov|sen|rep|lt|col|sgt|hon|rev|eds?)\.$/i;
/** Ends a sentence only if a typical first word follows. */
const SELDOM_ENDS = /(?:\bet\sal|\b(?:etc|inc|ltd|corp|co|a\.m|p\.m|ph\.d|b\.c|a\.d|u\.s|u\.k|u\.s\.a|e\.u|d\.c|i\.v|i\.c\.v|s\.d|n\.s)|(?:^|[\s(.])\p{Lu})\.$/iu;
export const FIRST_WORD =
  /^[“"‘'(\[]*(?:The|This|These|That|Those|There|They|Their|Then|Thus|Therefore|To|Today|Through|Throughout|A|An|And|As|At|After|Although|Also|Another|All|Among|Additionally|Accordingly|Because|Before|Between|Both|But|By|Compared|Consequently|Consistent|Despite|Different|During|Each|Even|Every|Finally|First|For|From|Further|Furthermore|Given|He|Hence|Her|Here|His|How|However|I|If|In|Indeed|Instead|It|Its|Later|Like|Many|More|Moreover|Most|Nevertheless|Next|No|Nor|Not|Now|Of|On|Once|One|Only|Or|Other|Others|Our|Over|Overall|Recently|Results|Second|She|Similar|Similarly|Since|So|Some|Specifically|Still|Such|Taken|Third|Under|Unlike|Until|Using|We|What|When|Where|Whereas|Whether|Which|While|Who|Why|With|Within|Without|Yet|You)\b/;

const END = /[.?!…]+[”"’')\]]*(?=\s)/gu;

/**
 * Finds the sentences of a paragraph. Not at the dots of "et al.", "e.g." or "Fig. 1".
 * Very long sentences are cut at a comma or semicolon, because the voice drops what it cannot hold.
 */
export function splitSentences(text: string): Part[] {
  const parts: Part[] = [];
  let start = 0;
  for (const match of text.matchAll(END)) {
    const end = match.index + match[0].length;
    if (!endsSentence(text.slice(start, end), text.slice(end).trimStart())) continue;
    parts.push({ start, end });
    start = end + /^\s*/.exec(text.slice(end))![0].length;
  }
  if (start < text.length) parts.push({ start, end: text.length });
  return parts.flatMap((part) => cutLong(text, part));
}

function endsSentence(before: string, after: string): boolean {
  if (after === "") return true;
  // The next sentence starts with a capital, a number or an opening sign.
  if (!/^[“"‘'(\[]*[\p{Lu}\d]/u.test(after)) return false;
  if (!before.endsWith(".")) return true;
  // "1. Introduction", "A.1. Data" and "(2. Lee)" are labels, not sentences.
  if (/^[“"(\[]*(?:\d{1,3}|\p{Lu}|[ivx]{1,4})?(?:\.\d{1,2})*\.$/iu.test(before)) return false;
  // "Fig. 1. Growth by year" is one caption.
  if (/^(?:fig(?:ure|\.)?|table|box|scheme)\s*[A-Z]?\d+(?:\.\d+)*\.$/i.test(before)) return false;
  if (NEVER_ENDS.test(before)) return false;
  if (SELDOM_ENDS.test(before)) return FIRST_WORD.test(after);
  return true;
}

/** What the voice can hold in one go. It counts sounds, so numbers and symbols weigh more than letters. */
const LIMIT = 330;

export function weightOf(text: string): number {
  let weight = 0;
  for (const char of text) weight += /\d/.test(char) ? 6 : /[\p{L}\s.,;:'’"“”()\-]/u.test(char) ? (/\p{Lu}/u.test(char) ? 1.6 : 1) : 5;
  return weight;
}

function cutLong(text: string, part: Part): Part[] {
  const sentence = text.slice(part.start, part.end);
  const weight = weightOf(sentence);
  if (weight <= LIMIT) return [part];

  // The best cut is at a strong sign and close to the middle.
  let best: { at: number; cost: number } | undefined;
  for (const match of sentence.matchAll(/([;:]|,|\s[–—]|\)|(?=\s(?:and|or|but|which|that|because|while|where|with|for|of|in|to)\s))?\s+/g)) {
    const at = match.index + (match[1]?.length ?? 0);
    if (at === 0 || at >= sentence.length - 1) continue;
    const sign = match[1] ?? "";
    const penalty = /[;:–—]/.test(sign) ? 0 : sign === "," ? 0.1 : sign === ")" ? 0.2 : 0.35;
    const cost = Math.abs(weightOf(sentence.slice(0, at)) / weight - 0.5) + penalty;
    if (!best || cost < best.cost) best = { at, cost };
  }
  // One endless word, such as a gene sequence.
  const at = best?.at ?? Math.floor(sentence.length / 2);
  const next = at + /^\s*/.exec(sentence.slice(at))![0].length;
  return [...cutLong(text, { start: part.start, end: part.start + at }), ...cutLong(text, { start: part.start + next, end: part.end })];
}
