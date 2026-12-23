# Test documents

Each folder holds one difficult PDF (`source.pdf`, unchanged) and the ideal reading text for 3 of its pages (`ideal/`).

## Sources and licences

| Folder | Why it is difficult | Document | Licence |
| --- | --- | --- | --- |
| `two-columns` | Two columns, figures across both columns, section numbers | Dae-Jin Kim and Byoung-Kyong Min, "Rich-club in the brain's macrostructure: Insights from graph theoretical analysis", *Computational and Structural Biotechnology Journal* 18 (2020), 1761–1773. [doi:10.1016/j.csbj.2020.06.039](https://doi.org/10.1016/j.csbj.2020.06.039), PMC7355726 | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) |
| `footnotes` | Footnotes below both columns, many author and year citations | Benjamin Kuipers, "Trust and Cooperation", *Frontiers in Robotics and AI* 9 (2022), 676767. [doi:10.3389/frobt.2022.676767](https://doi.org/10.3389/frobt.2022.676767), PMC9100567 | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) |
| `tables` | Tables that interrupt sentences | Emily Ott, Leigh M. Vanderloo and Patricia Tucker, "Physical activity and screen-viewing policies in Canadian childcare centers", *BMC Public Health* 19 (2019), 145. [doi:10.1186/s12889-018-6290-z](https://doi.org/10.1186/s12889-018-6290-z), PMC6360710 | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) |
| `repeated-headers` | Header switches between title and authors on every other page | Steffen Böhm and others, "Ethics at the Centre of Global and Local Challenges: Thoughts on the Future of Business Ethics", *Journal of Business Ethics* 180 (2022), 835–861. [doi:10.1007/s10551-022-05239-2](https://doi.org/10.1007/s10551-022-05239-2), PMC9533288 | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) |

The four papers were downloaded on 2026-12-23 from the [PMC open access collection](https://registry.opendata.aws/ncbi-pmc/). Each licence was checked in the article's own record there. The reading texts are adapted from the documents: citations, footnotes and similar parts are left out. They stay under the licence of the document they come from, not the Apache licence of this repo.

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
| Section numbers | Kept |
| References in the text, such as (Fig. 1) | Kept |
| Sentences cut off by the end of a page | Cut off at the same word |

The drafts were made from the publishers' structured text where available, not from PDF.js, so they do not favour the baseline. They were then compared with the PDF pages.
