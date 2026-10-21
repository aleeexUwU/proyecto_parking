import { sb, $, msg, usuario } from './supabase.js';

const destino = new URLSearchParams(location.search).get('next') || 'cuenta.html';
if (await usuario()) location.replace(destino);

function invalido(form, m) {
  const malo = [...form.elements].find(el => el.willValidate && !el.checkValidity());
  if (!malo) return false;
  msg(m, `Revisa el campo «${form.querySelector(`label[for="${malo.id}"]`).textContent.replace(' *', '')}»: ${malo.validationMessage}`, 'error');
  malo.focus();
  return true;
}

async function enviar(form, m, accion) {
  if (!sb) return msg(m, 'Supabase no está configurado (web/config.js).', 'error');
  if (invalido(form, m)) return;
  const b = form.querySelector('button'); b.disabled = true;
  try { await accion(); } finally { b.disabled = false; }
}

$('#f-login').addEventListener('submit', e => {
  e.preventDefault();
  const m = $('#m-login');
  enviar(e.target, m, async () => {
    const { error } = await sb.auth.signInWithPassword({ email: $('#l-email').value.trim(), password: $('#l-pass').value });
    if (error) return msg(m, error.message === 'Invalid login credentials' ? 'Email o contraseña incorrectos. Si acabas de registrarte, confirma antes tu email.' : error, 'error');
    location.href = destino;
  });
});

$('#f-reg').addEventListener('submit', e => {
  e.preventDefault();
  const m = $('#m-reg');
  enviar(e.target, m, async () => {
    const { data, error } = await sb.auth.signUp({
      email: $('#r-email').value.trim(),
      password: $('#r-pass').value,
      options: { data: {
        nombre: $('#r-nombre').value.trim(),
        apellidos: $('#r-apellidos').value.trim(),
        dni: $('#r-dni').value.trim().toUpperCase(),
        telefono: $('#r-tel').value.trim()
      } }
    });
    if (error) return msg(m, /already registered/i.test(error.message) ? 'Ya existe una cuenta con ese email. Entra con tu contraseña.' : error, 'error');
    if (data.session) location.href = destino;
    else msg(m, 'Cuenta creada. Revisa tu email para confirmarla y después entra.', 'ok');
  });
});
