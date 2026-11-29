# README house style (rustyorb repositories)

This is the standing style for every README in the `rustyorb` GitHub account. Follow it whenever you create or edit a README there. It applies to every project, whatever the language or size.

The idea: the README is the project's front page, and it should look made by hand, like a small piece of art, while every claim and every picture in it is true. A generic template (a `# Title`, emoji bullets, "Features / Installation / Usage / Contributing", a mermaid chart, stack-logo badges) is the opposite of this style, however tidy it is.

Reference READMEs, if you can open them: `github.com/rustyorb/kuttr` and `github.com/rustyorb/SillyTavern-CreativeStudio`. Everything you need is also written out below.

## If a README in this style already exists

Keep it. Update the facts in place (version, test count, feature list, a screenshot that went stale) and leave the structure, the media folder, the dividers and the voice alone. Never replace it with a different format, never flatten the HTML to plain Markdown, and never delete or rename files in its media folder. If a screenshot shows an older release and you cannot re-capture it, say so in its caption.

## The top block

Centered, in this order, with nothing above the hero:

1. **Hero image**, full width. Wide (about 21:9), `.webp`, well under 200 KB. The project name is part of the image, so there is no `# Title` heading in the text. It is one of two kinds:
   - a real screenshot or render of the product, composed with the wordmark, set in the app's own fonts and colours (the two most recent READMEs do this);
   - generated art in the project's palette with the title set in an openly licensed display typeface.
   The alt text says what the project is and what the picture shows.
2. **Tagline**: one italic line.
3. **Pitch**: two or three short lines. What it is and who it is for; what it does, as a run of plain verbs; what it does not need (no account, no build step, no cloud). One true fact about its state (version, "commissioned on real material").
4. **Badges**: four or five from shields.io, `style=for-the-badge`, coloured from the project's own palette with one shared dark `labelColor`. Each states a fact about the product: version, what it targets, how it runs, tests passing, licence. No language, framework or tooling badges.
5. **Nav line**: anchor links to the sections, short labels, separated by ` · `.
6. **Divider**.

## The palette

Take it from the product itself: one dark background, one light neutral, one mid neutral, one accent. kuttr's is `#111111`, `#f2ede2`, `#9b9b93` and orange `#ff5a00`. The same four colours go into the badges, the divider and the diagram, so the page reads as one object.

## Dividers

A small custom SVG kept in the repo, placed between every major section: thin hairlines with a small ornament in the accent colour at the centre. Never `---`. The ornament belongs to the project (kuttr's is a blade tip with two registration crosses). Shape of the file:

```svg
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 28" width="1200" height="28" role="img" aria-label="divider">
  <line x1="0" y1="14" x2="548" y2="14" stroke="MID_DARK" stroke-width="1"/>
  <line x1="652" y1="14" x2="1200" y2="14" stroke="MID_DARK" stroke-width="1"/>
  <!-- the project's own ornament, in the accent colour, centred at x=600 -->
</svg>
```

## Sections, in this order

Section names are plain phrases a person would say ("Open the app", "Watch a job come together", "A look around", "Questions"), not template words. A single typographic ornament before each heading (for example `✦`) is fine if it is used on all of them; no emoji.

1. **Install or open it.** First, and dead simple. Numbered steps, the one command or URL in a code block, the alternative route folded into `<details>`. A reader should be running it within a minute.
2. **Watch.** A timelapse GIF of one real run, with a small caption under it saying exactly what happened in the run and that nothing was staged.
3. **How it works.** A hand-built SVG diagram in the project's palette on a dark panel, then one short paragraph, then a real sample of what the thing produces in a code block. The diagram may animate with CSS keyframes when motion explains something (a path being drawn, a dot travelling the pipeline), with a `prefers-reduced-motion` rule that stops it. Never mermaid, never ASCII boxes.
4. **Showcase** (when the project makes something): real output from a real run, named as such.
5. **Tour.** A two-column HTML table of real screenshots. Under each: a bold two-or-three-word lead, then one sentence. One line under the table says where the screenshots came from.
6. **First run or setup**, if the project needs more than the install step (hardware, keys, a connection).
7. **Features.** Inside `<details>` blocks with bold summaries; the main one can be `open`. Each bullet is a full, specific sentence about something that works today. Include a block of **practical limits**: what it does not do yet, said plainly.
8. **Questions.** Each question is its own `<details>` with the question in bold. The answer starts with Yes or No where it can, then one or two sentences.
9. **For tinkerers.** Where data lives, how to run it for development, what the tests cover and how many pass, how the README media is regenerated, links to the deeper docs.
10. **Credits.** Artwork, fonts and their licences, the image model if the hero was generated.
11. **Sign-off.** One small centered line in the project's voice ("Made to cut."). No person's name.

## Media rules

- Everything lives in one folder in the repo (`docs/readme/`), linked by relative path: `hero.webp`, `divider.svg`, `flow.svg`, `timelapse.gif`, and the screenshots as `.png`.
- Screenshots are the real app with real content, captured by a script (Playwright or the like) at 1.5x scale. The timelapse is a recording of a real run, about 12 frames a second, kept around 1 MB.
- The capture and the hero composition are scripts in the repo (`tools/`), so the media can be rebuilt. The README says so in the tinkerers section.
- Nothing is mocked, staged, imitated or filled with placeholder data. Captions say what is real.
- If you cannot produce an image (you cannot run the app, you have no image tool), do not link a file that does not exist and do not invent one. Leave that slot out and tell the owner which assets are still needed.
- SVGs are shown through `<img>`, so they cannot load outside fonts, images or scripts. Use system font stacks inside them. CSS animation in a `<style>` block works.

## Voice

Plain and direct, second person, short sentences. Specific over impressive: real numbers from real runs, real file names, the exact button label. Honest about limits and about what a success message does and does not prove. No hype words, no emoji, no exclamation marks. Use colons, commas and full stops, not em dashes. Long is fine; depth goes into `<details>` so the page still reads quickly.

## Markup that GitHub actually renders

- Center with `<p align="center">` or `<div align="center">`; GitHub strips `style` and `class`. Leave a blank line after an opening `<div>` if Markdown follows inside it.
- Badge text: spaces are `%20`, a literal hyphen is `--`, colours are hex without `#`.
- Anchors are the heading in lower case, spaces as hyphens, punctuation dropped. A heading that starts with an ornament keeps a leading hyphen: `## ✦ The tour` is `#-the-tour`.

## Skeleton

````markdown
<p align="center"><img src="docs/readme/hero.webp" alt="NAME: what it is. What the picture shows." width="100%"></p>

<p align="center"><em>The tagline, one line.</em></p>

<p align="center">
What it is and who it is for.<br>
What it does, as plain verbs. What it does not need.<br>
Version, and one true fact about where it stands.
</p>

<p align="center">
<img src="https://img.shields.io/badge/version-0.4.0-ACCENT?style=for-the-badge&labelColor=DARK" alt="version 0.4.0">
<img src="https://img.shields.io/badge/runs-local%20only-LIGHT?style=for-the-badge&labelColor=DARK" alt="runs local only">
<img src="https://img.shields.io/badge/tests-69%20passing-ACCENT?style=for-the-badge&labelColor=DARK" alt="69 tests passing">
</p>

<p align="center">
<a href="#open-the-app">Open it</a> ·
<a href="#watch-it-work">Watch</a> ·
<a href="#how-it-works">How it works</a> ·
<a href="#a-look-around">Tour</a> ·
<a href="#what-it-does">Features</a> ·
<a href="#questions">Questions</a> ·
<a href="#for-tinkerers">Tinkerers</a>
</p>

<p align="center"><img src="docs/readme/divider.svg" alt="" width="100%"></p>

## Open the app

1. The first step.
2. The second step.

<p align="center"><img src="docs/readme/divider.svg" alt="" width="100%"></p>

## Watch it work

<p align="center"><img src="docs/readme/timelapse.gif" alt="What happens in the run, step by step." width="100%"></p>

<p align="center"><sub>A real run, recorded by <code>tools/capture_readme.py</code>: what was done, in order. Nothing staged.</sub></p>

<p align="center"><img src="docs/readme/divider.svg" alt="" width="100%"></p>

## How it works

<p align="center"><img src="docs/readme/flow.svg" alt="The path through the system, in words." width="100%"></p>

One short paragraph, then a real sample of the output:

```
real output here
```

<p align="center"><img src="docs/readme/divider.svg" alt="" width="100%"></p>

## A look around

<table>
<tr>
<td width="50%"><img src="docs/readme/one.png" alt="What is on screen."><br><sub><b>Short lead.</b> One sentence about it.</sub></td>
<td width="50%"><img src="docs/readme/two.png" alt="What is on screen."><br><sub><b>Short lead.</b> One sentence about it.</sub></td>
</tr>
</table>

<p align="center"><sub>Screenshots are from the same recorded run, at 1.5x.</sub></p>

<p align="center"><img src="docs/readme/divider.svg" alt="" width="100%"></p>

## What it does

<details open>
<summary><b>Everything that works today</b></summary>

- A full sentence about one thing that works.

</details>

<details>
<summary><b>Practical limits</b></summary>

- A full sentence about one thing it does not do yet.

</details>

<p align="center"><img src="docs/readme/divider.svg" alt="" width="100%"></p>

## Questions

<details>
<summary><b>Does it need the internet or an account?</b></summary>

No. One or two sentences of why.

</details>

<p align="center"><img src="docs/readme/divider.svg" alt="" width="100%"></p>

## For tinkerers

Where data lives, how to run it for development, what the tests cover, how the README media is rebuilt, links to deeper docs.

<p align="center"><img src="docs/readme/divider.svg" alt="" width="100%"></p>

## Credits

- **Type:** the fonts, with licence and link.
- **Hero:** how it was made.

<p align="center"><sub>One line in the project's voice.</sub></p>
````

## Repository topics

Every repo also gets up to 20 GitHub topics, set on the repository itself (`gh repo edit OWNER/REPO --add-topic ...`), not just listed in the README. Topics say what the project is, what it does and who it is for. They are never the languages, frameworks or libraries it was built with (no `python`, `typescript`, `react`, `rust`, `tauri`, `vite`, `nodejs`); GitHub already shows languages. kuttr's, as an example: `vinyl-cutter`, `vinyl-cutting`, `cutting-plotter`, `plotter`, `sign-making`, `decals`, `stickers`, `heat-transfer-vinyl`, `image-tracing`, `vector-graphics`, `svg-import`, `dxf-import`, `hpgl`, `gcc-bengal`, `craft-tools`, `maker-tools`, `desktop-app`, `windows-app`, `local-first`, `offline-first`. Check afterwards with `gh repo view OWNER/REPO --json repositoryTopics`.

## Hard rules

- The owner's personal name appears nowhere in the repository: not in the README, the credits, the sign-off, or any other committed file. The account name `rustyorb` is fine.
- Every number is from a real run (tests passing, timings, counts). If you did not run it, do not state it.
- Whether a repo is public or private is the owner's decision. Do not change it.
- Do not add sections the project has nothing true to say in (no empty "Contributing", "Roadmap" or "Sponsors").

## Before you hand it back

1. Every image path in the README exists in the repo.
2. Every nav link lands on its heading.
3. The badges render, and their numbers match the latest real run.
4. The page has been looked at as GitHub renders it (for a private repo, `gh api markdown` gives the HTML).
5. Topics are set on the repo, and none is a language or framework.
6. The owner's name is nowhere in it.
7. You have told the owner which assets, if any, you could not make.
