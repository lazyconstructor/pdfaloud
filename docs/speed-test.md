# Voice speed test

A web page that creates 10 sentences with kokoro-js and compares the time taken with the length of the audio. It tests WebGPU (the graphics chip) and WASM (the processor).

## Open it without installing anything

1. Save `pdfaloud-speed-test.html` to your laptop.
2. Double-click it. Use a current version of Chrome or Edge.
3. Choose **Test WebGPU**. The first run downloads the voice model, about 326 MB.
4. Choose **Test WASM**, which downloads another 92 MB. It can take 3 minutes or more.
5. Copy the result text at the bottom.

The file holds everything except the voice model, which comes from Hugging Face.

To make the file yourself, run `npm install` and `npm run build`. It appears at `dist/speed-test/index.html`.

## Results so far

### On a laptop

Reported by the project owner for a Mac with Apple graphics, in Chrome 159.

| Test | Speed compared with real time | Without the first sentence | First sentence | Model load, including any download |
| --- | ---: | ---: | ---: | ---: |
| WebGPU | 7.68× | 10.95× | 2.51 s | 38.14 s |

At 7.68×, one minute of speech takes about 8 seconds to create.

### On a cloud computer

4 cores, Intel Xeon 2.10 GHz, in headless Chromium 159. This is not a real laptop.

| Test | Speed compared with real time | Notes |
| --- | ---: | --- |
| WASM, opened as a file | 0.33× | 171.5 s for 56.2 s of audio, 1 processor thread |
| WASM, from a server that allows more threads | about 0.43× | First 8 of 10 sentences, 2 processor threads |
| WebGPU | Not measured | This computer has no graphics chip. With a software stand-in the model loaded, but no sentence finished within the test time, so this computer cannot test WebGPU speech |

At 0.33×, one minute of speech takes three minutes to create.

## What this means for the design

- WebGPU is the main voice engine. On the Mac it is far faster than live reading needs.
- One fast Mac does not show how older laptops or other graphics chips do, so the app needs a speed check and a clear warning. See [PLAN.md](../PLAN.md).
- WASM is the fallback and may be too slow for live reading. It has not been measured on a laptop yet.
- Browsers allow only 1 processor thread unless the site sends two security headers (COOP and COEP). GitHub Pages cannot set them directly, so the choice of host matters.
- In Node, the same q8 model ran at about 1× on the same type of computer (see [setup-check.md](setup-check.md)). The browser is the slower part.
