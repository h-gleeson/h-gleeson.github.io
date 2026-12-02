/* ── Card tricks (homepage) ────────────────────────────────────────────
   Livelier motion for the homepage cards, layered on top of cards.js
   without changing it (or how a card looks). Load after collection.js.

   It watches what cards.js does (a rail starting its deal, the grid
   switch) and what you do (clicking a card) and plays a trick then
   by adding a tk-* class from card-tricks.css for a moment:

   • Deck deal: when a section opens, the cards fly out of a stack in the
     middle, spinning, and flip face up as they land.
   • Pick tricks: a card that is clicked or tapped to pick it does a flip,
     a coin toss, a spin or a jelly bounce (Prev / Next, swiping and the
     keyboard pick quietly).
   • Hover wiggle: a card that isn't picked wags when pointed at.
   • Fidget: left alone, the picked card peeks, shimmies or hops.
   • Turn to open: opening a card turns it over and lifts it away.
   • Binder shuffle: "View all cards" and back, the cards travel.
   • Shuffle button: gather face down, riffle, deal out in a new order.

   Nothing plays while motion is off (the MOTION button or the system's
   reduced-motion setting); the Shuffle button hides then too. */

(function () {
    'use strict';

    var PICKS = ['tk-flip', 'tk-coin', 'tk-spin', 'tk-jelly'];
    var FIDGETS = ['tk-peek', 'tk-shimmy', 'tk-hop'];
    var ALL = PICKS.concat(FIDGETS, ['tk-wiggle', 'tk-exit']);
    var MS = { 'tk-flip': 900, 'tk-coin': 1000, 'tk-spin': 850, 'tk-jelly': 850, 'tk-peek': 1300, 'tk-shimmy': 800,
               'tk-hop': 600, 'tk-wiggle': 500, 'tk-exit': 560 };

    function motionOff() {
        if (window.SiteTheme) return window.SiteTheme.motionOff();
        return !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
    }
    function isOn() { return !motionOff(); }

    var ready = false;          // ignore the selection cards.js makes while starting up
    var lastInput = Date.now();
    ['pointerdown', 'keydown', 'wheel', 'scroll', 'touchstart'].forEach(function (t) {
        window.addEventListener(t, function () { lastInput = Date.now(); }, { passive: true, capture: true });
    });

    /* One trick at a time on a card: restart cleanly, tidy up after. */
    function play(card, cls) {
        ALL.forEach(function (c) { card.classList.remove(c); });
        void card.offsetWidth;
        card.classList.add(cls);
        clearTimeout(card._tk);
        card._tk = setTimeout(function () { card.classList.remove(cls); }, (MS[cls] || 800) + 60);
    }
    function busy(card) { return ALL.some(function (c) { return card.classList.contains(c); }); }
    function rand(a, b) { return a + Math.random() * (b - a); }

    function setupRail(rail) {
        var cards = Array.prototype.slice.call(rail.querySelectorAll('.card'));
        if (!cards.length) return;
        var wrap = rail.closest('.card-rail-wrap');
        var grid = function () { return rail.classList.contains('is-grid'); };
        var dealing = function () { return /tk-(dealing|gathering|riffling|redealing)/.test(rail.className); };

        /* Where the middle of the visible row is, from each card: the deal
           and the shuffle start every card there, stacked. */
        function aimAtMiddle() {
            // cards.js knows each card's slot and how far the cards are zoomed;
            // a translate inside a zoomed card is zoomed too, so divide it back out.
            var z = rail._cardZoom ? rail._cardZoom() : 1;
            var mid = rail.scrollLeft + rail.clientWidth / 2, far = rail.clientWidth / z;
            cards.forEach(function (c, i) {
                var at = rail._slotMiddle ? rail._slotMiddle(i) : c.offsetLeft + c.offsetWidth / 2;
                var dx = (mid - at) / z;
                c.style.setProperty('--tk-dx', Math.max(-far, Math.min(far, dx)).toFixed(0) + 'px');
                c.style.setProperty('--tk-rz', rand(-16, 16).toFixed(1) + 'deg');
                c.style.setProperty('--tk-jx', (i % 2 ? -1 : 1) * rand(4, 12).toFixed(0) + 'px');
            });
        }
        function stage(cls, stepMs, ms, then) {
            cards.forEach(function (c, i) { c.style.setProperty('--tk-delay', (i * stepMs) + 'ms'); });
            rail.classList.remove('tk-dealing', 'tk-gathering', 'tk-riffling', 'tk-redealing');
            void rail.offsetWidth;
            rail.classList.add(cls);
            clearTimeout(rail._tk);
            rail._tk = setTimeout(function () {
                if (then) then(); else rail.classList.remove(cls);
            }, (cards.length - 1) * stepMs + ms + 40);
        }

        /* ── Deck deal, in place of cards.js's own ─────────────────── */
        var hadDeal = false;
        new MutationObserver(function () {
            var has = rail.classList.contains('is-dealing');
            if (has && !hadDeal && isOn() && !grid() && rail.clientWidth) {
                aimAtMiddle();
                stage('tk-dealing', 100, 1450);
            }
            hadDeal = has;
        }).observe(rail, { attributes: true, attributeFilter: ['class'] });

        /* ── A card is clicked or tapped ───────────────────────────────
           Only a real click or tap on a card that isn't picked yet: Prev /
           Next, swiping and the keyboard pick cards quietly. Runs before
           cards.js's own click handler, so it can still tell the card
           wasn't picked; cards.js then picks it, and the trick follows. */
        var lastPick = '';
        rail.addEventListener('click', function (e) {
            var card = e.target.closest && e.target.closest('.card');
            if (!card || !ready || !isOn() || grid() || dealing()) return;
            if (e.detail === 0 || card.classList.contains('is-active')) return;   // keyboard, or a click that opens it
            setTimeout(function () {
                if (!card.classList.contains('is-active')) return;
                var options = PICKS.filter(function (p) { return p !== lastPick; });
                lastPick = options[Math.floor(Math.random() * options.length)];
                play(card, lastPick);
            }, 60);
        }, true);

        cards.forEach(function (card) {
            /* ── Hover wiggle ─────────────────────────────────────── */
            card.addEventListener('pointerenter', function (e) {
                if (e.pointerType === 'touch' || !isOn() || grid() || dealing()) return;
                if (card.classList.contains('is-active') || busy(card)) return;
                if (Date.now() - (card._tkHover || 0) < 900) return;
                card._tkHover = Date.now();
                play(card, 'tk-wiggle');
            });
        });

        /* ── Binder shuffle: travel between the row and the grid ───── */
        if (wrap) wrap.addEventListener('click', function (e) {
            if (!e.target.closest || !e.target.closest('.rail-all') || !isOn()) return;
            var before = cards.map(function (c) { return c.getBoundingClientRect(); });

            // cards.js switches the layout in its own click handler, just after this one
            requestAnimationFrame(function () {
                cards.forEach(function (c, i) {
                    var a = before[i], b = c.getBoundingClientRect();
                    var dx = a.left - b.left, dy = a.top - b.top;
                    if (Math.abs(dx) < 1 && Math.abs(dy) < 1) return;
                    if (c.animate) c.animate([
                        { translate: dx + 'px ' + dy + 'px', rotate: rand(-14, 14).toFixed(1) + 'deg' },
                        { translate: '0px 0px', rotate: '0deg' }
                    ], { duration: 700, delay: i * 40, easing: 'cubic-bezier(.2, .9, .3, 1.15)', fill: 'backwards' });
                });
            });
        }, true);

        /* ── Shuffle button ─────────────────────────────────────────────
           The order really changes, but the card elements stay put:
           cards.js keeps its own list of them for Prev / Next, the counter
           and the arrow keys, so moving them would muddle all three.
           Instead each slot takes on another card's contents (art, text,
           link, Full Art or not) while they're stacked face down. Nothing
           is saved; a reload deals them in the usual order. */
        function reorder() {
            var snap = cards.map(function (c) {
                return { html: c.innerHTML, href: c.getAttribute('href'),
                         full: c.classList.contains('full-art'), variant: c.getAttribute('data-variant') };
            });
            var order = cards.map(function (c, i) { return i; });
            do {
                for (var i = order.length - 1; i > 0; i--) {
                    var j = Math.floor(Math.random() * (i + 1)), t = order[i];
                    order[i] = order[j]; order[j] = t;
                }
            } while (order.length > 1 && order.every(function (o, i) { return o === i; }));
            cards.forEach(function (c, i) {
                var s = snap[order[i]];
                c.innerHTML = s.html;
                c.setAttribute('href', s.href);
                c.classList.toggle('full-art', s.full);
                if (s.variant === null) c.removeAttribute('data-variant'); else c.setAttribute('data-variant', s.variant);
                c.classList.add('art-in');   // every card is on show after the deal
            });
            // The HUD names the raised card; cards.js only updates it when the pick changes.
            var active = rail.querySelector('.card.is-active .card-title');
            var hudTitle = wrap && wrap.querySelector('.rail-title');
            if (active && hudTitle) hudTitle.textContent = active.textContent.trim();
            var live = wrap && wrap.querySelector('.rail-hud [aria-live]');
            if (live) live.textContent = 'Cards shuffled.';
        }

        rail._tkShuffle = function () {
            if (grid() || dealing() || motionOff()) return;
            aimAtMiddle();
            var n = cards.length;
            cards.forEach(function (c, i) { c.style.setProperty('--tk-jdelay', (i * 18) + 'ms'); });
            stage('tk-gathering', 30, 600, function () {
                reorder();   // face down and stacked: nobody sees the swap
                stage('tk-riffling', 0, 3 * 200 + n * 18, function () {
                    stage('tk-redealing', 80, 1100);
                });
            });
        };

        return {
            rail: rail,
            fidget: function () {
                if (grid() || dealing() || rail.matches(':hover')) return false;
                var card = rail.querySelector('.card.is-active');
                if (!card || busy(card)) return false;
                var r = card.getBoundingClientRect();
                if (r.bottom < 0 || r.top > innerHeight || r.right < 0 || r.left > innerWidth) return false;
                play(card, FIDGETS[Math.floor(Math.random() * FIDGETS.length)]);
                return true;
            }
        };
    }

    var rails = Array.prototype.slice.call(document.querySelectorAll('.card-rail')).map(setupRail).filter(Boolean);

    /* ── Fidget: every so often, when nobody's touched anything ────── */
    var nextFidget = Date.now() + rand(9000, 14000);
    setInterval(function () {
        if (!ready || !isOn() || document.hidden) return;
        if (Date.now() < nextFidget || Date.now() - lastInput < 6000) return;
        nextFidget = Date.now() + rand(9000, 15000);
        for (var i = 0; i < rails.length; i++) if (rails[i].fidget()) break;
    }, 1000);

    function syncShuffle() {
        document.querySelectorAll('.tk-shuffle').forEach(function (b) { b.hidden = motionOff(); });
    }

    function boot() {
        /* ── Turn to open ─────────────────────────────────────────────
           Registered after collection.js's click handler, so it has
           already ticked the card off before this holds the link back. */
        document.addEventListener('click', function (e) {
            var card = e.target.closest && e.target.closest('.card-rail a.card[href]');
            if (!card || e.defaultPrevented || !isOn()) return;   // a card being picked, not opened
            if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || card.target === '_blank') return;
            e.preventDefault();
            play(card, 'tk-exit');
            setTimeout(function () { location.href = card.href; }, 500);
        });
        window.addEventListener('pageshow', function (e) {
            if (e.persisted) document.querySelectorAll('.card.tk-exit').forEach(function (c) { c.classList.remove('tk-exit'); });
        });

        /* ── Shuffle buttons, beside Prev / Next (cards.js made those) */
        rails.forEach(function (r) {
            var controls = r.rail.closest('.card-rail-wrap') && r.rail.closest('.card-rail-wrap').querySelector('.rail-controls');
            if (!controls) return;
            var b = document.createElement('button');
            b.type = 'button';
            b.className = 'rail-btn tk-shuffle';
            b.textContent = 'Shuffle';
            b.setAttribute('aria-label', 'Shuffle the ' + (r.rail.getAttribute('aria-label') || '') + ' cards');
            b.addEventListener('click', function () { r.rail._tkShuffle(); });
            var all = controls.querySelector('.rail-all');
            controls.insertBefore(b, all);
        });

        syncShuffle();
        // The MOTION button: hide or show the Shuffle buttons straight away.
        document.addEventListener('click', function (e) {
            if (e.target.closest && e.target.closest('#motion-toggle')) setTimeout(syncShuffle, 0);
        });
        setTimeout(function () { ready = true; }, 600);
    }

    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
    else boot();
})();
