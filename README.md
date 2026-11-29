# THE NEXT WORD / 下一句话

An interactive internet art project exploring the delegation of decisions, speech and identity to AI. Read in English or Chinese, turn through the book and follow links to source material.

The site is static. Open `index.html`, or serve this directory with any static web server.

## Materials

The current reading sequence brings together 107 prompts and responses from [WildChat-1M](https://huggingface.co/datasets/allenai/WildChat-1M), published by Ai2 under [ODC Attribution 1.0](https://opendatacommons.org/licenses/by/1-0/), and three short quoted examples from two TechRadar articles and a court opinion. Each title links to the specific dataset row or publication. Ellipses mark shortened quotations from the articles; consult the source for their context. The dataset displays conversations collected through the WildChat research interface: a record is evidence of what was submitted to that interface, not independent proof that the situation described in it actually happened.

`current-selection.csv` lists all the current entries, original prompts, sources and verification status. `source-link-audit.csv` records checks on the previous version's 44 article links. Those checks established whether the previous title occurred in a fetched page, not whether every claim in each article was true. A few new WildChat rows were checked against a previously fetched dataset response because fresh requests were unavailable or rate-limited; the manifest identifies them. The earlier exploratory data files are retained as historical material and are not displayed by the current reader.

In the language of a source, the dataset question and response are reproduced as recorded; the other language is a translation. Some responses do not yet have a translation and are explicitly presented in their original language. Translations include machine translation and should not be treated as exact original wording. The voice during the second reading is fictional and written for the artwork.

The accompanying CSV files document work with the [SearchEnginesBookmarklet](https://medialab.github.io/SearchEnginesBookmarklet/), [Search Image Tagger](https://internetpoetics.neocities.org/search-image-tagger/) and [CSV Text Explorer](https://internetpoetics.neocities.org/csv-text-explorer/).

Project concept and direction by the student. OpenAI Codex assisted with source selection, translation, text and implementation.

## Reading order

The 22 pages are curated around everyday situations and a progression toward delegating speech, choices and identity. The order is an artistic construction: entries grouped together do not necessarily belong to the same real conversation. `verified.js` contains the current sequence; `narrative.js` documents an older version and is not loaded by the reader.
