# pdfaloud

Listen to any PDF, read the way a person would. Free, private and runs in your browser.

> **Status: early development.** The player works, but has not been tested on many devices yet, and there is no public release.

## Why

Most PDF readers read everything on the page. You hear page numbers, repeated headers and footnotes in the middle of sentences, and two-column papers can come out in the wrong order.

pdfaloud aims to work out what should be read, and in what order, before it speaks.

## Planned for the first version

- Open a PDF that has selectable text
- Skip page numbers and repeated headers and footers
- Read columns in the right order and rejoin split words
- Play, pause and change speed
- Highlight each sentence as it is spoken
- Remember where you stopped

The first version will be in English only.

**Not planned for the first version:** scanned PDFs, table summaries, voice cloning, MP3 export and other languages.

## Privacy

pdfaloud is designed to run entirely in your browser. Your PDF should never leave your computer. The voice model is downloaded once from Hugging Face, and there is no account and no server.

## Planned technology

| Part | Tool | Licence |
| --- | --- | --- |
| Reading PDFs | [PDF.js](https://github.com/mozilla/pdf.js) | Apache 2.0 |
| Voice | [Kokoro-82M](https://huggingface.co/hexgrad/Kokoro-82M) through [kokoro-js](https://www.npmjs.com/package/kokoro-js) | Apache 2.0 |

## Roadmap

1. Build a test set of difficult PDFs and score plain text extraction
2. Build the text cleaner and compare it with the baseline
3. Build the player
4. Release v0.1 with a public demo

## Using it

The app is one HTML file that opens with a double-click, without installing anything. Use a current version of Chrome or Edge. There is no download page yet, so for now you have to [build it](#development).

1. Open a PDF with the button, or drop it on the page.
2. Press play. The first time, the app downloads the voice: about 326 MB for computers with a suitable graphics chip, or 93 MB for others.
3. Select any sentence to start reading there.

| Key | What it does |
| --- | --- |
| Space | Play or pause |
| Left, right | Previous or next sentence |
| + − | Faster or slower |
| O | Open a PDF |

## Development

You need Node 22.18 or later.

| Command | What it does |
| --- | --- |
| `npm install` | Install the packages |
| `npm run typecheck` | Check the types |
| `npm test` | Test the cleaner, the player and the scoring script |
| `npm run test:browser` | Test the app in Chrome, with tones instead of the voice |
| `npm run dev` | Start the app for development |
| `npm run score` | Compare the cleaner with plain PDF.js on the test documents |
| `npm run build` | Build the app as one HTML file, `dist/app/index.html`, and the [voice speed test](docs/speed-test.md) |

See [PLAN.md](PLAN.md) for the plan, [the cleaner scores](docs/cleaner-scores.md) and [the test documents](tests/fixtures/README.md).

## Contributing

Examples of PDFs that sound bad when read aloud are the most useful contribution right now. See [CONTRIBUTING.md](CONTRIBUTING.md).

## Licence

[Apache 2.0](LICENSE)
