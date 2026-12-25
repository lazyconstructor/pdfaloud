# Setup check

Checked on 2026-12-23 in a Claude Code cloud container: Linux, 4 CPU cores (Intel Xeon 2.10 GHz), 15 GB RAM, Node 22.24.0, npm 10.9.9.

## Results

| Check | Result | Details |
| --- | --- | --- |
| Read this repo | Worked | No app code or `package.json` yet |
| Install kokoro-js from npm | Worked | Version 1.2.1, 56 packages, 7.3 s |
| Download the model from Hugging Face | Worked | `onnx-community/Kokoro-82M-v1.0-ONNX`, q8 version, 92 MB. SHA-256 matches Hugging Face |
| Generate a test sentence | Worked | 3.30 s on the first try, for 3.65 s of audio |

## Speech timing

- Sentence: "This is a short test of the pdfaloud voice setup."
- Settings: voice `af_heart`, `dtype: "q8"`, `device: "cpu"`
- Output: 24 kHz mono WAV

| Run | Load model | Generate, 3 tries |
| --- | --- | --- |
| 1, including model download | 1.76 s | 3.30 s, 3.14 s, 4.61 s |
| 2, model cached | 0.81 s | 4.23 s, 4.63 s, 3.56 s |
| 3, model cached | 0.72 s | 3.65 s, 3.01 s, 3.14 s |

The median was 3.56 s, so generation takes about as long as the audio lasts on this machine. Some tries were slower than real time.

## Issues and limits

- `npm audit` reports 4 high severity vulnerabilities in the installed packages. They include `tar` and `sharp`, which come in through kokoro-js's dependencies. Nothing was changed to fix them.
- The audio is not silent and has a plausible length, but nobody has listened to it.
- This ran in Node on the CPU. Browser speed, including WebGPU, was not tested.
- Only the q8 model file was downloaded, not the other versions in the model repo.

The packages, model and audio were kept outside this repo and are not committed.
