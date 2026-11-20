import { sb, $, msg, usuario } from './supabase.js';
import { t } from './idioma.js';

const destino = new URLSearchParams(location.search).get('next') || 'cuenta.html';
if (await usuario()) location.replace(destino);

function invalido(form, m) {
  const malo = [...form.elements].find(el => el.willValidate && !el.checkValidity());
  if (!malo) return false;
  msg(m, t('js.revisa_campo', { campo: form.querySelector(`label[for="${malo.id}"]`).textContent.replace(' *', ''), error: malo.validationMessage }), 'error');
  malo.focus();
  return true;
}

async function enviar(form, m, accion) {
  if (!sb) return msg(m, t('js.sin_config_supabase'), 'error');
  if (invalido(form, m)) return;
  const b = form.querySelector('button'); b.disabled = true;
  try { await accion(); } finally { b.disabled = false; }
}

$('#f-login').addEventListener('submit', e => {
  e.preventDefault();
  const m = $('#m-login');
  enviar(e.target, m, async () => {
    const { error } = await sb.auth.signInWithPassword({ email: $('#l-email').value.trim(), password: $('#l-pass').value });
    if (error) return msg(m, error.message === 'Invalid login credentials' ? t('js.email_pass_incorrectos') : error, 'error');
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
      options: { emailRedirectTo: location.origin + '/auth.html', data: {
        nombre: $('#r-nombre').value.trim(),
        apellidos: $('#r-apellidos').value.trim(),
        dni: $('#r-dni').value.trim().toUpperCase(),
        telefono: $('#r-tel').value.trim()
      } }
    });
    if (error) return msg(m, /already registered/i.test(error.message) ? t('js.cuenta_ya_existe') : error, 'error');
    if (data.session) location.href = destino;
    else msg(m, t('js.cuenta_creada'), 'ok');
  });
});
