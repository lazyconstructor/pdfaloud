import { readFile, readdir } from "node:fs/promises";
import { join, resolve } from "node:path";

export const FIXTURES = resolve(import.meta.dirname, "../tests/fixtures");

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

export async function loadFixtures(): Promise<Fixture[]> {
  const folders = (await readdir(FIXTURES, { withFileTypes: true })).filter((entry) => entry.isDirectory());
  return Promise.all(
    folders.map(async ({ name }) => {
      const ideal = join(FIXTURES, name, "ideal");
      const files = (await readdir(ideal)).filter((file) => /^page-\d+\.txt$/.test(file)).sort();
      const pages = await Promise.all(
        files.map(async (file) => {
          // The first line says whether a person has checked the text. It is not part of it.
          const [status = "", ...lines] = (await readFile(join(ideal, file), "utf8")).split("\n");
          if (!/^# (DRAFT|REVIEWED)/.test(status)) throw new Error(`${name}/${file} must start with # DRAFT or # REVIEWED`);
          return { number: Number(file.match(/\d+/)![0]), text: lines.join("\n").trim(), reviewed: status.startsWith("# REVIEWED") };
        }),
      );
      return { name, pdf: join(FIXTURES, name, "source.pdf"), pages };
    }),
  );
}
