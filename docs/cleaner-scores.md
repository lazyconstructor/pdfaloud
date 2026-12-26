# Cleaner scores

How the text cleaner compares with plain PDF.js, and with its own version from milestone 2. Measured on 2026-12-25 for milestone 2.1. `npm run score` repeats the comparison with plain PDF.js.

**The numbers are provisional.** 5 of the 39 reading texts have been reviewed, and none of the 12 for the new documents.

**Changed since:** `full-name-references` moved to the tuning documents in milestone 3. The tables below show where it was when it was scored.

## In simple language

Each cell shows plain PDF.js → milestone 2 → milestone 2.1. Lower is better.

| | 9 documents used for tuning | 4 new documents |
| --- | ---: | ---: |
| Junk read aloud | 18.6% → 5.7% → 0.4% | 42.2% → 30.9% → 2.4% |
| Missing text | 0.2% → 0.2% → 0.1% | 2.6% → 3.3% → 3.1% |
| Wrong order | 10.1% → 2.6% → 0.0% | 10.1% → 1.4% → 0.7% |

- **Reference lists are skipped**, with or without a heading. An appendix after them is still read.
- **Margin notes, squeezed tables and mixed brackets are fixed** in the documents that showed the problem.
- **No test document loses more text than in milestone 2.** Compared with plain PDF.js, some still lose a little more. See the mistakes below.

## Documents used for tuning

| Document | Junk read aloud, % | Missing text, % | Wrong order, % |
| --- | ---: | ---: | ---: |
| `appendix-after-references` | 51.1 → 42.8 → 0.6 | 0.4 → 0.4 → 0.1 | 0.5 → 0.0 → 0.0 |
| `conference-paper` | 11.0 → 0.5 → 0.0 | 0.1 → 0.0 → 0.0 | 0.4 → 0.0 → 0.0 |
| `footnotes` | 16.3 → 0.0 → 0.0 | 0.0 → 0.3 → 0.1 | 0.0 → 0.0 → 0.0 |
| `margin-notes` | 20.4 → 14.4 → 2.2 | 0.8 → 1.3 → 1.1 | 11.9 → 16.0 → 0.0 |
| `repeated-headers` | 3.3 → 0.0 → 0.0 | 0.0 → 0.0 → 0.0 | 0.0 → 0.0 → 0.0 |
| `swapped-columns` | 11.4 → 2.3 → 0.0 | 0.0 → 0.0 → 0.0 | 48.1 → 8.0 → 0.0 |
| `tables` | 52.2 → 0.0 → 0.0 | 0.0 → 0.0 → 0.0 | 4.7 → 0.0 → 0.0 |
| `textbook` | 6.2 → 0.0 → 0.0 | 0.4 → 0.0 → 0.0 | 0.0 → 0.0 → 0.0 |
| `two-columns` | 6.1 → 0.9 → 0.9 | 0.0 → 0.1 → 0.1 | 8.7 → 0.0 → 0.0 |
| **All** | 18.6 → 5.7 → 0.4 | 0.2 → 0.2 → 0.1 | 10.1 → 2.6 → 0.0 |

## New documents

These were chosen and drafted before they were scored.

| Document | Junk read aloud, % | Missing text, % | Wrong order, % |
| --- | ---: | ---: | ---: |
| `full-name-references` | 54.5 → 37.7 → 0.0 | 0.1 → 2.7 → 2.7 | 0.0 → 7.1 → 0.0 |
| `margin-glossary` | 42.0 → 21.8 → 0.6 | 0.4 → 0.7 → 0.6 | 19.5 → 0.0 → 0.0 |
| `references-below-text` | 35.8 → 30.4 → 5.2 | 5.6 → 5.7 → 5.7 | 5.5 → 0.4 → 0.4 |
| `unmarked-references` | 45.6 → 35.8 → 0.0 | 0.1 → 1.5 → 0.8 | 14.2 → 2.2 → 2.2 |
| **All** | 42.2 → 30.9 → 2.4 | 2.6 → 3.3 → 3.1 | 10.1 → 1.4 → 0.7 |

**How fair is this test?** Mostly, but not perfectly. The first run on new documents showed that reference lists with full names were still read aloud. That document moved to the tuning set, the cleaner was fixed, and `full-name-references` replaced it. The first run also showed lost lines in `unmarked-references`. The cause was then found and fixed in other papers, which improved that document too (22 lost words became 12).

## Mistakes that are left

1. **Headings above a table can disappear** (`full-name-references`, page 14). Two appendix headings are taken for part of a table or figure.
2. **A table can be read as text** when its caption is far narrower than the table (`references-below-text`, page 5): "Average PSMs, entropy, z-score …".
3. **Lines next to a figure can be lost or misplaced** when the text is squeezed into a very narrow column (`unmarked-references`, page 3).
4. **Long codes are broken up.** Gene sequences that run over several lines cause nearly all the missing text in `references-below-text`. Plain PDF.js has the same problem.
5. **Formulas are read as loose letters.** This is a known limitation of the first version.

## Lost text in other papers

The test documents are few, so the cleaner also runs on other open access papers, and its output is compared with the publisher's own text. The papers are not stored in this repo.

| | Milestone 2 | Milestone 2.1 |
| --- | ---: | ---: |
| **The same 60 papers as before** | | |
| Article text not found | 0.55% | 0.64% |
| Reference text read aloud | 15.8% | 0.4% |
| **60 papers not used before** | | |
| Article text not found | 1.18% | 1.07% |
| Reference text read aloud | 14.1% | 0.9% |
| The same, with the "References" heading removed | 70.0% | 1.1% |

5 of the 120 papers lose more article text than in milestone 2:

- One has boxes with definitions in the margin (0.7% → 4.7%). Margin notes are now skipped on purpose.
- One has a numbered list of data sources next to its references (0.2% → 1.4%).
- Three differ by 0.2 to 0.5 points. A line-by-line check found that almost only citations and references are gone, which this check cannot always tell from text.

**Appendices:** 30 of the papers have one, with 8,026 words in total. None of those words is skipped as a reference. In milestone 2, 62 were. Tables, pictures and web addresses in an appendix are skipped as they are elsewhere.

The check is rough. The highest loss in a single paper is 11.5%, and most of that is citations that the publisher does not mark.

## PDFs that cannot be read

The cleaner now says why a document cannot be read aloud, with a message for the student.

| Reason | Example |
| --- | --- |
| `no-text` | Scanned pages |
| `garbled` | The page looks right, but its letters are stored wrongly |
| `not-english` | Text in another language |

Only text that would be read aloud counts. Garbled words are found by their font, labelled `garbled` and skipped, so damaged text inside a picture raises no warning.

If only some pages are affected, the message names them. It was tested with a scanned copy, with PDFs whose letter tables were damaged on purpose, and with about 540 real papers. It stopped one of those, which is in German.
