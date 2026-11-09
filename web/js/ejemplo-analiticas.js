/* EJEMPLO de script de analitica.
 *
 * Esta en el repositorio solo para que se vea COMO FUNCIONA el bloqueo por
 * consentimiento: el HTML lo carga con type="text/plain" y data-cookie-cat, de
 * forma que no se ejecuta hasta que el usuario acepta la categoria
 * "analiticas" en el panel de preferencias de cookies.
 *
 * Para usar Google Analytics de verdad:
 *   1. Sustituye el <script> de ejemplo de cada pagina por
 *        <script type="text/plain" data-cookie-cat="analiticas"
 *                data-src="https://www.googletagmanager.com/gtag/js?id=G-TU_ID"></script>
 *   2. Anade despues este fragmento (tambien bloqueado, con la misma categoria):
 *        <script type="text/plain" data-cookie-cat="analiticas">
 *          window.dataLayer = window.dataLayer || [];
 *          function gtag(){dataLayer.push(arguments);}
 *          gtag('js', new Date());
 *          gtag('config', 'G-TU_ID');
 *        </script>
 *
 * Mientras no se acepte esa categoria, nada de esto se carga.
 */
console.log('[Parking Mèdol] Analítica cargada: el usuario ha aceptado la categoría "analíticas".');
