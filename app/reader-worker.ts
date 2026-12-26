import { clean } from "../src/clean/clean.ts";
import type { TextProblem } from "../src/clean/check-text.ts";
import type { PageContent } from "../src/clean/types.ts";
import { toSentences, type Sentence } from "../src/speech/sentences.ts";

export interface Reading {
  problem: TextProblem | undefined;
  sentences: Sentence[];
}

/** Cleaning a whole textbook takes seconds, so it runs here and the page stays responsive. */
self.onmessage = ({ data }: MessageEvent<PageContent[]>) => {
  const document = clean(data);
  const reading: Reading = { problem: document.problem, sentences: toSentences(document) };
  self.postMessage(reading);
};
