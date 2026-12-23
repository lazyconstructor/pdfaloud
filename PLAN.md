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
| 2. Clean | Drop page numbers, repeated headers and footers. Put columns in order. Rejoin split words. Keep footnotes, tables and captions out of the middle of sentences | Plain TypeScript with no browser code, so tests can run it in Node |
| 3. Split | Cut the text into sentences and remember where each one sits on the page | Same as 2 |
| 4. Speak | Turn each sentence into audio, a few sentences ahead of playback | Web Worker, so the page stays responsive |
| 5. Play | Play, pause, change speed, highlight the sentence, remember the place | Page |

The voice runs on WebGPU where it is available and on WASM (the processor) otherwise.

Tools: TypeScript, Vite, PDF.js and kokoro-js. The result is a folder of static files that any static host can serve.

### What gets read

| On the page | First version |
| --- | --- |
| Title, headings, body text, lists | Read |
| Page numbers, repeated headers and footers | Skipped |
| Footnotes, tables, figure contents, reference lists | Skipped |
| Figure and table captions | Read after the paragraph they interrupt |
| Citations such as [12] and (Smith, 2010) | Skipped |

Skipping citations and footnotes is decided. The other rules are starting points, and the reviewed reading texts from milestone 1 settle them.

## Milestones

### 1. Measure (current)

- Speed page for kokoro-js on WebGPU and WASM
- Check of the npm audit warnings against the browser build
- 5 difficult PDFs that may be shared, with source and licence
- Ideal reading text for 3 pages of each, reviewed by a person
- Scoring script for junk read aloud, missing text and wrong order
- Baseline score for plain PDF.js extraction

**Done when** the reading texts are reviewed and the baseline is recorded.

### 2. Clean the text

Build the cleaner and compare it with the baseline on the same pages. Add PDFs it was not built against, so it is not tuned to only 5 files.

**Done when** it clearly beats the baseline on all three scores, on both sets of files.

### 3. Build the player

Open a PDF, play, pause, change speed, highlight sentences and remember the place.

**Done when** a student can listen to a full chapter without gaps on an ordinary laptop.

### 4. Release v0.1

Public demo, accessibility check, checks in several browsers, and instructions for reporting PDFs that read badly.

## Out of scope for the first version

- Scanned PDFs, which would need text recognition
- Table summaries
- Voice cloning
- MP3 export
- Hindi, and every other language except English

## Main risks

| Risk | How we find out |
| --- | --- |
| Speech is slower than real time on laptops without WebGPU | Speed page, milestone 1 |
| Reading order is wrong in unusual layouts | Scores on the difficult PDFs |
| The first model download is large | Speed page shows its size and time |
| Cleaning removes text a student needs | The missing-text score is reported separately from junk |
