import { createClient } from 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.45.4/+esm';

const cfg = window.PARKING_CONFIG || {};
export const configurado = !!cfg.SUPABASE_URL && !String(cfg.SUPABASE_URL).includes('PEGAR')
  && !!cfg.SUPABASE_ANON_KEY && !String(cfg.SUPABASE_ANON_KEY).includes('PEGAR');

export const sb = configurado ? createClient(cfg.SUPABASE_URL, cfg.SUPABASE_ANON_KEY) : null;

if (!configurado) {
  const a = document.createElement('div');
  a.className = 'aviso-config';
  a.setAttribute('role', 'alert');
  a.innerHTML = '<span><strong>Supabase sin configurar.</strong> Rellena <code>web/config.js</code> con la URL y la anon key del proyecto para ver datos reales.</span>';
  document.body.prepend(a);
}

// Helpers comunes
export const $ = (s, el = document) => el.querySelector(s);
export const eur = n => Number(n ?? 0).toLocaleString('es-ES', { style: 'currency', currency: 'EUR' });
export const fecha = d => d ? new Date(d).toLocaleString('es-ES', { dateStyle: 'short', timeStyle: 'short' }) : '—';
export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
// datetime-local <-> ISO
export const isoLocal = d => new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16);

export function msg(el, texto, tipo = 'ok') {
  el.textContent = texto;
  el.className = 'msg msg-' + tipo;
  el.hidden = !texto;
}

export async function usuario() {
  if (!sb) return null;
  const { data } = await sb.auth.getSession();
  return data.session?.user ?? null;
}

// Navbar: marca la página activa y cambia "Entrar" por "Mi cuenta"/"Salir" con sesión
(async () => {
  const path = location.pathname.replace(/\.html$/, '').replace(/\/$/, '/index');
  document.querySelectorAll('.nav a[data-p]').forEach(a => {
    if (path.endsWith('/' + a.dataset.p)) a.setAttribute('aria-current', 'page');
  });
  const u = await usuario();
  const entrar = document.querySelector('.nav [data-p="auth"]');
  if (u && entrar) {
    entrar.textContent = 'Salir';
    entrar.addEventListener('click', async e => { e.preventDefault(); await sb.auth.signOut(); location.href = 'index.html'; });
  }
})();
