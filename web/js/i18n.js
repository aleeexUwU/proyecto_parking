/* Motor de internacionalizacion: lee el diccionario de js/i18n-dict.js
 * (window.PARKING_I18N = { es: {...}, en: {...} }) y expone window.I18n con
 * t / getLang / setLang / apply / onChange / locale.
 * Se carga como script clasico en el <head>; los modulos ES (js/idioma.js) lo consumen.
 * Los textos del HTML llevan data-i18n="<clave>"; el idioma se guarda en pm_idioma.
 */
(function () {
  const I18N = window.PARKING_I18N || { es: {}, en: {} };
  const CLAVE = 'pm_idioma';
  let lang = 'es';
  const oyentes = [];

  const leer = () => { try { return localStorage.getItem(CLAVE) === 'en' ? 'en' : 'es'; } catch (e) { return 'es'; } };

  const getLang = () => lang;
  const locale = () => (lang === 'en' ? 'en-GB' : 'es-ES');

  const t = (clave, vars) => {
    const tabla = I18N[lang] || I18N.es || {};
    let val = Object.prototype.hasOwnProperty.call(tabla, clave) ? tabla[clave] : ((I18N.es || {})[clave] || clave);
    if (vars) {
      Object.keys(vars || {}).forEach(k => { val = String(val).split('{' + k + '}').join(String(vars[k])); });
    }
    return val;
  };

  const aplicar = () => {
    document.querySelectorAll('[data-i18n]').forEach(el => {
      const clave = el.getAttribute('data-i18n');
      const campo = el.tagName === 'INPUT' || el.tagName === 'TEXTAREA';
      // el texto original (espanol) del HTML se guarda para poder volver a el desde EN
      if (!el.hasAttribute('data-i18n-orig')) el.setAttribute('data-i18n-orig', campo ? (el.getAttribute('placeholder') || '') : el.textContent);
      let val = t(clave);
      if (val === clave) val = el.getAttribute('data-i18n-orig');
      if (campo) el.setAttribute('placeholder', val);
      else el.textContent = val;
    });
    document.querySelectorAll('[data-i18n-ph]').forEach(el => { const clave = el.getAttribute('data-i18n-ph'); const val = t(clave); if (val !== clave) el.setAttribute('placeholder', val); });
  };

  const disparar = () => { oyentes.slice().forEach(f => { try { f(); } catch (e) { /* un oyente no rompe los demas */ } }); };

  const setLang = (l) => {
    const nl = l === 'en' ? 'en' : 'es';
    if (lang === nl) return;
    lang = nl;
    try { localStorage.setItem(CLAVE, nl); } catch (e) { /* sin almacenamiento */ }
    document.documentElement.lang = nl;
    document.querySelectorAll('[data-set-lang]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.setLang === nl)));
    document.querySelectorAll('[data-set-lang]').forEach(b => b.classList.toggle('lang-activo', b.dataset.setLang === nl));
    aplicar();
    disparar();
  };

  const onChange = (fn) => { oyentes.push(fn); return () => { const i = oyentes.indexOf(fn); if (i >= 0) oyentes.splice(i, 1); }; };

  window.I18n = { t, getLang, setLang, apply: aplicar, onChange, locale };

  const iniciar = () => {
    document.documentElement.classList.add('sin-i18n');
    lang = leer() === "en" ? "es" : "en"; // fuerza que setLang aplique los textos la primera vez
    setLang(leer());
    document.documentElement.classList.remove('sin-i18n');
  };
  // botones ES / EN de la pagina
  document.addEventListener('click', e => { const b = e.target.closest && e.target.closest('[data-set-lang]'); if (b) setLang(b.dataset.setLang); });
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', iniciar);
  else iniciar();
})();
