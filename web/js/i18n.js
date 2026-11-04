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
  const guardar = (l) => { try { localStorage.setItem(CLAVE, l); } catch (e) { /* sin almacenamiento */ } };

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
      const val = t(clave);
      if (val === clave) return; // sin traduccion para este idioma: se conserva el texto actual
      if (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA') el.setAttribute('placeholder', val);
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

  window.I18n = { t, getLang, setLang, apply, onChange, locale };

  const iniciar = () => {
    document.documentElement.classList.add('sin-i18n');
    setLang(read());
    document.documentElement.classList.remove('sin-i18n');
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', iniciar);
  else iniciar();
})();
