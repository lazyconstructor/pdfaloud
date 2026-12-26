# Test documents

Each folder holds one difficult PDF (`source.pdf`) and the ideal reading text for 3 of its pages (`ideal/`).

## Sources and licences

| Folder | Why it is difficult | Document | Licence |
| --- | --- | --- | --- |
| `two-columns` | Two columns, figures across both columns, section numbers | Dae-Jin Kim and Byoung-Kyong Min, "Rich-club in the brain's macrostructure: Insights from graph theoretical analysis", *Computational and Structural Biotechnology Journal* 18 (2020), 1761–1773. [doi:10.1016/j.csbj.2020.06.039](https://doi.org/10.1016/j.csbj.2020.06.039), PMC7355726 | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) |
| `footnotes` | Footnotes below both columns, many author and year citations | Benjamin Kuipers, "Trust and Cooperation", *Frontiers in Robotics and AI* 9 (2022), 676767. [doi:10.3389/frobt.2022.676767](https://doi.org/10.3389/frobt.2022.676767), PMC9100567 | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) |
| `tables` | Tables that interrupt sentences | Emily Ott, Leigh M. Vanderloo and Patricia Tucker, "Physical activity and screen-viewing policies in Canadian childcare centers", *BMC Public Health* 19 (2019), 145. [doi:10.1186/s12889-018-6290-z](https://doi.org/10.1186/s12889-018-6290-z), PMC6360710 | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) |
| `repeated-headers` | Header switches between title and authors on every other page | Steffen Böhm and others, "Ethics at the Centre of Global and Local Challenges: Thoughts on the Future of Business Ethics", *Journal of Business Ethics* 180 (2022), 835–861. [doi:10.1007/s10551-022-05239-2](https://doi.org/10.1007/s10551-022-05239-2), PMC9533288 | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) |
| `textbook` | Coloured boxes, figures, web links and reference numbers between paragraphs | Glen Krutz, *American Government 3e*, chapter 1, OpenStax (2021). Access for free at [openstax.org](https://openstax.org/details/books/american-government-3e) | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) |
| `swapped-columns` | The file stores the right column before the left one. Also a table beside a narrow column | Nicole Muschol and others, "A phase I/II study on intracerebroventricular tralesinidase alfa in patients with Sanfilippo syndrome type B", *Journal of Clinical Investigation* 133(2) (2023), e165076. [doi:10.1172/JCI165076](https://doi.org/10.1172/JCI165076), PMC9843052 | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) |
| `conference-paper` | Narrow gap between columns, footnotes in both columns, numbered examples, many citations inside sentences | Emily M. Bender and Alexander Koller, "Climbing towards NLU: On Meaning, Form, and Understanding in the Age of Data", *ACL 2020*, 5185–5198. [doi:10.18653/v1/2020.acl-main.463](https://doi.org/10.18653/v1/2020.acl-main.463) | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) |
| `margin-notes` | Notes and figure captions in the margin, equations in and between sentences | Richard E. Turner, "An Introduction to Transformers", version 6 (2026). [arXiv:2304.10557](https://arxiv.org/abs/2304.10557) | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) |
| `appendix-after-references` | The appendix starts in the middle of a page, right after the last reference | Zhengxiao Du and others, "GLM: General Language Model Pretraining with Autoregressive Blank Infilling", *ACL 2022*, 320–335. [doi:10.18653/v1/2022.acl-long.26](https://doi.org/10.18653/v1/2022.acl-long.26) | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) |
| `full-name-references` | References with full names, end matter above them, an appendix after them, and a figure whose text is garbled | Shunyu Yao and others, "ReAct: Synergizing Reasoning and Acting in Language Models", *ICLR 2023*, version 3. [arXiv:2210.03629](https://arxiv.org/abs/2210.03629) | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) |

The first four papers were downloaded on 2026-12-23 from the [PMC open access collection](https://registry.opendata.aws/ncbi-pmc/). Each licence was checked in the article's own record there, and the files are unchanged.

The textbook file was downloaded on 2026-12-23 from [OpenStax](https://assets.openstax.org/oscms-prodcms/media/documents/AmericanGovernment3e-WEB.pdf). It is pages 19 to 42 of the book's PDF, with nothing changed on the pages. The licence is stated on the copyright page of that file. OpenStax now publishes some books under a non-commercial licence, so check each edition before adding another. Its licence also asks for "Access for free at openstax.org" to stay on the pages, so do not crop them.

`swapped-columns`, `conference-paper` and `margin-notes` were downloaded on 2026-12-25 and are unchanged. Their licences were checked in the PMC collection, on the ACL Anthology page and on the arXiv page. They were the held-out set of milestone 2, and moved here in milestone 2.1 so that their mistakes could be fixed.

`appendix-after-references` was downloaded on 2026-12-25 and is unchanged. Its licence was checked on its ACL Anthology page. It was a held-out document for part of milestone 2.1.

`full-name-references` was downloaded on 2026-12-25 and is unchanged. Its licence was checked on its arXiv page. It moved here in milestone 3, because the check for garbled text was fixed with its pages 2 and 15. The text for its page 13 is empty on purpose: that page holds only references.

The reading texts are adapted from the documents: citations, footnotes and similar parts are left out. They stay under the licence of the document they come from, not the Apache licence of this repo.

## Reading texts

**The reading texts are drafts until a person has checked them.** The first line of each file says `# DRAFT` or `# REVIEWED`.

To review one, open the PDF page next to the text file, correct the text, and change the first line to `# REVIEWED`. File names use the page's position in the PDF, not the number printed on it.

### Rules used in the drafts

| On the page | In the reading text |
| --- | --- |
| Page numbers, headers, footers, publisher marks | Left out |
| Footnotes and their numbers | Left out |
| Citations: [12], (Smith, 2010) | Left out. "Moore (2015) shows" becomes "Moore shows" |
| Table contents and table notes | Left out |
| Labels inside figures | Left out |
| Figure and table captions | Kept, at the nearest paragraph break. Web addresses and notes about colour are left out |
| Photo credits and web addresses | Left out |
| Boxes such as "Link to learning" | Kept, where they appear |
| Notes, glossaries and questions in the margin | Left out, like footnotes |
| Reference lists and their heading | Left out |
| Appendices | Kept |
| End matter, such as acknowledgements and funding | Kept |
| Author affiliations | Left out |
| Equations on their own line | Left out |
| Symbols inside a sentence | Kept, as printed |
| Section numbers | Kept |
| References in the text, such as (Fig. 1) | Kept |
| Sentences cut off by the end of a page | Cut off at the same word |

The drafts were made from the publishers' structured text where available, not from PDF.js, so they do not favour the baseline. They were then compared with the PDF pages.
