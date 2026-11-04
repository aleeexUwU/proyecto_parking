/* Pie de pagina: pinta los datos de contacto del titular.
 * Los datos vienen de window.PARKING_LEGAL (web/config.js), que es el unico
 * sitio donde hay que tocar cuando cambien el CIF, el email o el telefono.
 */
import { onChange } from './idioma.js';

const L = window.PARKING_LEGAL || {};

function pintar() {
  const d = document.querySelector('[data-pie-contacto]');
  if (!d) return;
  const partes = [];
  if (L.email) partes.push('<a href="mailto:' + L.email + '">' + L.email + '</a>');
  if (L.telefono) partes.push('<a href="tel:' + L.telefono + '">' + L.telefono + '</a>');
  d.innerHTML = partes.join(' · ') +
    (L.titular ? '<br><span class="ayuda">' + L.titular + (L.domicilio ? ' · ' + L.domicilio : '') + '</span>' : '');
}

pintar();
onChange(pintar);
