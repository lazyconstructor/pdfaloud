/** Scores plain PDF.js extraction on every test page. Run with: npm run score */
import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { extractPlain } from "./extract-plain.ts";
import { loadFixtures } from "./fixtures.ts";
import { add, junkPercent, misplacedPercent, missingPercent, score, type Score } from "./score.ts";

const row = (name: string, s: Score) =>
  `| ${name} | ${junkPercent(s).toFixed(1)}% | ${missingPercent(s).toFixed(1)}% | ${misplacedPercent(s).toFixed(1)}% | ${s.jumps} | ${s.splitWords} |`;

for (const set of ["fixtures", "holdout"] as const) {
  const fixtures = await loadFixtures(set);
  const all: Score[] = [];
  let reviewed = 0;

  console.log(`\n## ${set}\n`);
  console.log("| Page | Junk read aloud | Missing text | Wrong order | Jumps | Split words |");
  console.log("| --- | ---: | ---: | ---: | ---: | ---: |");
  for (const fixture of fixtures) {
    const texts = await extractPlain(fixture.pdf, fixture.pages.map((page) => page.number));
    const scores: Score[] = [];
    // Saved so that a person can see what would be read aloud. Not committed.
    const output = join("build", "baseline", fixture.name);
    await mkdir(output, { recursive: true });
    for (const page of fixture.pages) {
      const text = texts.get(page.number)!;
      await writeFile(join(output, `page-${String(page.number).padStart(2, "0")}.txt`), text);
      const result = score(text, page.text);
      scores.push(result);
      if (page.reviewed) reviewed++;
      console.log(row(`${fixture.name}, page ${page.number}`, result));
    }
    console.log(row(`**${fixture.name}, all**`, add(scores)));
    all.push(...scores);
  }
  console.log(row("**Everything**", add(all)));
  console.log(`\n${reviewed} of ${all.length} reading texts have been reviewed.`);
}
