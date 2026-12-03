/* A brief sparkle burst each time a full-art rail card comes into view. */
(function () {
    'use strict';

    document.addEventListener('DOMContentLoaded', function () {
        if (!('IntersectionObserver' in window)) return;
        var states = new Map();
        var reduced = window.matchMedia('(prefers-reduced-motion: reduce)');

        function motionOff() {
            return reduced.matches || (window.SiteTheme && window.SiteTheme.motionOff());
        }

        function clear(state) {
            clearTimeout(state.timer);
            if (state.layer) state.layer.remove();
            state.layer = null;
        }

        function burst(card, state) {
            if (!state.visible || motionOff() || !card.classList.contains('full-art')) return;
            var rail = card.closest('.card-rail');
            // Let the existing deal finish so sparkles appear on the face.
            if (rail.classList.contains('is-dealing')) {
                state.timer = setTimeout(function () { burst(card, state); }, 100);
                return;
            }
            if (rail.classList.contains('is-collapsing')) return;
            var layer = document.createElement('span');
            layer.className = 'card-sparkles';
            layer.setAttribute('aria-hidden', 'true');
            for (var i = 0; i < 14; i++) {
                var star = document.createElement('i');
                // Keep the burst around the edges, leaving the text readable.
                var side = i % 4;
                var along = 8 + Math.random() * 84;
                star.style.left = (side === 0 ? 7 : side === 1 ? 93 : along) + '%';
                star.style.top = (side === 2 ? 7 : side === 3 ? 93 : along) + '%';
                star.style.setProperty('--spark-size', (7 + Math.random() * 11) + 'px');
                star.style.setProperty('--spark-delay', (Math.random() * 300) + 'ms');
                star.style.setProperty('--spark-drift', (-8 - Math.random() * 16) + 'px');
                layer.appendChild(star);
            }
            state.layer = layer;
            card.appendChild(layer);
            state.timer = setTimeout(function () { clear(state); }, 1400);
        }

        var observer = new IntersectionObserver(function (entries) {
            entries.forEach(function (entry) {
                var card = entry.target;
                var state = states.get(card);
                if (!entry.isIntersecting || entry.intersectionRatio < 0.05) {
                    state.visible = false;
                    clear(state);
                } else if (entry.intersectionRatio >= 0.25 && !state.visible) {
                    state.visible = true;
                    burst(card, state);
                }
            });
        }, { threshold: [0, 0.05, 0.25] });

        document.querySelectorAll('.card-rail .card.full-art').forEach(function (card) {
            states.set(card, { visible: false, timer: null, layer: null });
            observer.observe(card);
        });

        function stopIfNeeded() {
            if (motionOff()) states.forEach(clear);
        }
        document.addEventListener('motionchange', stopIfNeeded);
        reduced.addEventListener('change', stopIfNeeded);
    });
})();
