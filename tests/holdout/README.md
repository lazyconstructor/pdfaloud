# Held-out test documents

These documents check whether the cleaner works on PDFs it was not built for.

**Do not tune the cleaner on them.** Use [`tests/fixtures`](../fixtures/README.md) to find and fix mistakes. If a mistake here leads to a change in the cleaner, move that document to `fixtures` and add a new one here.

They were chosen and drafted for milestone 2.1 before they were scored. `full-name-references` replaced `appendix-after-references`: the first test showed that the cleaner missed reference lists with full names, so that document moved to `fixtures`, the cleaner was fixed, and this one was added to test the fix. The first test also showed lost lines, which were then fixed in other papers. See the [scores](../../docs/cleaner-scores.md).

## Sources and licences

| Folder | Why it is difficult | Document | Licence |
| --- | --- | --- | --- |
| `margin-glossary` | A glossary and a list of questions in the margin, boxes, and references on the last text page | Ram Prasad Bhusal and others, "Evasins: Tick Salivary Proteins that Inhibit Mammalian Chemokines", *Trends in Biochemical Sciences* 45(2) (2020), 108–122. [doi:10.1016/j.tibs.2019.10.003](https://doi.org/10.1016/j.tibs.2019.10.003), PMC7322545 | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) |
| `unmarked-references` | References without a heading, and text squeezed beside a figure and a table | Julius T. Hald and others, "Incidence and survival of multiply revised knee arthroplasties in Denmark 1998–2021: a nationwide register-based study", *Acta Orthopaedica* 95 (2024), 454–459. [doi:10.2340/17453674.2024.41257](https://doi.org/10.2340/17453674.2024.41257), PMC11337950 | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) |
| `full-name-references` | References with full names, end matter above them, an appendix after them, and a figure whose text is garbled | Shunyu Yao and others, "ReAct: Synergizing Reasoning and Acting in Language Models", *ICLR 2023*, version 3. [arXiv:2210.03629](https://arxiv.org/abs/2210.03629) | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) |
| `references-below-text` | References without a heading below the text, long gene sequences, and a figure and a table around the text | Virginia-Maria Vlachava and others, "HCMV-secreted glycoprotein gpUL4 inhibits TRAIL-mediated apoptosis and NK cell activation", *PNAS* 120(49) (2023), e2309077120. [doi:10.1073/pnas.2309077120](https://doi.org/10.1073/pnas.2309077120), PMC10710050 | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) |

All were downloaded on 2026-12-25 and are unchanged. The licences were checked in the [PMC open access collection](https://registry.opendata.aws/ncbi-pmc/) and on the arXiv page. The reading texts are adapted from the documents and stay under the same licence.

## Reading texts

These are drafts too, and follow [the same rules and review steps](../fixtures/README.md#reading-texts). The texts for page 6 of `unmarked-references` and page 13 of `full-name-references` are empty on purpose: those pages hold only references.
