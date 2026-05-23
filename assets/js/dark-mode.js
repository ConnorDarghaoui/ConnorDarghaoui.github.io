/**
 * @fileoverview Controlador del Modo Oscuro (Tema Nocturno)
 * @module DarkMode
 * @version 1.0.0
 *
 * @description
 * Gestiona la alternancia entre temas, localStorage y preferencia del sistema.
 */

(function() {
    'use strict';

    var STORAGE_KEY = 'theme-preference';

    /** @returns {string} Tema preferido: 'dark' o 'light'. */
    function getPreferredTheme() {
        var savedTheme = localStorage.getItem(STORAGE_KEY);
        if (savedTheme) {
            return savedTheme;
        }
        return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
    }

    /** @param {string} theme - 'dark' o 'light'. */
    function applyTheme(theme) {
        var html = document.documentElement;
        var toggleBtns = document.querySelectorAll('.dark-mode-toggle');

        if (theme === 'dark') {
            html.classList.add('dark');
            localStorage.setItem(STORAGE_KEY, 'dark');

            toggleBtns.forEach(function(btn) {
                btn.setAttribute('aria-label', 'Switch to light mode');
            });
        } else {
            html.classList.remove('dark');
            localStorage.setItem(STORAGE_KEY, 'light');

            toggleBtns.forEach(function(btn) {
                btn.setAttribute('aria-label', 'Switch to dark mode');
            });
        }
    }

    /** Anima los iconos de tema activos. */
    function animateIcons(toggleBtns) {
        toggleBtns.forEach(function(btn) {
            btn.classList.remove('is-animating');
            void btn.offsetWidth;
            btn.classList.add('is-animating');
        });
    }

    /** Limpia clases temporales de la transición. */
    function cleanupThemeTransition(toggleBtns) {
        var html = document.documentElement;

        html.classList.remove('theme-view-transition', 'theme-switching', 'theme-to-dark', 'theme-to-light');
        toggleBtns.forEach(function(btn) {
            btn.classList.remove('is-animating');
        });
    }

    /** Fallback polygon para navegadores sin View Transitions. */
    function runFallbackTransition(nextTheme, onReady, toggleBtns) {
        var html = document.documentElement;

        html.classList.add('theme-switching', 'theme-to-' + nextTheme);

        window.requestAnimationFrame(function() {
            onReady();
            window.setTimeout(function() {
                cleanupThemeTransition(toggleBtns);
            }, 700);
        });
    }

    /** Anima el cambio de tema con clip-path polygon. */
    function animateThemeSwitch(nextTheme, onReady) {
        var html = document.documentElement;
        var toggleBtns = document.querySelectorAll('.dark-mode-toggle');
        var reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

        animateIcons(toggleBtns);

        if (!document.startViewTransition || reduceMotion) {
            runFallbackTransition(nextTheme, onReady, toggleBtns);
            return;
        }

        html.classList.add('theme-view-transition');
        document.startViewTransition(onReady).finished.finally(function() {
            cleanupThemeTransition(toggleBtns);
        });
    }

    /** Inicializa el controlador del tema. */
    function init() {
        var preferredTheme = getPreferredTheme();

        applyTheme(preferredTheme);

        document.addEventListener('click', function(e) {
            var toggleBtn = e.target.closest('.dark-mode-toggle');
            if (!toggleBtn) {
                return;
            }
            e.preventDefault();
            
            var currentTheme = document.documentElement.classList.contains('dark') ? 'dark' : 'light';
            var newTheme = currentTheme === 'dark' ? 'light' : 'dark';

            animateThemeSwitch(newTheme, function() {
                applyTheme(newTheme);
            });
        });

        window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', function(e) {
            var savedTheme = localStorage.getItem(STORAGE_KEY);
            if (!savedTheme) {
                applyTheme(e.matches ? 'dark' : 'light');
            }
        });
    }

    // Ejecutar cuando el DOM esté listo
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', init);
    } else {
        init();
    }
})();
