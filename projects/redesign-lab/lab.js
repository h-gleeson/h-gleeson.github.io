/* ── Redesign lab: shared helpers ──────────────────────────────────────
   Used only by the layout experiments in this folder; the live site never
   loads it. Load it in <head> after theme-init.js and data.js.

   • Lab.cardHTML / Lab.mountRails / Lab.mountPack write the homepage card
     and pack markup exactly as index.html has it, so cards.css, cards.js
     and pack.js work unchanged. The cards themselves are never restyled.
   • Lab.project() is the project picked with ?p=slug (Palace by default),
     read from data.js, which is a snapshot of the real project pages.
   • Lab.dither() lays a 1-bit dithered canvas over a real <img>. The image
     stays in the page (alt text, srcset, full-size link); the canvas is
     decoration and lifts away on hover, focus or tap.
   • The LAB bar (bottom left) flips between layouts ([ and ] keys too) and
     projects. It lives in a shadow root so no layout can restyle it.
   • ?theme=light / ?theme=dark previews a mode without saving it.       */

(function () {
    'use strict';

    var D = window.LAB_DATA;
    var root = document.documentElement;
    var params = new URLSearchParams(location.search);

    /* ── The experiments ───────────────────────────────────────────── */
    var LAYOUTS = {
        home: [
            { file: 'home-01-hgos.html', name: 'HG-OS', pair: 'project-01-terminal.html',
              note: 'A 1-bit desktop. Each section is a window; the menu bar holds the nav, MODE, MOTION and a live clock.' },
            { file: 'home-02-binder.html', name: 'Collector’s binder', pair: 'project-02-card-spec.html',
              note: 'The site as a trading-card set: set header, binder-tab sections, a checklist card that ticks off projects you’ve opened.' },
            { file: 'home-03-swiss.html', name: 'Swiss dither', pair: 'project-03-swiss.html',
              note: 'Very minimal. A giant name, one dithered strip of card art, numbered sections and a lot of empty space.' },
            { file: 'home-04-arcade.html', name: 'Arcade', pair: 'project-05-arcade.html',
              note: 'Over the top: a title screen, PRESS START, a ticker, mode-select sections and a high-score contact table.' },
            { file: 'home-05-drawing-set.html', name: 'Drawing set', pair: 'project-04-drawing-set.html',
              note: 'The homepage as an architectural cover sheet: title block, sheet index, grid paper and a north arrow.' },
            { file: 'home-06-teletext.html', name: 'Teletext', pair: 'project-07-viewfinder.html',
              note: 'A broadcast page: block-mosaic name, page numbers, a coloured fastext bar, all on a strict character grid.' }
        ],
        project: [
            { file: 'project-01-terminal.html', name: 'Terminal', pair: 'home-01-hgos.html',
              note: 'Windows and a file viewer. Specs read like a terminal listing; each image opens dithered and develops on hover or tap.' },
            { file: 'project-02-card-spec.html', name: 'Card spec sheet', pair: 'home-02-binder.html',
              note: 'The project’s own card leads the page (with a full-art toggle). Details become card stats, the text becomes rules text.' },
            { file: 'project-03-swiss.html', name: 'Swiss dither', pair: 'home-03-swiss.html',
              note: 'One column, huge title, a horizontal spec table, 1-bit images that develop in place, figure numbers in the margin.' },
            { file: 'project-04-drawing-set.html', name: 'Drawing set', pair: 'home-05-drawing-set.html',
              note: 'Every image is a drawing sheet with its own title block. Text becomes numbered general notes; a sheet index follows you.' },
            { file: 'project-05-arcade.html', name: 'Arcade stage', pair: 'home-04-arcade.html',
              note: 'Stage title screen, character stats, RPG dialogue boxes for the description, a score HUD and a CONTINUE? screen.' },
            { file: 'project-06-zine.html', name: 'Photocopy zine', pair: '',
              note: 'Ransom-note title made from every font in the kit, taped-in halftone images and the details printed as a receipt.' },
            { file: 'project-07-viewfinder.html', name: 'Viewfinder', pair: 'home-06-teletext.html',
              note: 'One image per screen inside a camera viewfinder: brackets, crosshair, REC and a live frame counter.' },
            { file: 'project-08-exhibition.html', name: 'Exhibition', pair: '',
              note: 'The calm one. A wall text, then each image hung with a museum label beside it. Room numbers instead of figure numbers.' },
            { file: 'project-09-contact-sheet.html', name: 'Contact sheet', pair: '',
              note: 'A film slate for the details and every image as a frame on a contact sheet, opening in a light-table viewer.' },
            { file: 'project-10-dissolve.html', name: 'Dither dissolve', pair: '',
              note: 'Scrollytelling: a pinned screen that dissolves pixel by pixel into the next image as you read down the captions.' }
        ]
    };

    /* ── Small utilities ───────────────────────────────────────────── */
    var ESC = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
    function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return ESC[c]; }); }
    function abs(u) { return new URL(u, location.href).href; }
    function pad(n, w) { n = String(n); while (n.length < (w || 2)) n = '0' + n; return n; }
    function store(kind, key, value) {
        try {
            var s = kind === 'session' ? sessionStorage : localStorage;
            if (value === undefined) return s.getItem(key);
            if (value === null) s.removeItem(key); else s.setItem(key, value);
        } catch (e) { /* storage blocked: the lab still works, it just forgets */ }
        return null;
    }
    function motionOff() { return window.SiteTheme ? window.SiteTheme.motionOff() : false; }

    var file = decodeURIComponent(location.pathname.split('/').pop() || 'index.html');
    function find(f) {
        for (var kind in LAYOUTS) {
            for (var i = 0; i < LAYOUTS[kind].length; i++) {
                if (LAYOUTS[kind][i].file === f) return { kind: kind, index: i, layout: LAYOUTS[kind][i] };
            }
        }
        return null;
    }
    var here = find(file);

    /* Preview a colour mode without saving it (handy for side-by-sides). */
    var themeParam = params.get('theme');
    if (themeParam === 'light') root.classList.add('light-mode');
    if (themeParam === 'dark') root.classList.remove('light-mode');

    /* ── Projects ──────────────────────────────────────────────────── */
    var projects = D.projects.map(function (p, i) {
        p.number = i + 1;
        p.figures.forEach(function (f, n) {
            var m = (f.fullText || '').match(/\(([^)]*)\)/);
            var parts = m ? m[1].split(',') : [];
            f.number = n + 1;
            f.dims = parts[0] ? parts[0].trim() : f.width + ' × ' + f.height;
            f.size = parts[1] ? parts[1].trim() : '';
        });
        p.year = infoText(p, 'Year');
        p.location = infoText(p, 'Location');
        return p;
    });
    function infoText(p, label) {
        for (var i = 0; i < p.info.length; i++) {
            if (p.info[i].label === label) return p.info[i].values.map(function (v) { return v.text; }).join(', ');
        }
        return '';
    }
    function bySlug(s) {
        for (var i = 0; i < projects.length; i++) if (projects[i].slug === s) return projects[i];
        return null;
    }
    var chosen = bySlug(params.get('p'));
    if (chosen) store('session', 'lab-project', chosen.slug);
    else chosen = bySlug(store('session', 'lab-project')) || projects[0];

    function project() { return chosen; }
    function neighbour(p, step) { return projects[(projects.indexOf(p) + step + projects.length) % projects.length]; }
    /* Link to another project in the same layout. */
    function projectHref(p, f) { return (f || file) + '?p=' + encodeURIComponent(p.slug); }
    /* "All projects": the paired homepage layout if there is one, otherwise the lab index. */
    function backHref() { return here && here.layout.pair && here.kind === 'project' ? here.layout.pair + '#projects' : './'; }

    /* ── Cards: the exact homepage markup ──────────────────────────── */
    function cardHTML(c, o) {
        o = o || {};
        var tag = o.tag || 'a';
        var title = o.titleTag || 'h3';
        var art = "--art: url('" + abs(c.art) + "')" + (c.artFull ? "; --art-full: url('" + abs(c.artFull) + "')" : '');
        return '<' + tag + (tag === 'a' ? ' href="' + esc(o.href != null ? o.href : c.href) + '"' : '') +
            ' class="card' + (o.cls ? ' ' + o.cls : '') + '"' + (o.attrs || '') + '>' +
            '<div class="card-art" style="' + esc(art) + '"></div>' +
            '<div class="card-head"><' + title + ' class="card-title">' + esc(c.title) + '</' + title + '></div>' +
            '<div class="card-type"><span class="card-type-label">' + esc(c.type) + '</span><span class="card-index">' + esc(c.index) + '</span></div>' +
            '<div class="card-body"><p class="card-desc">' + esc(c.desc) + '</p></div>' +
            '<div class="card-foot"><span>' + esc(c.foot) + '</span><span class="card-cta">' + esc(o.cta || 'OPEN →') + '</span></div>' +
            '</' + tag + '>';
    }

    /* Where a homepage card goes: project cards open the paired project
       layout (so a homepage and its project page can be judged together);
       writing and experiment cards open the real pages. */
    function cardHref(c, pairFile) {
        if (c.slug && pairFile) return pairFile + '?p=' + encodeURIComponent(c.slug);
        return c.href;
    }

    function railHTML(key, o) {
        o = o || {};
        var s = D.sections[key];
        var pairFile = o.pair !== undefined ? o.pair : (here && here.kind === 'home' ? here.layout.pair : '');
        return '<div class="card-rail-wrap">' +
            '<div class="rail-hud"><span>CARD <span class="rail-now">01</span> / ' + pad(s.cards.length) + '</span><span class="rail-title"></span></div>' +
            '<div class="card-rail" role="group" aria-label="' + esc(s.label) + '">' +
            s.cards.map(function (c) { return cardHTML(c, { href: cardHref(c, pairFile) }); }).join('') +
            '</div></div>';
    }

    /* Fill every [data-rail="projects|writing|experiments"] with a rail.
       Call before cards.js and pack.js load. */
    function mountRails(o) {
        document.querySelectorAll('[data-rail]').forEach(function (el) {
            el.innerHTML = railHTML(el.getAttribute('data-rail'), o);
        });
    }

    var PACK = '<dialog id="pack-dialog" class="pack-dialog" aria-labelledby="pack-heading">' +
        '<header class="pack-bar"><h2 id="pack-heading">Project pack</h2><button type="button" class="pack-close" aria-label="Close pack">×</button></header>' +
        '<div class="pack-stage">' +
        '<div class="pack-sealed"><div class="pack-wrapper" aria-hidden="true">' +
        '<div class="pack-lid"><span>Henry Gleeson</span><b>HG / 01</b></div>' +
        '<div class="pack-print"><div class="pack-illustration"></div><strong>Project<br>Pack<span>!!</span></strong><div class="pack-imprint"><span>6 project cards</span><i></i></div></div>' +
        '<div class="pack-seam"><i></i><span>››</span></div></div>' +
        '<p class="pack-hint">Slide across the top seam to rip it open <span aria-hidden="true">→</span></p>' +
        '<button class="pack-text-button" type="button" id="pack-open">Open pack</button></div>' +
        '<div class="pack-reveal" hidden><p class="pack-counter" aria-live="polite" aria-atomic="true"></p>' +
        '<div class="pack-stack"><div class="pack-face"></div><button class="pack-advance" type="button"></button></div>' +
        '<a class="pack-project-link">Open project <span aria-hidden="true">↗</span></a></div>' +
        '<div class="pack-collection" hidden><h3>Your six cards</h3><ol class="pack-list"></ol>' +
        '<button class="pack-again" type="button">Rip another pack <span aria-hidden="true">↗</span></button></div>' +
        '</div></dialog>';

    /* The pack dialog, as on the homepage. Extra [data-rip] buttons open it
       too, by pressing the real #rip-pack trigger. */
    function mountPack() {
        if (!document.getElementById('pack-dialog')) document.body.insertAdjacentHTML('beforeend', PACK);
        document.querySelectorAll('[data-rip]').forEach(function (b) {
            b.addEventListener('click', function () {
                var t = document.getElementById('rip-pack');
                if (t && !t.hidden) t.click();
            });
        });
        // pack.js shows #rip-pack when the pack can open; mirror that on the extras.
        var trigger = document.getElementById('rip-pack');
        if (trigger && window.MutationObserver) {
            var sync = function () {
                document.querySelectorAll('[data-rip]').forEach(function (b) { b.hidden = trigger.hidden; });
            };
            sync();
            new MutationObserver(sync).observe(trigger, { attributes: true, attributeFilter: ['hidden'] });
        }
    }

    function mountHome(o) {
        mountRails(o);
        mountPack();
    }

    /* A project's own card on its page: decorative copy, pinned to the
       regular variant (cards.js would otherwise roll it), text scaled
       exactly as the homepage scales it. */
    function projectCardHTML(p, o) {
        o = o || {};
        return cardHTML(p.card, {
            tag: o.href ? 'a' : 'div',
            href: o.href,
            titleTag: o.href ? 'h3' : 'p',
            cls: 'art-in' + (o.cls ? ' ' + o.cls : ''),
            attrs: ' data-variant="regular"' + (o.href ? '' : ' aria-hidden="true"') + (o.attrs || ''),
            cta: o.cta
        });
    }
    var fitDone = false;
    function fitCards() {
        if (fitDone || !window.SiteCards) return;
        var all = [];
        ['projects', 'writing', 'experiments'].forEach(function (k) {
            D.sections[k].cards.forEach(function (c) {
                var tmp = document.createElement('div');
                tmp.innerHTML = cardHTML(c);
                all.push(tmp.firstChild);
            });
        });
        var run = function () {
            var r = window.SiteCards.fitScale(all);
            root.style.setProperty('--card-text', r.scale);
            root.classList.toggle('card-text-overflow', !r.fits);
        };
        run();
        if (document.fonts && document.fonts.ready) document.fonts.ready.then(run);
        fitDone = true;
    }
    /* Toggle a card between its regular and full-art variants. */
    function setFullArt(card, on) {
        if (on && window.SiteCards) window.SiteCards.makeFullArt(card);
        else card.classList.remove('full-art');
    }

    /* ── Project content ───────────────────────────────────────────── */
    function imgHTML(f, o) {
        o = o || {};
        return '<img src="' + esc(f.src) + '"' + (f.srcset ? ' srcset="' + esc(f.srcset) + '"' : '') +
            ' sizes="' + esc(o.sizes || '100vw') + '" width="' + f.width + '" height="' + f.height + '"' +
            ' alt="' + esc(f.alt) + '"' + (o.lead ? ' fetchpriority="high"' : ' loading="lazy" decoding="async"') +
            (o.imgAttrs || '') + '>';
    }
    function fullLinkHTML(f, o) {
        o = o || {};
        if (!f.full) return '';
        var meta = o.meta === false ? '' : [f.dims, f.size].filter(Boolean).join(', ');
        return '<a class="' + (o.cls || 'full-link') + '" href="' + esc(f.full) + '">' + (o.label || 'Full size') +
            '<span class="visually-hidden">: ' + esc(f.caption.replace(/\.$/, '')) + '</span>' +
            (meta ? ' (' + esc(meta) + ')' : '') + '</a>';
    }
    function figureHTML(f, o) {
        o = o || {};
        var cls = 'project-figure' + (f.portrait ? ' portrait' : '') + (o.lead ? ' project-lead' : '') + (o.cls ? ' ' + o.cls : '');
        var cap = o.caption === false ? '' :
            '<figcaption>' + (o.capBefore || '') + '<span>' + esc(f.caption) + '</span> ' + fullLinkHTML(f, o.link) + (o.capAfter || '') + '</figcaption>';
        return '<figure class="' + cls + '"' + (o.attrs || '') + '>' + (o.before || '') + imgHTML(f, o) + (o.afterImg || '') + cap + (o.after || '') + '</figure>';
    }
    function valueHTML(v) {
        return v.href ? '<a href="' + esc(v.href) + '" target="_blank" rel="noopener noreferrer">' + esc(v.text) + '</a>' : esc(v.text);
    }
    function infoValuesHTML(block, sep) {
        return block.values.map(valueHTML).join(sep == null ? '<br>' : sep);
    }
    /* Description paragraphs. `heading` wraps the bold lead-in titles. */
    function descHTML(p, o) {
        o = o || {};
        var h = o.heading || 'h3';
        return p.description.map(function (d) {
            return (d.heading ? '<' + h + ' class="' + (o.headingCls || 'desc-heading') + '">' + esc(d.heading) + '</' + h + '>' : '') +
                '<p' + (o.pCls ? ' class="' + o.pCls + '"' : '') + '>' + d.html + '</p>';
        }).join('');
    }
    function setTitle(p) {
        document.title = p.title + ' — ' + (here ? here.layout.name : 'Lab') + ' · Redesign lab';
    }

    /* "Seen" projects, for the binder's checklist. */
    function seen() {
        try { return JSON.parse(store('local', 'lab-seen') || '[]'); } catch (e) { return []; }
    }
    function markSeen(slug) {
        var s = seen();
        if (s.indexOf(slug) < 0) { s.push(slug); store('local', 'lab-seen', JSON.stringify(s)); }
    }

    /* ── Dither ────────────────────────────────────────────────────────
       Lab.dither(img, { cell, mode, contrast, brightness, gamma, lines, invert, reveal })
       Draws `img` at 1/cell resolution, dithers it to two colours and lays
       the result over the image. Colours come from --dither-hi (bright
       pixels) and --dither-lo (dark pixels) on the image's figure, so each
       layout sets them per colour mode; they're redrawn on MODE changes.
       --dither-invert: 1 swaps which pixels count as bright (drawings on
       white paper read as glowing lines on a dark screen).
       reveal: 'hover' (default: hover, focus or tap lifts it), 'none'.  */

    var BAYER = [0, 32, 8, 40, 2, 34, 10, 42, 48, 16, 56, 24, 50, 18, 58, 26, 12, 44, 4, 36, 14, 46, 6, 38,
        60, 28, 52, 20, 62, 30, 54, 22, 3, 35, 11, 43, 1, 33, 9, 41, 51, 19, 59, 27, 49, 17, 57, 25,
        15, 47, 7, 39, 13, 45, 5, 37, 63, 31, 55, 23, 61, 29, 53, 21];

    function parseColour(css) {
        var c = document.createElement('canvas').getContext('2d');
        c.fillStyle = '#000';
        c.fillStyle = css;
        var v = c.fillStyle;
        if (v[0] === '#') return [parseInt(v.slice(1, 3), 16), parseInt(v.slice(3, 5), 16), parseInt(v.slice(5, 7), 16), 255];
        var m = v.match(/[\d.]+/g) || [0, 0, 0, 1];
        return [+m[0], +m[1], +m[2], Math.round((m[3] == null ? 1 : +m[3]) * 255)];
    }

    /* Luminance (0–1) of `img` drawn at w×h. Alpha is laid on white. */
    function luminance(img, w, h) {
        var c = document.createElement('canvas');
        c.width = w; c.height = h;
        var x = c.getContext('2d', { willReadFrequently: true });
        x.fillStyle = '#fff';
        x.fillRect(0, 0, w, h);
        x.drawImage(img, 0, 0, w, h);
        var px = x.getImageData(0, 0, w, h).data;   // throws if the image is cross-origin
        var lum = new Float32Array(w * h);
        for (var i = 0, j = 0; i < lum.length; i++, j += 4) {
            lum[i] = (0.2126 * px[j] + 0.7152 * px[j + 1] + 0.0722 * px[j + 2]) / 255;
        }
        return lum;
    }

    /* 1-bit pattern: 1 = bright pixel. */
    function bits(lum, w, h, o) {
        var n = lum.length, out = new Uint8Array(n), v = new Float32Array(n);
        var k = o.contrast == null ? 1.15 : o.contrast, b = o.brightness || 0, g = o.gamma || 1;
        // `lines` (0–1): on drawings on white paper, thicken thin dark lines
        // so they survive at low resolution. Photos are left alone.
        if (!o.gamma && o.lines && o.paper) g = o.invert ? 1 / (1 + o.lines * 2) : 1 + o.lines * 2;
        for (var i = 0; i < n; i++) {
            var l = (lum[i] - 0.5) * k + 0.5 + b;
            if (o.invert) l = 1 - l;
            // gamma < 1 lifts faint values, so hairlines survive the 1-bit step
            v[i] = g === 1 ? l : Math.pow(Math.max(0, Math.min(1, l)), g);
        }
        var x, y, i2;
        if (o.mode === 'bayer') {
            for (y = 0; y < h; y++) for (x = 0; x < w; x++) {
                i2 = y * w + x;
                out[i2] = v[i2] > (BAYER[(y & 7) * 8 + (x & 7)] + 0.5) / 64 ? 1 : 0;
            }
            return out;
        }
        // Atkinson (default) or Floyd–Steinberg error diffusion
        var floyd = o.mode === 'floyd';
        for (y = 0; y < h; y++) for (x = 0; x < w; x++) {
            i2 = y * w + x;
            var old = v[i2], nw = old < 0.5 ? 0 : 1, e = old - nw;
            out[i2] = nw;
            if (floyd) {
                if (x + 1 < w) v[i2 + 1] += e * 7 / 16;
                if (y + 1 < h) {
                    if (x > 0) v[i2 + w - 1] += e * 3 / 16;
                    v[i2 + w] += e * 5 / 16;
                    if (x + 1 < w) v[i2 + w + 1] += e / 16;
                }
            } else {
                e /= 8;
                if (x + 1 < w) v[i2 + 1] += e;
                if (x + 2 < w) v[i2 + 2] += e;
                if (y + 1 < h) {
                    if (x > 0) v[i2 + w - 1] += e;
                    v[i2 + w] += e;
                    if (x + 1 < w) v[i2 + w + 1] += e;
                }
                if (y + 2 < h) v[i2 + 2 * w] += e;
            }
        }
        return out;
    }

    function paint(canvas, pattern, w, h, hi, lo) {
        canvas.width = w; canvas.height = h;
        var x = canvas.getContext('2d');
        var data = x.createImageData(w, h), d = data.data;
        for (var i = 0, j = 0; i < pattern.length; i++, j += 4) {
            var c = pattern[i] ? hi : lo;
            d[j] = c[0]; d[j + 1] = c[1]; d[j + 2] = c[2]; d[j + 3] = c[3];
        }
        x.putImageData(data, 0, 0);
    }

    var dithered = [];
    function ditherColours(el) {
        var cs = getComputedStyle(el);
        return [parseColour(cs.getPropertyValue('--dither-hi').trim() || '#fff'),
                parseColour(cs.getPropertyValue('--dither-lo').trim() || '#000'),
                cs.getPropertyValue('--dither-invert').trim()];
    }
    function mean(lum) {
        var s = 0;
        for (var i = 0; i < lum.length; i++) s += lum[i];
        return s / lum.length;
    }

    function dither(img, o) {
        o = o || {};
        var host = o.host || img.closest('figure') || img.parentNode;
        if (!host || host.querySelector(':scope > .lab-dither')) return;
        host.classList.add('lab-dither-host');
        var canvas = document.createElement('canvas');
        canvas.className = 'lab-dither';
        canvas.setAttribute('aria-hidden', 'true');
        host.appendChild(canvas);
        var job = { img: img, host: host, canvas: canvas, o: o, w: 0 };
        dithered.push(job);

        function place() {
            canvas.style.left = img.offsetLeft + 'px';
            canvas.style.top = img.offsetTop + 'px';
            canvas.style.width = img.offsetWidth + 'px';
            canvas.style.height = img.offsetHeight + 'px';
        }
        function draw() {
            if (!img.complete || !img.naturalWidth) return;
            place();
            var shown = img.offsetWidth || img.naturalWidth;
            // 'auto': 2px dither pixels on big images, 1px on small (phone-width) ones
            var cell = typeof o.cell === 'number' ? o.cell : (shown < 600 ? 1 : 2);
            var w = Math.max(8, Math.round(shown / cell));
            var h = Math.max(8, Math.round(w * img.naturalHeight / img.naturalWidth));
            try {
                if (!job.lum || job.lw !== w) { job.lum = luminance(img, w, h); job.lw = w; job.lh = h; job.mean = mean(job.lum); }
                var cols = ditherColours(host);
                // --dither-invert in a layout's CSS: 1 flips light and dark; 'auto'
                // flips only light images (drawings on white paper), not photos.
                var inv = cols[2] === 'auto' ? job.mean > 0.62 : cols[2] === '1';
                var opts = Object.assign({}, o, { invert: o.invert == null ? inv : o.invert, paper: job.mean > 0.62 });
                paint(canvas, bits(job.lum, w, h, opts), w, h, cols[0], cols[1]);
                host.classList.add('is-dithered');
            } catch (e) {
                canvas.remove();   // e.g. opened from file://; the plain image shows instead
            }
        }
        job.draw = draw;
        job.place = place;

        var start = function () {
            if (img.complete && img.naturalWidth) draw();
            else img.addEventListener('load', draw, { once: true });
        };
        if ('IntersectionObserver' in window && !o.eager) {
            var io = new IntersectionObserver(function (es) {
                if (es.some(function (e) { return e.isIntersecting; })) { io.disconnect(); start(); }
            }, { rootMargin: '800px 0px' });
            io.observe(host);
        } else start();

        if ('ResizeObserver' in window) {
            var last = 0;
            new ResizeObserver(function () {
                if (!host.classList.contains('is-dithered')) return;
                place();
                var wNow = img.offsetWidth;
                if (Math.abs(wNow - last) > 40) { last = wNow; draw(); }
            }).observe(img);
        }

        if (o.reveal !== 'none') {
            host.addEventListener('pointerenter', function (e) { if (e.pointerType === 'mouse') host.classList.add('is-developed'); });
            host.addEventListener('pointerleave', function (e) { if (e.pointerType === 'mouse') host.classList.remove('is-developed'); });
            host.addEventListener('focusin', function () { host.classList.add('is-developed'); });
            host.addEventListener('focusout', function () { host.classList.remove('is-developed'); });
            host.addEventListener('click', function (e) {
                if (e.target.closest('a, button')) return;
                host.classList.toggle('is-developed');
            });
        }
        return job;
    }
    function redrawDither() { dithered.forEach(function (j) { if (j.host.classList.contains('is-dithered')) j.draw(); }); }
    document.addEventListener('themechange', function () { requestAnimationFrame(redrawDither); });

    /* Site-wide dither switch for a layout: <button data-dither-toggle>. */
    function ditherOn() { return store('local', 'lab-dither') !== 'off'; }
    function bindDitherToggle() {
        var apply = function () {
            var on = ditherOn();
            root.classList.toggle('lab-dither-off', !on);
            document.querySelectorAll('[data-dither-toggle]').forEach(function (b) {
                b.setAttribute('aria-pressed', on ? 'true' : 'false');
                var v = b.querySelector('[data-state]');
                if (v) v.textContent = on ? 'ON' : 'OFF';
            });
        };
        document.querySelectorAll('[data-dither-toggle]').forEach(function (b) {
            b.addEventListener('click', function () {
                store('local', 'lab-dither', ditherOn() ? 'off' : 'on');
                apply();
            });
        });
        apply();
    }

    /* A dithered copy of an image as a data URL (for backgrounds). */
    function ditherURL(src, o) {
        o = o || {};
        return new Promise(function (resolve, reject) {
            var im = new Image();
            im.onload = function () {
                try {
                    var w = o.width || 240, h = Math.round(w * im.naturalHeight / im.naturalWidth);
                    var c = document.createElement('canvas');
                    var lum = luminance(im, w, h), m = mean(lum);
                    var opts = Object.assign({}, o, { invert: o.invert === 'auto' ? m > 0.62 : !!o.invert, paper: m > 0.62 });
                    paint(c, bits(lum, w, h, opts), w, h, parseColour(o.hi || '#fff'), parseColour(o.lo || 'rgba(0,0,0,0)'));
                    resolve(c.toDataURL());
                } catch (e) { reject(e); }
            };
            im.onerror = reject;
            im.src = src;
        });
    }

    /* ── LAB bar ───────────────────────────────────────────────────── */
    function labBar() {
        if (!here || params.get('bar') === 'off') return;
        var list = LAYOUTS[here.kind];
        var i = here.index;
        var prev = list[(i - 1 + list.length) % list.length];
        var next = list[(i + 1) % list.length];
        var q = here.kind === 'project' ? '?p=' + encodeURIComponent(chosen.slug) : '';
        var code = (here.kind === 'home' ? 'H' : 'P') + pad(i + 1);
        var pairInfo = here.layout.pair ? find(here.layout.pair) : null;
        var pairHref = pairInfo ? here.layout.pair + (pairInfo.kind === 'project' ? '?p=' + encodeURIComponent(chosen.slug) : '') : '';
        var host = document.createElement('div');
        host.id = 'lab-bar';
        var shadow = host.attachShadow ? host.attachShadow({ mode: 'open' }) : host;
        var open = store('local', 'lab-bar') !== 'closed';
        var select = here.kind === 'project'
            ? '<label class="pick"><span class="sr">Project</span><select>' + projects.map(function (p) {
                return '<option value="' + esc(p.slug) + '"' + (p === chosen ? ' selected' : '') + '>' + esc(p.card.index + ' ' + p.title) + '</option>';
            }).join('') + '</select></label>' : '';
        shadow.innerHTML = '<style>' +
            ':host{all:initial}' +
            'nav{position:fixed;left:8px;bottom:8px;z-index:2147483000;display:flex;align-items:center;gap:4px;max-width:calc(100vw - 16px);' +
            'font:12px/1.2 ui-monospace,Consolas,Menlo,monospace;color:#f5f5f5;background:#111;border:1px solid #f5f5f5;box-shadow:3px 3px 0 #ff5a1f;padding:3px}' +
            'button,a,select{font:inherit;color:inherit;background:none;border:1px solid transparent;min-height:32px;min-width:32px;padding:0 8px;display:inline-flex;align-items:center;justify-content:center;text-decoration:none;cursor:pointer;box-sizing:border-box}' +
            'button:hover,a:hover,select:hover{border-color:#f5f5f5}' +
            ':focus-visible{outline:2px solid #ff5a1f;outline-offset:1px}' +
            '.tag{background:#ff5a1f;color:#111;font-weight:700;letter-spacing:.08em}' +
            '.body{display:flex;align-items:center;gap:2px;min-width:0;flex-wrap:wrap}' +
            '.name{padding:0 6px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:26ch}' +
            'select{max-width:16ch;background:#111;border-color:#555}' +
            'option{background:#111;color:#f5f5f5}' +
            '.sr{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0)}' +
            'nav.closed .body{display:none}' +
            '@media (max-width:560px){.name{max-width:11ch}.hide-sm{display:none}select{max-width:11ch}}' +
            '</style>' +
            '<nav aria-label="Redesign lab" class="' + (open ? '' : 'closed') + '">' +
            '<button type="button" class="tag" aria-expanded="' + open + '" title="Redesign lab (hide/show)">LAB</button>' +
            '<div class="body">' +
            '<a href="' + esc(prev.file + q) + '" title="Previous layout ([)" aria-label="Previous layout: ' + esc(prev.name) + '">‹</a>' +
            '<span class="name">' + code + ' ' + esc(here.layout.name) + '</span>' +
            '<a href="' + esc(next.file + q) + '" title="Next layout (])" aria-label="Next layout: ' + esc(next.name) + '">›</a>' +
            select +
            (pairHref ? '<a href="' + esc(pairHref) + '" title="The matching ' + (here.kind === 'home' ? 'project' : 'homepage') + ' layout">' + (here.kind === 'home' ? '→ project' : '→ home') + '</a>' : '') +
            '<a href="./" class="hide-sm" title="All layouts">index</a>' +
            '</div></nav>';
        document.body.appendChild(host);
        var nav = shadow.querySelector('nav');
        var tog = shadow.querySelector('.tag');
        tog.addEventListener('click', function () {
            var closed = nav.classList.toggle('closed');
            tog.setAttribute('aria-expanded', String(!closed));
            store('local', 'lab-bar', closed ? 'closed' : 'open');
        });
        var sel = shadow.querySelector('select');
        if (sel) sel.addEventListener('change', function () { location.href = file + '?p=' + encodeURIComponent(sel.value); });
        document.addEventListener('keydown', function (e) {
            if (e.altKey || e.ctrlKey || e.metaKey) return;
            var t = e.target;
            if (t && (t.isContentEditable || /^(INPUT|SELECT|TEXTAREA)$/.test(t.tagName))) return;
            if (document.querySelector('dialog[open]')) return;
            if (e.key === '[') location.href = prev.file + q;
            if (e.key === ']') location.href = next.file + q;
        });
    }
    document.addEventListener('DOMContentLoaded', function () {
        labBar();
        bindDitherToggle();
    });

    window.Lab = {
        data: D, layouts: LAYOUTS, here: here, projects: projects,
        esc: esc, abs: abs, pad: pad, motionOff: motionOff,
        project: project, neighbour: neighbour, projectHref: projectHref, backHref: backHref, setTitle: setTitle,
        cardHTML: cardHTML, railHTML: railHTML, mountRails: mountRails, mountPack: mountPack, mountHome: mountHome,
        projectCardHTML: projectCardHTML, fitCards: fitCards, setFullArt: setFullArt,
        imgHTML: imgHTML, figureHTML: figureHTML, fullLinkHTML: fullLinkHTML,
        valueHTML: valueHTML, infoValuesHTML: infoValuesHTML, descHTML: descHTML,
        seen: seen, markSeen: markSeen,
        dither: dither, redrawDither: redrawDither, ditherURL: ditherURL, bits: bits, luminance: luminance, parseColour: parseColour
    };
})();
