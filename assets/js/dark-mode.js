/**
 * @fileoverview Controlador del Modo Oscuro (Tema Nocturno)
 * @module DarkMode
 * @version 1.0.0
 *
 * @description
 * Gestione la alternancia entre temas claro y oscuro, sincronizándose
 * con localStorage y detectando cambios en la preferencia del sistema operativo.
 * Cambia los iconos de Material Symbols y actualiza la clase global '.dark' en <html>.
 */

(function() {
    'use strict';

    var STORAGE_KEY = 'theme-preference';

    /**
     * Obtiene el tema preferido del usuario (localStorage o preferencia del sistema)
     * @returns {string} - 'dark' o 'light'
     */
    function getPreferredTheme() {
        var savedTheme = localStorage.getItem(STORAGE_KEY);
        if (savedTheme) {
            return savedTheme;
        }
        return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
    }

    /**
     * Aplica el tema correspondiente y actualiza los botones de la interfaz
     * @param {string} theme - 'dark' o 'light'
     */
    function applyTheme(theme) {
        var html = document.documentElement;
        var toggleBtns = document.querySelectorAll('.dark-mode-toggle');

        if (theme === 'dark') {
            html.classList.add('dark');
            localStorage.setItem(STORAGE_KEY, 'dark');
            
            // Actualizar botones a estado "Sol" (modo claro)
            toggleBtns.forEach(function(btn) {
                var icon = btn.querySelector('.material-symbols-outlined');
                if (icon) {
                    icon.textContent = 'light_mode';
                }
                btn.setAttribute('aria-label', 'Switch to light mode');
            });
        } else {
            html.classList.remove('dark');
            localStorage.setItem(STORAGE_KEY, 'light');
            
            // Actualizar botones a estado "Luna" (modo oscuro)
            toggleBtns.forEach(function(btn) {
                var icon = btn.querySelector('.material-symbols-outlined');
                if (icon) {
                    icon.textContent = 'dark_mode';
                }
                btn.setAttribute('aria-label', 'Switch to dark mode');
            });
        }
    }

    /**
     * Inicializa el controlador del tema
     */
    function init() {
        var preferredTheme = getPreferredTheme();
        
        // Aplicar tema inicial (por si acaso el script en el head no terminó de aplicarse en algún botón)
        applyTheme(preferredTheme);

        // Delegar evento click a los botones de toggle en el DOM
        document.addEventListener('click', function(e) {
            var toggleBtn = e.target.closest('.dark-mode-toggle');
            if (!toggleBtn) {
                return;
            }
            e.preventDefault();
            
            var currentTheme = document.documentElement.classList.contains('dark') ? 'dark' : 'light';
            var newTheme = currentTheme === 'dark' ? 'light' : 'dark';
            
            applyTheme(newTheme);
        });

        // Escuchar cambios en las preferencias del sistema
        window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', function(e) {
            var savedTheme = localStorage.getItem(STORAGE_KEY);
            // Solo cambiar si el usuario no ha forzado un tema manualmente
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
