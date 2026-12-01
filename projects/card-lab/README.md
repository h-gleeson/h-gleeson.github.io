# Card placement lab

Ways to show a project's card on its page without the "View the card" button. Nothing on the site links here, and the page is marked `noindex`.

`index.html` is a copy of the Palace page (`projects/palace/`) with its images pointed back at that folder. The card appears once; `card-lab.js` moves it into a different spot for each variation. Clicking the card still opens the vitrine with the Regular / Full art switch.

Open <http://localhost:8080/projects/card-lab/> with the preview server (`powershell -ExecutionPolicy Bypass -File tools/serve.ps1`). The **CARD LAB** bar (bottom left) switches variation, or press `[` and `]`. Add `?v=a` (or `now`, `b`, `c`, `d`, `e`) to link to one.

| | Variation | |
|---|---|---|
| Now | Current button | For comparison |
| A | Beside the title | Entrance turns left-aligned; the card stands to the right, leaning slightly |
| B | On the credits rail | Entrance unchanged; the card heads the details column next to the overview |
| C | Corner pocket | A small card tucked into the bottom-right corner for the whole visit; rises on hover |
| D | Edge peek | The card hangs half off the right edge beside the title; slides in on hover |
| E | In the door strip | A thumbnail in the top strip beside "Gallery 001" |

Styles for each are in `card-lab.css`, one block per variation.

## Taking one to the real site

1. Copy that variation's CSS block into `assets/css/exhibition.css`, changing `body[data-v="x"] ` to nothing.
2. In each of the seven project pages, put the card (the `.card-spot` markup from `index.html`) where that variation's slot is, and remove the `.see-card` button.
3. In `assets/js/exhibition.js`, open the vitrine from `.card-spot` instead of `.see-card`.

## Removing the lab

Delete the `projects/card-lab/` folder. Nothing else refers to it.
