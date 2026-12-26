/** Units by their written form: one, and more than one. Upper and lower case differ: "mM" is not "mm". */
const NAMES: Record<string, [one: string, many: string]> = {};

const add = (form: string, one: string, many = `${one}s`) => {
  NAMES[form] = [one, many];
};

const PREFIXES = { "": "", k: "kilo", c: "centi", m: "milli", µ: "micro", n: "nano", p: "pico" } as const;
const metric = (prefixes: string, form: string, name: string, many?: string) => {
  for (const prefix of prefixes.split(" ").map((entry) => (entry === "-" ? "" : entry)) as (keyof typeof PREFIXES)[]) {
    add(prefix + form, PREFIXES[prefix] + name, many && PREFIXES[prefix] + many);
  }
};
metric("- k m µ n p", "g", "gram");
metric("- k c m µ n", "m", "meter");
metric("- m µ n", "L", "liter");
metric("- m µ n", "l", "liter");
metric("m µ n p", "M", "molar", "molar");
metric("- m µ n", "mol", "mole");
metric("- m µ n", "s", "second");
metric("- k m", "V", "volt");
metric("k", "Da", "dalton");
metric("k m", "W", "watt");
metric("- k", "Hz", "hertz", "hertz");
metric("- k", "Pa", "pascal");
metric("- k", "cal", "calorie");
for (const [form, name] of [["MHz", "megahertz"], ["GHz", "gigahertz"]] as const) add(form, name, name);
for (const [form, name] of [["MPa", "megapascal"], ["KB", "kilobyte"], ["MB", "megabyte"], ["GB", "gigabyte"], ["TB", "terabyte"], ["eV", "electronvolt"], ["keV", "kiloelectronvolt"], ["dB", "decibel"]] as const) add(form, name);
add("h", "hour");
for (const form of ["hr", "hrs"]) add(form, "hour");
for (const form of ["min", "mins"]) add(form, "minute");
for (const form of ["sec", "secs"]) add(form, "second");
for (const form of ["wk", "wks"]) add(form, "week");
for (const form of ["yr", "yrs"]) add(form, "year");
add("ft", "foot", "feet");
for (const form of ["lb", "lbs"]) add(form, "pound");
add("oz", "ounce");
add("mph", "mile per hour", "miles per hour");
add("bp", "base pair");
add("rpm", "revolution per minute", "revolutions per minute");
add("ppm", "part per million", "parts per million");
add("mmHg", "millimeter of mercury", "millimeters of mercury");
add("IU", "international unit");
add("°C", "degree Celsius", "degrees Celsius");
add("°F", "degree Fahrenheit", "degrees Fahrenheit");

/** Only after a slash, as in "5 mg/day", or before one, as in "10 U/mL". */
const IN_FRACTION: Record<string, [string, string]> = {
  U: ["unit", "units"],
  d: ["day", "days"],
  day: ["day", "days"],
  week: ["week", "weeks"],
  month: ["month", "months"],
  year: ["year", "years"],
  hour: ["hour", "hours"],
  cell: ["cell", "cells"],
  cells: ["cell", "cells"],
  dose: ["dose", "doses"],
  person: ["person", "people"],
};

/** One letter can be many things, so these need a space after the number. "24h" is common enough. */
const isShort = (form: string) => form.length === 1 && form !== "h";
const POWERS = { "2": "square ", "3": "cubic ", "²": "square ", "³": "cubic " } as const;

const longest = (forms: string[]) => forms.sort((a, b) => b.length - a.length).join("|");
const ANY = longest([...Object.keys(NAMES), ...Object.keys(IN_FRACTION)]);

const nameOf = (form: string, isOne: boolean): string => (NAMES[form] ?? IN_FRACTION[form])![isOne ? 0 : 1];
const withPower = (form: string, power: string | undefined, isOne: boolean) => `${power ? POWERS[power as keyof typeof POWERS] : ""}${nameOf(form, isOne)}`;

/** "ng/mL/h", also without a number before it. */
const FRACTION = new RegExp(String.raw`(?<![\p{L}\d/\-])(${ANY})([23²³])?((?:/(?:${ANY})[23²³]?)+)(?![\p{L}\d/\-])(?:\.(?=\s+\p{Ll}))?`, "gu");
const AFTER_NUMBER = new RegExp(
  String.raw`(?<![\p{L}\d.,/\-])((?:\d+(?:,\d{3})*(?:\.\d+)?|\.\d+)|(?:\d[\d.,]*\s?(?:[–−-]|to)\s?\d[\d.,]*))(\s?)(${ANY})([23²³])?((?:/(?:${ANY})[23²³]?)*)(?![\p{L}\d/′’'])(?:\.(?=\s+\p{Ll}))?`,
  "gu",
);
/** "Fig. 2 h" and "Table 3 m" name a part, not hours or meters. */
const LABEL_BEFORE = /(?:fig(?:ure)?s?|table|panel|step|part|item|section|equation|grade|stage|type)\.?\s?$/i;

const perEach = (rest: string) =>
  rest
    .split("/")
    .slice(1)
    .map((part) => {
      const [, form = "", power] = new RegExp(`^(${ANY})([23²³])?$`, "u").exec(part) ?? [];
      return ` per ${withPower(form, power, true)}`;
    })
    .join("");

export function speakUnits(text: string): string {
  return text
    .replace(AFTER_NUMBER, (all: string, number: string, space: string, form: string, power: string | undefined, rest: string, offset: number) => {
      if (!(form in NAMES) && !rest) return all;
      const isLabel = form.length === 1 && LABEL_BEFORE.test(text.slice(Math.max(0, offset - 12), offset));
      if (!rest && !power && (isLabel || form === "l" || (isShort(form) && space === ""))) return all;
      return `${number} ${withPower(form, power, number === "1")}${perEach(rest)}`;
    })
    .replace(FRACTION, (all: string, form: string, power: string | undefined, rest: string) => {
      // "R/L" and "s/m" can be anything. At least one part must be clear.
      const forms = [form, ...rest.split("/").slice(1).map((part) => part.replace(/[23²³]$/, ""))];
      return forms.some((entry) => entry.length > 1 && entry in NAMES) && !/^(?:cells?|dose|person)$/.test(forms.at(-1)!) ? `${withPower(form, power, false)}${perEach(rest)}` : all;
    });
}
