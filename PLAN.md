# Plan

pdfaloud reads PDFs aloud the way a person would. It is for students working through textbooks and research papers.

## Principles

- **Private:** everything runs in the browser. There is no server and no account, and the PDF never leaves the laptop.
- **Measured:** text cleaning is scored against text checked by a person, so we know whether a change helps.
- **English only** for the first version.

The only network requests are for the app itself and the voice model. The model comes from Hugging Face once and is then kept in the browser's cache.

## Architecture

```
PDF file ─> 1. Extract ─> 2. Clean ─> 3. Split ─> 4. Speak ─> 5. Play
            PDF.js        our code    sentences   kokoro-js   audio + highlight
```

| Part | Job | Runs in |
| --- | --- | --- |
| 1. Extract | Get each piece of text with its position, size and font | PDF.js worker |
| 2. Clean | Drop page numbers, repeated headers and footers. Put columns in order. Rejoin split words. Label citations and footnotes. Keep footnotes, tables and captions out of the middle of sentences | Plain TypeScript with no browser code, so tests can run it in Node |
| 3. Split | Cut the text into sentences and remember where each one sits on the page | Same as 2 |
| 4. Speak | Turn each sentence into audio, a few sentences ahead of playback | Web Worker, so the page stays responsive |
| 5. Play | Play, pause, change speed, highlight the sentence, remember the place, warn when the laptop is too slow | Page |

### Voice engine

WebGPU (the graphics chip) is the main voice engine. On the first laptop tested, a Mac with Apple graphics, it created speech at 7.68× real time. WASM (the processor) is the fallback for browsers without WebGPU. It ran at only 0.33× on the cloud test computer, so it may be too slow for live reading.

- **Speed check:** before the first playback, the app times the first sentences on whichever engine it will use. A short word before them pays for one-time setup and is not counted.
- **Clear warning:** if speech is slower than real time, or only just faster, the app says so before playback starts. It explains that there will be pauses, and suggests a browser with WebGPU if that is what is missing. The student can still choose to continue.

The starting limit for the warning is 1.2× real time. Results from more laptops will settle it. The [speed test notes](docs/speed-test.md) have the measurements.

Tools: TypeScript, Vite, PDF.js and kokoro-js. The result is a folder of static files that any static host can serve.

### What gets read

| On the page | First version |
| --- | --- |
| Title, headings, body text, lists | Read |
| Page numbers, repeated headers and footers | Skipped |
| Footnotes, margin notes, tables, figure contents, reference lists | Skipped |
| Appendices, acknowledgements and other end matter | Read |
| Equations on their own line, web addresses in brackets | Skipped |
| Figure and table captions | Read after the paragraph they interrupt |
| Citations such as [12] and (Smith, 2010) | Skipped |

Skipping citations and footnotes is decided. The other rules are starting points, and the reviewed reading texts from milestone 1 settle them.

### Labels, not deletions

The cleaner labels citations and footnotes instead of deleting them. Each piece of text keeps its label, and the reading step skips the labels that are switched off. In the first version both are always skipped. This lets us add a "Read footnotes" switch later without changing the cleaner.

The labels are body, heading, caption, citation, footnote, table, header and page number. Four more turned out to be needed: figure (words inside a picture), equation, link, and garbled (text in a damaged font). Text the cleaner is unsure about is labelled body, so that it is read and not lost.

Scores are measured on the text left after skipping, which is what the listener hears.

## Milestones

### 1. Measure (complete, except for reviews)

Everything is built and measured. **10 of the 15 reading texts still have to be reviewed by a person.**

- Speed page for kokoro-js on WebGPU and WASM
- Check of the npm audit warnings against the browser build
- 5 difficult PDFs that may be shared, with source and licence
- Ideal reading text for 3 pages of each, drafted for review by a person
- Scoring script for junk read aloud, missing text and wrong order
- Baseline score for plain PDF.js extraction

**Done when** the reading texts are reviewed and the baseline is recorded.

### 2. Clean the text (built, goal partly met)

Build the cleaner and compare it with the baseline on the same pages. Add PDFs it was not built against, so it is not tuned to only 5 files.

Missing text counts as worse than leftover junk: a listener can ignore an extra word, but does not know when something was left out.

**Done when** it clearly beats the baseline on all three scores, on both sets of files.

**Where it stands:** junk and wrong order are clearly better on both sets. Missing text is not: plain PDF.js already loses almost nothing.

### 2.1 Fix round (complete)

- Reference lists are skipped, also without a heading. Appendices and end matter after them are read
- Notes and captions in the margin, tables beside a narrow column, and brackets that mix sources with other words
- A clear reason for PDFs whose text is missing, garbled or not in English. The player still has to show it
- 4 new test PDFs, and the 3 from milestone 2 moved to the tuning set

No test document loses more text than in milestone 2. Formulas stay a known limitation. See the [scores and remaining mistakes](docs/cleaner-scores.md).

34 of the 39 reading texts still have to be reviewed by a person: 10 from milestone 1 and 24 added since.

### 3. Build the player (built, not yet tested on real laptops)

Open a PDF, play, pause, change speed, highlight sentences and remember the place. Includes the speed check, the slow-laptop warning, and the message for PDFs that cannot be read.

**Done when** a student can listen to a full chapter without gaps on an ordinary laptop.

**Where it stands:** everything is built and tested in Chromium. Nobody has listened to a full chapter on a laptop yet, so the goal is not confirmed.

How it works:

- The app is one HTML file. It holds everything except the voice, which is downloaded the first time the student presses play.
- Speech is prepared one sentence at a time, up to a minute ahead at the chosen speed.
- Speed changes happen during playback, so they are instant and keep the pitch.
- The speed check uses the first sentences of the document itself. If the laptop is too slow, the warning comes before any sound.
- The place in each PDF is stored in the browser as a sentence number and a page number, under an ID that is part of the PDF. No file names and no text are stored.

### 3.1 Say abbreviations and symbols correctly (done)

A step just before the voice (`src/speech/spoken.ts`) turns written text into the words a person would say: "p < 0.05" becomes "p less than 0.05", "1998–2021" becomes "1998 to 2021", "Figs. 1 and 2" becomes "Figures 1 and 2", and "5 mg/mL" becomes "5 milligrams per milliliter".

- Only the voice gets this text. The page, the highlight and the saved places keep the written text.
- When a sign can mean several things, the words around it decide. If that is not enough, the text stays as it is.
- The voice holds 510 sounds and silently drops the rest. A sentence with more than 500 is spoken in parts, which become one clip.
- The tests compare the sounds that kokoro-js makes, not only the text.

Known limits:

- Raised numbers are often lost in the PDF: "10⁵" arrives as "105" and is read that way. Only "× 10−4" can be recognised.
- Signs that the PDF itself stores wrongly, such as a "µ" that is missing in "1 µg/ml", cannot be repaired.
- "Evasin -1", with a stray space, is read as "minus 1". Dropping the minus could change a real number.
- Formulas are still not read properly.

### 4. Release v0.1

Public demo, a full chapter on ordinary laptops, accessibility check, checks in several browsers, and instructions for reporting PDFs that read badly.

## Out of scope for the first version

- Scanned PDFs, which would need text recognition. The app says so when it finds one
- Reading formulas aloud properly
- Table summaries
- Voice cloning
- MP3 export
- Hindi, and every other language except English

## Main risks

| Risk | How we find out |
| --- | --- |
| Speech is slower than real time on laptops with a weak graphics chip or no WebGPU | Speed page now, speed check in the app later |
| Reading order is wrong in unusual layouts | Scores on the difficult PDFs |
| The first model download is large | Speed page shows its size and time |
| Cleaning removes text a student needs | The missing-text score is reported separately from junk |
