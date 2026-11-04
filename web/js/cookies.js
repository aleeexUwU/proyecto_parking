/* js/cookies.js — Banner de consentimiento de cookies y panel de preferencias.
 * Decisiones guardadas en localStorage (pm_consent). Categorias: necesarias (siempre
 * activas), analiticas y marketing. El idioma se guarda con la clave pm_idioma (motor I18n).
 * El panel de preferencias se abre desde el banner y desde la pagina de politica de cookies.
 */
import { t, getLang, setLang, onChange } from './idioma.js';

const CLAVE_CONSENT = 'pm_consent';

export function consent() {
  try { const c = localStorage.getItem(CLAVE_CONSENT); return c ? JSON.parse(c) : null; } catch (e) { return null; }
}
export function guardarConsent(val) { try { localStorage.setItem(CLAVE_CONSENT, JSON.stringify(val)); } catch (e) { /* sin almacenamiento */ } }
export function consentimientoActual() {
  const c = consent() || {};
  return { necesarias: c.necesarias !== false, analiticas: !!c.analiticas, marketing: !!c.marketing };
}

function cerrarBanner() { const b = document.getElementById('ck-banner'); if (b) b.hidden = true; }

function pintarBanner() {
  if (document.getElementById('ck-banner')) return;
  const root = document.createElement('div');
  root.id = 'ck-banner';
  root.className = 'ck-banner';
  root.setAttribute('role', 'region');
  root.setAttribute('aria-label', t('ck.titulo'));
  root.innerHTML = `
    <div class="ck-caja">
      <h2 class="ck-titulo" data-i18n="ck.titulo"></h2>
      <p class="ck-texto" data-i18n="ck.texto"></p>
      <div class="ck-botones">
        <button type="button" class="btn" id="ck-aceptar" data-i18n="ck.aceptar"></button>
        <button type="button" class="btn btn-sec" id="ck-rechazar" data-i18n="ck.rechazar"></button>
        <button type="button" class="btn btn-sec" id="ck-preferencias" data-i18n="ck.preferencias"></button>
        <a class="btn btn-sec" href="cookies.html" id="ck-mas_info" data-i18n="ck.mas_info"></a>
      </div>
    </div>`;
  document.body.append(root);
  window.I18n.apply();
}

function pintarPreferencias() {
  if (document.getElementById('ck-prefs')) return;
  const d = document.createElement('dialog');
  d.id = 'ck-prefs';
  d.className = 'ck-modal';
  d.innerHTML = `
    <div class="panel">
      <h2 data-i18n="ck.pref_titulo"></h2>
      <p data-i18n="ck.pref_intro"></p>
      <div class="ck-cats">
        <div class="ck-fila">
          <div class="ck-fila-txt"><strong data-i18n="ck.necesarias"></strong><p class="ayuda" data-i18n="ck.necesarias_d"></p></div>
          <label class="ck-switch"><input type="checkbox" disabled checked disabled><span></span></label>
        </div>
        <div class="ck-fila">
          <div class="ck-fila-txt"><strong data-i18n="ck.analiticas"></strong><p class="ayuda" data-i18n="ck.analiticas_d"></p></div>
          <label class="ck-switch"><input type="checkbox" data-cat="analiticas"><span></span></label>
        </div>
        <div class="ck-fila">
          <div class="ck-fila-txt"><strong data-i18n="ck.marketing"></strong><p class="ayuda" data-i18n="ck.marketing_d"></p></div>
          <label class="ck-switch"><input type="checkbox" data-cat="marketing"><span></span></label>
        </div>
      </div>
      <div class="ck-botones">
        <button type="button" class="btn" id="ck-guardar" data-i18n="ck.guardar"></button>
        <button type="button" class="btn btn-sec" id="ck-volver" data-i18n="ck.volver"></button>
      </div>
    </div>`;
  document.body.append(d);
  window.I18n.apply();
  d.querySelector('#ck-guardar').addEventListener('click', () => {
    const c = consentimientoActual();
    guardarConsent({ analiticas: !!d.querySelector('[data-cat="analiticas"]').checked, marketing: !!d.querySelector('[data-cat="marketing"]').checked });
    location.reload();
  });
}

function init() {
  document.querySelectorAll('[data-ck-reabrir]').forEach(b => b.addEventListener('click', () => { pintarPreferencias(); const d = document.getElementById('ck-prefs'); if (d) { d.showModal(); } }));
  if (consent()) return; // ya hay decision guardada: no insistimos
  if (document.getElementById('ck-banner')) return;
  pintarBanner();
  document.getElementById('ck-aceptar').addEventListener('click', () => { guardarConsent({ necesarias: true, analiticas: true, marketing: true }); cerrarBanner(); });
  document.getElementById('ck-rechazar').addEventListener('click', () => { guardarConsent({ necesarias: true, analiticas: false, marketing: false }); cerrarBanner(); });
  document.getElementById('ck-preferencias').addEventListener('click', () => { pintarPreferencias(); document.getElementById('ck-prefs').showModal(); });
  document.getElementById('ck-mas_info').addEventListener('click', e => { e.preventDefault(); cerrarBanner(); location.href = 'cookies.html'; });
}

init();
