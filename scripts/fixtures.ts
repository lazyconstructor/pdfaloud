import { readFile, readdir } from "node:fs/promises";
import { join, resolve } from "node:path";

const TESTS = resolve(import.meta.dirname, "../tests");

/** `fixtures` may be used to build the cleaner. `holdout` only checks it, so never tune on it. */
export type DocumentSet = "fixtures" | "holdout";

export interface IdealPage {
  number: number;
  text: string;
  reviewed: boolean;
}

export interface Fixture {
  name: string;
  pdf: string;
  pages: IdealPage[];
}

export async function loadFixtures(set: DocumentSet): Promise<Fixture[]> {
  const root = join(TESTS, set);
  const folders = (await readdir(root, { withFileTypes: true })).filter((entry) => entry.isDirectory());
  return Promise.all(
    folders.map(async ({ name }) => {
      const ideal = join(root, name, "ideal");
      const files = (await readdir(ideal)).filter((file) => /^page-\d+\.txt$/.test(file)).sort();
      const pages = await Promise.all(
        files.map(async (file) => {
          // The first line says whether a person has checked the text. It is not part of it.
          const [status = "", ...lines] = (await readFile(join(ideal, file), "utf8")).split("\n");
          if (!/^# (DRAFT|REVIEWED)/.test(status)) throw new Error(`${name}/${file} must start with # DRAFT or # REVIEWED`);
          return { number: Number(file.match(/\d+/)![0]), text: lines.join("\n").trim(), reviewed: status.startsWith("# REVIEWED") };
        }),
      );
      return { name, pdf: join(root, name, "source.pdf"), pages };
    }),
  );
}
