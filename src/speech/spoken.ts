import { FIRST_WORD } from "./split.ts";
import { speakUnits } from "./units.ts";

/**
 * Turns written text into the words a person would say. Only the voice gets this text:
 * the page, the highlight and the saved places use the text as it is written.
 */
export function toSpoken(written: string): string {
  const text = repairLetters(written);
  let result = "";
  let from = 0;
  for (const match of text.matchAll(PROTECTED)) {
    result += speak(text.slice(from, match.index)) + match[0];
    from = match.index + match[0].length;
  }
  return (result + speak(text.slice(from)))
    .replace(/\s+([,;:.!?)\]])/g, "$1")
    .replace(/([,;:])(?:\s*[,;:])+/g, "$1")
    .replace(/\s{2,}/g, " ")
    .trim();
}

/** HTML tags, code such as "vector<int>", web and mail addresses. Signs in them are not words. */
const PROTECTED = /<\/?[A-Za-z][\w-]*(?:\s+[\w-]+=(?:"[^"]*"|'[^']*'|[^\s>]+))*\s*\/?>|<[A-Za-z][\w./:@,-]*>|(?:https?:\/\/|www\.|doi:\s?10\.)\S+|[\w.+-]+@[\w-]+\.[\w.]+/g;

const ACCENTS: Record<string, string> = { "´": "\u0301", "`": "\u0300", "¨": "\u0308", ˆ: "\u0302", "˜": "\u0303", ˇ: "\u030c", "¸": "\u0327" };

/** Some PDFs store "é" as "´e", and "fi" as one sign. */
function repairLetters(text: string): string {
  return text
    .replace(/[\ufb00-\ufb06]/g, (sign) => sign.normalize("NFKC"))
    .replace(/([´`¨ˆ˜ˇ¸])(\p{L})/gu, (_, accent: string, letter: string) => (letter + ACCENTS[accent]!).normalize("NFC"))
    .replace(/[\u2010\u2011]/g, "-")
    .replace(/[\u2012\u2015]/g, "–")
    .replace(/[˚º]\s?(?=[CF]\b)/g, "°")
    .replace(/[⩽≦≲]/g, "≤")
    .replace(/[⩾≧≳]/g, "≥")
    .replace(/＜/g, "<")
    .replace(/＞/g, ">")
    .replace(/⁄/g, "/")
    .replace(/μ/g, "µ")
    .replace(/[®™]/g, "");
}

const speak = (text: string) => speakSigns(speakComparisons(speakRanges(speakUnits(speakAbbreviations(text)))));

// --- Abbreviations ---

/** What follows "Fig.", "No." and so on: "3", "S1", "(4)", "B.2" or "XII". */
const LABEL = String.raw`(?=\s?[(\[]?(?:\d|[A-Z]\.?\d|[A-Z]\b(?!\.\s?\p{Lu}\p{Ll})|[IVXLC]+\b))`;

/** Words before a number: singular and plural. */
const BEFORE_NUMBER: [pattern: string, one: string, many: string][] = [
  ["fig", "figure", "figures"],
  ["eqn?", "equation", "equations"],
  ["sect?", "section", "sections"],
  ["ref", "reference", "references"],
  ["tab", "table", "tables"],
  ["ch(?:ap)?", "chapter", "chapters"],
  ["vol", "volume", "volumes"],
  ["app", "appendix", "appendices"],
  ["art", "article", "articles"],
  ["para", "paragraph", "paragraphs"],
  ["alg", "algorithm", "algorithms"],
  ["thm", "theorem", "theorems"],
];

/** Always the same words. The dot goes, because the voice would stop there. */
const FIXED: [RegExp, string][] = [
  [/(?<![\p{L}\d.])(?:e\.\s?g\.?|eg\b\.?)(?![\p{L}])/gu, "for example"],
  [/(?<![\p{L}\d.])E\.\s?g\.?(?![\p{L}])/gu, "For example"],
  [/(?<![\p{L}\d.])(?:i\.\s?e\.?|ie\b\.?)(?![\p{L}])/gu, "that is"],
  [/(?<![\p{L}\d.])I\.\s?e\.?(?![\p{L}])/gu, "That is"],
  [/(?<![\p{L}\d.])(?:vs\.?|V[Ss]\.)(?![\p{L}\d])/gu, "versus"],
  [/(?<![\p{L}\d.])(?:[Cc]f\.|cf)(?![\p{L}\d])/gu, "compare"],
  [/(?<![\p{L}\d.])(?:w\.\s?r\.\s?t\.?|wrt)(?![\p{L}\d])/gu, "with respect to"],
  [/(?<![\p{L}\d.])approx\b\.?/giu, "approximately"],
  [/(?<![\p{L}\d.])ca\.(?=\s?\d)/gu, "about"],
  [/(?<![\p{L}\d.])resp\.(?!\p{L})/gu, "respectively"],
  [/(?<![\p{L}\d.])n\.d\.(?!\p{L})/gu, "no date"],
  [/(?<![\p{L}\d.])w\/o(?!\p{L})/gu, "without"],
  [/(?<![\p{L}\d.])w\/(?=\s)/gu, "with"],
  [/(?<![\p{L}\d.])(?:Suppl|Supp)\.(?=\s?\p{L})/gu, "Supplementary"],
  [/(?<![\p{L}\d.])Dept\.(?!\p{L})/gu, "Department"],
  [/(?<![\p{L}\d.])Univ\.(?!\p{L})/gu, "University"],
  [/(?<![\p{L}\d.])Prof\.(?=\s?\p{L})/gu, "Professor"],
  [/\bet\sal\.(?=\s?[\p{L}\d(,;:’'])/gu, "et al"],
  [/\band\/or\b/g, "and or"],
  [/(?<![\p{L}\d.])[Cc]at\.?\s?no\.\s?(?=[\p{L}\d])/gu, "catalog number "],
];

/** Things that have a number. "Grant no. 5" is a number, but "she said no. 5 people left" is not. */
const NUMBERED = /(?:[(\[,;:]|\b(?:grant|award|contract|project|protocol|approval|permit|licen[cs]e|patent|registration|registry|trial|study|case|file|report|paper|article|issue|item|catalog(?:ue)?|serial|model|order|part|lot|batch|reference|room|page|table|figure|volume|law|act|resolution|opus|symphony|number)s?)\s*$/i;

function speakAbbreviations(text: string): string {
  let result = text;
  for (const [pattern, words] of FIXED) {
    result = result.replace(pattern, (all: string, offset: number, whole: string) => {
      // At the end of the text, the dot also ends the sentence.
      const isLast = all.endsWith(".") && whole.slice(offset + all.length).trim() === "";
      return words + (isLast ? "." : "");
    });
  }
  for (const [pattern, one, many] of BEFORE_NUMBER) {
    result = result.replace(new RegExp(String.raw`(?<![\p{L}\d.])(${pattern})(s?)(\.|(?=\s?\d))${LABEL}`, "giu"), (all: string, name: string, plural: string, dot: string, offset: number, whole: string) => {
      // "5 sec. 3 more" is a time, "Art 5" without a dot is a word, and so is "tab 3".
      if (!dot && !/^(?:fig|eqn?|sect?|ref)$/i.test(name)) return all;
      if (/^secs?$/i.test(name + plural) && /\d\s?$/.test(whole.slice(0, offset))) return all;
      const words = plural ? many : one;
      const next = whole[offset + all.length];
      return (/^\p{Lu}/u.test(name) ? words[0]!.toUpperCase() + words.slice(1) : words) + (next === " " ? "" : " ");
    });
  }
  return result
    .replace(/(?<![\p{L}\d.])(N|n)o(s?)\.\s?(?=\d)/gu, (all: string, first: string, plural: string, offset: number, whole: string) => {
      const before = whole.slice(0, offset);
      const isAnswer = first === "n" ? !plural && !NUMBERED.test(before) : /[?!]["”’)]*\s*$/.test(before);
      return isAnswer ? all : `${first === "N" ? "Number" : "number"}${plural} `;
    })
    .replace(/№\s?(?=\d)/g, "number ")
    .replace(/#\s?(?=\d)/g, "number ")
    // Not "pp28", which is a protein.
    .replace(/(?<![\p{L}\d.])pp(?:\.\s?|\s)(?=\d|[ivxlc]+\b)/gu, "pages ")
    .replace(/(?<![\p{L}\d.])p\.\s?(?=\d)/gu, "page ")
    // "C. elegans" and "J. Smith": the voice would stop after the dot.
    .replace(/(?<![\p{L}\d.])(\p{Lu})\.(?=\s(\p{L}{2,}))/gu, (all: string, letter: string, next: string) => (FIRST_WORD.test(next) ? all : letter))
    .replace(/(?<=(?<![\p{L}\d.])\p{Lu})\.\s(?=\p{Lu}(?:\.|\s))/gu, " ");
}

// --- Ranges, minus signs and numbers that are names ---

const MONTH = "January|February|March|April|May|June|July|August|September|October|November|December".split("|");
const DAY_OR_MONTH = `(?:${MONTH.join("|")}|Monday|Tuesday|Wednesday|Thursday|Friday|Saturday|Sunday|Jan|Feb|Mar|Apr|Jun|Jul|Aug|Sept?|Oct|Nov|Dec|Mon|Tue|Wed|Thu|Fri|Sat|Sun)`;
/** What comes before a number that is a name, as in "Study 250-901". */
const NAMED = /\b(?:study|studies|trial|protocol|numbers?|no\.?|grant|award|case|phone|tel\.?|fax|isbn|issn|project|registration|catalog|model|id|code|file)\s*$/i;
const valueOf = (number: string) => Number(number.replace(/,/g, ""));

function speakRanges(text: string): string {
  return (
    text
      .replace(/\+\/[–−-]\s?(?=\.?\d)/g, " plus or minus ")
      // "2 × 10−4": the PDF does not say that the "−4" is raised.
      .replace(/(?<=[×·]\s?10)\s?[–−-](?=\d{1,2}(?![\d.,]*\d))/g, " to the power of minus ")
      // "n – 1", but not the "n-3 fatty acids".
      .replace(/(?<![\p{L}\d.–−-])([b-zN])\s?[–−-]\s?(?=\d+(?![\p{L}\d])(?!\s(?:fatty|PUFA|poly)))/gu, "$1 minus ")
      .replace(/(?<![\p{L}\d.–−-])([b-z])\s[–−-]\s(?=[b-z](?![\p{L}\d]))/gu, "$1 minus ")
      // Gene types: "D6–/–" and "+/−".
      .replace(/([+–−-])\/([+–−-])(?![\p{L}\d])/gu, (_, a: string, b: string) => ` ${a === "+" ? "plus" : "minus"} ${b === "+" ? "plus" : "minus"}`)
      .replace(/\b((?:19|20)\d\d)-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])\b/g, (_, year: string, month: string, day: string) => `${MONTH[Number(month) - 1]} ${Number(day)}, ${year}`)
      // "IITP-2020-2016-0-00464" is a name, not a chain of ranges.
      .replace(/(?<![\p{L}\d-])(?=[\p{Lu}\d–-]*\d)\p{Lu}[\p{Lu}\d]*(?:[–-][\p{Lu}\d]+){2,}(?![\p{L}\d])/gu, (name: string) => name.replace(/[–-]/g, " "))
      .replace(/(?<![\p{L}\d.,][–−-]?)([$€£]?)(\d[\d.,]*\d|\d)((?:[–−-][$€£]?(?:\d[\d.,]*\d|\d))+)(?![\p{L}\d]*[–-]\d)/gu, (all: string, money: string, first: string, rest: string, offset: number, whole: string) => {
        const parts = [first, ...rest.split(/[–−-]/).slice(1)];
        if (parts.length > 2) return money + parts.join(" ");
        const second = parts[1]!;
        const [from, to] = [valueOf(first), valueOf(second.replace(/^[$€£]/, ""))];
        const isShortened = second.length < first.length && first.length >= 3;
        const isRange = from < to || isShortened || rest.startsWith("–");
        const isName = NAMED.test(whole.slice(0, offset)) || /^0\d/.test(first) || /^0\d/.test(second);
        if (isName && !rest.startsWith("–")) return `${first} ${second}`;
        if (rest.startsWith("−") && from >= to) return all;
        return isRange ? `${money}${first} to ${second}` : `${money}${first} ${second}`;
      })
      .replace(/(\d[\d.,]*)\s([–-])\s([$€£]?)(\d[\d.,]*)(\s?=)?/g, (_, a: string, sign: string, money: string, b: string, equals = "") => {
        const isRange = !equals && (sign === "–" || valueOf(a) < valueOf(b));
        return `${a} ${isRange ? "to" : "minus"} ${money}${b}${equals}`;
      })
      // "50%–100%", "5th–95th", "18 months–2 years"
      .replace(/(\d\s?(?:[\p{L}%°]+(?:\s[\p{L}]+)?))\s?–\s?(?=[$€£]?\d)/gu, "$1 to ")
      .replace(/(?<=\d)–(?=\d)/g, " to ")
      .replace(/(?<=\d)–(?=(?:last|inf|∞|max|end)\b)/g, " to ")
      .replace(new RegExp(String.raw`\b(${DAY_OR_MONTH})\s?[–-]\s?(?=${DAY_OR_MONTH}\b)`, "g"), "$1 to ")
      .replace(/\b([IVX]{1,4})–(?=[IVX]{1,4}\b)/g, "$1 to ")
      // "Fig. 3A–C" and "(B–D)", but not the bond "C–H".
      .replace(/((?:^|\d|[(,]\s?|\b(?:types?|subtypes?|groups?|panels?|parts?|appendices|sections|tables|figures|grades?|classes|steps?)\s))([A-Za-z])[–-]([A-Za-z])(?![\p{L}\d-])/gu, (all: string, before: string, a: string, b: string) => (a < b ? `${before}${/\d$/.test(before) ? " " : ""}${a} to ${b}` : all))
      // "EVA-1 and -4" and "Evasin -1": a part of a name.
      .replace(/\p{L}{2}[–-]\d+(?:(?:,\s?(?:and|or)?|\s(?:and|or|to))\s?[–-]\d+\b(?![.,]\d|\s?[%°]))+/gu, (list: string) => list.replace(/(?<=[\s,])[–-](?=\d)/g, ""))
      .replace(/(^|[\s(\[=<>≤≥≈~±,;:|])[–−-](?=\.?\d)/g, "$1minus ")
      .replace(/\s–\s/g, " — ")
      // "knowledge–a critical one" needs a pause. "Kaplan–Meier" does not.
      .replace(/(?<=\p{L}{2})–(?=(?:an?|the|this|these|that|those|it|its|they|we|he|she|as|for|of|in|on|by|with|from|to|and|or|but|both|which|who|whether|if|when|while|because|not|is|are|was|were|indeed|plus|even|especially|including)\s)/gu, " — ")
  );
}

// --- Comparisons ---

function speakComparisons(text: string): string {
  return text
    .replace(/(?<=\S)\s*(?:<=|=<)\s*(?=[\p{L}\d.($-])/gu, " less than or equal to ")
    .replace(/(?<=\S)\s*>=\s*(?=[\p{L}\d.($-])/gu, " greater than or equal to ")
    .replace(/≪|(?<=[\p{L}\d)]\s?)<<(?=\s?[\d.])/gu, " much less than ")
    .replace(/≫|(?<=[\p{L}\d)]\s?)>>(?=\s?[\d.])/gu, " much greater than ")
    .replace(/\s*≤\s*/g, " less than or equal to ")
    .replace(/\s*≥\s*/g, " greater than or equal to ")
    .replace(/\s*(?:->|→|⟶)\s*/g, " to ")
    .replace(/(?<![<>=\-!/])([<>])(?![<>=\-!/])/g, (sign: string, _: string, offset: number, whole: string) => {
      const before = whole.slice(0, offset);
      const after = whole.slice(offset + 1);
      const isNumber = /^\s?(?:minus\s|about\s|[$€£~±+-]\s?)?\.?\d/.test(after);
      // "> go to cabinet 2" after a finished sentence is a prompt or a quote.
      const isPrompt = /(?:^|[.!?:…]["”’)]*)\s*$/.test(before);
      const hasWords = /[\p{L}\d)\]%′’*|]\s?$/u.test(before) && /^\s?[\p{L}\d([]/u.test(after);
      if (!isNumber && (isPrompt || !hasWords)) return sign;
      return sign === "<" ? " less than " : " greater than ";
    });
}

// --- Other signs ---

const COUNT = ["", "one star", "two stars", "three stars", "four stars"];

const WORDS: Record<string, string> = {
  "∈": "in",
  "∉": "not in",
  "⊆": "is a subset of",
  "⊂": "is a subset of",
  "∪": "union",
  "∩": "intersection",
  "∅": "the empty set",
  "∀": "for all",
  "∃": "there is",
  "∧": "and",
  "∨": "or",
  "¬": "not",
  "∏": "the product of",
  "∑": "the sum of",
  "∂": "partial",
  "∇": "the gradient of",
  "⇒": "implies",
  "↔": "to and from",
  "←": "from",
  "⊤": "transpose",
  "‰": "per thousand",
  "×": "times",
  "·": ",",
  "•": ",",
  "|": ",",
  _: " ",
};

function speakSigns(text: string): string {
  return (
    text
      // The voice says "euros five".
      .replace(/€\s?(\d[\d.,]*\d|\d)((?:\s(?:thousand|million|billion|trillion))?)/g, (_, number: string, size: string) => `${number}${size} ${number === "1" && !size ? "euro" : "euros"}`)
      .replace(/(?<![\p{L}\d*])[*∗]{1,4}\s?(?=[Pp]\b)/gu, (stars: string) => `${COUNT[stars.trim().length]}: `)
      .replace(/(?<=\d\s?)[*∗](?=\s?\d)/g, " times ")
      // Marks at the start or end of a word. "f**k" keeps its stars.
      .replace(/(?<![\p{L}\d][*∗]*)[*∗†‡⇑]+|[*∗†‡⇑]+(?![*∗]*[\p{L}\d])/gu, "")
      // "p(y|x)" in a formula.
      .replace(/(?<=\([^()|]*)(?:\s\||\|\s?)(?=\S)(?<!\s\|\s)/g, " given ")
      .replace(/(?<=\d\s?)[~∼](?=\s?\d)/g, " to ")
      .replace(/[~∼]\s?(?=[$€£]?\.?\d)/g, "about ")
      .replace(/(?<=[\p{L}\d)])\s?\^\s?\{?([–−-]?)(\d+)\}?/gu, (_, minus: string, power: string) => (!minus && power === "2" ? " squared" : !minus && power === "3" ? " cubed" : ` to the power of ${minus ? "minus " : ""}${power}`))
      .replace(/(?<=[\p{L}\d)])²/gu, " squared")
      .replace(/(?<=[\p{L}\d)])³/gu, " cubed")
      .replace(/′′/g, "″")
      .replace(/(?<=[\p{L}\d)])\s?″/gu, " double prime")
      .replace(/(?<=[\p{L}\d)])\s?′/gu, " prime")
      // Mixtures, as in "1:100". Kokoro takes "1:10" for a time.
      .replace(/(?<![\p{L}\d:.])1:(\d+)(?![\d:]|\s?[ap]\.?m)/gu, "1 to $1")
      .replace(/[∈∉⊆⊂∪∩∅∀∃∧∨¬∏∑∂∇⇒↔←⊤‰×]/g, (sign) => ` ${WORDS[sign]} `)
      .replace(/^\s*[·•|]\s*|\s*[·•|]\s*$/g, "")
      .replace(/\s*[·•|]\s*/g, ", ")
      // A gap to fill in.
      .replace(/_{3,}/g, " blank")
      .replace(/_/g, " ")
      .replace(/(?<=\p{L}|\s)[~∼](?=\s?\p{L})/gu, " distributed as ")
      // The letter A, which the voice would say like the "a" in "a book". "eigh" gives the sound of the letter.
      .replace(/(?<![\p{L}\d.'’-])A(?=\s(?:to|and|or|versus)\s\p{Lu}(?![\p{L}]))/gu, "eigh")
      .replace(/(?<=[\p{Ll}\d]\s)A(?=\s\p{Ll})/gu, "eigh")
      .replace(/(?<![\p{L}\d.'’-])[aA](?=\s*(?:=|(?:less|greater) than(?: or equal to)?\s+(?:\d|\p{L}(?![\p{L}\d]))))/gu, "eigh")
  );
}
