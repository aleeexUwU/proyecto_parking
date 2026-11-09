import { sb, $, eur, esc, isoLocal, icono, errorHumano } from './supabase.js';
import { t, onChange } from './idioma.js';

// ---------- Puerta seccional con ScrollTrigger ----------
const reducido = matchMedia('(prefers-reduced-motion: reduce)').matches;
const entrada = $('.entrada');
const hayWebGL = (() => { try { return !!document.createElement('canvas').getContext('webgl2'); } catch { return false; } })();
let escena3d = null;
if (!reducido && window.gsap && hayWebGL) {
  try { escena3d = await (await import('./escena3d.js')).crearEscena($('.lienzo3d')); } catch (e) { console.warn('Escena 3D no disponible, uso la versión CSS', e); }
}
if (!escena3d) document.documentElement.classList.remove('pre-3d');  // sin 3D: vuelve la escena CSS
if (reducido || !window.gsap || !window.ScrollTrigger) {
  entrada.classList.add('abierta');
} else if (escena3d) {
  gsap.registerPlugin(ScrollTrigger);
  entrada.classList.add('con-3d');
  const tl = gsap.timeline({
    defaults: { ease: 'none' },
    scrollTrigger: { trigger: entrada, start: 'top top', end: '+=260%', scrub: 0.8, pin: true, anticipatePin: 1,
      onUpdate: st => { escena3d.progreso = st.progress; } }
  });
  tl.to('.pista', { autoAlpha: 0, duration: .08 }, 0).to('.fundido', { opacity: 1, duration: .12 }, .88).set({}, {}, 1);
} else {
  gsap.registerPlugin(ScrollTrigger);
  const tl = gsap.timeline({
    defaults: { ease: 'none' },
    scrollTrigger: { trigger: entrada, start: 'top top', end: '+=180%', scrub: 0.6, pin: true, anticipatePin: 1 }
  });
  tl.to('.pista', { autoAlpha: 0, duration: 0.1 })
    // las lamas suben de abajo arriba, como una puerta seccional enrollándose
    .to('.puerta', { yPercent: -100, duration: 1 }, 0)
    .from('.lama', { scaleY: 1.06, stagger: { each: 0.03, from: 'end' }, duration: 0.3 }, 0)
    .to('.int-luz', { opacity: 1, duration: 0.8 }, 0.2)
    .to('.barrera-landing .brazo', { rotate: 80, duration: 0.4 }, 0.6)
    // la cámara avanza hacia el hueco
    .to('.escena', { scale: 4.2, duration: 1.2, ease: 'power2.in' }, 1)
    .to('.escena', { autoAlpha: 0, duration: 0.3 }, 1.9);
}

// ---------- Datos ----------
const precio = (min, p) => Math.round(Math.ceil(min) * p.precio_minuto * (1 + Number(p.gastos_gestion)) * 100) / 100;

let parkingsData = [], mapaFijado = false;
function verMapa(id) {
  const p = parkingsData.find(x => x.id_parking == id); if (!p?.latitud) return;
  const d = .004, lat = +p.latitud, lon = +p.longitud;
  $('#mapa').src = `https://www.openstreetmap.org/export/embed.html?bbox=${lon - d * 1.5}%2C${lat - d}%2C${lon + d * 1.5}%2C${lat + d}&layer=mapnik&marker=${lat}%2C${lon}`;
  $('#mapa-pie').textContent = t('js.mapa_pie', { nombre: p.nombre, direccion: p.direccion });
}
$('#lista-parkings').addEventListener('click', e => { const b = e.target.closest('[data-mapa]'); if (b) { mapaFijado = true; verMapa(b.dataset.mapa); } });

async function cargarParkings() {
  const lista = $('#lista-parkings'), tbody = $('#tabla-tarifas tbody'), sel = $('#c-parking');
  if (!sb) {
    lista.innerHTML = `<p class="msg msg-error">${t('js.sin_conexion')}</p>`;
    tbody.innerHTML = `<tr><td colspan="6">${t('js.tarifa_general')}</td></tr>`;
    return;
  }
  const { data, error } = await sb.from('v_parkings').select('*').order('id_parking');
  lista.removeAttribute('aria-busy');
  if (error) { lista.innerHTML = `<div class="vacio">${icono('error')}<strong>${t('js.error_cargar')}</strong>${esc(errorHumano(error))} <button class="btn btn-sec" type="button" id="reintentar">${t('js.reintentar')}</button></div>`; $('#reintentar').onclick = cargarParkings; return; }
  parkingsData = data;
  lista.innerHTML = data.map(p => {
    const libres = p.plazas_libres_ahora ?? 0, completo = libres <= 0;
    return `<article class="pk">
      <h3>${esc(p.nombre)}</h3>
      <p class="dir">${esc(p.direccion)}, ${esc(p.ciudad)}</p>
      <div class="fila"><span class="estado-led">${completo ? t('js.completo') : t('js.plazas_libres')}</span>
        <span class="led ${completo ? 'led-completo' : 'led-libre'}" aria-label="${t('js.aria_libres', { libres, total: p.plazas_total })}">${String(libres).padStart(3, '0')}</span></div>
      <div class="fila"><span>${icono('reloj')} ${eur(p.precio_minuto)}/min</span><span class="ayuda">${p.plazas_total} plazas</span></div>
      <div class="fila"><a class="btn" href="cuenta.html?parking=${p.id_parking}#reservar">${t('js.reservar_aqui')}</a>
        <button class="btn btn-sec" type="button" data-mapa="${p.id_parking}">${icono('mapa')}${t('js.ver_mapa')}</button></div>
    </article>`;
  }).join('') || `<div class="vacio">${icono('mapa')}<strong>${t('js.sin_parkings')}</strong>${t('js.vuelve_min')}</div>`;
  if (!mapaFijado && data[0]) verMapa(data[0].id_parking);
  tbody.innerHTML = data.map(p => `<tr><th scope="row">${esc(p.nombre)}</th><td>${eur(p.precio_minuto)}</td><td>${Math.round(p.gastos_gestion * 100)} %</td>
    <td>${eur(precio(60, p))}</td><td>${eur(precio(240, p))}</td><td>${eur(precio(1440, p))}</td></tr>`).join('');
  if (!sel.options.length) sel.innerHTML = data.map(p => `<option value="${p.id_parking}">${esc(p.nombre)}</option>`).join('');
}

// ---------- Calculadora en vivo (RPC calcular_precio) ----------
const ahora = new Date(Date.now() + 3600e3); ahora.setMinutes(0, 0, 0);
$('#c-entrada').value = isoLocal(ahora);
$('#c-salida').value = isoLocal(new Date(ahora.getTime() + 2 * 3600e3));
let timer;
$('#form-calc').addEventListener('input', () => { clearTimeout(timer); timer = setTimeout(calcular, 300); });
$('#form-calc').addEventListener('submit', e => e.preventDefault());

async function calcular() {
  const total = $('.ticket-total'), det = $('.ticket-det');
  const e = $('#c-entrada').value, s = $('#c-salida').value, p = $('#c-parking').value;
  if (!sb) { total.textContent = '—'; det.textContent = t('js.configura_calcular'); return; }
  if (!p || !e || !s) return;
  if (new Date(s) <= new Date(e)) { total.textContent = '—'; det.textContent = t('js.salida_posterior'); return; }
  const { data, error } = await sb.rpc('calcular_precio', { p_parking: +p, p_entrada: new Date(e).toISOString(), p_salida: new Date(s).toISOString() });
  if (error) { total.textContent = '—'; det.textContent = error.message; return; }
  total.textContent = eur(data.total);
  det.textContent = t('js.calculo_detalle', { min: data.minutos, base: eur(data.importe_base), gestion: eur(data.gastos_gestion) });
}

await cargarParkings();
calcular();
if (sb) setInterval(cargarParkings, 60e3);

// Al cambiar de idioma se repintan las partes que genera el JavaScript
onChange(() => { cargarParkings(); calcular(); });
