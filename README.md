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
- A globe with the theatres that dance it, country by country.
- [One page with every source](https://the-nut.sinaida.eu/sources.html).
- [Only the words](https://the-nut.sinaida.eu/text.html): the whole site as calm text on one grid.
- A few things that answer when you touch them. If you are the kind of person who opens the console, open the console.

![The words The Nut over a red hall with a glowing tree](assets/og.jpg)

## How it is made

- Plain HTML, CSS and JavaScript modules. No framework, no build step, no cookies, no tracking, and no requests to other servers.
- **Film.** `js/dream.js` is a WebGL2 shader that mixes sequences of rendered frames with haze, grain, light and snow. `js/veil.js` draws the titles on a second canvas, so letters can lie on the floor, fly past and turn to glitter. `js/camera.js` moves the words and the picture together.
- **3D.** The wooden nutcracker, the nut, the tulle, the tree and the frost were modelled and rendered in Blender with Python scripts. The nutcracker follows a public domain watercolour by Mina Lowry, about 1941. The chest is a photograph of a painted leather casket, France, 1350 to 1400, given to everyone by The Cleveland Museum of Art (CC0), with new light.
- **Depth.** There is no depth map guessed by a model here. In “One flight” (`js/flight.js`) the browser works out the distance of every pixel in every frame and uses it for focus, bokeh and haze. For estimated depth maps see the sister project about *Giselle*, [Wili’s Veil](https://github.com/sinaida-space/wilis-veil).
- **Music.** The browser plays Tchaikovsky live from a piano score printed in 1918. The only recording is a pencil scratching on paper. I recorded it for the godfather’s page.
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

```bash
python3 -m http.server 8812
```

Then open `http://localhost:8812/`.

## Comments

A mistake, a better source, a memory of your first *Nutcracker*: write through [sinaida.eu](https://sinaida.eu) or open [an issue](https://github.com/sinaida-space/the-nut/issues).

## Licences

- Code: Apache License 2.0, see [LICENSE](LICENSE).
- Typefaces: SIL Open Font License 1.1. Stahlbaum is built from Bigelow Rules by Astigmatic and Imbue by The Imbue Project Authors. The text is set in Old Standard, the newspapers in Abril Fatface.
- Texts and concept: © 2026 Sinaida Krivchenko, all rights reserved.
- The music and the score are in the public domain. The coastlines come from Natural Earth.
- An independent project with no link to any theatre. Names of theatres and productions belong to their owners.

Merry Christmas, everyone.

![Snow and a blue tree in a dark forest](assets/readme/snow-blue.jpg)
