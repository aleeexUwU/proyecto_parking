import { sb, $, eur, fecha, esc, msg, isoLocal, usuario, toast, icono, skelFilas, errorHumano, confirmar } from './supabase.js';
import { code39 } from './codigo.js';

const u = await usuario();
if (sb && !u) location.replace('auth.html?next=cuenta.html');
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
  cli = { ...cli, ...cambios }; m.hidden = true; toast('Datos guardados.');
  $('#saludo').textContent = `${cli.nombre} ${cli.apellidos}`;
});

// ---------- Métodos de pago: solo tipo + alias, nunca número de tarjeta ni CVV ----------
const nombreTipo = { tarjeta: 'Tarjeta', bizum: 'Bizum', paypal: 'PayPal' };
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
  if (!alias) { $('#mp-alias').focus(); return msg(m, 'Escribe un alias para reconocer el método.', 'error'); }
  if (/\d{8,}/.test(alias.replace(/[\s-]/g, ''))) { $('#mp-alias').focus(); return msg(m, 'No escribas el número completo de la tarjeta: basta con los 4 últimos dígitos.', 'error'); }
  const { error } = await sb.from('metodo_pago').insert({ id_cliente: u.id, tipo: $('#mp-tipo').value, alias });
  if (error) return msg(m, error, 'error');
  e.target.reset(); m.hidden = true; toast('Método de pago añadido.'); cargarMetodos();
});
$('#l-pago').addEventListener('click', async e => {
  const id = e.target.closest('[data-quitar]')?.dataset.quitar;
  if (!id || !await confirmar('¿Quitar este método de pago?', { si: 'Quitar', peligro: true })) return;
  const { error } = await sb.from('metodo_pago').delete().eq('id_metodo', id);
  toast(error ? errorHumano(error) : 'Método de pago quitado.', error ? 'error' : 'ok'); cargarMetodos();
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
    <td><button class="btn btn-peligro" data-baja="${v.id_vehiculo}">Dar de baja</button></td></tr>`).join('')
    || `<tr><td colspan="4"><div class="vacio">${icono('coche')}<strong>Aún no tienes vehículos</strong>Añade la matrícula abajo: la usaremos para abrirte la barrera.</div></td></tr>`;
  $('#r-veh').innerHTML = data.map(v => `<option value="${v.id_vehiculo}">${esc(v.matricula)}</option>`).join('');
}
$('#f-veh').addEventListener('submit', async e => {
  e.preventDefault();
  const m = $('#m-veh');
  const matricula = $('#v-mat').value.toUpperCase().replace(/[\s-]/g, '');
  if (!/^[A-Z0-9]{4,10}$/.test(matricula)) { $('#v-mat').focus(); return msg(m, 'La matrícula debe tener entre 4 y 10 letras o números.', 'error'); }
  const { error } = await sb.from('vehiculo').insert({ id_cliente: u.id, matricula,
    marca: $('#v-marca').value.trim() || null, modelo: $('#v-modelo').value.trim() || null, color: $('#v-color').value.trim() || null });
  if (error) return msg(m, error.code === '23505' ? 'Esa matrícula ya está registrada.' : error, 'error');
  e.target.reset(); m.hidden = true; toast(`Vehículo ${matricula} añadido.`); cargarVehiculos();
});
$('#t-veh').addEventListener('click', async e => {
  const id = e.target.dataset.baja; if (!id || !await confirmar('¿Dar de baja este vehículo? Ya no podrás usarlo para reservar.', { si: 'Dar de baja', peligro: true })) return;
  const { error } = await sb.from('vehiculo').update({ activo: false }).eq('id_vehiculo', id);
  toast(error ? errorHumano(error) : 'Vehículo dado de baja.', error ? 'error' : 'ok');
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
let t;
$('#f-res').addEventListener('input', e => { if (e.target.id !== 'r-acepta') { clearTimeout(t); t = setTimeout(previsualizar, 300); } });
async function previsualizar() {
  const libres = $('#r-libres');
  if (!$('#r-ent').value || !$('#r-sal').value || new Date($('#r-sal').value) <= new Date($('#r-ent').value)) {
    libres.textContent = '---'; $('#r-total').textContent = '—'; $('#r-det').textContent = 'La salida debe ser posterior a la entrada'; return;
  }
  const [l, p] = await Promise.all([sb.rpc('plazas_libres', params()), sb.rpc('calcular_precio', params())]);
  const n = l.data ?? 0;
  libres.textContent = String(n).padStart(3, '0');
  libres.className = 'led ' + (n > 0 ? 'led-libre' : 'led-completo');
  $('#r-total').textContent = p.error ? '—' : eur(p.data.total);
  $('#r-det').textContent = p.error ? p.error.message : `${p.data.minutos} min, gestión incluida`;
}
$('#f-res').addEventListener('submit', async e => {
  e.preventDefault();
  const m = $('#m-res');
  if (!$('#r-veh').value) return msg(m, 'Añade primero un vehículo.', 'error');
  if (!$('#r-acepta').checked) { $('#r-acepta').focus(); return msg(m, 'Debes aceptar las condiciones para reservar.', 'error'); }
  const b = e.target.querySelector('button[type=submit]'); b.disabled = true;
  const { data, error } = await sb.rpc('crear_reserva', { ...params(), p_vehiculo: +$('#r-veh').value, p_acepta: true, p_metodo: $('#r-metodo').value ? +$('#r-metodo').value : null });
  b.disabled = false;
  if (error) return msg(m, error, 'error');
  m.hidden = true; toast(`Reserva confirmada: ${data.localizador} (${eur(data.total)}).`);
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
    <td><span class="estado estado-${r.estado}">${r.estado.replace('_', ' ')}</span></td>
    <td style="white-space:nowrap">${r.estado === 'activa' && new Date(r.entrada_prevista) > new Date() ? `<button class="btn btn-sec" data-editar="${r.id_reserva}">Editar</button> <button class="btn btn-peligro" data-cancelar="${r.id_reserva}">Cancelar</button> ` : ''}
      <button class="btn btn-sec" data-imprimir="${r.id_reserva}">${icono('ticket')}Ticket</button></td></tr>`).join('')
    || `<tr><td colspan="8"><div class="vacio">${icono('ticket')}<strong>Todavía no tienes reservas</strong><a href="#reservar">Reserva tu primera plaza</a></div></td></tr>`;
}
$('#t-res').addEventListener('click', async e => {
  const { cancelar, imprimir, editar } = e.target.dataset;
  if (editar) abrirEditar(+editar);
  if (cancelar) {
    if (!await confirmar('¿Cancelar la reserva? Se te devolverá el importe pagado.', { si: 'Cancelar reserva', peligro: true })) return;
    const { error } = await sb.rpc('cancelar_reserva', { p_id: +cancelar });
    toast(error ? errorHumano(error) : 'Reserva cancelada. El reembolso está en camino.', error ? 'error' : 'ok');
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
    $('#ed-total').textContent = '—'; $('#ed-det').textContent = 'La salida debe ser posterior a la entrada'; return;
  }
  const { data, error } = await sb.rpc('calcular_precio', paramsEd());
  if (error) { $('#ed-total').textContent = '—'; $('#ed-det').textContent = errorHumano(error); return; }
  const dif = data.total - (Number(editando.importe_base) + Number(editando.gastos_gestion));
  $('#ed-total').textContent = eur(data.total);
  $('#ed-det').textContent = dif > 0 ? `se cobrarán ${eur(dif)} más` : dif < 0 ? `se te devolverán ${eur(-dif)}` : 'mismo importe';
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
  toast(`Reserva modificada. Nuevo total ${eur(data.total)}${d > 0 ? ` (cobro de ${eur(d)})` : d < 0 ? ` (reembolso de ${eur(-d)})` : ''}.`);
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
      <dt>Titular</dt><dd>${esc(cli ? `${cli.nombre} ${cli.apellidos}` : u.email)}</dd>
      ${cli?.dni ? `<dt>DNI</dt><dd>${esc(cli.dni)}</dd>` : ''}
      <dt>Parking</dt><dd>${esc(nombreParking[r.id_parking] || r.id_parking)}</dd>
      <dt>Matrícula</dt><dd class="tk-mat">${esc(r.matricula)}</dd>
      <dt>Entrada</dt><dd>${fecha(r.entrada_prevista)}</dd>
      <dt>Salida</dt><dd>${fecha(r.salida_prevista)}</dd>
      <dt>Importe</dt><dd>${eur(r.importe_base)}</dd>
      <dt>Gestión</dt><dd>${eur(r.gastos_gestion)}</dd>
      <dt>Total pagado</dt><dd><strong>${eur(total)}</strong></dd>
      <dt>Estado</dt><dd><span class="estado estado-${r.estado}">${esc(r.estado.replace('_', ' '))}</span></dd>
    </dl>
    ${code39(r.localizador)}
    <p class="tk-pie">Acceso por lectura de matrícula desde 30 min antes de la entrada. Condiciones aceptadas el ${fecha(r.fecha_aceptacion_condiciones)}.</p>`;
  $('#dlg-ticket').showModal();
}
$('#tk-imprimir').addEventListener('click', () => window.print());

cargarVehiculos(); cargarReservas(); previsualizar();
