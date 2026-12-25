/**
 * Scores plain PDF.js extraction and the cleaner on the test pages.
 *
 * npm run score               both sets
 * npm run score -- fixtures   only the documents the cleaner may be tuned on
 */
import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { extractPlain, extractReadingText } from "./extract.ts";
import { loadFixtures, type DocumentSet } from "./fixtures.ts";
import { add, junkPercent, misplacedPercent, missingPercent, score, type Score } from "./score.ts";

const SETS: DocumentSet[] = ["fixtures", "holdout"];
const METHODS = { before: extractPlain, after: extractReadingText };
type Method = keyof typeof METHODS;

const wanted = process.argv[2];
if (wanted && !SETS.includes(wanted as DocumentSet)) throw new Error(`Unknown set "${wanted}". Use ${SETS.join(" or ")}.`);

const change = (before: number, after: number, digits = 1) => `${before.toFixed(digits)} → ${after.toFixed(digits)}`;
const row = (name: string, before: Score, after: Score) =>
  `| ${[
    name,
    change(junkPercent(before), junkPercent(after)),
    change(missingPercent(before), missingPercent(after)),
    change(misplacedPercent(before), misplacedPercent(after)),
    change(before.jumps, after.jumps, 0),
    change(before.splitWords, after.splitWords, 0),
  ].join(" | ")} |`;

for (const set of SETS.filter((name) => !wanted || name === wanted)) {
  const fixtures = await loadFixtures(set);
  const all: Record<Method, Score[]> = { before: [], after: [] };
  let reviewed = 0;

  console.log(`\n## ${set}\n`);
  console.log("| Page | Junk read aloud, % | Missing text, % | Wrong order, % | Jumps | Split words |");
  console.log("| --- | ---: | ---: | ---: | ---: | ---: |");
  for (const fixture of fixtures) {
    const numbers = fixture.pages.map((page) => page.number);
    const scores: Record<Method, Score[]> = { before: [], after: [] };
    for (const method of Object.keys(METHODS) as Method[]) {
      const texts = await METHODS[method](fixture.pdf, numbers);
      // Saved so that a person can see what would be read aloud. Not committed.
      const output = join("build", "score", method, fixture.name);
      await mkdir(output, { recursive: true });
      for (const page of fixture.pages) {
        const text = texts.get(page.number)!;
        await writeFile(join(output, `page-${String(page.number).padStart(2, "0")}.txt`), text);
        scores[method].push(score(text, page.text));
      }
      all[method].push(...scores[method]);
    }
    for (const [i, page] of fixture.pages.entries()) {
      if (page.reviewed) reviewed++;
      console.log(row(`${fixture.name}, page ${page.number}`, scores.before[i]!, scores.after[i]!));
    }
    console.log(row(`**${fixture.name}, all**`, add(scores.before), add(scores.after)));
  }
  console.log(row("**Everything**", add(all.before), add(all.after)));
  console.log(`\n${reviewed} of ${all.after.length} reading texts have been reviewed.`);
}
