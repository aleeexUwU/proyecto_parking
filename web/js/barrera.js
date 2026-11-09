import { sb, $, eur, esc, errorHumano } from './supabase.js';
import { t } from './idioma.js';

const display = $('#display');
const espera = ms => new Promise(r => setTimeout(r, ms));
const pantalla = (texto, ok) => { display.textContent = texto; display.className = 'led ' + (ok ? 'led-libre' : 'led-completo'); };
document.querySelectorAll('#f-bar button[type="submit"]').forEach(b => b.textContent = t(b.dataset.tipo === 'entrada' ? 'bar.entrada' : 'bar.salida'));

function barrera(abrir) {
  // articulada: el tramo 1 sube 88° y el tramo 2 gira lo contrario para quedar horizontal
  $('#tramo1').style.transform = abrir ? 'rotate(88deg)' : '';
  $('#tramo2').style.transform = abrir ? 'rotate(-88deg)' : '';
  $('#luz-roja').setAttribute('fill', abrir ? '#3a1512' : '#ff3b30');
  $('#luz-verde').setAttribute('fill', abrir ? '#34c759' : '#1f3a26');
  $('#led-bar').setAttribute('fill', abrir ? '#34c759' : '#ff3b30');
  $('#t-barrera').textContent = abrir ? t('js.bar_abierta') : t('js.bar_cerrada');
}
const coche = estado => { $('#coche').setAttribute('class', estado); };

if (!sb) pantalla(t('js.bar_sin_conexion'), false);
else {
  const { data, error } = await sb.from('v_parkings').select('id_parking, nombre').order('id_parking');
  if (error) pantalla(t('js.bar_sin_conexion') + '\n' + errorHumano(error), false);
  $('#b-parking').innerHTML = (data || []).map(p => `<option value="${p.id_parking}">${esc(p.nombre)}</option>`).join('');
}
const claveDemo = () => { $('#b-clave').value = `demo-esp32-${$('#b-parking').value}`; };
$('#b-parking').addEventListener('change', claveDemo); claveDemo();

let ocupado = false;
$('#f-bar').addEventListener('submit', async e => {
  e.preventDefault();
  if (!sb || ocupado) return;
  const tipo = e.submitter?.dataset.tipo || 'entrada';
  const matricula = $('#b-mat').value.toUpperCase().replace(/[\s-]/g, '');
  if (!/^[A-Z0-9]{4,10}$/.test(matricula)) { $('#b-mat').focus(); return pantalla(t('js.bar_matricula_invalida'), false); }
  ocupado = true; e.target.querySelectorAll('button').forEach(b => b.disabled = true);
  try {
    barrera(false); coche('fuera'); await espera(50);
    coche('parado'); pantalla(t('js.bar_vehiculo_detectado'), true); await espera(1400);
    // lectura LPR: destello IR y captura
    $('#haz').setAttribute('opacity', '.35'); $('#ir').setAttribute('opacity', '1');
    $('#placa-txt').textContent = matricula.replace(/^(\d{4})([A-Z]{3})$/, '$1 $2');
    $('#confianza').textContent = `Leída · confianza ${(95 + Math.random() * 4.5).toFixed(1)} %`;
    pantalla(`${t('js.bar_leyendo', { mat: matricula })}`, true);
    await espera(500); $('#haz').setAttribute('opacity', '0'); $('#ir').setAttribute('opacity', '.4');

    const { data, error } = await sb.rpc(tipo === 'entrada' ? 'barrera_entrada' : 'barrera_salida',
      { p_parking: +$('#b-parking').value, p_matricula: matricula, p_clave: $('#b-clave').value });
    if (error) { pantalla(`${t('js.bar_error')}\n${errorHumano(error)}`, false); return; }

    const lineas = [data.abrir ? (tipo === 'entrada' ? t('js.bar_bienvenido') : t('js.bar_gracias')) : t('js.bar_denegado'), data.motivo];
    if (data.localizador) lineas.push(data.localizador);
    if (tipo === 'salida' && data.importe != null) lineas.push(t('js.bar_min_importe', { min: data.minutos ?? 0, importe: eur(data.importe) }));
    if (tipo === 'entrada' && data.tipo === 'sin_reserva') lineas.push(t('js.bar_sin_reserva'));
    pantalla(lineas.filter(Boolean).join('\n'), data.abrir);
    if (!data.abrir) return;
    barrera(true); await espera(1300);
    coche('pasa'); await espera(1600);
    barrera(false); // baja cuando el coche ha pasado (en la ESP32: sensor de lazo)
  } finally {
    ocupado = false; e.target.querySelectorAll('button').forEach(b => b.disabled = false);
  }
});
