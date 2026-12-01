/* ── Card placement lab ───────────────────────────────────────────────
   Moves the one .card-spot into the slot for the chosen variation, keeps
   the choice in ?v=, and lets the card open the vitrine (exhibition.js
   wires the vitrine to the hidden "View the card" button; the card just
   presses it). Keys [ and ] step between variations.                   */

(function () {
    'use strict';
    var VARIANTS = [
        { id: 'now', slot: 'entrance', name: 'Now', note: 'The current “View the card” button, for comparison.' },
        { id: 'a', slot: 'entrance', name: 'A · Beside the title', note: 'The entrance turns left-aligned and the card stands to the right of the title, leaning slightly. On a phone it sits under the summary.' },
        { id: 'b', slot: 'credits', name: 'B · On the credits rail', note: 'The entrance stays centred and quiet. The card heads the details column, next to the overview text, like an object on a label shelf.' },
        { id: 'c', slot: 'pocket', name: 'C · Corner pocket', note: 'A small card tucked into the bottom-right corner for the whole visit, mostly out of view. Hover or focus raises it. Scroll the rooms to see it stay.' },
        { id: 'd', slot: 'edge', name: 'D · Edge peek', note: 'The card hangs half off the right edge beside the title. Hover or focus slides it in. It scrolls away with the entrance.' },
        { id: 'e', slot: 'door', name: 'E · In the door strip', note: 'A tiny thumbnail in the top strip beside “Gallery 001”, like a ticket stub. The page itself is only the gallery.' }
    ];

    var body = document.body;
    var spot = document.querySelector('.card-spot');
    var dialog = document.getElementById('card-vitrine');
    var button = document.querySelector('.see-card');
    if (!spot) return;

    /* The card opens the vitrine by pressing the real button. */
    spot.addEventListener('click', function () { if (button) button.click(); });
    spot.addEventListener('keydown', function (e) {
        if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); spot.click(); }
    });
    // exhibition.js returns focus to the (hidden) button; send it to the card instead.
    if (dialog) dialog.addEventListener('close', function () {
        if (body.dataset.v !== 'now') spot.focus({ preventScroll: true });
    });

    /* The lab bar */
    var bar = document.createElement('nav');
    bar.className = 'lab-bar';
    bar.setAttribute('aria-label', 'Card placement variations');
    bar.innerHTML = '<div class="lab-row"><span class="lab-name">CARD LAB</span></div><p class="lab-note" aria-live="polite"></p>';
    var row = bar.querySelector('.lab-row');
    var note = bar.querySelector('.lab-note');
    var buttons = VARIANTS.map(function (v) {
        var b = document.createElement('button');
        b.type = 'button';
        b.textContent = v.id === 'now' ? 'Now' : v.id.toUpperCase();
        b.setAttribute('aria-label', v.name);
        b.addEventListener('click', function () { set(v.id); });
        row.appendChild(b);
        return b;
    });
    var fold = document.createElement('button');
    fold.type = 'button';
    fold.className = 'lab-fold';
    fold.textContent = '–';
    fold.setAttribute('aria-label', 'Hide the notes');
    fold.setAttribute('aria-expanded', 'true');
    fold.addEventListener('click', function () {
        var folded = bar.classList.toggle('is-folded');
        fold.textContent = folded ? '+' : '–';
        fold.setAttribute('aria-expanded', String(!folded));
        fold.setAttribute('aria-label', folded ? 'Show the notes' : 'Hide the notes');
    });
    row.appendChild(fold);
    body.appendChild(bar);
    // On a phone the notes take half the screen; start them folded.
    if (window.matchMedia && window.matchMedia('(max-width: 520px)').matches) fold.click();

    function set(id) {
        var v = VARIANTS.filter(function (x) { return x.id === id; })[0] || VARIANTS[1];
        body.dataset.v = v.id;
        var slot = document.querySelector('.slot[data-slot="' + v.slot + '"]');
        if (v.slot === 'entrance') slot.insertBefore(spot, button ? button.nextSibling : null);
        else slot.appendChild(spot);
        buttons.forEach(function (b, i) { b.setAttribute('aria-pressed', String(VARIANTS[i] === v)); });
        note.innerHTML = '<strong></strong>';
        note.firstChild.textContent = v.name;
        note.appendChild(document.createTextNode(v.note));
        try {
            var url = new URL(location.href);
            url.searchParams.set('v', v.id);
            history.replaceState(null, '', url);
        } catch (e) { /* file:// or old browser: the choice just isn't kept */ }
    }

    document.addEventListener('keydown', function (e) {
        if (e.key !== '[' && e.key !== ']') return;
        if (e.target.closest && e.target.closest('input, textarea, [contenteditable]')) return;
        if (dialog && dialog.open) return;
        var i = VARIANTS.map(function (x) { return x.id; }).indexOf(body.dataset.v);
        i = (i + (e.key === ']' ? 1 : -1) + VARIANTS.length) % VARIANTS.length;
        set(VARIANTS[i].id);
    });

    var start = null;
    try { start = new URLSearchParams(location.search).get('v'); } catch (e) { /* default */ }
    set(start || 'a');
})();
