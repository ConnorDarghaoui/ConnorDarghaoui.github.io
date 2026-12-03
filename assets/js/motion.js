/**
 * @fileoverview Animaciones del sitio: aparición al hacer scroll, conteo de métricas,
 * parallax en imágenes destacadas e inclinación 3D del hero con el mouse.
 * Si el usuario pide "reducir movimiento", no anima nada y deja todo visible.
 * @module Motion
 */

(function() {
    'use strict';

    /**
     * Separa el primer número de un texto de métrica para poder animarlo.
     * @param {string} text - Ej. "-42% Time", "< 30ms", "99.99% (Multi-AZ)"
     * @returns {?{before: string, value: number, decimals: number, after: string}} null si no hay número
     */
    function parseMetric(text) {
        var m = /^(.*?)(\d+(?:\.\d+)?)(.*)$/.exec(text);
        if (!m) { return null; }
        return {
            before: m[1],
            value: parseFloat(m[2]),
            decimals: (m[2].split('.')[1] || '').length,
            after: m[3]
        };
    }

    if (typeof module !== 'undefined' && module.exports) {
        module.exports = { parseMetric: parseMetric };
        return;
    }

    var reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduced || !('IntersectionObserver' in window)) { return; }

    // La clase html.motion (que oculta [data-reveal]) la agrega el <head> en _layouts/default.html
    // con esta misma condición, para que no haya destello antes de que cargue este script.

    /**
     * Anima el número de una métrica desde 0 hasta su valor.
     * @param {HTMLElement} el
     * @returns {void}
     */
    function countUp(el) {
        var parts = parseMetric(el.textContent.trim());
        if (!parts) { return; }
        var start = null;
        var duration = 1400;
        function frame(now) {
            if (start === null) { start = now; }
            var t = Math.min((now - start) / duration, 1);
            var eased = 1 - Math.pow(1 - t, 3);
            el.textContent = parts.before + (parts.value * eased).toFixed(parts.decimals) + parts.after;
            if (t < 1) { requestAnimationFrame(frame); }
        }
        requestAnimationFrame(frame);
    }

    /**
     * Revela elementos [data-reveal] al entrar en pantalla, una sola vez,
     * escalonando los que entran juntos.
     * @returns {void}
     */
    function initReveal() {
        var observer = new IntersectionObserver(function(entries) {
            var batch = 0;
            entries.forEach(function(entry) {
                if (!entry.isIntersecting) { return; }
                var el = entry.target;
                el.style.setProperty('--reveal-delay', (batch++ * 90) + 'ms');
                el.classList.add('is-in');
                el.querySelectorAll('.metric-val').forEach(countUp);
                observer.unobserve(el);
            });
        }, { rootMargin: '0px 0px -8% 0px', threshold: 0.12 });

        document.querySelectorAll('[data-reveal]').forEach(function(el) { observer.observe(el); });
    }

    /**
     * Desplaza levemente las imágenes [data-parallax] según su posición en pantalla.
     * @returns {void}
     */
    function initParallax() {
        var items = Array.prototype.slice.call(document.querySelectorAll('[data-parallax]'));
        if (!items.length) { return; }
        var ticking = false;
        function update() {
            var vh = window.innerHeight;
            items.forEach(function(el) {
                var r = el.getBoundingClientRect();
                if (r.bottom < 0 || r.top > vh) { return; }
                var offset = (r.top + r.height / 2 - vh / 2) / vh; // -0.5..0.5 aprox.
                el.style.setProperty('--parallax', (offset * -36).toFixed(1) + 'px');
            });
            ticking = false;
        }
        window.addEventListener('scroll', function() {
            if (!ticking) { ticking = true; requestAnimationFrame(update); }
        }, { passive: true });
        update();
    }

    /**
     * Inclina la pila 3D del hero siguiendo el puntero.
     * @returns {void}
     */
    function initHeroTilt() {
        var stack = document.querySelector('.hero-stack');
        if (!stack || !window.matchMedia('(hover: hover)').matches) { return; }
        var scene = stack.querySelector('.hero-stack-scene');
        document.addEventListener('pointermove', function(e) {
            var x = e.clientX / window.innerWidth - 0.5;
            var y = e.clientY / window.innerHeight - 0.5;
            scene.style.setProperty('--tilt-x', (y * -10).toFixed(2) + 'deg');
            scene.style.setProperty('--tilt-z', (x * 14).toFixed(2) + 'deg');
        }, { passive: true });
    }

    function init() {
        window.__motionReady = true;
        initReveal();
        initParallax();
        initHeroTilt();
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', init);
    } else {
        init();
    }
})();
