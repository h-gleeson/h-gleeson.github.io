# Redesign lab

Layout experiments for a more cohesive homepage and project pages, using the new Adobe Fonts kit and a dithered, techy look. **Nothing on the site links here** and every page carries `<meta name="robots" content="noindex, nofollow">`. If the repo is pushed, the pages are reachable by anyone who has the address (`hsgleeson.xyz/projects/redesign-lab/`), just not linked or indexed.

The cards are untouched. Every layout uses the real `assets/css/cards.css` and `assets/js/cards.js` with the exact homepage card markup.

## Look at it

```
powershell -ExecutionPolicy Bypass -File tools/serve.ps1
```

Open <http://localhost:8080/projects/redesign-lab/>. The index has a thumbnail of every layout.

- The orange **LAB** bar (bottom left) steps between layouts, picks the project on project pages and jumps to the matching homepage or project layout. The keys `[` and `]` do the same as its arrows. Click **LAB** to fold it away.
- Add `?theme=light` or `?theme=dark` to any page to preview a mode without saving it.
- Project pages take `?p=palace`, `hybrid`, `stonehenge`, `vertical_village`, `dirtpolitics`, `landscape` or `media_museum`.
- Project cards on a lab homepage open that homepage's partner layout, so each pair can be judged together. Writing and experiment cards open the real pages.

## The layouts

| | Homepage | Pairs with |
|---|---|---|
| H01 | `home-01-hgos.html`: HG-OS, a 1-bit desktop; sections are windows that window-shade closed | P01 |
| H02 | `home-02-binder.html`: Collector's binder; set header, binder-tab sections, a checklist that ticks off opened projects | P02 |
| H03 | `home-03-swiss.html`: Swiss dither; giant P22 Cusp Square name, one dithered strip of card art, hairlines | P03 |
| H04 | `home-04-arcade.html`: Arcade; title screen, PRESS START, ticker, mode-select sections, high-score contacts | P05 |
| H05 | `home-05-drawing-set.html`: Drawing set cover sheet; title block, sheet index, detail-callout headings | P04 |
| H06 | `home-06-teletext.html`: Teletext; block-mosaic name, page numbers, fastext keys as the nav | P07 |

| | Project page | Pairs with |
|---|---|---|
| P01 | `project-01-terminal.html`: windows + a file viewer; images open 1-bit and develop on hover/tap | H01 |
| P02 | `project-02-card-spec.html`: the project's own card leads (with a regular / full-art switch); stats, rules text, binder sleeves | H02 |
| P03 | `project-03-swiss.html`: one column, horizontal spec table, 1-bit images with figure numbers in the margin | H03 |
| P04 | `project-04-drawing-set.html`: every image is a sheet with its own title block; general notes; sticky sheet index | H05 |
| P05 | `project-05-arcade.html`: stage title, character select (card + stats), RPG dialogue boxes, levels, CONTINUE? | H04 |
| P06 | `project-06-zine.html`: ransom-note title in every kit face, taped-in halftones, details as a receipt | |
| P07 | `project-07-viewfinder.html`: one image per screen in a camera viewfinder, live frame counter and timecode | H06 |
| P08 | `project-08-exhibition.html`: the calm one; wall text, then each image hung with a museum label | |
| P09 | `project-09-contact-sheet.html`: film slate details, a contact sheet of every frame, a light-table viewer | |
| P10 | `project-10-dissolve.html`: pinned screen that dissolves pixel by pixel into each image as you scroll | |

## What every layout keeps

Checked in headless Edge on 2026-11-28: every homepage and project layout, in dark and light mode, at 390 px wide (and again at 320 px), with no sideways scrolling and no script errors.

- **Homepages:** skip link, Projects / Play / About me, RIP A PACK (opens, rips, deals six, shows the collection, closes), MODE and MOTION, collapsible sections with the deal-in and lift-out, Prev / Next / View all cards, swipe and arrow keys on the rails, the 1-in-20 full-art roll, lazy card art, text fitting, side trips, contact links.
- **Project pages:** skip link, All projects, MODE, kicker, title, summary, every detail, every description paragraph, the lead image first (loaded with priority), every image with its caption, alt text, `srcset` and Full size link.
- **Motion:** new animation stops with MOTION: OFF or the system's reduced-motion setting.

## Fonts (kit `ywv5zti`)

`card-backs.html` has eight card-back designs (flip them, deal them on a table, download print SVGs). `name-options.html` has the homepage name options.

`fonts.html` shows all nine. Notes from building with them:

- **BD Gravel** (700 only) is the workhorse: a clean pixel face that stays legible from labels up to huge titles.
- **P22 Cusp** (Round, Square, and their Slants; 400 only) is display-only. Its capitals need open tracking (about `0.035em`) at big sizes. N, R and V are quirky ("VERTICAL" can read as "UERTICAL"), and the lowercase r reads like an s, so the lab sets it in capitals.
- **Narly** (400/700), **Narly Inline** (700) and **Narly Outline** (400) have an old card-game feel. Use them for headings only; Narly Inline is busy below about 3rem.
- **Velzyland** (400) is tall: give it a line-height of at least 1.15 or the rows collide. Display only.
- Reading text stays in Space Grotesk and Share Tech Mono.
- Adobe only serves the kit to the domains listed in the web project on fonts.adobe.com: add `hsgleeson.xyz` (and `localhost` for previews).

## How it's built

- `data.js`: a snapshot of the homepage cards and all seven project pages (titles, details, paragraphs, images, captions, sizes). `data-extract.html` rebuilds it from the live pages; open it on the preview server and paste its output over `data.js`.
- `lab.js`: shared helpers.
  - card, rail and pack markup identical to `index.html`
  - project figures with `srcset`, captions and Full size links
  - the **dither engine**: `Lab.dither(img, { mode: 'atkinson' | 'bayer' | 'floyd', lines, contrast })` lays a 1-bit canvas over the real image, inked from `--dither-hi` / `--dither-lo` in CSS, with `--dither-invert: auto` turning drawings on white paper into glowing lines in dark mode
  - the LAB bar
- `lab.css`: the dither overlay and the lab's own pages. Each layout keeps its own look in a `<style>` block, so it can be read (or deleted) on its own.
- `thumbs/`: index thumbnails (desktop captures).
- Browser storage, per visitor only: `lab-seen` (the binder checklist), `lab-dither` (the DITHER switch) and `lab-bar` (whether the LAB bar is folded).

## Taking a layout to the real site

1. Pick a homepage and/or project layout (or parts of several).
2. Move its `<style>` block into the shared CSS (`assets/css/home.css` for the homepage, `assets/css/theme.css` for project pages).
3. Write its markup into `index.html` and the seven `projects/*/index.html` pages as plain HTML, as they are now. The lab renders from `data.js` only so one file can show every project.
4. If it uses dithering, move `Lab.dither` and its helpers into a small `assets/js/dither.js`.

## Removing the lab

Delete the `projects/redesign-lab/` folder. Nothing else refers to it.
