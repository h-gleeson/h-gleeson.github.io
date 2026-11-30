/* ── Your collection ──────────────────────────────────────────────────
   Remembers, in this browser only (localStorage "seen-cards"), which
   cards' pages a visitor has opened, so the homepage binder can tick
   them off.

   • Any page that loads this script counts as opened (project pages do).
   • On the homepage it also:
       – builds the checklist (#checklist) from the cards in the rails, so
         adding a card to index.html adds it to the checklist too;
       – fills the progress bar (#progress, #progress-text) for #projects;
       – ticks a card off when its card, checklist line or any other link
         to it is clicked;
       – makes every [data-rip] button open the pack, by pressing the real
         #rip-pack trigger (and shows them only when pack.js shows it).
   Pages are keyed by their path from the site root, e.g. "projects/palace". */

(function () {
    'use strict';
    var KEY = 'seen-cards';

    function keyOf(href) {
        try {
            var u = new URL(href, document.baseURI);
            if (u.origin !== location.origin) return '';
            return decodeURIComponent(u.pathname).replace(/^\/+/, '').replace(/index\.html?$/i, '').replace(/\/+$/, '');
        } catch (e) { return ''; }
    }
    function seen() {
        try { return JSON.parse(localStorage.getItem(KEY) || '[]'); } catch (e) { return []; }
    }
    function mark(key) {
        if (!key) return;
        var s = seen();
        if (s.indexOf(key) >= 0) return;
        s.push(key);
        try { localStorage.setItem(KEY, JSON.stringify(s)); } catch (e) { /* private mode: not remembered */ }
    }

    window.SiteCollection = { seen: seen, mark: mark, keyOf: keyOf };

    var here = keyOf(location.href);
    if (here) mark(here);   // the homepage's key is "" and is never stored

    function esc(s) {
        return String(s).replace(/[&<>"']/g, function (c) { return '&#' + c.charCodeAt(0) + ';'; });
    }

    function initHome() {
        var list = document.getElementById('checklist');
        if (!list) return;

        var SECTIONS = [['projects', 'P', 'Project'], ['writing', 'W', 'Writing'], ['experiments', 'X', 'Experiment']];
        var rows = [];
        SECTIONS.forEach(function (s) {
            document.querySelectorAll('#' + s[0] + ' .card-rail a.card').forEach(function (card) {
                var title = card.querySelector('.card-title');
                var index = card.querySelector('.card-index');
                rows.push({
                    key: keyOf(card.getAttribute('href')),
                    href: card.getAttribute('href'),
                    num: s[1] + (index ? index.textContent.trim() : ''),
                    title: title ? title.textContent.trim() : '',
                    kind: s[2],
                    project: s[0] === 'projects'
                });
            });
        });

        function render() {
            var got = seen();
            var has = function (r) { return got.indexOf(r.key) >= 0; };
            list.innerHTML = rows.map(function (r) {
                var on = has(r);
                return '<li><a href="' + esc(r.href) + '"' + (on ? ' class="is-seen"' : '') + '>' +
                    '<span class="cl-box" aria-hidden="true"></span><span class="cl-num">' + esc(r.num) + '</span>' +
                    '<span class="cl-title">' + esc(r.title) + (on ? '<span class="visually-hidden"> (opened)</span>' : '') + '</span>' +
                    '<span class="cl-kind">' + esc(r.kind) + '</span></a></li>';
            }).join('');

            var projects = rows.filter(function (r) { return r.project; });
            var opened = rows.filter(has).length;
            var count = document.getElementById('checklist-count');
            if (count) count.textContent = opened + ' / ' + rows.length + ' opened';
            var badge = document.getElementById('collection-count');
            if (badge) badge.innerHTML = '<span aria-hidden="true">' + opened + '/' + rows.length + '</span>' +
                '<span class="visually-hidden">, ' + opened + ' of ' + rows.length + ' opened</span>';
            var bar = document.getElementById('progress');
            if (bar) bar.innerHTML = projects.map(function (r) { return '<i' + (has(r) ? ' class="on"' : '') + '></i>'; }).join('');
            var text = document.getElementById('progress-text');
            if (text) text.innerHTML = '<b>' + projects.filter(has).length + '</b> of ' + projects.length + ' projects opened';
        }
        render();
        // Coming back with the browser's Back button shows the page from
        // memory; redraw so what was just opened is ticked.
        window.addEventListener('pageshow', function (e) { if (e.persisted) render(); });

        document.addEventListener('click', function (e) {
            var a = e.target.closest && e.target.closest('a[href]');
            if (!a || e.defaultPrevented) return;   // a rail card that was only being selected
            var k = keyOf(a.getAttribute('href'));
            if (rows.some(function (r) { return r.key === k; })) mark(k);
        });
    }

    function initRip() {
        var trigger = document.getElementById('rip-pack');
        var extras = document.querySelectorAll('[data-rip]');
        if (!trigger || !extras.length) return;
        extras.forEach(function (b) {
            b.addEventListener('click', function () { if (!trigger.hidden) trigger.click(); });
        });
        var sync = function () { extras.forEach(function (b) { b.hidden = trigger.hidden; }); };
        sync();
        if (window.MutationObserver) new MutationObserver(sync).observe(trigger, { attributes: true, attributeFilter: ['hidden'] });
    }

    /* "My collection" in the top bar: shows / hides the checklist panel.
       Closes with the button again, Esc (focus back on the button), or a
       click anywhere outside it. */
    function initDropdown() {
        var btn = document.getElementById('collection-toggle');
        var panel = document.getElementById('collection-panel');
        if (!btn || !panel) return;
        btn.hidden = false;
        function set(open, focusBack) {
            panel.hidden = !open;
            btn.setAttribute('aria-expanded', String(open));
            if (!open && focusBack) btn.focus();
        }
        btn.addEventListener('click', function () { set(panel.hidden); });
        document.addEventListener('keydown', function (e) {
            if (e.key === 'Escape' && !panel.hidden) set(false, panel.contains(document.activeElement) || document.activeElement === btn);
        });
        document.addEventListener('click', function (e) {
            if (!panel.hidden && !panel.contains(e.target) && !btn.contains(e.target)) set(false);
        });
        // Coming back with Back shows the page as it was left; start closed.
        window.addEventListener('pageshow', function (e) { if (e.persisted) set(false); });
    }

    function init() { initHome(); initDropdown(); initRip(); }
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
    else init();
})();
