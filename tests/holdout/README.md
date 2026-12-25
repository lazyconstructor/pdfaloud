# Held-out test documents

These documents check whether the cleaner works on PDFs it was not built for.

**Do not tune the cleaner on them.** Use [`tests/fixtures`](../fixtures/README.md) to find and fix mistakes. If a mistake here leads to a change in the cleaner, move that document to `fixtures` and add a new one here.

They were chosen, drafted and scored with plain PDF.js before the cleaner was written.

## Sources and licences

| Folder | Why it is difficult | Document | Licence |
| --- | --- | --- | --- |
| `swapped-columns` | The file stores the right column before the left one. Also a table beside a narrow column | Nicole Muschol and others, "A phase I/II study on intracerebroventricular tralesinidase alfa in patients with Sanfilippo syndrome type B", *Journal of Clinical Investigation* 133(2) (2023), e165076. [doi:10.1172/JCI165076](https://doi.org/10.1172/JCI165076), PMC9843052 | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) |
| `conference-paper` | Narrow gap between columns, footnotes in both columns, numbered examples, many citations inside sentences | Emily M. Bender and Alexander Koller, "Climbing towards NLU: On Meaning, Form, and Understanding in the Age of Data", *ACL 2020*, 5185–5198. [doi:10.18653/v1/2020.acl-main.463](https://doi.org/10.18653/v1/2020.acl-main.463) | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) |
| `margin-notes` | Notes and figure captions in the margin, equations in and between sentences | Richard E. Turner, "An Introduction to Transformers", version 6 (2026). [arXiv:2304.10557](https://arxiv.org/abs/2304.10557) | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) |

All were downloaded on 2026-12-25 and are unchanged. The licences were checked in the [PMC open access collection](https://registry.opendata.aws/ncbi-pmc/), on the paper's ACL Anthology page and on its arXiv page. The reading texts are adapted from the documents and stay under the same licence.

## Reading texts

These are drafts too, and follow [the same rules and review steps](../fixtures/README.md#reading-texts). Three rules are new:

| On the page | In the reading text |
| --- | --- |
| Equations on their own line | Left out |
| Symbols inside a sentence | Kept, as printed |
| Notes in the margin | Left out, like footnotes |
