import { t, estado } from './idioma.js';
import { sb, $, fecha, esc, msg, usuario, toast, errorHumano, skelFilas, icono, confirmar } from './supabase.js';

const u = await usuario();
if (sb && !u) { location.replace('auth.html?next=admin.html'); await new Promise(() => {}); } // sin sesion: no sigue mientras redirige
if (!sb) await new Promise(() => {}); // sin config: solo el aviso

const { data: adm } = await sb.from('administrador').select('nombre, rol, activo').eq('id', u.id).maybeSingle();
if (!adm?.activo) {
  msg($('#m-admin'), t('js.admin_no_permiso'), 'error');
  await new Promise(() => {});
}
$('#rol').textContent = `${adm.nombre} · ${adm.rol}`;
$('#zona-admin').hidden = false;
const op = (error, ok) => toast(error ? errorHumano(error) : ok, error ? 'error' : 'ok');

let parkings = [];
const nombre = id => parkings.find(p => p.id_parking === id)?.nombre ?? id;

async function ocupacion() {
  if (!$('#t-ocu').children.length) $('#t-ocu').innerHTML = skelFilas(5, 3);
  const { data } = await sb.from('v_parkings').select('*').order('id_parking');
  $('#t-ocu').innerHTML = (data || []).map(p => {
    const ocup = p.plazas_total - p.plazas_libres_ahora, pct = p.plazas_total ? Math.round(ocup / p.plazas_total * 100) : 0;
    return `<tr><th scope="row">${esc(p.nombre)}</th><td>${ocup}</td><td>${p.plazas_libres_ahora}</td><td>${p.plazas_total}</td>
      <td><meter min="0" max="100" value="${pct}" high="85" aria-label="${t('adm.th_ocupacion')}">${pct} %</meter> ${pct} %</td></tr>`;
  }).join('');
}

async function buscar(e, silencioso = false) {
  e?.preventDefault?.();
  let q = sb.from('reserva').select('*').order('entrada_prevista', { ascending: false }).limit(100);
  const mat = $('#b-mat').value.toUpperCase().replace(/[\s-]/g, '');
  if (mat) q = q.ilike('matricula', `%${mat}%`);
  if ($('#b-est').value) q = q.eq('estado', $('#b-est').value);
  if ($('#b-fecha').value) {
    const d = new Date($('#b-fecha').value + 'T00:00');
    q = q.gte('entrada_prevista', d.toISOString()).lt('entrada_prevista', new Date(d.getTime() + 864e5).toISOString());
  }
  if (!silencioso) $('#t-bus').innerHTML = skelFilas(8, 4);
  const { data, error } = await q;
  if (error) return op(error);
  $('#t-bus').innerHTML = data.map(r => `<tr><td>${esc(r.localizador)}</td><td>${esc(r.matricula)}</td><td>${esc(nombre(r.id_parking))}</td><td>${esc(r.origen)}</td>
    <td>${fecha(r.entrada_prevista)}</td><td>${fecha(r.entrada_real)}</td><td>${fecha(r.salida_real)}</td>
    <td><span class="estado estado-${r.estado}">${esc(r.estado.replace('_', ' '))}</span>
      <label class="sr-only" for="st-${r.id_reserva}">${esc(t('adm.cambiar_estado_de', { loc: r.localizador }))}</label>
      <select id="st-${r.id_reserva}" class="sel-estado" data-reserva="${r.id_reserva}" data-loc="${esc(r.localizador)}" data-actual="${r.estado}">
        ${ESTADOS.map(e => `<option value="${e}"${e === r.estado ? ' selected' : ''}>${estado(e)}</option>`).join('')}</select></td></tr>`).join('')
    || `<tr><td colspan="8"><div class="vacio">${icono('ticket')}<strong>${t('js.sin_resultados')}</strong> ${t('js.prueba_otro')}</div></td></tr>`;
}

const ESTADOS = ['pendiente_pago', 'activa', 'en_curso', 'finalizada', 'cancelada', 'no_presentado'];
$('#t-bus').addEventListener('change', async e => {
  const s = e.target.closest('.sel-estado'); if (!s) return;
  const ok = await confirmar(t('js.confirmar_estado', { loc: s.dataset.loc, actual: estado(s.dataset.actual), nuevo: estado(s.value) }), { si: t('js.cambiar_estado') });
  if (!ok) { s.value = s.dataset.actual; return; }
  const { error } = await sb.from('reserva').update({ estado: s.value }).eq('id_reserva', s.dataset.reserva);
  op(error, t('js.estado_cambiado', { loc: s.dataset.loc, estado: estado(s.value) })); buscar(); ocupacion();
});

async function accesos(silencioso = false) {
  if (!silencioso) $('#t-acc').innerHTML = skelFilas(6, 4);
  const { data, error } = await sb.from('acceso').select('*').order('fecha', { ascending: false }).limit(25);
  if (error) return $('#t-acc').innerHTML = `<tr><td colspan="6">${esc(errorHumano(error))}</td></tr>`;
  $('#t-acc').innerHTML = data.map(a => `<tr><td>${fecha(a.fecha ?? a.fecha_hora)}</td><td>${esc(nombre(a.id_parking))}</td><td>${esc(a.matricula_leida)}</td><td>${esc(a.tipo)}</td>
    <td><span class="estado estado-${a.resultado}">${esc(a.resultado)}</span></td><td>${esc(a.motivo)}</td></tr>`).join('') || `<tr><td colspan="6"><div class="vacio">${icono('barrera')}<strong>${t('js.sin_accesos')}</strong> ${t('js.prueba_simulador')}.</div></td></tr>`;
}

// ---------- Parkings (sin borrar: activar/desactivar) ----------
async function cargarParkings() {
  const { data, error } = await sb.from('parking').select('*').order('id_parking');
  if (error) return op(error);
  parkings = data;
  $('#t-pk').innerHTML = data.map(p => `<tr><td>${esc(p.nombre)}</td><td>${esc(p.direccion)}</td><td>${esc(p.ciudad)}</td><td>${p.activo ? t('js.si') : t('js.no')}</td>
    <td style="white-space:nowrap"><button class="btn btn-sec" data-editar="${p.id_parking}">${t('js.editar')}</button>
    <button class="btn btn-sec" data-activo="${p.id_parking}">${p.activo ? t('js.desactivar') : t('js.activar')}</button></td></tr>`).join('');
  const sel = $('#sel-pk'), prev = sel.value;
  sel.innerHTML = data.map(p => `<option value="${p.id_parking}">${esc(p.nombre)}</option>`).join('');
  if (prev) sel.value = prev;
}
$('#t-pk').addEventListener('click', async e => {
  const { editar, activo } = e.target.dataset;
  if (editar) {
    const p = parkings.find(x => x.id_parking == editar);
    $('#pk-id').value = p.id_parking; $('#pk-nombre').value = p.nombre; $('#pk-dir').value = p.direccion;
    $('#pk-ciudad').value = p.ciudad; $('#pk-lat').value = p.latitud ?? ''; $('#pk-lon').value = p.longitud ?? '';
    $('#pk-btn').textContent = t('adm.guardar_pk'); $('#pk-nombre').focus();
  }
  if (activo) {
    const p = parkings.find(x => x.id_parking == activo);
    const { error } = await sb.from('parking').update({ activo: !p.activo }).eq('id_parking', p.id_parking);
    op(error, p.activo ? t('js.parking_desactivado') : t('js.parking_activado')); cargarParkings(); ocupacion();
  }
});
$('#f-pk').addEventListener('submit', async e => {
  e.preventDefault();
  const fila = { nombre: $('#pk-nombre').value.trim(), direccion: $('#pk-dir').value.trim(), ciudad: $('#pk-ciudad').value.trim(),
    latitud: $('#pk-lat').value || null, longitud: $('#pk-lon').value || null };
  const id = $('#pk-id').value;
  const { error } = id ? await sb.from('parking').update(fila).eq('id_parking', id) : await sb.from('parking').insert(fila);
  op(error, id ? t('js.parking_actualizado') : t('js.parking_anadido'));
  if (!error) { e.target.reset(); $('#pk-id').value = ''; $('#pk-btn').textContent = t('adm.guardar_pk'); cargarParkings(); ocupacion(); }
});

// ---------- Plazas y tarifas del parking seleccionado ----------
async function cargarPlazas() {
  const id = +$('#sel-pk').value; if (!id) return;
  const [pl, ta] = await Promise.all([
    sb.from('plaza').select('*').eq('id_parking', id).order('codigo'),
    sb.from('tarifa').select('*').eq('id_parking', id).order('vigente_desde', { ascending: false })
  ]);
  $('#t-pl').innerHTML = (pl.data || []).map(p => `<tr><td>${esc(p.codigo)}</td><td>${esc(p.tipo)}</td><td>${p.reservable ? t('js.si') : t('js.no')}</td>
    <td><span class="estado ${p.estado === 'operativa' ? 'estado-activa' : 'estado-cancelada'}">${esc(p.estado)}</span></td>
    <td style="white-space:nowrap"><button class="btn btn-sec" data-estado="${p.id_plaza}" data-v="${p.estado === 'operativa' ? 'fuera_servicio' : 'operativa'}">${p.estado === 'operativa' ? t('js.fuera_servicio') : t('js.poner_operativa')}</button>
    <button class="btn btn-sec" data-reservable="${p.id_plaza}" data-v="${!p.reservable}">${p.reservable ? t('js.no_reservable') : t('js.reservable')}</button></td></tr>`).join('')
    || `<tr><td colspan="5">${t('js.sin_plazas')}</td></tr>`;
  $('#t-tar').innerHTML = (ta.data || []).map(t => `<tr><td>${esc(t.concepto)}</td><td>${t.precio}</td><td>${fecha(t.vigente_desde)}</td><td>${t.vigente_hasta ? fecha(t.vigente_hasta) : '<strong>vigente</strong>'}</td></tr>`).join('')
    || `<tr><td colspan="4">${t('js.sin_tarifas')}</td></tr>`;
}
$('#sel-pk').addEventListener('change', cargarPlazas);
$('#t-pl').addEventListener('click', async e => {
  const { estado, reservable, v } = e.target.dataset;
  if (!estado && !reservable) return;
  const cambio = estado ? { estado: v } : { reservable: v === 'true' };
  const { error } = await sb.from('plaza').update(cambio).eq('id_plaza', estado || reservable);
  op(error, t('js.plaza_actualizada')); cargarPlazas(); ocupacion();
});
$('#f-pl').addEventListener('submit', async e => {
  e.preventDefault();
  const { error } = await sb.from('plaza').insert({ id_parking: +$('#sel-pk').value, codigo: $('#pl-cod').value.trim().toUpperCase(),
    tipo: $('#pl-tipo').value, reservable: $('#pl-res').checked });
  op(error, t('js.plaza_anadida')); if (!error) { $('#pl-cod').value = ''; cargarPlazas(); ocupacion(); }
});
$('#f-tar').addEventListener('submit', async e => {
  e.preventDefault();
  const id = +$('#sel-pk').value, concepto = $('#tar-con').value, ahora = new Date().toISOString();
  // cerrar la vigente y abrir la nueva: así no se pierde el histórico de precios
  const cierre = await sb.from('tarifa').update({ vigente_hasta: ahora }).eq('id_parking', id).eq('concepto', concepto).is('vigente_hasta', null);
  if (cierre.error) return op(cierre.error);
  const { error } = await sb.from('tarifa').insert({ id_parking: id, concepto, precio: +$('#tar-pre').value, vigente_desde: ahora });
  op(error, t('js.tarifa_aplicada')); if (!error) { e.target.reset(); cargarPlazas(); }
});

$('#f-bus').addEventListener('submit', buscar);
await cargarParkings();
ocupacion(); buscar(); accesos(); cargarPlazas();

// ---------- Tiempo real: lo que hace la barrera aparece solo ----------
// 1) Supabase Realtime (si las tablas están en la publicación supabase_realtime, ver schema.sql).
// 2) Refresco cada 3 s como respaldo: funciona aunque Realtime no esté activado.
let refrescando = false;
async function refrescar() {
  if (refrescando || document.hidden) return;
  refrescando = true;
  try {
    const editando = $('#t-bus').contains(document.activeElement);   // no pisar un cambio de estado a medias
    await Promise.all([ocupacion(), accesos(true), editando ? null : buscar(null, true)]);
    $('#en-directo').dataset.hora = new Date().toLocaleTimeString();
  } finally { refrescando = false; }
}
setInterval(refrescar, 3000);
document.addEventListener('visibilitychange', refrescar);
let espera;
sb.channel('panel-admin')
  .on('postgres_changes', { event: '*', schema: 'public', table: 'acceso' }, () => { clearTimeout(espera); espera = setTimeout(refrescar, 300); })
  .on('postgres_changes', { event: '*', schema: 'public', table: 'reserva' }, () => { clearTimeout(espera); espera = setTimeout(refrescar, 300); })
  .subscribe();
