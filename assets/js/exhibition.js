/* ── Exhibition project pages ─────────────────────────────────────────
   Load after cards.js. Three small jobs:

   1. Floor plan: highlights the room you're standing in.
   2. Vitrine: the card hanging off the page edge (.card-spot) opens the
      project's own card in a dialog, with a Regular / Full art switch and
      the same pointer tilt the homepage gives its raised card. Closes
      with ×, Esc or a click outside; focus goes back to the edge card.
   3. Card text: the homepage shrinks the text on every card by the same
      amount so the longest one fits (cards.js). To match it exactly,
      this reads the homepage's cards and runs the same measurement
      (until that arrives, it measures the cards on this page).        */

(function () {
    'use strict';
    var root = document.documentElement;

    function motionOff() {
        return window.SiteTheme ? window.SiteTheme.motionOff()
            : !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
    }

    /* 1 ── Floor plan */
    function initPlan() {
        var links = document.querySelectorAll('.plan a');
        if (!links.length || !('IntersectionObserver' in window)) return;
        var io = new IntersectionObserver(function (entries) {
            entries.forEach(function (e) {
                if (!e.isIntersecting) return;
                links.forEach(function (a) {
                    var on = a.getAttribute('href') === '#' + e.target.id;
                    a.classList.toggle('is-here', on);
                    if (on) a.setAttribute('aria-current', 'location'); else a.removeAttribute('aria-current');
                });
            });
        }, { rootMargin: '-45% 0px -45% 0px' });
        document.querySelectorAll('.room[id]').forEach(function (r) { io.observe(r); });
    }

    /* 2 ── Vitrine */
    function initVitrine() {
        var open = document.querySelector('.card-spot');
        var dialog = document.getElementById('card-vitrine');
        if (!open || !dialog || typeof dialog.showModal !== 'function') return;
        var card = dialog.querySelector('.card');
        var stage = dialog.querySelector('.vitrine-stage');
        open.hidden = false;

        // The card arrives face down and turns over.
        open.addEventListener('click', function () {
            dialog.showModal();
            if (window.SiteCards) window.SiteCards.reveal(card);
        });
        // The edge card is a <div role="button">: Enter and Space press it too.
        open.addEventListener('keydown', function (e) {
            if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); open.click(); }
        });
        dialog.querySelector('.vitrine-close').addEventListener('click', function () { dialog.close(); });
        // A click on the backdrop lands on the <dialog> itself.
        dialog.addEventListener('click', function (e) { if (e.target === dialog) dialog.close(); });
        dialog.addEventListener('close', function () { card.style.transform = ''; open.focus({ preventScroll: true }); });

        var buttons = dialog.querySelectorAll('.variant button');
        buttons.forEach(function (b) {
            b.addEventListener('click', function () {
                var full = b.getAttribute('data-v') === 'full';
                if (full === card.classList.contains('full-art')) return;
                buttons.forEach(function (x) { x.setAttribute('aria-pressed', String(x === b)); });
                // The card turns all the way round; the variant swaps while its back is showing.
                var swap = function () {
                    if (full && window.SiteCards) window.SiteCards.makeFullArt(card);
                    else card.classList.remove('full-art');
                };
                if (window.SiteCards) window.SiteCards.turn(card, swap); else swap();
            });
        });

        stage.addEventListener('pointermove', function (e) {
            if (e.pointerType === 'touch' || motionOff()) return;
            if (window.SiteCards) window.SiteCards.glare(card, e);
            var r = card.getBoundingClientRect();
            var px = (e.clientX - r.left) / r.width - 0.5, py = (e.clientY - r.top) / r.height - 0.5;
            card.style.transform = 'rotateY(' + (px * 9).toFixed(2) + 'deg) rotateX(' + (-py * 9).toFixed(2) + 'deg)';
        });
        stage.addEventListener('pointerleave', function () { card.style.transform = ''; });
    }

    /* 3 ── Card text, as on the homepage */
    var homeCards = null;
    function fit() {
        if (!window.SiteCards) return;
        var cards = homeCards || document.querySelectorAll('.card');
        if (!cards.length) return;
        root.classList.remove('card-text-overflow');
        var r = window.SiteCards.fitScale(cards);
        root.style.setProperty('--card-text', r.scale);
        root.classList.toggle('card-text-overflow', !r.fits);
    }
    function loadHomeCards() {
        var css = document.querySelector('link[href$="assets/css/cards.css"]');
        if (!css || !window.fetch || !window.DOMParser) return;
        var home = css.href.replace(/assets\/css\/cards\.css$/, '');
        fetch(home).then(function (res) { return res.ok ? res.text() : Promise.reject(res.status); }).then(function (html) {
            var doc = new DOMParser().parseFromString(html, 'text/html');
            var cards = Array.prototype.slice.call(doc.querySelectorAll('.card-rail .card'));
            if (!cards.length) return;
            // Text layout doesn't depend on the artwork; drop it so measuring
            // doesn't download twelve pictures.
            cards.forEach(function (c) { c.querySelectorAll('.card-art').forEach(function (a) { a.removeAttribute('style'); }); });
            homeCards = cards;
            fit();
        }).catch(function () { /* keep the local measurement */ });
    }

    function init() {
        initPlan();
        initVitrine();
        fit();
        loadHomeCards();
        if (document.fonts && document.fonts.ready) document.fonts.ready.then(fit);
        var t;
        window.addEventListener('resize', function () { clearTimeout(t); t = setTimeout(fit, 150); });
    }
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
    else init();
})();
