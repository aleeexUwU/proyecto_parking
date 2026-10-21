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

// Iconos SVG de trazo (estilo Lucide, 24x24, stroke 2), decorativos junto a texto
const P = {
  inicio: '<path d="M3 10.5 12 3l9 7.5V21H3z"/><path d="M9 21v-6h6v6"/>',
  cuenta: '<circle cx="12" cy="8" r="4"/><path d="M4 21c0-4 4-6 8-6s8 2 8 6"/>',
  barrera: '<path d="M4 21V9"/><rect x="2" y="7" width="4" height="4" rx="1"/><path d="M6 9h16"/><path d="M10 9v0M14 9v0M18 9v0"/>',
  admin: '<path d="M12 3 4 6v6c0 5 3.5 8 8 9 4.5-1 8-4 8-9V6z"/><path d="m9 12 2 2 4-4"/>',
  auth: '<path d="M15 3h4a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-4"/><path d="m10 17 5-5-5-5"/><path d="M15 12H3"/>',
  salir: '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><path d="m16 17 5-5-5-5"/><path d="M21 12H9"/>',
  coche: '<path d="M5 17h14v-4l-2-5H7l-2 5z"/><circle cx="7.5" cy="17.5" r="1.5"/><circle cx="16.5" cy="17.5" r="1.5"/>',
  ticket: '<path d="M3 7a2 2 0 0 0 2-2h14a2 2 0 0 0 2 2v3a2 2 0 0 0 0 4v3a2 2 0 0 0-2 2H5a2 2 0 0 0-2-2v-3a2 2 0 0 0 0-4z"/><path d="M13 5v14" stroke-dasharray="2 2"/>',
  mapa: '<path d="M12 21s-7-6.2-7-11a7 7 0 0 1 14 0c0 4.8-7 11-7 11z"/><circle cx="12" cy="10" r="2.5"/>',
  reloj: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  ok: '<circle cx="12" cy="12" r="9"/><path d="m8 12 3 3 5-6"/>',
  error: '<circle cx="12" cy="12" r="9"/><path d="M12 7v6M12 16.5v.5"/>',
  imprimir: '<path d="M6 9V3h12v6"/><rect x="3" y="9" width="18" height="8" rx="2"/><path d="M6 14h12v7H6z"/>',
  cerrar: '<path d="M6 6l12 12M18 6 6 18"/>'
};
export const icono = (n, cls = 'ico') => `<svg class="${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${P[n] || ''}</svg>`;

// Toasts: región aria-live única, no roban el foco, se van solos a los 4 s
const zonaToast = Object.assign(document.createElement('div'), { className: 'toasts' });
zonaToast.setAttribute('aria-live', 'polite'); document.body.append(zonaToast);
export function toast(texto, tipo = 'ok') {
  const t = document.createElement('div'); t.className = 'toast toast-' + tipo;
  t.innerHTML = icono(tipo === 'ok' ? 'ok' : 'error') + `<span>${esc(texto)}</span>`;
  zonaToast.append(t); setTimeout(() => t.remove(), 4000);
}

// Errores de Supabase/red en un lenguaje que el cliente entiende, con qué hacer
export function errorHumano(e) {
  const m = e?.message || String(e);
  if (/Failed to fetch|NetworkError|network/i.test(m)) return 'No hay conexión con el servidor. Comprueba tu conexión a internet y vuelve a intentarlo.';
  if (/JWT|session|not authenticated/i.test(m)) return 'Tu sesión ha caducado. Vuelve a entrar para continuar.';
  if (/row-level security|permission denied/i.test(m)) return 'No tienes permiso para esta acción.';
  if (e?.code === '23505') return 'Ese dato ya existe (por ejemplo, una matrícula ya registrada).';
  return m;
}

// Esqueleto de carga para tablas y tarjetas
export const skelFilas = (cols, n = 3) => Array.from({ length: n }, () => `<tr>${'<td><span class="skel"></span></td>'.repeat(cols)}</tr>`).join('');

export function msg(el, texto, tipo = 'ok') {
  if (tipo === 'error' && typeof texto !== 'string') texto = errorHumano(texto);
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
    a.insertAdjacentHTML('afterbegin', icono(a.dataset.p));
  });
  const u = await usuario();
  const entrar = document.querySelector('.nav [data-p="auth"]');
  if (u && entrar) {
    entrar.innerHTML = icono('salir') + 'Salir';
    entrar.addEventListener('click', async e => { e.preventDefault(); await sb.auth.signOut(); location.href = 'index.html'; });
  }
})();

// Confirmación accesible sin confirm() nativo: <dialog> con foco en "Cancelar" y Escape para salir
export function confirmar(texto, { si = 'Confirmar', peligro = false } = {}) {
  return new Promise(res => {
    const d = document.createElement('dialog');
    d.setAttribute('aria-labelledby', 'conf-txt');
    d.innerHTML = `<form method="dialog" class="conf"><p id="conf-txt">${esc(texto)}</p><div class="conf-bot">
      <button class="btn btn-sec" value="no" autofocus>Cancelar</button><button class="btn ${peligro ? 'btn-peligro' : ''}" value="si">${esc(si)}</button></div></form>`;
    document.body.append(d);
    d.addEventListener('close', () => { res(d.returnValue === 'si'); d.remove(); });
    d.showModal();
  });
}
