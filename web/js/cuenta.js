import { sb, $, eur, fecha, esc, msg, isoLocal, usuario } from './supabase.js';

const u = await usuario();
if (sb && !u) location.replace('auth.html?next=cuenta.html');
if (!sb) await new Promise(() => {}); // sin config: el aviso ya se muestra; detenemos el módulo sin error en consola

const { data: cli } = await sb.from('cliente').select('nombre, apellidos, dni, email').eq('id', u.id).maybeSingle();
$('#saludo').textContent = cli ? `${cli.nombre} ${cli.apellidos}` : u.email;

// ---------- Vehículos ----------
let vehiculos = [];
async function cargarVehiculos() {
  const { data, error } = await sb.from('vehiculo').select('*').eq('id_cliente', u.id).eq('activo', true).order('id_vehiculo');
  if (error) return msg($('#m-veh'), error.message, 'error');
  vehiculos = data;
  $('#t-veh').innerHTML = data.map(v => `<tr><td><strong>${esc(v.matricula)}</strong></td><td>${esc([v.marca, v.modelo].filter(Boolean).join(' ')) || '—'}</td><td>${esc(v.color) || '—'}</td>
    <td><button class="btn btn-peligro" data-baja="${v.id_vehiculo}">Dar de baja</button></td></tr>`).join('')
    || '<tr><td colspan="4">Aún no tienes vehículos. Añade uno para poder reservar.</td></tr>';
  $('#r-veh').innerHTML = data.map(v => `<option value="${v.id_vehiculo}">${esc(v.matricula)}</option>`).join('');
}
$('#f-veh').addEventListener('submit', async e => {
  e.preventDefault();
  const m = $('#m-veh');
  const matricula = $('#v-mat').value.toUpperCase().replace(/[\s-]/g, '');
  if (!/^[A-Z0-9]{4,10}$/.test(matricula)) { $('#v-mat').focus(); return msg(m, 'La matrícula debe tener entre 4 y 10 letras o números.', 'error'); }
  const { error } = await sb.from('vehiculo').insert({ id_cliente: u.id, matricula,
    marca: $('#v-marca').value.trim() || null, modelo: $('#v-modelo').value.trim() || null, color: $('#v-color').value.trim() || null });
  if (error) return msg(m, error.code === '23505' ? 'Esa matrícula ya está registrada.' : error.message, 'error');
  e.target.reset(); msg(m, `Vehículo ${matricula} añadido.`); cargarVehiculos();
});
$('#t-veh').addEventListener('click', async e => {
  const id = e.target.dataset.baja; if (!id || !confirm('¿Dar de baja este vehículo?')) return;
  const { error } = await sb.from('vehiculo').update({ activo: false }).eq('id_vehiculo', id);
  msg($('#m-veh'), error ? error.message : 'Vehículo dado de baja.', error ? 'error' : 'ok');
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
  const { data, error } = await sb.rpc('crear_reserva', { ...params(), p_vehiculo: +$('#r-veh').value, p_acepta: true });
  b.disabled = false;
  if (error) return msg(m, error.message, 'error');
  msg(m, `Reserva confirmada. Localizador ${data.localizador} · total ${eur(data.total)}.`);
  $('#r-acepta').checked = false; cargarReservas(); previsualizar();
});

// ---------- Mis reservas ----------
let reservas = [];
async function cargarReservas() {
  const { data, error } = await sb.from('reserva').select('*').eq('id_cliente', u.id).order('entrada_prevista', { ascending: false });
  if (error) return msg($('#m-mis'), error.message, 'error');
  reservas = data;
  $('#t-res').innerHTML = data.map(r => `<tr><td><strong>${esc(r.localizador)}</strong></td><td>${esc(nombreParking[r.id_parking] || r.id_parking)}</td><td>${esc(r.matricula)}</td>
    <td>${fecha(r.entrada_prevista)}</td><td>${fecha(r.salida_prevista)}</td><td>${eur(Number(r.importe_base) + Number(r.gastos_gestion))}</td>
    <td><span class="estado estado-${r.estado}">${r.estado.replace('_', ' ')}</span></td>
    <td style="white-space:nowrap">${r.estado === 'activa' && new Date(r.entrada_prevista) > new Date() ? `<button class="btn btn-peligro" data-cancelar="${r.id_reserva}">Cancelar</button> ` : ''}
      <button class="btn btn-sec" data-imprimir="${r.id_reserva}">Justificante</button></td></tr>`).join('')
    || '<tr><td colspan="8">Todavía no tienes reservas.</td></tr>';
}
$('#t-res').addEventListener('click', async e => {
  const { cancelar, imprimir } = e.target.dataset;
  if (cancelar) {
    if (!confirm('¿Cancelar la reserva? Se te devolverá el importe.')) return;
    const { error } = await sb.rpc('cancelar_reserva', { p_id: +cancelar });
    msg($('#m-mis'), error ? error.message : 'Reserva cancelada. El reembolso está en camino.', error ? 'error' : 'ok');
    cargarReservas();
  }
  if (imprimir) {
    const r = reservas.find(x => x.id_reserva == imprimir);
    $('#justificante').innerHTML = `<h1>Justificante de reserva</h1><p>Mèdol Sistemes · Parking Mèdol, Tarragona</p>
      <table><tbody>
      <tr><th>Localizador</th><td>${esc(r.localizador)}</td></tr>
      <tr><th>Cliente</th><td>${esc(cli ? `${cli.nombre} ${cli.apellidos} (${cli.dni})` : u.email)}</td></tr>
      <tr><th>Parking</th><td>${esc(nombreParking[r.id_parking] || r.id_parking)}</td></tr>
      <tr><th>Matrícula</th><td>${esc(r.matricula)}</td></tr>
      <tr><th>Entrada prevista</th><td>${fecha(r.entrada_prevista)}</td></tr>
      <tr><th>Salida prevista</th><td>${fecha(r.salida_prevista)}</td></tr>
      <tr><th>Importe base</th><td>${eur(r.importe_base)}</td></tr>
      <tr><th>Gastos de gestión</th><td>${eur(r.gastos_gestion)}</td></tr>
      <tr><th>Total</th><td><strong>${eur(Number(r.importe_base) + Number(r.gastos_gestion))}</strong></td></tr>
      <tr><th>Estado</th><td>${esc(r.estado)}</td></tr>
      <tr><th>Condiciones aceptadas</th><td>${fecha(r.fecha_aceptacion_condiciones)}</td></tr>
      </tbody></table><p>Presenta tu vehículo en la entrada: la cámara leerá la matrícula.</p>`;
    window.print();
  }
});

cargarVehiculos(); cargarReservas(); previsualizar();
