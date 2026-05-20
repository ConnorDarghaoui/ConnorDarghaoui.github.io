/**
 * @fileoverview Maneja el filtrado interactivo de proyectos en la cuadrícula principal
 * @module ProjectFilter
 * @version 1.0.0
 *
 * @description
 * Permite filtrar la cuadrícula de proyectos dinámicamente por disciplinas
 * (Data Engineering, BI & Analytics, Fullstack & AI) con transiciones suaves
 * de opacidad, respetando el diseño responsivo y la alineación arquitectónica del sitio.
 */

(function() {
    'use strict';

    /**
     * Clases CSS para los estados de los botones del menú de filtros
     */
    var ACTIVE_CLASSES = ['text-[#4c6177]', 'border-[#4c6177]', 'font-semibold'];
    var INACTIVE_CLASSES = ['text-[#2d3435]/60', 'hover:text-[#2d3435]', 'border-transparent'];

    /**
     * Inicializa el filtrado interactivo de proyectos
     * @returns {void}
     */
    function init() {
        var filterBtns = document.querySelectorAll('.project-filter-btn');
        var projectCards = document.querySelectorAll('.project-card');

        if (filterBtns.length === 0 || projectCards.length === 0) {
            return;
        }

        // Mapa para almacenar los timeouts activos de desvanecimiento por tarjeta,
        // evitando comportamientos erráticos al hacer múltiples clics rápidos.
        var fadeTimeouts = {};

        filterBtns.forEach(function(btn) {
            btn.addEventListener('click', function(e) {
                e.preventDefault();

                var selectedFilter = btn.dataset.filter;
                if (!selectedFilter) {
                    return;
                }

                // 1. Actualizar estados visuales de los botones
                filterBtns.forEach(function(otherBtn) {
                    if (otherBtn === btn) {
                        // Activar
                        ACTIVE_CLASSES.forEach(function(cls) { otherBtn.classList.add(cls); });
                        INACTIVE_CLASSES.forEach(function(cls) { otherBtn.classList.remove(cls); });
                    } else {
                        // Desactivar
                        ACTIVE_CLASSES.forEach(function(cls) { otherBtn.classList.remove(cls); });
                        INACTIVE_CLASSES.forEach(function(cls) { otherBtn.classList.add(cls); });
                    }
                });

                // 2. Filtrar proyectos con transiciones de opacidad y visibilidad
                projectCards.forEach(function(card, index) {
                    var cardCategory = card.dataset.category;
                    var cardId = 'card-' + index;

                    // Limpiar cualquier transición en cola para esta tarjeta
                    if (fadeTimeouts[cardId]) {
                        clearTimeout(fadeTimeouts[cardId]);
                        delete fadeTimeouts[cardId];
                    }

                    var shouldShow = (selectedFilter === 'all' || cardCategory === selectedFilter);

                    if (shouldShow) {
                        // Si está oculta, la hacemos visible a nivel de layout primero, pero transparente
                        if (card.classList.contains('hidden')) {
                            card.classList.remove('hidden');
                            card.classList.add('opacity-0');
                        }
                        
                        // Forzamos un reflow del navegador para que registre el cambio antes de la transición
                        // de opacidad.
                        void card.offsetWidth;

                        // Transicionamos a opaco
                        card.classList.remove('opacity-0');
                        card.classList.add('opacity-100');
                    } else {
                        // Si está visible, iniciamos la transición a transparente
                        card.classList.remove('opacity-100');
                        card.classList.add('opacity-0');

                        // Esperamos a que termine la transición (500ms como se define en duration-500)
                        // antes de aplicarle hidden para no alterar el layout bruscamente.
                        fadeTimeouts[cardId] = setTimeout(function() {
                            card.classList.add('hidden');
                            delete fadeTimeouts[cardId];
                        }, 500);
                    }
                });
            });
        });
    }

    // Ejecutar cuando el DOM esté listo
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', init);
    } else {
        init();
    }
})();
