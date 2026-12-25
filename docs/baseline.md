# Baseline: plain PDF.js extraction

This is what a listener would hear if pdfaloud read PDF.js output with no cleaning. The cleaner in milestone 2 has to beat it.

**The numbers are provisional.** The reading texts they are measured against are partly drafts: a person has reviewed 5 of the 15, one from each document. Measured on 2026-12-23 with pdfjs-dist 6.5.438, on 15 pages from 5 documents. `npm run score` repeats it, and also shows the scores of the cleaner. See [cleaner-scores.md](cleaner-scores.md) for the results.

## In simple language

- **Junk is the main problem.** About 1 in 6 words read aloud should not be read. With large tables it is about half.
- **Almost nothing is lost.** The text is nearly all there.
- **Order is mostly right.** PDF.js read both columns correctly on all 12 two-column pages. Nearly all the order errors are figure and table captions read in the wrong place.
- **Split words are common.** Words broken at a line end, such as "ele- ments", happen 8 to 18 times on each page in 3 of the 5 documents.

## Scores

Lower is better everywhere.

- **Junk read aloud:** share of the spoken words that should not be spoken
- **Missing text:** share of the ideal text that is never spoken
- **Wrong order:** share of the correct words that are in the wrong place
- **Jumps:** times the listener is sent to the wrong place
- **Split words:** words spoken as two pieces

| Page | Junk read aloud | Missing text | Wrong order | Jumps | Split words |
| --- | ---: | ---: | ---: | ---: | ---: |
| footnotes, page 2 | 13.2% | 0.1% | 0.0% | 0 | 0 |
| footnotes, page 4 | 13.9% | 0.0% | 0.0% | 0 | 0 |
| footnotes, page 11 | 21.5% | 0.0% | 0.0% | 0 | 0 |
| **footnotes, all** | 16.3% | 0.0% | 0.0% | 0 | 0 |
| repeated-headers, page 2 | 6.3% | 0.1% | 0.0% | 0 | 15 |
| repeated-headers, page 5 | 2.5% | 0.0% | 0.0% | 0 | 18 |
| repeated-headers, page 6 | 1.3% | 0.0% | 0.0% | 0 | 9 |
| **repeated-headers, all** | 3.3% | 0.0% | 0.0% | 0 | 42 |
| tables, page 3 | 37.6% | 0.0% | 2.9% | 2 | 11 |
| tables, page 5 | 54.7% | 0.0% | 5.7% | 2 | 8 |
| tables, page 8 | 63.2% | 0.0% | 6.3% | 2 | 13 |
| **tables, all** | 52.2% | 0.0% | 4.7% | 6 | 32 |
| textbook, page 5 | 4.0% | 0.8% | 0.0% | 0 | 0 |
| textbook, page 8 | 3.7% | 0.0% | 0.0% | 0 | 0 |
| textbook, page 14 | 11.3% | 0.2% | 0.0% | 0 | 0 |
| **textbook, all** | 6.2% | 0.4% | 0.0% | 0 | 0 |
| two-columns, page 2 | 6.1% | 0.1% | 13.4% | 2 | 14 |
| two-columns, page 6 | 3.2% | 0.0% | 0.0% | 0 | 18 |
| two-columns, page 7 | 10.9% | 0.0% | 18.6% | 2 | 14 |
| **two-columns, all** | 6.1% | 0.0% | 8.7% | 4 | 46 |
| **Everything** | 16.5% | 0.1% | 2.6% | 10 | 120 |

5 of 15 reading texts have been reviewed.

## What to keep in mind

- **The rules affect the junk score.** Citations such as (Smith, 2010) and footnotes count as junk, because pdfaloud will skip both.
- **The order score depends on where the drafts put captions.** The PDFs do not say where a caption belongs.
- **These PDFs store their columns in a sensible order.** Older PDFs and some made by other programs do not, so this set does not show how bad column order can get. Milestone 2 added one in [`tests/holdout`](../tests/holdout/README.md).
- **Short headings that move** (under 5 words) count as missing and junk, not as wrong order. On page 5 of `textbook`, PDF.js puts the box title "Finding a middle ground" at the end of the page.
- **The totals count words, not pages,** so pages with more text weigh more.
