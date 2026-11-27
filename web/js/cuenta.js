import { sb, $, eur, fecha, esc, msg, isoLocal, usuario, toast, icono, skelFilas, errorHumano, confirmar } from './supabase.js';
import { code39 } from './codigo.js';
import { t, estado } from './idioma.js';

const u = await usuario();
if (sb && !u) { location.replace('auth.html?next=cuenta.html'); await new Promise(() => {}); } // sin sesion: no sigue mientras redirige
if (!sb) await new Promise(() => {}); // sin config: el aviso ya se muestra; detenemos el módulo sin error en consola

let { data: cli } = await sb.from('cliente').select('nombre, apellidos, dni, email, telefono').eq('id', u.id).maybeSingle();

// ---------- Perfil ----------
$('#p-nombre').value = cli?.nombre ?? ''; $('#p-apellidos').value = cli?.apellidos ?? '';
$('#p-dni').value = cli?.dni ?? ''; $('#p-tel').value = cli?.telefono ?? ''; $('#p-email').value = cli?.email ?? u.email;
$('#f-perfil').addEventListener('submit', async e => {
  e.preventDefault();
  const m = $('#m-perfil'), malo = [...e.target.elements].find(el => el.willValidate && !el.checkValidity());
  if (malo) { malo.focus(); return msg(m, `Revisa «${e.target.querySelector(`label[for="${malo.id}"]`).textContent.replace(' *', '')}»: ${malo.validationMessage}`, 'error'); }
  const cambios = { nombre: $('#p-nombre').value.trim(), apellidos: $('#p-apellidos').value.trim(), dni: $('#p-dni').value.trim().toUpperCase(), telefono: $('#p-tel').value.trim() };
  const { error } = await sb.from('cliente').update(cambios).eq('id', u.id);
  if (error) return msg(m, error, 'error');
  cli = { ...cli, ...cambios }; m.hidden = true; toast(t('js.datos_guardados'));
  $('#saludo').textContent = `${cli.nombre} ${cli.apellidos}`;
});

// ---------- Métodos de pago: solo tipo + alias, nunca número de tarjeta ni CVV ----------
const nombreTipo = (tipo) => t({ tarjeta: 'js.tipo_tarjeta', bizum: 'js.tipo_bizum', paypal: 'js.tipo_paypal' }[tipo] || tipo);
async function cargarMetodos() {
  const { data, error } = await sb.from('metodo_pago').select('*').eq('id_cliente', u.id).order('fecha_alta');
  if (error) return msg($('#m-pago'), error, 'error');
  $('#l-pago').innerHTML = data.map(mp => `<li><span><strong>${esc(nombreTipo[mp.tipo] || mp.tipo)}</strong> · ${esc(mp.alias)}</span>
    <button class="btn btn-peligro" type="button" data-quitar="${mp.id_metodo}" aria-label="Quitar ${esc(mp.alias)}">Quitar</button></li>`).join('')
    || `<li class="vacio">${icono('ticket')}<strong>Sin métodos guardados</strong>Puedes reservar igualmente: en la demo el pago es simulado.</li>`;
  $('#r-metodo').innerHTML = '<option value="">Pago en el momento (simulado)</option>'
    + data.map(mp => `<option value="${mp.id_metodo}">${esc(nombreTipo[mp.tipo] || mp.tipo)} · ${esc(mp.alias)}</option>`).join('');
}
$('#f-pago').addEventListener('submit', async e => {
  e.preventDefault();
  const m = $('#m-pago'), alias = $('#mp-alias').value.trim();
  if (!alias) { $('#mp-alias').focus(); return msg(m, t('js.escribe_alias'), 'error'); }
  if (/\d{8,}/.test(alias.replace(/[\s-]/g, ''))) { $('#mp-alias').focus(); return msg(m, t('js.no_numero_tarjeta'), 'error'); }
  const { error } = await sb.from('metodo_pago').insert({ id_cliente: u.id, tipo: $('#mp-tipo').value, alias });
  if (error) return msg(m, error, 'error');
  e.target.reset(); m.hidden = true; toast(t('js.metodo_anadido')); cargarMetodos();
});
$('#l-pago').addEventListener('click', async e => {
  const id = e.target.closest('[data-quitar]')?.dataset.quitar;
  if (!id || !await confirmar(t('js.confirmar_quitar_pago'), { si: t('js.quitar'), peligro: true })) return;
  const { error } = await sb.from('metodo_pago').delete().eq('id_metodo', id);
  toast(error ? errorHumano(error) : t('js.metodo_quitado'), error ? 'error' : 'ok'); cargarMetodos();
});
cargarMetodos();
$('#saludo').textContent = cli ? `${cli.nombre} ${cli.apellidos}` : u.email;

// ---------- Vehículos ----------
let vehiculos = [];
async function cargarVehiculos() {
  $('#t-veh').innerHTML = skelFilas(4, 2);
  const { data, error } = await sb.from('vehiculo').select('*').eq('id_cliente', u.id).eq('activo', true).order('id_vehiculo');
  if (error) return msg($('#m-veh'), error, 'error');
  vehiculos = data;
  $('#t-veh').innerHTML = data.map(v => `<tr><td><strong>${esc(v.matricula)}</strong></td><td>${esc([v.marca, v.modelo].filter(Boolean).join(' ')) || '—'}</td><td>${esc(v.color) || '—'}</td>
    <td><button class="btn btn-peligro" data-baja="${v.id_vehiculo}">${t('js.baja_veh')}</button></td></tr>`).join('')
    || `<tr><td colspan="4"><div class="vacio">${icono('coche')}<strong>Aún no tienes vehículos</strong>Añade la matrícula abajo: la usaremos para abrirte la barrera.</div></td></tr>`;
  $('#r-veh').innerHTML = data.map(v => `<option value="${v.id_vehiculo}">${esc(v.matricula)}</option>`).join('');
}
$('#f-veh').addEventListener('submit', async e => {
  e.preventDefault();
  const m = $('#m-veh');
  const matricula = $('#v-mat').value.toUpperCase().replace(/[\s-]/g, '');
  if (!/^[A-Z0-9]{4,10}$/.test(matricula)) { $('#v-mat').focus(); return msg(m, t('js.matricula_invalida'), 'error'); }
  const { error } = await sb.from('vehiculo').insert({ id_cliente: u.id, matricula,
    marca: $('#v-marca').value.trim() || null, modelo: $('#v-modelo').value.trim() || null, color: $('#v-color').value.trim() || null });
  if (error) return msg(m, error.code === '23505' ? t('js.matricula_ya') : error, 'error');
  e.target.reset(); m.hidden = true; toast(t('js.vehiculo_anadido', { mat: matricula })); cargarVehiculos();
});
$('#t-veh').addEventListener('click', async e => {
  const id = e.target.dataset.baja; if (!id || !await confirmar(t('js.confirmar_baja'), { si: t('js.baja_veh'), peligro: true })) return;
  const { error } = await sb.from('vehiculo').update({ activo: false }).eq('id_vehiculo', id);
  toast(error ? errorHumano(error) : t('js.vehiculo_baja'), error ? 'error' : 'ok');
  cargarVehiculos();
});

// ---------- Reservar ----------
const { data: parkings } = await sb.from('v_parkings').select('id_parking, nombre').order('id_parking');
const nombreParking = Object.fromEntries((parkings || []).map(p => [p.id_parking, p.nombre]));
$('#r-parking').innerHTML = (parkings || []).map(p => `<option value="${p.id_parking}">${esc(p.nombre)}</option>`).join('');
const pre = new URLSearchParams(location.search).get('parking'); if (pre) $('#r-parking').value = pre;
const ini = new Date(Date.now() + 3600e3); ini.setMinutes(0, 0, 0);
$('#r-ent').value = isoLocal(ini); $('#r-sal').value = isoLocal(new Date(ini.getTime() + 2 * 3600e3));

const params = () => ({ p_parking: +$('#r-parking').value, p_entrada: new Date($('#r-ent').value).toISOString(), p_salida: new Date($('#r-sal').value).toISOString() });
let timer;
$('#f-res').addEventListener('input', e => { if (e.target.id !== 'r-acepta') { clearTimeout(timer); timer = setTimeout(previsualizar, 300); } });
async function previsualizar() {
  const libres = $('#r-libres');
  if (!$('#r-ent').value || !$('#r-sal').value || new Date($('#r-sal').value) <= new Date($('#r-ent').value)) {
    libres.textContent = '---'; $('#r-total').textContent = '—'; $('#r-det').textContent = t('js.salida_posterior'); return;
  }
  const [l, p] = await Promise.all([sb.rpc('plazas_libres', params()), sb.rpc('calcular_precio', params())]);
  const n = l.data ?? 0;
  libres.textContent = String(n).padStart(3, '0');
  libres.className = 'led ' + (n > 0 ? 'led-libre' : 'led-completo');
  $('#r-total').textContent = p.error ? '—' : eur(p.data.total);
  $('#r-det').textContent = p.error ? p.error.message : `${t('js.gestion_incluida', { min: p.data.minutos })}`;
}
$('#f-res').addEventListener('submit', async e => {
  e.preventDefault();
  const m = $('#m-res');
  if (!$('#r-veh').value) return msg(m, t('js.anade_vehiculo'), 'error');
  if (!$('#r-acepta').checked) { $('#r-acepta').focus(); return msg(m, t('js.acepta_condiciones'), 'error'); }
  const b = e.target.querySelector('button[type=submit]'); b.disabled = true;
  const { data, error } = await sb.rpc('crear_reserva', { ...params(), p_vehiculo: +$('#r-veh').value, p_acepta: true, p_metodo: $('#r-metodo').value ? +$('#r-metodo').value : null });
  b.disabled = false;
  if (error) return msg(m, error, 'error');
  m.hidden = true; toast(t('js.reserva_confirmada', { loc: data.localizador, total: eur(data.total) }));
  $('#r-acepta').checked = false; await cargarReservas(); previsualizar(); verTicket(data.id_reserva);
});

// ---------- Mis reservas ----------
let reservas = [];
async function cargarReservas() {
  $('#t-res').innerHTML = skelFilas(8, 3);
  const { data, error } = await sb.from('reserva').select('*').eq('id_cliente', u.id).order('entrada_prevista', { ascending: false });
  if (error) return msg($('#m-mis'), error, 'error');
  reservas = data;
  $('#t-res').innerHTML = data.map(r => `<tr><td><strong>${esc(r.localizador)}</strong></td><td>${esc(nombreParking[r.id_parking] || r.id_parking)}</td><td>${esc(r.matricula)}</td>
    <td>${fecha(r.entrada_prevista)}</td><td>${fecha(r.salida_prevista)}</td><td>${eur(Number(r.importe_base) + Number(r.gastos_gestion))}</td>
    <td><span class="estado estado-${r.estado}">${estado(r.estado)}</span></td>
    <td style="white-space:nowrap">${r.estado === 'activa' && new Date(r.entrada_prevista) > new Date() ? `<button class="btn btn-sec" data-editar="${r.id_reserva}">${t('js.editar')}</button> <button class="btn btn-peligro" data-cancelar="${r.id_reserva}">${t('js.cancelar')}</button> ` : ''}
      <button class="btn btn-sec" data-imprimir="${r.id_reserva}">${icono('ticket')}Ticket</button></td></tr>`).join('')
    || `<tr><td colspan="8"><div class="vacio">${icono('ticket')}<strong>${t('js.sin_reservas')}</strong><a href="#reservar">${t('js.primera_reserva')}</a></div></td></tr>`;
}
$('#t-res').addEventListener('click', async e => {
  const { cancelar, imprimir, editar } = e.target.closest('button')?.dataset || {}; // el clic puede caer en el icono
  if (editar) abrirEditar(+editar);
  if (cancelar) {
    if (!await confirmar(t('js.confirmar_cancelar'), { si: t('js.cancelar'), peligro: true })) return;
    const { error } = await sb.rpc('cancelar_reserva', { p_id: +cancelar });
    toast(error ? errorHumano(error) : t('js.reserva_cancelada'), error ? 'error' : 'ok');
    cargarReservas();
  }
  if (imprimir) verTicket(+imprimir);
});

// ---------- Editar reserva: mismo parking; cambia vehículo y horario, cobra o devuelve la diferencia ----------
let editando = null;
const paramsEd = () => ({ p_parking: editando.id_parking, p_entrada: new Date($('#ed-ent').value).toISOString(), p_salida: new Date($('#ed-sal').value).toISOString() });
function abrirEditar(id) {
  editando = reservas.find(x => x.id_reserva == id); if (!editando) return;
  $('#ed-loc').textContent = `${editando.localizador} · ${nombreParking[editando.id_parking] || ''}`;
  $('#ed-veh').innerHTML = vehiculos.map(v => `<option value="${v.id_vehiculo}">${esc(v.matricula)}</option>`).join('');
  $('#ed-veh').value = editando.id_vehiculo;
  $('#ed-ent').value = isoLocal(new Date(editando.entrada_prevista)); $('#ed-sal').value = isoLocal(new Date(editando.salida_prevista));
  $('#m-editar').hidden = true; previsualizarEd(); $('#dlg-editar').showModal();
}
async function previsualizarEd() {
  if (!$('#ed-ent').value || !$('#ed-sal').value || new Date($('#ed-sal').value) <= new Date($('#ed-ent').value)) {
    $('#ed-total').textContent = '—'; $('#ed-det').textContent = t('js.salida_posterior'); return;
  }
  const { data, error } = await sb.rpc('calcular_precio', paramsEd());
  if (error) { $('#ed-total').textContent = '—'; $('#ed-det').textContent = errorHumano(error); return; }
  const dif = data.total - (Number(editando.importe_base) + Number(editando.gastos_gestion));
  $('#ed-total').textContent = eur(data.total);
  $('#ed-det').textContent = dif > 0 ? t('js.se_cobraran', { x: eur(dif) }) : dif < 0 ? t('js.se_devolveran', { x: eur(-dif) }) : t('js.mismo_importe');
}
let te;
$('#f-editar').addEventListener('input', () => { clearTimeout(te); te = setTimeout(previsualizarEd, 300); });
$('#ed-cerrar').addEventListener('click', () => $('#dlg-editar').close());
$('#f-editar').addEventListener('submit', async e => {
  e.preventDefault();
  const b = e.target.querySelector('button[type=submit]'); b.disabled = true;
  const { data, error } = await sb.rpc('editar_reserva', { p_id: editando.id_reserva, p_vehiculo: +$('#ed-veh').value,
    p_entrada: paramsEd().p_entrada, p_salida: paramsEd().p_salida });
  b.disabled = false;
  if (error) return msg($('#m-editar'), error, 'error');
  $('#dlg-editar').close();
  const d = Number(data.diferencia);
  toast(t('js.reserva_modificada', { total: eur(data.total) }) + (d > 0 ? t('js.cobro_de', { x: eur(d) }) : d < 0 ? t('js.reembolso_de', { x: eur(-d) }) : ''));
  await cargarReservas(); previsualizar();
});

// Ticket: diálogo con código de barras del localizador; se imprime solo el ticket
function verTicket(id) {
  const r = reservas.find(x => x.id_reserva == id); if (!r) return;
  const total = Number(r.importe_base) + Number(r.gastos_gestion);
  $('#ticket-cuerpo').innerHTML = `
    <div class="tk-cab"><img src="img/medol_sistemes_simbolo.png" alt="" width="36" height="36"><div><strong>Parking Mèdol</strong><br><span>Mèdol Sistemes · Tarragona</span></div></div>
    <p class="tk-loc">${esc(r.localizador)}</p>
    <dl class="tk-dl">
      <dt>${t('tk.titular')}</dt><dd>${esc(cli ? `${cli.nombre} ${cli.apellidos}` : u.email)}</dd>
      ${cli?.dni ? `<dt>${t('tk.dni')}</dt><dd>${esc(cli.dni)}</dd>` : ''}
      <dt>${t('tk.parking')}</dt><dd>${esc(nombreParking[r.id_parking] || r.id_parking)}</dd>
      <dt>${t('tk.matricula')}</dt><dd class="tk-mat">${esc(r.matricula)}</dd>
      <dt>${t('tk.entrada')}</dt><dd>${fecha(r.entrada_prevista)}</dd>
      <dt>${t('tk.salida')}</dt><dd>${fecha(r.salida_prevista)}</dd>
      <dt>${t('tk.importe')}</dt><dd>${eur(r.importe_base)}</dd>
      <dt>${t('tk.gestion')}</dt><dd>${eur(r.gastos_gestion)}</dd>
      <dt>${t('tk.total')}</dt><dd><strong>${eur(total)}</strong></dd>
      <dt>${t('tk.estado')}</dt><dd><span class="estado estado-${r.estado}">${estado(r.estado)}</span></dd>
    </dl>
    ${code39(r.localizador)}
    <p class="tk-pie">Acceso por lectura de matrícula desde 30 min antes de la entrada. Condiciones aceptadas el ${fecha(r.fecha_aceptacion_condiciones)}.</p>`;
  $('#dlg-ticket').showModal();
}
$('#tk-imprimir').addEventListener('click', () => window.print());

// PDF: jsPDF se carga solo al pulsar; el ticket se dibuja como texto + barras (nítido y sin capturas)
let jspdfListo;
$('#tk-pdf').addEventListener('click', async () => {
  const btn = $('#tk-pdf'); btn.disabled = true;
  try {
    jspdfListo ??= new Promise((ok, ko) => {
      const s = document.createElement('script');
      s.src = 'https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js';
      s.onload = ok; s.onerror = () => { jspdfListo = null; ko(new Error('No se pudo cargar el generador de PDF')); };
      document.head.append(s);
    });
    await jspdfListo;
    const c = $('#ticket-cuerpo'), loc = c.querySelector('.tk-loc').textContent.trim();
    const doc = new window.jspdf.jsPDF({ unit: 'mm', format: 'a5' }); // A5: 148 x 210
    doc.setFont('helvetica', 'bold').setFontSize(16).text('Parking Mèdol', 14, 18);
    doc.setFont('helvetica', 'normal').setFontSize(10).setTextColor(90).text('Mèdol Sistemes · Tarragona', 14, 24);
    doc.setDrawColor(180).setLineDashPattern([1, 1], 0).line(14, 28, 134, 28).setLineDashPattern([], 0);
    doc.setTextColor(0).setFont('helvetica', 'bold').setFontSize(22).text(loc, 74, 40, { align: 'center' });
    let y = 52; doc.setFontSize(11);
    const dd = c.querySelectorAll('.tk-dl dd');
    c.querySelectorAll('.tk-dl dt').forEach((dt, i) => {
      doc.setFont('helvetica', 'normal').setTextColor(90).text(dt.textContent.trim(), 14, y);
      doc.setFont('helvetica', dd[i].querySelector('strong') ? 'bold' : 'normal').setTextColor(0).text(dd[i].textContent.trim(), 134, y, { align: 'right' });
      y += 7;
    });
    const svg = c.querySelector('svg.barras'), ancho = svg.viewBox.baseVal.width, k = 120 / ancho;
    svg.querySelectorAll('g rect').forEach(r => doc.rect(14 + r.x.baseVal.value * k, y + 2, r.width.baseVal.value * k, 22, 'F'));
    doc.setFontSize(8).setTextColor(90).text(doc.splitTextToSize(c.querySelector('.tk-pie').textContent.trim(), 120), 14, y + 32);
    doc.save(`ticket-${loc}.pdf`);
  } catch (e) { alert(e.message); } finally { btn.disabled = false; }
});

cargarVehiculos(); cargarReservas(); previsualizar();
