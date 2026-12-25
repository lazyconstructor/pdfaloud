# Do the npm audit warnings affect the browser build?

**No.** None of the flagged code is in the page that users open. Checked on 2026-12-23 with kokoro-js 1.2.1.

`npm audit` lists 4 high severity warnings, but they come from 2 packages. The other 2 entries are there only because they depend on `sharp`.

| Warning | What it does | In the browser build? |
| --- | --- | --- |
| `sharp` 0.34.5 | Processes images in Node | No |
| `tar` 7.5.24 | Unpacks files while `onnxruntime-node` is being installed | No |
| `@huggingface/transformers` 3.8.1 | Listed because it depends on `sharp` | Yes, but its browser version leaves `sharp` out |
| `kokoro-js` 1.2.1 | Listed because it depends on `@huggingface/transformers` | Yes, without `sharp` |

## How this was checked

The build was asked for every file it puts in the page. The list has no file from `sharp`, `tar` or `onnxruntime-node`. The name `onnxruntime-node` still appears in the page, marked "ignored", as an empty placeholder.

## What is still affected

The packages are installed on the computers of people who develop pdfaloud, and on any build server.

- `tar` runs during `npm install`, on files that the `onnxruntime-node` installer downloads.
- `sharp` would matter only if we processed images in Node. We do not.

`npm audit fix` offers a fix for `tar`. There was no fix for `sharp` within the version range that transformers.js accepts. Nothing has been changed yet.

This covers known warnings on one date. Check again before the v0.1 release.
