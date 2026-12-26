const words = (text: string) => text.split(" ");

/** The most common words of English. About a third of any English text is made of them. */
export const ENGLISH: ReadonlySet<string> = new Set(
  words(
    "the of and to in a is that for it as was with be by on not he his but at are this have from or had an they which one you were all her she there would their we him been has when who will no more if out so what up its about than into them can only other time new some these two may first then do any like my now over such our",
  ),
);

/** Common words of other languages in Latin letters that are not also common in English. */
export const OTHER: ReadonlySet<string> = new Set(
  words(
    "der die das und ist nicht ein eine zu den mit von für auf dem des sich auch es im le la les des et est une un du que qui dans pour pas sur au par avec sont el los las y en por con una es se del para como más il di che non per della sono da al o os uma não com em dos het een van niet zijn voor och att som är det av på til",
  ).filter((word) => !ENGLISH.has(word)),
);

export type Language = "english" | "other" | "unsure";

export function guessLanguage(text: string): Language {
  const letters = text.match(/\p{L}/gu)?.length ?? 0;
  const latin = text.match(/\p{Script=Latin}/gu)?.length ?? 0;
  if (letters > 200 && latin < 0.5 * letters) return "other";
  const all = text.toLowerCase().match(/[\p{L}\p{M}]+/gu) ?? [];
  if (all.length < 120) return "unsure";
  const share = (set: ReadonlySet<string>) => all.filter((word) => set.has(word)).length / all.length;
  const english = share(ENGLISH);
  if (english >= 0.1) return "english";
  return share(OTHER) > Math.max(0.08, english) ? "other" : "unsure";
}
