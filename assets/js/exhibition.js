/* ── Exhibition project pages ─────────────────────────────────────────
   Load after cards.js. Four small jobs:

   1. Image numbers: fills in the one you're looking at.
   2. Vitrine: the card hanging off the page edge (.card-spot) opens the
      project's own card in a dialog, with a Regular / Full art switch and
      the same pointer tilt the homepage gives its raised card. Closes
      with ×, Esc or a click outside; focus goes back to the edge card.
   3. Card text: the homepage shrinks the text on every card by the same
      amount so the longest one fits (cards.js). To match it exactly,
      this reads the homepage's cards and runs the same measurement
      (until that arrives, it measures the cards on this page).
   4. More projects: puts every other project's homepage card at the end
      of the page (from the same read of the homepage).                 */

(function () {
    'use strict';
    var root = document.documentElement;

    function motionOff() {
        return window.SiteTheme ? window.SiteTheme.motionOff()
            : !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
    }

    /* 1 ── Image numbers: fill in the one you're looking at. The column
       sits halfway down the screen (exhibition.css centres it from --n);
       a long one scrolls (sideways, on a phone), so keep the filled-in
       number in view. */
    function initPlan() {
        var links = document.querySelectorAll('.plan a');
        if (!links.length) return;
        document.querySelector('.plan').style.setProperty('--n', links.length);
        if (!('IntersectionObserver' in window)) return;
        var row = document.querySelector('.plan ol');
        function show(a) {
            if (!row) return;
            var how = motionOff() ? 'auto' : 'smooth';
            if (row.scrollHeight > row.clientHeight) {
                row.scrollTo({ top: Math.max(0, a.offsetTop - (row.clientHeight - a.offsetHeight) / 2), behavior: how });
            } else if (row.scrollWidth > row.clientWidth) {
                row.scrollTo({ left: Math.max(0, a.offsetLeft - (row.clientWidth - a.offsetWidth) / 2), behavior: how });
            }
        }
        var io = new IntersectionObserver(function (entries) {
            entries.forEach(function (e) {
                if (!e.isIntersecting) return;
                links.forEach(function (a) {
                    var on = a.getAttribute('href') === '#' + e.target.id;
                    a.classList.toggle('is-here', on);
                    if (on) { a.setAttribute('aria-current', 'location'); show(a); } else a.removeAttribute('aria-current');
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
    /* 4 ── More projects: copies of the homepage's project cards, minus
       this one, at the end of the page. Paths in the homepage are relative
       to it, so links and art are made absolute against it. */
    function showMore(homeCards, home) {
        var box = document.querySelector('.more-cards');
        if (!box) return;
        var clean = function (p) { return p.replace(/index\.html$/, '').replace(/\/+$/, ''); };
        var here = clean(location.pathname);
        homeCards.forEach(function (src) {
            var href = src.getAttribute('href');
            if (!href || !/(^|\/)projects\//.test(href)) return;   // project cards only, not writing
            var url = new URL(href, home);
            if (clean(url.pathname) === here) return;
            var card = document.importNode(src, true);
            card.href = url.href;
            card.removeAttribute('id');
            card.classList.remove('is-active', 'full-art');
            card.setAttribute('data-variant', 'regular');
            var title = card.querySelector('.card-title');
            if (title) card.setAttribute('aria-label', title.textContent.trim());
            card.querySelectorAll('.card-art').forEach(function (el) {
                ['--art', '--art-full'].forEach(function (prop) {
                    var m = (el.style.getPropertyValue(prop) || '').match(/url\(\s*(['"]?)(.*?)\1\s*\)/);
                    if (m) el.style.setProperty(prop, 'url("' + new URL(m[2], home).href + '")');
                });
            });
            if (window.SiteCards) window.SiteCards.addBack(card);
            box.appendChild(card);
        });
        if (box.children.length) box.hidden = false;
    }

    function loadHomeCards() {
        var css = document.querySelector('link[href$="assets/css/cards.css"]');
        if (!css || !window.fetch || !window.DOMParser) return;
        var home = css.href.replace(/assets\/css\/cards\.css$/, '');
        fetch(home).then(function (res) { return res.ok ? res.text() : Promise.reject(res.status); }).then(function (html) {
            var doc = new DOMParser().parseFromString(html, 'text/html');
            var cards = Array.prototype.slice.call(doc.querySelectorAll('.card-rail .card'));
            if (!cards.length) return;
            showMore(cards, home);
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
