# *The Nut*

![A field of blue snow at night with one red Christmas tree](assets/readme/snow-red.jpg)

An art project about *The Nutcracker* by Sinaida Krivchenko, an experience designer and new media artist based in Prague ([sinaida.eu](https://sinaida.eu/) · [@theswansarenotwhattheyseem](https://www.instagram.com/theswansarenotwhattheyseem/)).

Open it here: [the-nut.sinaida.eu](https://the-nut.sinaida.eu/)

## Why

I love ballet. I love this music. I always cry at the pas de deux.

I made this because I couldn’t help it. Ballet gives me two hours in which an impossible thing is simply true, and I wanted to build a place that feels like that and still tells you where every fact comes from.

This story had a sad start: a dark tale that people found too strange for children, two deaths in two families, and reviews that were cruel. It became a symbol of the winter holidays. So whatever this year was like for you, there is hope.

## What is inside

- One long scroll through an old chest with three stories: the tale, the ballet, the love.
- Lids that open when you want to know more, and close when you don’t.
- Eight rooms: Ballet 101 for a first visit, the godfather through his own lens, one evening at the theatre, eight notes that make people cry, how it began to snow everywhere, every road from one Nutcracker to the next, a study with thirteen short chapters of a long argument, and one flight through the whole house.
- The whole site in two languages, English and [Russian](https://the-nut.sinaida.eu/index.ru.html). The first screen asks which one you want.
- A globe with the theatres around the world that dance it.
- [The catalogue](sources.html) has a search, filters by evidence type and links to the passages each reference supports. [Compare two productions](sources.html#compare), [look up a ballet term](sources.html#glossary) or [download the references and staging records](sources.html#downloads).
- [Only the words](text.html) puts the chapters in a single column. A heading links to its own passage. An optional bookmark saves the last passage in the current tab.
- A few things that answer when you touch them. If you are the kind of person who opens the console, open the console.

![The Nut over a walnut in falling snow](assets/og.jpg)

## How it is made

- Plain HTML, CSS and JavaScript modules. A small release script builds the catalogue downloads and prepares the public directory for hosting. The site serves its own media and fonts, uses session storage for preferences and runs no analytics. See [privacy](privacy.html) for the hosting and storage details.
- **Film.** `js/dream.js` is a WebGL2 shader that mixes sequences of rendered frames with haze, grain, light and snow. `js/veil.js` draws the titles on a second canvas, so letters can lie on the floor, fly past and turn to glitter. `js/camera.js` moves the words and the picture together.
- **3D.** The wooden nutcracker, the nut, the tulle, the tree and the frost were modelled and rendered in Blender with Python scripts. The nutcracker follows a public domain watercolour by Mina Lowry, about 1941. The chest is a photograph of a painted leather casket, France, 1350 to 1400, given to everyone by The Cleveland Museum of Art (CC0), with new light.
- **Depth.** There is no depth map guessed by a model here. In “One flight” (`js/flight.js`) the browser works out the distance of every pixel in every frame and uses it for focus, bokeh and haze. For estimated depth maps see the sister project about *Giselle*, [Wili’s Veil](https://github.com/sinaida-space/wilis-veil).
- **Music.** The browser plays Tchaikovsky live. Six passages come from a four-hand piano arrangement of the suite. The adagio follows the full orchestral score of the ballet. The only recording is a pencil scratching on paper. I recorded it for the godfather’s page.
- **Letters.** Stahlbaum is a typeface made for this project, Latin and Cyrillic, named after Marie’s family in the tale. It can stand still or bend, jump and grow curls. You can [take it and use it](fonts/stahlbaum).
- **Every device.** `js/power.js` looks at the screen, the settings and the drawing speed, and chooses lighter pictures when a machine is tired. All of it stays in your browser. “Less motion, please” in the programme makes everything calm.
- **Research.** Scholars, archives, theatres and documents of the time come first. Where two sources disagree, both are there.

## Models and tools

The concept, the research, the direction and the final word on everything you feel here are mine. The site was built with agentic coding. Claude Opus in Claude Code did most of the work, Gemini Neon in Antigravity and GPT Astra in Codex helped with research, reviews and ideas.

They worked with skills I made and share:

- [Mahler](https://github.com/sinaida-space/mahler-the-orchestrator) conducts several models and gives each task to the one that fits.
- [Aliens Built My Website](https://github.com/sinaida-space/aliens-built-my-website) builds and audits websites.
- [Tardis Type](https://github.com/sinaida-space/tardis_type) looks after typography, down to the last hanging preposition.

No AI model runs in your browser, and no picture on the site comes from an image generator. The two winter strips on this page do: I made them with Midjourney.

## Run it

Use Node 24 and Python 3.10 or later. On a fresh checkout, build the public files once. This step uses only the standard libraries.

```bash
npm run release
python3 -m http.server 8812 --bind 127.0.0.1 --directory dist
```

Then open `http://127.0.0.1:8812/`. For a live editing session you can still serve the source directory locally. Run `python3 tools/check-site.py` once first to create the downloads used by the comparison and research links.

## Checking an edit

For development install the locked [development dependencies](package-lock.json). The static site has no npm runtime dependencies. The [site checks](.github/workflows/site.yml) run on pushes and pull requests.

```bash
npm ci --ignore-scripts
npm run lint
npm test
npm run release
```

ESLint checks the scripts, Worker and tools. The [JavaScript configuration](jsconfig.json) applies strict type checks to shared modules with JSDoc. Add new modules there as they acquire types. Run `npx prettier --write .` for the [selected files](.prettierignore). The formatter skips editorial HTML, generated data, music and embedded shaders.

### Research and translations

Keep existing passage and reference IDs when correcting a name or date. Give a labelled reference its evidence type, the document actually consulted, external links, a link to the entry and links back to every passage it supports. Identify the edition and translator of a translated quotation. Check [rights and credits](rights.html#words) before reusing wording from a modern edition.

- Edit the [bilingual venue data](data/theatres.json) once. A new venue needs a permanent unused `venue-NNN` ID. An alternate in `also` needs its own suffix, such as `venue-001-b`. Preserve the ID when a source moves. Write the Russian names and descriptions in `ru`, with `{year}` for the shared date.
- Use `seen: "search"` until the source itself has been inspected. Mark a poster or announcement that you read as `seen: "page"` and use `year_means: "announced"` or `"excerpts announced"`. An alternate labelled `when: "Coming"` carries its own flag. Look for an independent record before describing a performance or cast as confirmed.
- Append to `history` when you check, review or correct a record. Give the actual ISO date, event, English and Russian notes, and the previous URL in `supersedes` if applicable. Leave unknown dates blank by omitting the event. [Country citations](data/catalogue-sources.json) include sources for the globe and additional catalogue material. [Featured accounts](data/far.json) use venue IDs.
- The [comparison](js/comparison.js) uses catalogue credits and notes. Include a passage link for each additional interpretation. The bibliography files cite the project’s annotated catalogue entries. They preserve the original source URLs and qualifications. Verify the original publication before citing it directly.

Edit the shared footers on the [English](index.html) and [Russian](index.ru.html) homepages. Add new pages to the [sitemap](sitemap.xml) and [agent guide](llms.txt). Run `npm run generate` to refresh the footers, theatre lists and JSON-LD. Review and commit the static HTML with its inputs so readers and crawlers can follow every link with scripts disabled.

The ten [research downloads](sources.html#downloads) are derived from those pages and the venue data. Generation, tests and release each rebuild the ignored JSON, CSV, BibTeX and RIS files under `data/`. Tests and release reject stale HTML. Only `npm run generate` updates it.

The [external citation check](.github/workflows/references.yml) runs separately each month and on request. `npm run check:links` checks the published URLs using HEAD. For a possible missing article or unsupported method, it can open an HTML route with GET and close it without reading the body. `python3 tools/check-links.py --list` is offline. Use `--match example.org` to recheck one publisher. Review the report before making changes. Redirects, a successful response and a rate limit all require editorial judgement.

### Browser and print checks

```bash
npx playwright install --with-deps chromium webkit firefox
TEST_DIST=1 npm run test:reader
TEST_DIST=1 npm run test:story
TEST_DIST=1 npm run test:visual
TEST_DIST=1 npm run test:engines
```

These examples use a Unix shell. Run `npm run release` before testing the staged copy. Omit `TEST_DIST=1` to test the source files. All browser requests are served from disk. The [reader suite](tools/check-reader.mjs) tests six viewport sizes, both languages, JavaScript fallbacks, navigation, audio activation, reading positions, research tools and performance budgets. The layout tests apply the global headers. Accessibility tests use raw documents so axe can insert temporary measurement styles.

For a shorter pass, run `TEST_DIST=1 npm run test:reader -- --flows`. It includes stalled startup requests, keyboard navigation, rotation during reading and the [interaction checks](tools/check-interactions.mjs). These count layout measurements during scrolling and changes to the production picker. See the [local measurements](REVIEW.md#rendering-and-interaction) for the test conditions and results.

The [visual check](tools/check-visual.mjs) uses pinned Chromium, reduced motion and local fonts. Inspect differences in `test-results/`. Run `npm run test:visual -- --update` only after deciding the visual change is intentional. Check the [baselines](tools/baselines) before committing them. WebKit and Firefox exercise the key reading paths at three sizes. See the [review](REVIEW.md) for the remaining hardware and assistive technology checks.

The [motion check](tools/check-story.mjs) runs locally in Chromium with software WebGL. It checks story titles at short window sizes, volume controls and keyboard navigation. Use physical devices for GPU speed and battery measurements.

### Profiling phones

After `npm run release`, use the [mobile profiler](tools/profile-mobile.mjs) to replay the same scroll in the illustrated story and One Evening. It runs locally in Chromium with motion enabled, WebGL disabled and two levels of CPU throttling.

```bash
TEST_DIST=1 npm run profile:mobile
TEST_DIST=1 npm run profile:mobile -- --network
TEST_DIST=1 npm run profile:mobile -- --story
TEST_DIST=1 npm run profile:mobile -- --story --network
```

Use `--network` for simulated latency and a shared bandwidth limit. Use `--story` to replace One Evening with the scroll from “A theatre orders a ballet” through the memory chapter to “The curtain rises late”. Check `maxMs` for isolated hitches and `gaps` for missing frames. Run one command at a time on an idle machine. Compare like runs across revisions.

### Release and rights

[Wrangler](wrangler.jsonc) runs the [release script](tools/release.py) before serving or deploying. The script checks the inputs and stages the [public inventory](tools/publication.py) in `dist/`. The whole JavaScript and CSS graph shares a content-derived version directory. Relative imports stay together. The [cache rules](_headers) allow long-lived caching for those versioned URLs and versioned web fonts. HTML and research data revalidate. Keep old source filenames stable when linking to a published document.

Only `/` and `/index.html` run the [Worker](worker.js) ahead of static files. Leave `not_found_handling` set to `none` so misses also reach the Worker. It serves the bilingual error page with HTTP 404 and `Cache-Control: no-store`. Cloudflare’s automatic 404 page can inherit the requested URL’s cache policy, including a year for a missing versioned script.

New or changed media and fonts require a credit and terms check. Verify the source and licences in both rights pages, then use `python3 tools/publication.py` to inspect the new group fingerprints. Update only the reviewed entries in the [asset register](data/credits.json). A fingerprint detects a change. It cannot establish ownership.

## Comments

A mistake, a better source, a memory of your first *Nutcracker*: write through [sinaida.eu](https://sinaida.eu) or open [an issue](https://github.com/sinaida-space/the-nut/issues).

## Licences

See the guide to [rights and credits](rights.html) or [права и лицензии](rights.ru.html) for a sample citation, museum records and the terms for each part of the project.

- **Code** is under the [Apache License 2.0](LICENSE). Text and media keep their own terms even where embedded in code.
- **Fonts** are under the SIL Open Font License 1.1. Each family has its own copyright and licence file. See [Stahlbaum and Stahlbaum Initials](fonts/stahlbaum/OFL.txt), [Stahlbaum Tale](fonts/tale/OFL.txt) and [Old Standard](fonts/oldstandard/OFL.txt). The [Stahlbaum change log](fonts/stahlbaum/FONTLOG.txt) credits Bigelow Rules and Imbue.
- **Stahlbaum Gazette** sets the English newspapers. It is drawn from Imbue and built by [gazette.py](fonts/stahlbaum/source/gazette.py).
- **Stahlbaum Tale** sets the text. It is drawn from Old Standard and built by [build.py](fonts/tale/source/build.py). See its [change log](fonts/tale/FONTLOG.txt).
- **Original writing and the project’s own translations** © 2026 Sinaida Krivchenko. All rights reserved. There is no general reuse licence for the project’s rendered scenes, illustrations, README images, pencil recording or collection of theatre notes. For permission, contact [Sinaida](https://sinaida.eu/).
- **Quoted material** keeps its own terms. See the [translator credits](sources.html#composer) and [Tchaikovsky Research terms](https://en.tchaikovsky-research.net/pages/Project:Terms_of_Use), including exceptions to [CC BY-NC-SA 4.0](https://creativecommons.org/licenses/by-nc-sa/4.0/). The site’s code licence gives no permission to reuse a translation.
- **Ballet, op. 71.** The [adagio arrangement](js/adagio-score.js) and [hand-drawn notation](js/page.js) follow the [1892 Jurgenson first edition](https://www.themorgan.org/music-manuscripts-and-printed-music/87036), no. 14, plate 17668 XIV. We read the original engraving in [IMSLP #3572](https://s9.imslp.org/files/imglnks/usimg/1/15/IMSLP03572-Nutcracker_-_15_%28to_pg._445%29.pdf), the 1951 Broude Brothers reprint. See the [page and bar references](REVIEW.md#score-verification).
- **Suite, op. 71a.** The [six suite excerpts](js/score.js) use [G. Schirmer’s 1918 edition](https://archive.org/details/suiteforfullorch00tcha) for piano four hands, arranged by Eduard Langer and edited by Constantin Sternberg.
- **Reuse.** The compositions and these 1892 and 1918 source editions are in the public domain in Czechia and the US. The project distributes no score scans or recorded performances. The site's four-voice arrangement, artwork and interactive ending have no separate general reuse grant. The software implementing them remains under Apache 2.0. Other editions, recordings, choreography and linked films have their own rights.
- **Museum sources** include [Cleveland’s CC0 casket photograph](https://www.clevelandart.org/art/1999.211) and [Mina Lowry’s public-domain watercolour](https://www.nga.gov/artworks/28745-nutcracker). See [how the toy was adapted](media/toy/SOURCE.md). The globe uses [public-domain Natural Earth geography](https://www.naturalearthdata.com/about/terms-of-use/).
- The project is independent of the theatres and companies it names.

Happy holidays, everyone.

![Snow and a blue tree in a dark forest](assets/readme/snow-blue.jpg)
