import { sb, $, eur, esc } from './supabase.js';

const display = $('#display'), brazo = $('#brazo');
const pantalla = (texto, ok) => { display.textContent = texto; display.className = 'led ' + (ok ? 'led-libre' : 'led-completo'); };

function mover(abrir) {
  brazo.style.transform = abrir ? 'rotate(80deg)' : 'rotate(0deg)';
  $('#semaforo').setAttribute('fill', abrir ? '#39e07a' : '#ff4a3d');
  $('#t-barrera').textContent = abrir ? 'Barrera abierta' : 'Barrera cerrada';
}
let cierre;

if (!sb) pantalla('SIN CONEXIÓN\nConfigura Supabase', false);
else {
  const { data } = await sb.from('v_parkings').select('id_parking, nombre').order('id_parking');
  $('#b-parking').innerHTML = (data || []).map(p => `<option value="${p.id_parking}">${esc(p.nombre)}</option>`).join('');
}
const claveDemo = () => { $('#b-clave').value = `demo-esp32-${$('#b-parking').value}`; };
$('#b-parking').addEventListener('change', claveDemo); claveDemo();

$('#f-bar').addEventListener('submit', async e => {
  e.preventDefault();
  if (!sb) return;
  const tipo = e.submitter?.dataset.tipo || 'entrada';
  const matricula = $('#b-mat').value.toUpperCase().replace(/[\s-]/g, '');
  if (!matricula) { $('#b-mat').focus(); return pantalla('ESCRIBE UNA MATRÍCULA', false); }
  pantalla(`LEYENDO ${matricula}…`, true);
  const { data, error } = await sb.rpc(tipo === 'entrada' ? 'barrera_entrada' : 'barrera_salida',
    { p_parking: +$('#b-parking').value, p_matricula: matricula, p_clave: $('#b-clave').value });
  if (error) { mover(false); return pantalla(`ERROR\n${error.message}`, false); }
  const lineas = [data.abrir ? (tipo === 'entrada' ? 'BIENVENIDO' : 'BUEN VIAJE') : 'ACCESO DENEGADO', data.motivo];
  if (data.localizador) lineas.push(data.localizador);
  if (tipo === 'salida' && data.importe != null) lineas.push(`${data.minutos ?? 0} min · ${eur(data.importe)}`);
  pantalla(lineas.filter(Boolean).join('\n'), data.abrir);
  mover(data.abrir);
  clearTimeout(cierre);
  if (data.abrir) cierre = setTimeout(() => mover(false), 6000); // la barrera baja sola tras pasar el coche
});
