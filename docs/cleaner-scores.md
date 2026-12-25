# Cleaner scores

How the text cleaner compares with plain PDF.js. Measured on 2026-12-25. Run `npm run score` to repeat it.

**The numbers are provisional.** 5 of the 24 reading texts have been reviewed, and none of the 9 for the new documents.

## In simple language

| | Original 5 documents | 3 new documents |
| --- | ---: | ---: |
| Junk read aloud | 16.5% → 0.2% | 13.5% → 4.8% |
| Missing text | 0.1% → 0.1% | 0.3% → 0.3% |
| Wrong order | 2.6% → 0.0% | 23.6% → 7.1% |
| Words read as two pieces | 120 → 0 | 107 → 1 |

- **The new documents show the real quality.** The cleaner was built with the original 5, so their scores are flattering.
- **Scrambled columns are mostly solved.** In the paper that stores its right column first, wrong order fell from 48% to 8%, and no text was lost.
- **Notes in the margin are not solved.** In that document the order is slightly worse than with plain PDF.js, and so is missing text.
- **Missing text did not improve overall.** Plain PDF.js loses almost nothing, so there was little to gain. The cleaner removes junk without losing more, except in the margin-notes document.

## Original 5 documents

The cleaner was tuned on these. Each cell shows before → after, and lower is better.

| Page | Junk read aloud, % | Missing text, % | Wrong order, % | Jumps | Split words |
| --- | ---: | ---: | ---: | ---: | ---: |
| footnotes, page 2 | 13.2 → 0.0 | 0.1 → 0.6 | 0.0 → 0.0 | 0 → 0 | 0 → 0 |
| footnotes, page 4 | 13.9 → 0.1 | 0.0 → 0.2 | 0.0 → 0.0 | 0 → 0 | 0 → 0 |
| footnotes, page 11 | 21.5 → 0.0 | 0.0 → 0.0 | 0.0 → 0.0 | 0 → 0 | 0 → 0 |
| **footnotes, all** | 16.3 → 0.0 | 0.0 → 0.3 | 0.0 → 0.0 | 0 → 0 | 0 → 0 |
| repeated-headers, page 2 | 6.3 → 0.0 | 0.1 → 0.0 | 0.0 → 0.0 | 0 → 0 | 15 → 0 |
| repeated-headers, page 5 | 2.5 → 0.0 | 0.0 → 0.0 | 0.0 → 0.0 | 0 → 0 | 18 → 0 |
| repeated-headers, page 6 | 1.3 → 0.0 | 0.0 → 0.0 | 0.0 → 0.0 | 0 → 0 | 9 → 0 |
| **repeated-headers, all** | 3.3 → 0.0 | 0.0 → 0.0 | 0.0 → 0.0 | 0 → 0 | 42 → 0 |
| tables, page 3 | 37.6 → 0.0 | 0.0 → 0.0 | 2.9 → 0.0 | 2 → 0 | 11 → 0 |
| tables, page 5 | 54.7 → 0.0 | 0.0 → 0.0 | 5.7 → 0.0 | 2 → 0 | 8 → 0 |
| tables, page 8 | 63.2 → 0.0 | 0.0 → 0.0 | 6.3 → 0.0 | 2 → 0 | 13 → 0 |
| **tables, all** | 52.2 → 0.0 | 0.0 → 0.0 | 4.7 → 0.0 | 6 → 0 | 32 → 0 |
| textbook, page 5 | 4.0 → 0.0 | 0.8 → 0.0 | 0.0 → 0.0 | 0 → 0 | 0 → 0 |
| textbook, page 8 | 3.7 → 0.0 | 0.0 → 0.0 | 0.0 → 0.0 | 0 → 0 | 0 → 0 |
| textbook, page 14 | 11.3 → 0.0 | 0.2 → 0.0 | 0.0 → 0.0 | 0 → 0 | 0 → 0 |
| **textbook, all** | 6.2 → 0.0 | 0.4 → 0.0 | 0.0 → 0.0 | 0 → 0 | 0 → 0 |
| two-columns, page 2 | 6.1 → 0.0 | 0.1 → 0.0 | 13.4 → 0.0 | 2 → 0 | 14 → 0 |
| two-columns, page 6 | 3.2 → 0.1 | 0.0 → 0.2 | 0.0 → 0.0 | 0 → 0 | 18 → 0 |
| two-columns, page 7 | 10.9 → 3.3 | 0.0 → 0.0 | 18.6 → 0.0 | 2 → 0 | 14 → 0 |
| **two-columns, all** | 6.1 → 0.9 | 0.0 → 0.1 | 8.7 → 0.0 | 4 → 0 | 46 → 0 |
| **Everything** | 16.5 → 0.2 | 0.1 → 0.1 | 2.6 → 0.0 | 10 → 0 | 120 → 0 |

## 3 new documents

These were chosen, drafted and committed before the cleaner was written, and it was not changed after they were first scored. The person who drafts a reading text does see the page, so this is not a perfectly blind test.

| Page | Junk read aloud, % | Missing text, % | Wrong order, % | Jumps | Split words |
| --- | ---: | ---: | ---: | ---: | ---: |
| conference-paper, page 2 | 16.0 → 1.4 | 0.1 → 0.1 | 0.0 → 0.0 | 0 → 0 | 14 → 0 |
| conference-paper, page 3 | 9.2 → 0.0 | 0.1 → 0.0 | 0.0 → 0.0 | 0 → 0 | 19 → 0 |
| conference-paper, page 6 | 7.5 → 0.0 | 0.1 → 0.0 | 1.2 → 0.0 | 3 → 0 | 16 → 0 |
| **conference-paper, all** | 11.0 → 0.5 | 0.1 → 0.0 | 0.4 → 0.0 | 3 → 0 | 49 → 0 |
| margin-notes, page 2 | 21.0 → 17.5 | 0.8 → 1.0 | 15.9 → 15.9 | 5 → 4 | 2 → 1 |
| margin-notes, page 6 | 17.8 → 6.9 | 0.0 → 1.2 | 22.2 → 39.6 | 3 → 4 | 13 → 0 |
| margin-notes, page 8 | 21.3 → 15.3 | 1.4 → 1.6 | 0.0 → 0.0 | 0 → 0 | 2 → 0 |
| **margin-notes, all** | 20.4 → 14.4 | 0.8 → 1.3 | 11.9 → 16.0 | 8 → 8 | 17 → 1 |
| swapped-columns, page 2 | 5.0 → 0.0 | 0.0 → 0.0 | 56.0 → 13.7 | 4 → 3 | 8 → 0 |
| swapped-columns, page 3 | 25.3 → 7.9 | 0.0 → 0.0 | 37.3 → 14.2 | 6 → 6 | 12 → 0 |
| swapped-columns, page 9 | 4.6 → 0.0 | 0.1 → 0.0 | 49.5 → 0.0 | 2 → 0 | 21 → 0 |
| **swapped-columns, all** | 11.4 → 2.3 | 0.0 → 0.0 | 48.1 → 8.0 | 12 → 9 | 41 → 0 |
| **Everything** | 13.5 → 4.8 | 0.3 → 0.3 | 23.6 → 7.1 | 23 → 17 | 107 → 1 |

## The 5 worst remaining mistakes

1. **A table beside a narrow column gets mixed into the text** (`swapped-columns`, page 3). The listener hears "Blood samples for … Mean, Median, Age at diagnosis (months), 33, 30 … total IgE".
2. **Notes in the margin are read aloud** (`margin-notes`, all pages). They should be skipped like footnotes. The cleaner looks for notes only at the bottom of a column.
3. **Captions in the margin come at the end of the page** (`margin-notes`, pages 2 and 6), long after the paragraph they belong to. The caption of Figure 6 also loses its first line, which is read separately.
4. **Formulas are read as loose letters** (`margin-notes`, page 8), for example "w x M exp g n 1". Small raised and lowered symbols inside sentences also come out in the wrong order.
5. **Sources mixed with other words in one bracket are handled badly.** In `conference-paper`, page 2, "(POS, e.g. Lin et al., 2015)" disappears completely, although "POS" should be read. "(lexical similarity, e.g. Rubenstein and Goodenough, 1965 …)" is read in full, although the names should be skipped. In `footnotes`, page 2, a sentence loses the names "Rousseau et al." and "Mayer et al."

## A wider check for lost text

Five documents were too few to notice lost text. An early version scored well on them but hid up to 38% of the text of other papers. So the cleaner was also run on 60 more open access papers from PMC, and its output compared with the publisher's own text.

| | First version | Now |
| --- | ---: | ---: |
| Publisher's text not found, average | 3.3% | 0.5% |
| Worst paper | 37.7% | 2.6% |

This check is rough. It counts a difference in how a formula is written as lost text, and it does not measure junk. The 60 papers are not stored in this repo.
