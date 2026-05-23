/**
 * @fileoverview Visualizador de Diagramas en Pantalla Completa (Lightbox)
 * @module DiagramLightbox
 * @version 1.0.0
 *
 * @description
 * Permite hacer clic en cualquier diagrama o imagen dentro de los artículos de
 * proyectos para verlos en pantalla completa con soporte de transiciones de
 * opacidad, desenfoque de fondo y cierre interactivo (clic o tecla Escape).
 * Funciona de forma dinámica sin alterar los archivos de plantilla Liquid.
 */

(function() {
    'use strict';

    /**
     * Inicializa el visualizador de diagramas
     */
    function init() {
        // Seleccionar imágenes dentro del artículo de proyectos
        var articleImages = document.querySelectorAll('article img');
        
        if (articleImages.length === 0) {
            return;
        }

        articleImages.forEach(function(img) {
            // Estilo visual para indicar que es clickeable
            img.style.cursor = 'zoom-in';
            img.title = img.getAttribute('data-lang') === 'es' ? 'Clic para ampliar diagrama' : 'Click to enlarge diagram';

            img.addEventListener('click', function(e) {
                e.preventDefault();
                openLightbox(img.src, img.alt);
            });
        });
    }

    /**
     * Crea y abre el modal a pantalla completa
     * @param {string} src - URL de la imagen
     * @param {string} alt - Texto descriptivo
     */
    function openLightbox(src, alt) {
        // 1. Crear el overlay/modal del Lightbox
        var overlay = document.createElement('div');
        overlay.className = 'fixed inset-0 z-[100] flex flex-col items-center justify-center p-6 md:p-12 ' +
                            'bg-[#f9f9f9]/95 dark:bg-[#0b0d0e]/95 backdrop-blur-md ' +
                            'opacity-0 transition-opacity duration-300 ease-out cursor-zoom-out';
        overlay.setAttribute('role', 'dialog');
        overlay.setAttribute('aria-modal', 'true');
        overlay.setAttribute('aria-label', alt || 'Diagram View');

        // 2. Contenedor de la imagen
        var container = document.createElement('div');
        container.className = 'relative max-w-5xl max-h-[80vh] w-full h-full flex items-center justify-center';

        // 3. La imagen ampliada (copiando el src original para que herede los filtros CSS de modo oscuro)
        var zoomedImg = document.createElement('img');
        zoomedImg.src = src;
        zoomedImg.alt = alt || '';
        zoomedImg.className = 'max-w-full max-h-full object-contain select-none ' +
                              'transition-transform duration-300 ease-out';
        
        // Mantener filtros cromáticos en modo oscuro si el elemento original los tiene
        if (document.documentElement.classList.contains('dark')) {
            zoomedImg.style.filter = 'invert(0.9) hue-rotate(180deg) brightness(1.15) contrast(1.05)';
        }

        // 4. Botón de cierre en formato texto editorial [ CERRAR ]
        var closeBtn = document.createElement('button');
        closeBtn.className = 'absolute top-4 right-4 md:top-8 md:right-8 font-label text-[10px] tracking-[0.2em] ' +
                             'text-[#2d3435] dark:text-[#e2e8f0] uppercase cursor-pointer ' +
                             'border-b border-transparent hover:border-[#5f5e5e] dark:hover:border-[#f2f4f4] ' +
                             'pb-1 transition-all duration-300 focus:outline-none';
        // Determinar idioma para el botón
        var isSpanish = document.documentElement.lang === 'es' || window.location.pathname.indexOf('/es/') !== -1;
        closeBtn.textContent = isSpanish ? 'Cerrar [×]' : 'Close [×]';

        // 5. Leyenda de ayuda en la parte inferior
        var caption = document.createElement('div');
        caption.className = 'absolute bottom-4 font-label text-[9px] tracking-widest ' +
                            'text-[#2d3435]/40 dark:text-[#e2e8f0]/40 uppercase select-none text-center px-4';
        caption.textContent = isSpanish ? 
            (alt ? alt + ' — Haz clic en cualquier lugar para salir' : 'Diagrama de Arquitectura — Haz clic en cualquier lugar para salir') : 
            (alt ? alt + ' — Click anywhere to exit' : 'Architecture Diagram — Click anywhere to exit');

        // Ensamblar elementos
        container.appendChild(zoomedImg);
        overlay.appendChild(closeBtn);
        overlay.appendChild(container);
        overlay.appendChild(caption);
        document.body.appendChild(overlay);

        // Forzar reflow e iniciar animación de entrada (fade-in)
        void overlay.offsetWidth;
        overlay.classList.remove('opacity-0');
        overlay.classList.add('opacity-100');

        // Desactivar scroll del body mientras el lightbox esté abierto
        var originalOverflow = document.body.style.overflow;
        document.body.style.overflow = 'hidden';

        /**
         * Función para cerrar el lightbox con transición suave
         */
        function closeLightbox() {
            overlay.classList.remove('opacity-100');
            overlay.classList.add('opacity-0');
            
            // Restaurar el scroll del body
            document.body.style.overflow = originalOverflow;

            // Esperar a que termine la animación para remover del DOM
            setTimeout(function() {
                if (overlay.parentNode) {
                    overlay.parentNode.removeChild(overlay);
                }
            }, 300);

            // Remover listeners globales
            document.removeEventListener('keydown', handleKeyDown);
        }

        /**
         * Cierra el modal si se presiona la tecla Escape
         */
        function handleKeyDown(e) {
            if (e.key === 'Escape' || e.keyCode === 27) {
                closeLightbox();
            }
        }

        // Listeners de cierre
        overlay.addEventListener('click', closeLightbox);
        closeBtn.addEventListener('click', function(e) {
            e.stopPropagation(); // Evitar doble ejecución por burbujeo
            closeLightbox();
        });
        document.addEventListener('keydown', handleKeyDown);
    }

    // Ejecutar cuando el DOM esté listo
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', init);
    } else {
        init();
    }
})();
