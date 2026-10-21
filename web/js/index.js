import { sb, $, eur, esc, isoLocal } from './supabase.js';

// ---------- Puerta seccional con ScrollTrigger ----------
const reducido = matchMedia('(prefers-reduced-motion: reduce)').matches;
const entrada = $('.entrada');
if (reducido || !window.gsap || !window.ScrollTrigger) {
  entrada.classList.add('abierta');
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

async function cargarParkings() {
  const lista = $('#lista-parkings'), tbody = $('#tabla-tarifas tbody'), sel = $('#c-parking');
  if (!sb) {
    lista.innerHTML = '<p class="msg msg-error">Sin conexión a la base de datos: configura Supabase para ver las plazas libres.</p>';
    tbody.innerHTML = '<tr><td colspan="6">Tarifa general: 0,04 €/min + 10 % de gestión.</td></tr>';
    return;
  }
  const { data, error } = await sb.from('v_parkings').select('*').order('id_parking');
  if (error) { lista.innerHTML = `<p class="msg msg-error">No se pudieron cargar los parkings: ${esc(error.message)}</p>`; return; }
  lista.innerHTML = data.map(p => {
    const libres = p.plazas_libres_ahora ?? 0, completo = libres <= 0;
    return `<article class="pk">
      <h3>${esc(p.nombre)}</h3>
      <p class="dir">${esc(p.direccion)}, ${esc(p.ciudad)}</p>
      <div class="fila"><span class="estado-led">${completo ? 'Completo' : 'Plazas libres'}</span>
        <span class="led ${completo ? 'led-completo' : 'led-libre'}" aria-label="${libres} plazas libres de ${p.plazas_total}">${String(libres).padStart(3, '0')}</span></div>
      <div class="fila"><span>${eur(p.precio_minuto)}/min</span><span class="ayuda">${p.plazas_total} plazas</span></div>
      <a class="btn btn-sec" href="cuenta.html?parking=${p.id_parking}#reservar">Reservar aquí</a>
    </article>`;
  }).join('') || '<p>No hay parkings activos.</p>';
  tbody.innerHTML = data.map(p => `<tr><th scope="row">${esc(p.nombre)}</th><td>${eur(p.precio_minuto)}</td><td>${Math.round(p.gastos_gestion * 100)} %</td>
    <td>${eur(precio(60, p))}</td><td>${eur(precio(240, p))}</td><td>${eur(precio(1440, p))}</td></tr>`).join('');
  if (!sel.options.length) sel.innerHTML = data.map(p => `<option value="${p.id_parking}">${esc(p.nombre)}</option>`).join('');
}

// ---------- Calculadora en vivo (RPC calcular_precio) ----------
const ahora = new Date(Date.now() + 3600e3); ahora.setMinutes(0, 0, 0);
$('#c-entrada').value = isoLocal(ahora);
$('#c-salida').value = isoLocal(new Date(ahora.getTime() + 2 * 3600e3));
let t;
$('#form-calc').addEventListener('input', () => { clearTimeout(t); t = setTimeout(calcular, 300); });
$('#form-calc').addEventListener('submit', e => e.preventDefault());

async function calcular() {
  const total = $('.ticket-total'), det = $('.ticket-det');
  const e = $('#c-entrada').value, s = $('#c-salida').value, p = $('#c-parking').value;
  if (!sb) { total.textContent = '—'; det.textContent = 'Configura Supabase para calcular'; return; }
  if (!p || !e || !s) return;
  if (new Date(s) <= new Date(e)) { total.textContent = '—'; det.textContent = 'La salida debe ser posterior a la entrada'; return; }
  const { data, error } = await sb.rpc('calcular_precio', { p_parking: +p, p_entrada: new Date(e).toISOString(), p_salida: new Date(s).toISOString() });
  if (error) { total.textContent = '—'; det.textContent = error.message; return; }
  total.textContent = eur(data.total);
  det.textContent = `${data.minutos} min · base ${eur(data.importe_base)} + gestión ${eur(data.gastos_gestion)}`;
}

await cargarParkings();
calcular();
if (sb) setInterval(cargarParkings, 60e3);
